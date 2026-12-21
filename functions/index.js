/**
 * Funções do servidor da SIP: nifpt (consulta de empresas) e traduzir (conversa traduzida).
 * As chaves ficam em config/segredos (só o administrador e o servidor as leem; nunca vão para os telemóveis).
 *
 * Intermediário do NIF.pt.
 * O site nif.pt não deixa o navegador consultá-lo diretamente (bloqueio CORS),
 * por isso a app pede aqui e esta função consulta o NIF.pt no servidor.
 * - Só responde a contas ativas da app (verifica o início de sessão).
 * - A chave do NIF.pt fica no servidor (config/segredos.nifptChave), nunca vai para os telemóveis.
 * - Guarda as respostas 30 dias (poupa as consultas gratuitas: 1/min, 10/hora, 100/dia).
 */
const { onRequest } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();

const ORIGENS = /^https:\/\/sip-registos(--[a-z0-9-]+)?\.(web\.app|firebaseapp\.com)$/;
const CACHE_DIAS = 30;

function responder(res, estado, corpo) {
  res.status(estado).json(corpo);
}

// Lê uma chave: primeiro em config/segredos; se ainda lá não estiver, no sítio antigo (config/geral)
async function lerChave(nome) {
  const [seg, geral] = await Promise.all([db.doc('config/segredos').get(), db.doc('config/geral').get()]);
  const v = (seg.exists && seg.data()[nome]) || (geral.exists && geral.data()[nome]) || '';
  return { chave: String(v), geral: geral.exists ? geral.data() : {} };
}

// Cabeçalhos para a app (só os endereços da SIP) e início de sessão; devolve o perfil ou null (já respondeu)
async function prepararPedido(req, res) {
  const origem = req.get('origin') || '';
  if (ORIGENS.test(origem)) {
    res.set('Access-Control-Allow-Origin', origem);
    res.set('Vary', 'Origin');
    res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.set('Access-Control-Allow-Methods', 'POST');
    res.set('Access-Control-Max-Age', '3600');
  }
  if (req.method === 'OPTIONS') { res.status(204).send(''); return null; }
  if (req.method !== 'POST') { responder(res, 405, { erro: 'metodo' }); return null; }
  const m = String(req.get('authorization') || '').match(/^Bearer (.+)$/);
  if (!m) { responder(res, 401, { erro: 'sessao' }); return null; }
  let uid, authTime = 0;
  try { const t = await admin.auth().verifyIdToken(m[1]); uid = t.uid; authTime = Number(t.auth_time) || 0; }
  catch (_) { responder(res, 401, { erro: 'sessao' }); return null; }
  const perfil = await db.doc(`utilizadores/${uid}`).get();
  if (!perfil.exists || perfil.data().ativo !== true) { responder(res, 403, { erro: 'conta' }); return null; }
  return { uid, authTime, ...perfil.data() };
}

