// Local da Ocorrência na via pública (aspeto Novo): referências, texto, GPS, morada igual, gravar e abrir. Dados inventados.
// Tem de acabar em «VIA PÚBLICA: sem erros». Uso: node testes/via-publica.js
const { chromium, devices } = require('playwright'), path = require('path'), sessao = require('./sessao.js');
(async () => {
  const falhas = [], ok = (c, m) => { if (!c) falhas.push(m); }, igual = (a, b, m) => ok(a === b, `${m}: «${a}» devia ser «${b}»`);
  const b = await chromium.launch(), ctx = await b.newContext({ ...devices['Pixel 7'], locale: 'pt-PT', serviceWorkers: 'block', geolocation: { latitude: 38.72, longitude: -9.14 }, permissions: ['geolocation'] }), p = await ctx.newPage();
  p.setDefaultTimeout(8000); p.on('pageerror', e => falhas.push('erro: ' + e.message));
  await sessao(p); let gps = { road: 'Rua Inventada', house_number: '12' };
  await p.route('**/nominatim.openstreetmap.org/**', r => r.fulfill({ json: /reverse/.test(r.request().url()) ? { address: Object.assign({ state: 'Lisboa', city: 'Lisboa', suburb: 'Arroios', postcode: '1000-001' }, gps) } : [] }));
  await p.addInitScript(() => { localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); localStorage.setItem('sip_aspeto', 'novo'); localStorage.setItem('sip_dp_ini_adiar', String(Date.now())); });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
  await p.evaluate(async () => { await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); fecharAvisoCentral(); }).catch(() => {});
  await p.evaluate(() => { let e = document.getElementById('boxLocalOcorrencia'); while (e && e !== document.body) { if (getComputedStyle(e).display === 'none') e.style.setProperty('display', 'block', 'important'); e = e.parentElement; } document.getElementById('boxLocalOcorrencia').scrollIntoView(); });
  const porta = () => p.evaluate(() => el('ocoPorta').value), fica = () => p.locator('#ocoFicaAssim span').textContent(), ver = s => p.locator(s).first().isVisible();
  const tocar = s => p.evaluate(q => document.querySelector(q).click(), s), foto = n => p.locator('#boxLocalOcorrencia').screenshot({ path: path.join(sessao.SAIDA, n) });
  await p.evaluate(async () => { await definirGeo('oco', 'Lisboa', 'Lisboa', 'Arroios'); el('ocoCP').value = '1000-001'; definirAndarFraçãoTexto('oco', '2.º Direito'); });
  await p.fill('#ocoRua', 'Rua Inventada'); await p.fill('#ocoPorta', 'N.º 12'); await p.waitForTimeout(50);
  igual(await fica(), 'Rua Inventada, N.º 12, 2.º Direito, 1000-001, Arroios, Lisboa, Lisboa', 'morada'); ok(await ver('#ocoPorta') && !await ver('#ocoVp') && !await ver('#vpRefs'), 'na morada não devia haver caixas da via pública');
  await foto('via_publica_1_morada.png');
  await tocar('#vpVia'); igual(await porta(), 'via pública, em frente ao n.º 12', 'ao passar para via pública');
  ok(!await ver('#ocoPorta') && !await ver('#ocoAndarNum') && await ver('#ocoVp') && await ver('.vp-letras'), 'caixas da via pública'); igual(await fica(), 'Rua Inventada, via pública, em frente ao n.º 12, 1000-001, Arroios, Lisboa, Lisboa', 'em frente');
  await foto('via_publica_2_frente.png');
  await tocar('.vp-letras button'); igual(await porta(), 'via pública, em frente ao n.º 12 A', 'letra');
  await tocar('[data-ref=junto]'); igual(await porta(), 'via pública, junto ao n.º 12 A', 'junto');
  await tocar('.vp-letras button:nth-child(6)'); igual(await porta(), 'via pública, junto a uma porta sem número', 's/n');
  await tocar('[data-ref=cruz]'); igual(await porta(), 'via pública', 'cruzamento sem rua'); ok(!await ver('.vp-letras') && await ver('#ocoVp'), 'letras no cruzamento');
  await p.fill('#ocoVp', 'Rua Fictícia'); igual(await porta(), 'via pública, no cruzamento com a Rua Fictícia', 'cruzamento'); await p.waitForTimeout(50); await foto('via_publica_3_cruzamento.png');
  await p.fill('#ocoVp', 'o Largo Fictício'); igual(await porta(), 'via pública, no cruzamento com o Largo Fictício', 'cruzamento com largo'); ok(await p.inputValue('#ocoVp') === 'o Largo Fictício', 'não se mexe no que se está a escrever');
  await tocar('[data-ref=outra]'); await p.fill('#ocoVp', 'junto à paragem, lado norte.'); igual(await porta(), 'via pública, junto à paragem, lado norte', 'outra');
  await tocar('[data-ref=outra]'); igual(await porta(), 'via pública', 'tirar a referência'); ok(!await ver('#ocoVp'), 'sem referência não há caixa');
  // Morada igual ao local da ocorrência
  await p.evaluate(() => escolherMesmaMorada('SIM')); ok(await p.evaluate(() => escolhaMesmaMorada !== 'SIM' && !el('morRua').value), 'a morada não pode ser igual à via pública');
  await tocar('#vpMorada'); igual(await porta(), 'N.º ', 'voltar à morada'); igual(await p.evaluate(() => obterAndarFraçãoTexto('oco')), '2.º Direito', 'o andar volta');
  await p.evaluate(() => { el('ocoPorta').value = 'N.º 12'; return escolherMesmaMorada('SIM'); }); igual(await p.inputValue('#morRua'), 'Rua Inventada', 'na morada continua a copiar');
  await tocar('#vpVia'); await p.waitForTimeout(100); ok(await p.evaluate(() => escolhaMesmaMorada === 'NAO' && !el('morRua').value && !/via/.test(el('morPorta').value)), 'ao passar a via pública, a morada igual devia limpar-se');
  // GPS
  const g = async (x, v) => { gps = x; await p.evaluate(() => new Promise((ok, mal) => { const t = mostrarToast; setTimeout(() => mal(new Error('GPS sem resposta')), 9000); mostrarToast = (m, ...r) => { t(m, ...r); if (/GPS aplicado/.test(m)) { mostrarToast = t; ok(); } }; preencherGPS('ocorrencia'); })); igual(await porta(), v, 'GPS ' + JSON.stringify(x)); ok(!await p.evaluate(() => el('ocoPorta').classList.contains('porta-falta')), 'a vermelho na via pública'); };
  await g({ road: 'Rua Inventada', house_number: '14' }, 'via pública, em frente ao n.º 14'); await g({ road: 'Rua Nova' }, 'via pública');
  await tocar('[data-ref=cruz]'); await p.fill('#ocoVp', 'Rua Fictícia'); await g({ road: 'Rua Nova', house_number: '3' }, 'via pública, no cruzamento com a Rua Fictícia');
  igual(await p.evaluate(() => portaParaPesquisa('via pública, em frente ao n.º 12 A') + '|' + portaParaPesquisa('via pública, no cruzamento com a Rua 5') + '|' + portaParaPesquisa('N.º 7')), '12 A||7', 'número para pesquisar');
  // Gravar, limpar e abrir
  const r = await p.evaluate(() => { const d = recolherDados(); return { porta: d.ocoPorta, andar: d.ocoAndar, local: d.localOcorrencia }; });
  igual(r.porta + '|' + r.andar + '|' + r.local, 'via pública, no cruzamento com a Rua Fictícia||Rua Nova, via pública, no cruzamento com a Rua Fictícia, 1000-001, Arroios, Lisboa, Lisboa', 'registo');
  const volta = await p.evaluate(() => { const out = []; for (const v of ['N.º ', 'via pública, no cruzamento com a Rua Fictícia', 'via pública, junto ao n.º 8', 'via pública, em frente a uma porta sem número', 'via pública, junto à paragem', 'via pública', 'N.º 5']) { el('ocoPorta').value = v; out.push([vpRef, el('ocoVp').value, el('boxLocalOcorrencia').classList.contains('via-publica') ? 1 : 0, el('ocoPorta').value === v].join()); } return out.join(' | '); });
  igual(volta, ',,0,true | cruz,Rua Fictícia,1,true | junto,N.º 8,1,true | frente,N.º s/n,1,true | outra,junto à paragem,1,true | ,,1,true | ,,0,true', 'abrir registos');
  ok(await p.evaluate(() => { document.documentElement.classList.remove('aspeto-novo'); el('ocoPorta').value = 'via pública, junto ao n.º 8'; const v = i => !!el(i).offsetParent; return v('ocoPorta') && !v('ocoVp') && !v('vpVia') && !v('ocoFicaAssim'); }), 'no Clássico fica só a caixa do número');
  await b.close(); console.log(falhas.length ? 'FALHAS:\n - ' + falhas.join('\n - ') : 'VIA PÚBLICA: sem erros'); process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(String(e.message).slice(0, 800)); process.exit(1); });
