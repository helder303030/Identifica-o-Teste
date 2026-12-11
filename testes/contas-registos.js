// Registos de cada conta no mesmo telemóvel (v311). Contas e dados inventados. Vários cenários, cada um num telemóvel limpo:
// 1) registos fechados com a palavra-passe: cada conta só vê os seus e reencontra-os ao voltar; a palavra-passe de uma não abre os da outra;
// 2) registos sem proteção: a outra conta não os vê; 3) telemóvel antigo com o cofre de outra conta: «Guardar à parte» e depois o dono recupera;
// 4) «Apagar» os registos de outra conta: apaga só os dessa conta (não as outras gavetas nem os dados do telemóvel);
// 5) sem dono definido: os dados são da conta do cofre (e não de quem aceitou os termos); 6) gavetas da v309 / v310 (sip_perfis_v1).
// Tem de acabar em «REGISTOS POR CONTA: sem erros».
const { chromium, devices } = require('playwright');
const sessao = require('./sessao.js');
const falhas = [], errosPag = [];
const ver = (cond, txt) => { if (!cond) falhas.push(txt); console.log((cond ? 'OK    ' : 'FALHA ') + txt); };
async function telemovel(b, primeira) {
  const ctx = await b.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' }); const p = await ctx.newPage();
  p.on('pageerror', e => errosPag.push(e.message));
  await sessao(p);
  await p.addInitScript(q => { try { if (!localStorage.getItem('teste_quem')) localStorage.setItem('teste_quem', q); const u = localStorage.getItem('teste_quem');
    localStorage.setItem('sip_acesso_v1', JSON.stringify({ uid: 'u_' + u, utilizador: u, nome: u.toUpperCase(), admin: false, verificadoEm: Date.now(), diasOffline: 7 }));
    localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_dp_aviso', String(Date.now())); localStorage.setItem('sip_dp_ini_adiar', String(Date.now())); } catch (_) {} }, primeira);
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
  const entrar = async quem => { await p.evaluate(q => { localStorage.setItem('teste_quem', q); location.reload(); }, quem); await p.waitForTimeout(3500); await p.waitForLoadState('load'); await p.waitForTimeout(500); };
  const chaves = () => p.evaluate(() => new Promise(r => abrirIDB().then(db => { const q = db.transaction(IDB_STORE).objectStore(IDB_STORE).getAllKeys(); q.onsuccess = () => r(q.result.map(String)); })));
  // A base «está vazia» quando os registos não existem ou são uma lista vazia (a app cria-a ao abrir)
  const semRegistos = () => p.evaluate(async () => { const v = await idbLer('registos'); return v === undefined || v === null || (Array.isArray(v) && !v.length); });
  return { p, ctx, entrar, chaves, semRegistos };
}
const reg = (id, nome) => ({ id, nome, tipoRegisto: 'civil', tipoInterveniente: 'pessoa', tituloOcorrencia: 'Furto', qualidade: 'Testemunha', dataISO: '2026-12-10', dataPT: '10/12/2026', horaPT: '10:00', contactos: [] });
const nomes = p => p.evaluate(() => (registos || []).map(r => r.nome).join(','));
const gravar = (p, r) => p.evaluate(async r => { registos.unshift(r); await persistirRegistos(); }, r);

(async () => {
  const b = await chromium.launch();

  console.log('— 1) Registos fechados com a palavra-passe');
  { const { p, ctx, entrar, chaves, semRegistos } = await telemovel(b, 'ana');
    await p.evaluate(async () => { await criarCofre('AnaPasse1'); await idbGravar('relModelos', { v: 7, lista: [] }); notas = [{ id: 'n1', titulo: 'NOTA DA ANA', texto: 'inventada' }]; await gravarNotas(); });
    await gravar(p, reg(1, 'ANA EXEMPLO'));
    ver(await p.evaluate(async () => eEnvelope(await idbLer('registos'))), 'ana: registos guardados cifrados');
    await entrar('bruno');
    ver(await p.evaluate(() => !lerCofre()), 'bruno: o cofre da ana não está à vista');
    ver(!(await nomes(p)).includes('ANA'), 'bruno: não vê os registos da ana');
    let k = await chaves();
    ver(await semRegistos() && !k.includes('notas') && k.includes('perfil|ana|idb|registos') && k.includes('perfil|ana|idb|notas'), 'os dados da ana estão na gaveta dela');
    ver(k.includes('relModelos'), 'os modelos do boletim (do telemóvel) ficam no sítio');
    await p.evaluate(async () => { await criarCofre('BrunoPasse1'); });
    await gravar(p, reg(2, 'BRUNO FICTICIO'));
    await entrar('ana');
    ver(await p.evaluate(() => (lerCofre() || {}).utilizador === 'ana'), 'ana: o cofre dela voltou');
    ver(!(await p.evaluate(() => abrirCofreComPasse('BrunoPasse1'))), 'a palavra-passe do bruno não abre os registos da ana');
    ver(await p.evaluate(() => abrirCofreComPasse('AnaPasse1')), 'ana: abre com a palavra-passe dela');
    let n = await nomes(p); ver(n.includes('ANA EXEMPLO') && !n.includes('BRUNO'), 'ana: vê só os seus registos (' + n + ')');
    ver(await p.evaluate(async () => { const v = await decifrarValor(await idbLer('notas')); return Array.isArray(v) && v[0].titulo === 'NOTA DA ANA'; }), 'ana: a nota dela está lá');
    await entrar('bruno');
    ver(await p.evaluate(() => abrirCofreComPasse('BrunoPasse1')), 'bruno: abre com a palavra-passe dele');
    n = await nomes(p); ver(n.includes('BRUNO FICTICIO') && !n.includes('ANA'), 'bruno: vê só os seus registos (' + n + ')');
    await entrar('bruno');
    ver(await p.evaluate(() => (lerCofre() || {}).utilizador === 'bruno'), 'a mesma conta ao recarregar fica igual');
    await ctx.close(); }

  console.log('— 2) Registos sem proteção (a falha antiga)');
  { const { p, ctx, entrar, chaves, semRegistos } = await telemovel(b, 'ana');
    await gravar(p, reg(3, 'ANA SEM COFRE'));
    ver(await p.evaluate(async () => Array.isArray(await idbLer('registos'))), 'ana: registos guardados sem cifra');
    await entrar('bruno');
    ver(!(await nomes(p)).includes('ANA'), 'bruno: não vê os registos sem cifra da ana');
    ver(await semRegistos(), 'bruno: a base dele começa vazia');
    await entrar('ana');
    ver((await nomes(p)).includes('ANA SEM COFRE'), 'ana: reencontra os seus registos');
    await ctx.close(); }

  console.log('— 3) Telemóvel antigo: cofre da ana com o bruno como dono → «Guardar à parte»');
  { const { p, ctx, entrar, chaves, semRegistos } = await telemovel(b, 'ana');
    await p.evaluate(async () => { await criarCofre('AnaPasse1'); }); await gravar(p, reg(4, 'ANA ANTIGA'));
    await p.evaluate(() => localStorage.setItem('sip_perfil_dono', 'bruno'));
    await entrar('bruno');
    ver(await p.evaluate(() => /Registos de outra conta/.test(document.getElementById('bioConteudo').innerText) && !!document.querySelector('#bioConteudo .btn-primary[onclick^="guardarAParte"]')), 'bruno: aparece «Registos de outra conta» com «Guardar à parte»');
    await p.evaluate(() => guardarAParteOutraConta()); await p.waitForTimeout(3500); await p.waitForLoadState('load'); await p.waitForTimeout(500);
    ver(await p.evaluate(() => !lerCofre()), 'bruno: depois de guardar à parte, o cofre da ana saiu');
    let k = await chaves(); ver(k.includes('perfil|ana|idb|registos') && await semRegistos(), 'os registos da ana ficaram na gaveta dela');
    await entrar('ana');
    ver(await p.evaluate(() => abrirCofreComPasse('AnaPasse1')), 'ana: o cofre dela voltou e abre');
    ver((await nomes(p)).includes('ANA ANTIGA'), 'ana: recuperou os registos');
    await ctx.close(); }

  console.log('— 4) «Apagar os registos de outra conta»');
  { const { p, ctx, chaves, entrar } = await telemovel(b, 'ana');
    await p.evaluate(async () => { await criarCofre('AnaPasse1'); notas = [{ id: 'n2', titulo: 'NOTA' }]; await gravarNotas(); await idbGravar('relModelos', { v: 3, lista: [] }); await idbGravar('perfil|carla|idb|registos', ['da carla']); });
    await gravar(p, reg(5, 'ANA A APAGAR'));
    await p.evaluate(() => localStorage.setItem('sip_perfil_dono', 'bruno'));
    await entrar('bruno');
    await p.evaluate(() => apagarCofreEDados()); await p.waitForTimeout(800);
    const k = await chaves();
    ver(!k.includes('notas') && !(await nomes(p)).includes('ANA'), 'apagou os registos e as notas da ana');
    ver(k.includes('relModelos') && k.includes('perfil|carla|idb|registos'), 'não apagou os dados do telemóvel nem a gaveta de outra conta');
    await ctx.close(); }

  console.log('— 5) Sem dono definido: manda o cofre');
  { const { p, ctx, chaves, entrar } = await telemovel(b, 'ana');
    await p.evaluate(async () => { await criarCofre('AnaPasse1'); }); await gravar(p, reg(6, 'ANA DONA'));
    await p.evaluate(() => { localStorage.removeItem('sip_perfil_dono'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0', utilizador: 'xavier' })); });
    await entrar('bruno');
    const k = await chaves();
    ver(k.includes('perfil|ana|idb|registos') && !k.some(x => x.startsWith('perfil|xavier')), 'os dados ficaram na gaveta da dona do cofre (ana)');
    ver(!(await nomes(p)).includes('ANA'), 'bruno: não vê nada da ana');
    await ctx.close(); }

  console.log('— 6) Gavetas da v309 / v310');
  { const { p, ctx, entrar } = await telemovel(b, 'ana');
    await p.evaluate(() => { const c = JSON.parse(localStorage.getItem('sip_cfg_v10') || '{}'); c.cabecalho = { instituicao: 'PSP BRUNO ANTIGA', divEsquadra: '', agenteMat: '' };
      localStorage.setItem('sip_perfis_v1', JSON.stringify({ bruno: { sip_cfg_v10: JSON.stringify(c), sip_cor_topo: JSON.stringify({ id: 'verde', v: 70 }) } })); });
    await entrar('bruno');
    ver(await p.evaluate(() => (cfg.cabecalho || {}).instituicao === 'PSP BRUNO ANTIGA' && /verde/.test(localStorage.getItem('sip_cor_topo') || '')), 'bruno: recupera o cabeçalho e as cores guardados pela v309 / v310');
    ver(await p.evaluate(() => !localStorage.getItem('sip_perfis_v1')), 'a gaveta antiga passou para o sítio novo');
    await ctx.close(); }

  console.log('erros da página:', errosPag);
  console.log(falhas.length || errosPag.length ? 'REGISTOS POR CONTA: COM ERROS' : 'REGISTOS POR CONTA: sem erros');
  process.exitCode = falhas.length || errosPag.length ? 1 : 0;
  await b.close();
})();