exports.nifpt = onRequest({ region: 'europe-west1', maxInstances: 2, timeoutSeconds: 30, memory: '256MiB' }, async (req, res) => {
  // 1) Só contas ativas da app
  if (!(await prepararPedido(req, res))) return;

  // 1b) Serviço desligado pelo administrador (a chave continua guardada)
  const cfgGeral = await db.doc('config/geral').get();
  if (cfgGeral.exists && cfgGeral.data().extNifpt === false) { responder(res, 200, { ok: false, erro: 'desligado' }); return; }

  // 2) NIF-NIPC válido (9 algarismos)
  const nipc = String((req.body && req.body.nipc) || '').replace(/\D/g, '');
  if (nipc.length !== 9) { responder(res, 400, { erro: 'nipc' }); return; }

  // 3) Resposta guardada (30 dias)
  const refCache = db.doc(`nifptCache/${nipc}`);
  const guardado = await refCache.get();
  if (guardado.exists && Date.now() - guardado.data().quando < CACHE_DIAS * 864e5) {
    responder(res, 200, { ok: true, cache: true, resposta: guardado.data().resposta });
    return;
  }

  // 4) Chave do NIF.pt (só no servidor)
  const { chave } = await lerChave('nifptChave');
  if (!chave) { responder(res, 200, { ok: false, erro: 'semchave' }); return; }

  // 5) Limite do NIF.pt: 1 consulta por minuto (para todas as contas juntas)
  const refLimite = db.doc('nifptCache/_limite');
  let espera = 0;
  await db.runTransaction(async (t) => {
    const d = await t.get(refLimite);
    const ultima = d.exists ? Number(d.data().ultima) || 0 : 0;
    espera = Math.ceil((60000 - (Date.now() - ultima)) / 1000);
    if (espera <= 0) t.set(refLimite, { ultima: Date.now() });
  });
  if (espera > 0) { responder(res, 200, { ok: false, erro: 'espera', segundos: espera }); return; }

  // 6) Consulta ao NIF.pt
  try {
    const ctrl = new AbortController();
    const tm = setTimeout(() => ctrl.abort(), 12000);
    const r = await fetch(`https://www.nif.pt/?json=1&q=${nipc}&key=${encodeURIComponent(chave)}`, { signal: ctrl.signal });
    clearTimeout(tm);
    const j = await r.json();
    const rec = j && j.records && (j.records[nipc] || j.records[Number(nipc)]);
    if (j && j.result === 'success' && rec && rec.title && !/key necessary/i.test(String(rec.title))) {
      await refCache.set({ quando: Date.now(), resposta: j });
    }
    responder(res, 200, { ok: true, cache: false, resposta: j });
  } catch (e) {
    responder(res, 200, { ok: false, erro: 'nifpt' });
  }
});

/**
 * Tradução (conversa traduzida) pelo Google Cloud Translation.
 * - Só contas ativas.
 * - A chave do Google fica no servidor.
 * - Os limites (total do mês e de cada pessoa) são verificados aqui, por isso não se conseguem contornar.
 * - Só se contam caracteres; o texto da conversa não é guardado.
 */
const LIMITE_TOTAL = 490000;       // para antes dos 500 000 gratuitos do mês (todas as contas juntas)
const LIMITE_PESSOA_PADRAO = 100000;
const MAX_TEXTO = 5000;
const LINGUA = /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/;

function mesLisboa() {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit' }).formatToParts(new Date());
  return `${p.find(x => x.type === 'year').value}-${p.find(x => x.type === 'month').value}`;
}

exports.traduzir = onRequest({ region: 'europe-west1', maxInstances: 5, timeoutSeconds: 30, memory: '256MiB' }, async (req, res) => {
  const perfil = await prepararPedido(req, res);
  if (!perfil) return;

  const b = req.body || {};
  const q = typeof b.q === 'string' ? b.q : '';
  const source = String(b.source || ''), target = String(b.target || '');
  if (!q.trim() || q.length > MAX_TEXTO || !LINGUA.test(source) || !LINGUA.test(target)) { responder(res, 400, { ok: false, erro: 'pedido' }); return; }

  const { chave, geral } = await lerChave('tradChave');
  if (!chave) { responder(res, 200, { ok: false, erro: 'semchave' }); return; }
  // Serviço desligado pelo administrador (a chave continua guardada)
  if (geral.extTrad === false) { responder(res, 200, { ok: false, erro: 'desligado' }); return; }

  // Limites do mês
  const mes = mesLisboa();
  const refTotal = db.doc(`usoTraducaoTotal/${mes}`);
  const refPessoa = db.doc(`usoTraducao/${mes}_${perfil.uid}`);
  const [tot, pes] = await Promise.all([refTotal.get(), refPessoa.get()]);
  if ((Number(tot.exists && tot.data().caracteres) || 0) >= LIMITE_TOTAL) { responder(res, 200, { ok: false, erro: 'limite' }); return; }
  const lim = typeof perfil.limiteTrad === 'number' ? perfil.limiteTrad
    : (typeof geral.tradLimitePadrao === 'number' ? geral.tradLimitePadrao : LIMITE_PESSOA_PADRAO);
  if (lim > 0 && (Number(pes.exists && pes.data().caracteres) || 0) >= lim) { responder(res, 200, { ok: false, erro: 'limitepessoal' }); return; }

  // Pedido ao Google
  let r, j;
  try {
    const ctrl = new AbortController();
    const tm = setTimeout(() => ctrl.abort(), 12000);
    r = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(chave)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q, source, target, format: 'text' }),
      signal: ctrl.signal
    });
    clearTimeout(tm);
    j = await r.json().catch(() => ({}));
  } catch (_) {
    responder(res, 200, { ok: false, erro: 'servico' });
    return;
  }
  if (!r.ok) {
    const ge = (j && j.error) || {};
    const razoes = (ge.details || []).map(d => d && d.reason).filter(Boolean).join(' ');
    responder(res, 200, {
      ok: false,
      erro: r.status === 400 || r.status === 403 ? 'chave' : 'servico',
      detalhe: `${r.status} ${razoes} ${ge.status || ''} ${ge.message || ''}`.replace(/\s+/g, ' ').trim().slice(0, 300)
    });
    return;
  }
  const tr = j && j.data && j.data.translations && j.data.translations[0];
  if (!tr || !tr.translatedText) { responder(res, 200, { ok: false, erro: 'servico' }); return; }

  // Contar os caracteres (só números)
  const n = q.length;
  const agora = admin.firestore.FieldValue.serverTimestamp();
  const inc = admin.firestore.FieldValue.increment(n);
  try {
    await Promise.all([
      refTotal.set({ caracteres: inc, atualizado: agora }, { merge: true }),
      refPessoa.set({ uid: perfil.uid, utilizador: String(perfil.nome || perfil.utilizador || '').slice(0, 100), mes, caracteres: inc, atualizado: agora }, { merge: true })
    ]);
  } catch (e) { console.error('Contador da tradução', e); }

  responder(res, 200, { ok: true, texto: tr.translatedText });
});

