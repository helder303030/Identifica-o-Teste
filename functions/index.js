/**
 * Intermediário do NIF.pt.
 * O site nif.pt não deixa o navegador consultá-lo diretamente (bloqueio CORS),
 * por isso a app pede aqui e esta função consulta o NIF.pt no servidor.
 * - Só responde a contas ativas da app (verifica o início de sessão).
 * - A chave do NIF.pt fica no servidor (config/geral.nifptChave), nunca vai para os telemóveis.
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

exports.nifpt = onRequest({ region: 'europe-west1', maxInstances: 2, timeoutSeconds: 30, memory: '256MiB' }, async (req, res) => {
  const origem = req.get('origin') || '';
  if (ORIGENS.test(origem)) {
    res.set('Access-Control-Allow-Origin', origem);
    res.set('Vary', 'Origin');
    res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.set('Access-Control-Allow-Methods', 'POST');
    res.set('Access-Control-Max-Age', '3600');
  }
  if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
  if (req.method !== 'POST') { responder(res, 405, { erro: 'metodo' }); return; }

  // 1) Só contas ativas da app
  const m = String(req.get('authorization') || '').match(/^Bearer (.+)$/);
  if (!m) { responder(res, 401, { erro: 'sessao' }); return; }
  let uid;
  try { uid = (await admin.auth().verifyIdToken(m[1])).uid; }
  catch (_) { responder(res, 401, { erro: 'sessao' }); return; }
  const perfil = await db.doc(`utilizadores/${uid}`).get();
  if (!perfil.exists || perfil.data().ativo !== true) { responder(res, 403, { erro: 'conta' }); return; }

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
  const cfg = await db.doc('config/geral').get();
  const chave = cfg.exists ? String(cfg.data().nifptChave || '') : '';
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
