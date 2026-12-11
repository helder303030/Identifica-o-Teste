// Painel → Contas: editar nome e utilizador (v327). Firebase simulado, dados inventados.
// Muda o utilizador (o antigo fica desligado), volta ao antigo, recusa um utilizador já usado e
// confirma quem vê o botão nas contas de administrador. Tem de acabar em «EDITAR CONTAS: sem erros».
const { chromium, devices } = require('playwright');
const path = require('path');
const sessao = require('./sessao.js');
(async () => {
  const b = await chromium.launch(); const falhas = [];
  const ver = (c, m) => { if (!c) falhas.push(m); console.log((c ? 'OK    ' : 'FALHA ') + m); };
  const p = await (await b.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' })).newPage();
  p.on('pageerror', e => falhas.push('pageerror: ' + e.message));
  await sessao(p);
  await p.addInitScript(() => { localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); localStorage.setItem('sip_aspeto', 'novo'); });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
  const D = 'contas.sip-registos.app';
  await p.evaluate(async (D) => {
    await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); fecharAvisoCentral();
    window.__docs = {
      'config/geral': { adminUid: 'dono', ligada: true },
      'utilizadores/dono': { nome: 'Dono Inventado', utilizador: 'dono', admin: true, ativo: true, dispositivo: 'x' },
      'utilizadores/adm2': { nome: 'Admin Inventado', utilizador: 'adm2', admin: true, ativo: true, dispositivo: 'y' },
      'utilizadores/ana': { nome: 'Ana Inventada', utilizador: 'ana.teste', admin: false, ativo: true, dispositivo: null, geracao: 0 },
      'utilizadores/rui': { nome: 'Rui Fictício', utilizador: 'rui.teste', admin: false, ativo: true, dispositivo: null },
      'nomes/ana.teste': { email: 'ana.teste@' + D },
      'nomes/rui.teste': { email: 'rui.teste@' + D }
    };
    const copia = v => JSON.parse(JSON.stringify(v));
    const snap = k => ({ id: k.split('/')[1], exists: k in __docs, data: () => copia(__docs[k]) });
    const lista = (nome, f) => { const docs = Object.keys(__docs).filter(k => k.startsWith(nome + '/')).map(snap).filter(f || (() => true)); return { docs, empty: !docs.length, forEach: cb => docs.forEach(cb) }; };
    const col = nome => ({ get: async () => lista(nome), where: (campo, op, v) => ({ get: async () => lista(nome, d => d.data()[campo] === v) }) });
    fbDb = { doc: k => ({ k, get: async () => snap(k), update: async v => { __docs[k] = { ...__docs[k], ...copia(v) }; } }), collection: col,
      batch: () => { const ops = []; return { set: (d, v) => ops.push(() => { __docs[d.k] = copia(v); }), update: (d, v) => ops.push(() => { __docs[d.k] = { ...(__docs[d.k] || {}), ...copia(v) }; }), delete: d => ops.push(() => { delete __docs[d.k]; }), commit: async () => ops.forEach(f => f()) }; } };
    acessoAtual = { ...(acessoAtual || {}), uid: 'dono', admin: true, nome: 'Dono Inventado' };
    el('modalAdmin').classList.add('open'); await renderAdminContas();
  }, D);
  const docs = () => p.evaluate(() => __docs);
  const botoesEditar = () => p.evaluate(() => [...document.querySelectorAll('#adminCorpo .admin-conta')].filter(c => /Editar nome/.test(c.textContent)).map(c => c.querySelector('.admin-nome').textContent));
  ver((await botoesEditar()).length === 4, 'o dono vê «Editar» em todas as contas (incluindo a sua)');
  // Editar a Ana: nome e utilizador
  const editar = async (id, nome, u) => { await p.evaluate(id => { editarContaId = id; return renderAdminContas(); }, id); await p.fill('#ecNome', nome); await p.fill('#ecUtilizador', u); await p.click('#btnGuardarConta'); await p.waitForTimeout(300); };
  await p.evaluate(() => { editarContaId = 'ana'; return renderAdminContas(); });
  await p.screenshot({ path: path.join(sessao.SAIDA, 'v327_editar_conta.png') });
  await editar('ana', 'Ana Nova Inventada', 'ana.nova');
  let d = await docs();
  ver(d['utilizadores/ana'].nome === 'Ana Nova Inventada' && d['utilizadores/ana'].utilizador === 'ana.nova', 'nome e utilizador guardados na conta');
  ver(d['nomes/ana.nova'] && d['nomes/ana.nova'].email === 'ana.teste@' + D, 'o utilizador novo entra com o mesmo endereço (mesma palavra-passe)');
  ver(d['nomes/ana.teste'] && d['nomes/ana.teste'].email === 'ana.teste+desligado@' + D, 'o utilizador antigo ficou desligado');
  // Voltar ao antigo
  await editar('ana', 'Ana Nova Inventada', 'ana.teste');
  d = await docs();
  ver(d['utilizadores/ana'].utilizador === 'ana.teste' && d['nomes/ana.teste'].email === 'ana.teste@' + D, 'voltar ao utilizador antigo volta a funcionar');
  ver(d['nomes/ana.nova'].email === 'ana.nova+desligado@' + D, 'o utilizador intermédio ficou desligado');
  // Utilizador já usado por outra conta
  await editar('ana', 'Ana Nova Inventada', 'rui.teste');
  d = await docs();
  ver(d['utilizadores/ana'].utilizador === 'ana.teste' && /Já existe uma conta/.test(await p.textContent('#ecErro')), 'recusa um utilizador já usado por outra conta');
  await p.evaluate(() => { editarContaId = null; return renderAdminContas(); });
  // Só o nome
  await editar('rui', 'Rui Mudado', 'rui.teste');
  d = await docs();
  ver(d['utilizadores/rui'].nome === 'Rui Mudado' && d['nomes/rui.teste'].email === 'rui.teste@' + D, 'mudar só o nome não mexe no utilizador');
  // Administrador sem ⭐: não vê «Editar» noutras contas de administrador
  await p.evaluate(() => { acessoAtual = { ...acessoAtual, uid: 'adm2', promotor: false }; editarContaId = null; return renderAdminContas(); });
  const vistos = await botoesEditar();
  ver(!vistos.some(n => /Dono/.test(n)) && vistos.some(n => /Admin/.test(n)) && vistos.length === 3, 'administrador sem ⭐: edita contas normais e a sua, não a do dono');
  await b.close();
  console.log(falhas.length ? 'FALHAS:\n' + falhas.join('\n') : 'EDITAR CONTAS: sem erros');
})();