/**
 * Cópia de recuperação da chave dos registos protegidos (cofre) de cada utilizador.
 * - Os registos continuam só no telemóvel; aqui fica apenas a chave, para quando a palavra-passe
 *   é reposta pelo administrador (a palavra-passe antiga deixa de servir para abrir os registos).
 * - Só é entregue logo a seguir a entrar com a palavra-passe (início de sessão há menos de 10 minutos):
 *   quem tiver apenas o telemóvel (sessão guardada) mas não souber a palavra-passe não a consegue obter.
 * - Guardada por nome de utilizador (repor a palavra-passe cria uma conta interna nova com o mesmo utilizador).
 * - Coleção "cofres": fechada nas regras da base de dados (só o servidor lá chega).
 */
const RECENTE_SEG = 10 * 60;
exports.cofre = onRequest({ region: 'europe-west1', maxInstances: 3, timeoutSeconds: 20, memory: '256MiB' }, async (req, res) => {
  const perfil = await prepararPedido(req, res);
  if (!perfil) return;
  const utilizador = String(perfil.utilizador || '').toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(utilizador)) { responder(res, 400, { ok: false, erro: 'utilizador' }); return; }
  const recente = Date.now() / 1000 - perfil.authTime < RECENTE_SEG;
  const ref = db.doc(`cofres/${utilizador}`);
  const acao = req.body && req.body.acao;

  // Telemóvel perdido: o administrador apaga a cópia de recuperação de outra conta
  if (acao === 'apagarRecuperacao') {
    if (perfil.admin !== true) { responder(res, 403, { ok: false, erro: 'admin' }); return; }
    const alvo = String((req.body && req.body.utilizador) || '').toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(alvo)) { responder(res, 400, { ok: false, erro: 'utilizador' }); return; }
    await db.doc(`cofres/${alvo}`).delete();
    responder(res, 200, { ok: true });
    return;
  }

  if (acao === 'guardar') {
    const chave = String((req.body && req.body.chave) || '');
    if (!/^[A-Za-z0-9+/]{43}=$/.test(chave)) { responder(res, 400, { ok: false, erro: 'chave' }); return; }
    const atual = await ref.get();
    // Substituir uma chave já guardada só logo a seguir a entrar com a palavra-passe
    if (atual.exists && atual.data().chave !== chave && !recente) { responder(res, 200, { ok: false, erro: 'recente' }); return; }
    await ref.set({ chave, uid: perfil.uid, atualizado: admin.firestore.FieldValue.serverTimestamp() });
    responder(res, 200, { ok: true });
    return;
  }
  if (acao === 'obter') {
    if (!recente) { responder(res, 200, { ok: false, erro: 'recente' }); return; }
    const atual = await ref.get();
    if (!atual.exists) { responder(res, 200, { ok: false, erro: 'nenhum' }); return; }
    responder(res, 200, { ok: true, chave: atual.data().chave });
    return;
  }
  responder(res, 400, { ok: false, erro: 'acao' });
});

