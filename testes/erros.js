const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch();
 for (const novo of [false, true]) {
 const p = await (await b.newContext({ ...devices['Pixel 5'], viewport:{width:393,height:820}, serviceWorkers:'block' })).newPage();
 const erros=[]; p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push('console: ' + m.text().slice(0,150)); });
 await require('./sessao.js')(p);
 await p.addInitScript((novo) => { localStorage.setItem('sip_aviso_uso_ok','1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); if (novo) localStorage.setItem('sip_aspeto','novo'); }, novo);
 await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
 await p.evaluate(async () => { await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m=>m.classList.remove('open')); fecharAvisoCentral();
   const now = Date.now(), d = '2026-12-01';
   registos.unshift({ id: now-9000, tipoInterveniente:'pessoa', nome: 'ANA EXEMPLO', tituloOcorrencia: 'Violência Doméstica', dataISO: d, dataPT: '01/12/2026', qualidade: 'Vítima', grupoOcorrenciaId: 'g1', dataOcorrencia: d, horaOcorrencia: '08:00' });
   registos.unshift({ id: now-8000, tipoInterveniente:'pessoa', nome: 'RUI EXEMPLO', tituloOcorrencia: 'Violência Doméstica', dataISO: d, dataPT: '01/12/2026', qualidade: 'Suspeito', grupoOcorrenciaId: 'g1', dataOcorrencia: d, horaOcorrencia: '08:00' });
   registos.unshift({ id: now-7000, tipoInterveniente:'veiculo', matricula: 'AA-00-BB', tituloOcorrencia: 'Furto', dataISO: d, dataPT: '01/12/2026' });
   persistirRegistos(); });
 for (const aba of ORDEM_ABAS_LISTA = ['inicio','registo','profissionais','fichas','notas','historico','ferramentas','tatica','transito','definicoes','arquivo']) {
   await p.evaluate((a) => { try { abrirAba(a); } catch (e) { console.error('abrirAba ' + a + ': ' + e.message); } }, aba); await p.waitForTimeout(500); }
 await p.evaluate(() => { abrirVerOcorrencia('g1'); fecharVerOco(); abrirSheetMaisGrupo('g1'); fecharSheetMaisAcoes(); abrirAjuda(); fecharAjuda(); });
 console.log(novo ? 'NOVO' : 'CLASSICO', erros.length ? erros : 'sem erros'); await p.context().close(); }
 await b.close(); })();