/**
 * 💬 Perguntar à Legislação (chat da 📚 Legislação) pelo Gemini da Google.
 * - Só contas ativas; a chave fica no servidor (config/segredos.iaChave).
 * - A app já envia os dados pessoais trocados por marcas ([NOME 1]…) e só os artigos das leis da app;
 *   as instruções (responder só com esses artigos, juntar sempre a natureza…) estão em ia.js.
 * - Limites por dia (total e de cada pessoa), verificados aqui. Só se contam perguntas; o texto não é guardado.
 */
const IA = require('./ia.js');
const IA_LIMITE_TOTAL_PADRAO = 400;    // perguntas por dia, todas as contas juntas
const IA_LIMITE_PESSOA_PADRAO = 30;    // perguntas por dia, cada pessoa
const IA_MODELO_PADRAO = 'gemini-flash-latest';
// Tempo de espera antes de repetir um pedido que a Google recusou por sobrecarga (503); nos testes é 0.
const ESPERA_503 = Number(process.env.SIP_ESPERA_503 || 2500);
// Modelo de reserva: usado quando o principal responde «limite esgotado» (429) ou «sobrecarregado» (503).
// O limite gratuito da Google é contado por modelo, por isso o de reserva tem o seu próprio limite.
// config/geral.iaReserva: texto = nome do modelo; false = sem reserva; sem o campo = este padrão.
const IA_RESERVA_PADRAO = 'gemini-flash-lite-latest';

function diaLisboa() {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const v = (t) => p.find(x => x.type === t).value;
  return `${v('year')}-${v('month')}-${v('day')}`;
}

exports.perguntar = onRequest({ region: 'europe-west1', maxInstances: 5, timeoutSeconds: 150, memory: '256MiB' }, async (req, res) => {
  const perfil = await prepararPedido(req, res);
  if (!perfil) return;

  // modo «formal»: ✍️ Tornar formal (📝 Notas); senão, o chat da Legislação
  const formal = !!(req.body && req.body.modo === 'formal');
  const p = formal ? IA.verificarFormal(req.body) : IA.verificarPedido(req.body);
  if (p.erro) { responder(res, 400, { ok: false, erro: p.erro }); return; }

  const { chave, geral } = await lerChave('iaChave');
  if (!chave) { responder(res, 200, { ok: false, erro: 'semchave' }); return; }
  if (geral.extIa === false) { responder(res, 200, { ok: false, erro: 'desligado' }); return; }
  // Só as contas escolhidas pelo administrador (campo «chat»), salvo se estiver ligado para todos
  // ✍️ Tornar formal tem acesso próprio (campo «formal» / «formalTodos»)
  if (formal ? (geral.formalTodos !== true && perfil.formal !== true && perfil.admin !== true)
             : (geral.chatTodos !== true && perfil.chat !== true && perfil.admin !== true)) { responder(res, 200, { ok: false, erro: 'semacesso' }); return; }

  // Limites do dia
  const dia = diaLisboa();
  const refTotal = db.doc(`usoIATotal/${dia}`);
  const refPessoa = db.doc(`usoIA/${dia}_${perfil.uid}`);
  const [tot, pes] = await Promise.all([refTotal.get(), refPessoa.get()]);
  const limTotal = typeof geral.iaLimiteTotal === 'number' && geral.iaLimiteTotal > 0 ? geral.iaLimiteTotal : IA_LIMITE_TOTAL_PADRAO;
  if ((Number(tot.exists && tot.data().perguntas) || 0) >= limTotal) { responder(res, 200, { ok: false, erro: 'limite' }); return; }
  const lim = typeof perfil.limiteIa === 'number' ? perfil.limiteIa
    : (typeof geral.iaLimitePadrao === 'number' ? geral.iaLimitePadrao : IA_LIMITE_PESSOA_PADRAO);
  if (lim > 0 && (Number(pes.exists && pes.data().perguntas) || 0) >= lim) { responder(res, 200, { ok: false, erro: 'limitepessoal' }); return; }

  // Pedido ao Gemini (se o modelo escolhido não existir, tenta o padrão). Pede pouco «pensamento» ao modelo,
  // para a resposta não demorar; se o modelo não aceitar essa opção, repete sem ela.
  // Se o principal estiver sem limite (429) ou sobrecarregado (503), a mesma pergunta vai para o modelo de reserva.
  const limpo = (m) => String(m || '').replace(/[^\w.-]/g, '');
  const principal = limpo(geral.iaModelo || IA_MODELO_PADRAO) || IA_MODELO_PADRAO;
  const reserva = geral.iaReserva === false ? '' : (limpo(geral.iaReserva) || IA_RESERVA_PADRAO);
  const inicio = Date.now();
  let r, j, usado = '', foiReserva = false;
  const chamar = async (m) => {
    let pensar = true;
    for (;;) {
      const resta = 140000 - (Date.now() - inicio);
      if (resta < 15000) { const e = new Error('tempo'); e.name = 'AbortError'; throw e; }
      const ctrl = new AbortController();
      const tm = setTimeout(() => ctrl.abort(), Math.min(120000, resta));
      try {
        r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave }, body: JSON.stringify(formal ? IA.montarFormal(p, { pensarPouco: pensar }) : IA.montarPedido(p, { pensarPouco: pensar })), signal: ctrl.signal
        });
      } finally { clearTimeout(tm); }
      j = await r.json().catch(() => ({}));
      usado = m;
      if (r.status === 400 && pensar && /think/i.test(String((j && j.error && j.error.message) || ''))) { pensar = false; continue; }
      return;
    }
  };
  // Sobrecarga momentânea da Google (503): espera uns segundos e tenta outra vez o mesmo modelo (uma vez)
  const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const outraVez503 = async (m) => { if (r.status === 503 && 140000 - (Date.now() - inicio) > 30000) { await espera(ESPERA_503); await chamar(m); } };
  try {
    await chamar(principal);
    if (r.status === 404 && principal !== IA_MODELO_PADRAO) await chamar(IA_MODELO_PADRAO);
    await outraVez503(usado);
    if ((r.status === 429 || r.status === 503) && reserva && reserva !== usado) {
      const antes = r.status, jAntes = j;
      await chamar(reserva);
      await outraVez503(reserva);
      if (r.ok) foiReserva = true;
      else if (r.status === 404) { r = { status: antes, ok: false }; j = jAntes; }   // reserva com nome errado: conta o erro do principal
    }
  } catch (e) { responder(res, 200, { ok: false, erro: e && e.name === 'AbortError' ? 'tempo' : 'servico' }); return; }
  if (!r.ok) {
    const ge = (j && j.error) || {};
    responder(res, 200, {
      ok: false,
      erro: r.status === 429 ? 'ocupado' : r.status === 503 ? 'sobrecarregado' : (r.status === 400 && /API key|API_KEY/i.test(ge.message || '')) || r.status === 403 ? 'chave' : 'servico',
      detalhe: `${r.status} ${ge.status || ''} ${ge.message || ''}`.replace(/\s+/g, ' ').trim().slice(0, 300)
    });
    return;
  }
  const resposta = formal ? IA.lerFormal(j) : IA.lerResposta(j);
  if (!resposta) { responder(res, 200, { ok: false, erro: 'vazia' }); return; }

  // Contar a pergunta (só números)
  const agora = admin.firestore.FieldValue.serverTimestamp();
  const inc = admin.firestore.FieldValue.increment(1);
  try {
    await Promise.all([
      refTotal.set(Object.assign({ perguntas: inc, atualizado: agora }, foiReserva ? { reserva: inc } : {}), { merge: true }),
      refPessoa.set(Object.assign({ uid: perfil.uid, utilizador: String(perfil.nome || perfil.utilizador || '').slice(0, 100), dia, perguntas: inc, atualizado: agora }, foiReserva ? { reserva: inc } : {}), { merge: true })
    ]);
  } catch (e) { console.error('Contador do chat', e); }

  responder(res, 200, { ok: true, resposta, modelo: usado, reserva: foiReserva });
});
