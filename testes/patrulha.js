// Patrulha e rota (Área Tática): iniciar, percurso com GPS simulado, distância, pontos marcados com morada,
// pausas de 10 minutos ou mais (botão e parado no local), terminar, apagar, mapa no Início e opção nas Definições.
// Uso: node testes/patrulha.js   → tem de acabar em "PATRULHA: sem erros"
// Dados inventados; o mapa e as moradas do OpenStreetMap são simulados (sem Internet).
const { chromium, devices } = require('playwright');
const path = require('path');
const SAIDA = path.join(__dirname, 'saida');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGN4+vINAAVxArvn4GZXAAAAAElFTkSuQmCC', 'base64');
(async () => {
  const b = await chromium.launch();
  const falhas = [];
  const ok = (cond, txt) => { if (!cond) falhas.push(txt); };
  const ctx = await b.newContext({ ...devices['Pixel 5'], viewport: { width: 393, height: 820 }, serviceWorkers: 'block', geolocation: { latitude: 38.7075, longitude: -9.1364, accuracy: 8 }, permissions: ['geolocation'] });
  const p = await ctx.newPage();
  const erros = []; p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push('console: ' + m.text().slice(0, 150)); });
  await require('./sessao.js')(p);
  await p.route('https://tile.openstreetmap.org/**', r => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
  await p.route('https://nominatim.openstreetmap.org/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ address: { road: 'Rua Inventada', house_number: '12', suburb: 'Bairro Teste', city: 'Lisboa' } }) }));
  await p.addInitScript(() => { localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.3' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); localStorage.setItem('sip_aspeto', 'novo'); });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
  await p.evaluate(async () => { await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); fecharAvisoCentral(); });

  // Início sem patrulha: botão "Iniciar patrulha"
  await p.evaluate(() => abrirAba('inicio')); await p.waitForTimeout(400);
  ok(await p.locator('#iniPatrulha .ini-pat-vazia').count() === 1, 'Início sem o botão Iniciar patrulha');

  // Área Tática → Patrulha
  await p.evaluate(() => { abrirAba('tatica'); abrirFerrTatica('patrulha'); }); await p.waitForTimeout(1500);
  ok(await p.locator('#patMapa .leaflet-container, #patMapa.leaflet-container').count() === 1, 'o mapa não abriu');
  await p.click('#patBts .tat-bt.verde'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => pat && pat.estado === 'ativa'), 'patrulha não iniciou');

  // Percurso: andar ~5 x 111 m para norte
  for (let i = 1; i <= 5; i++) { await ctx.setGeolocation({ latitude: 38.7075 + i * 0.001, longitude: -9.1364, accuracy: 8 }); await p.waitForTimeout(500); }
  const d = await p.evaluate(() => patDistancia());
  ok(d > 500 && d < 600, 'distância errada: ' + Math.round(d) + ' m');
  ok(/^0,5\d km$/.test(await p.textContent('#patDist')), 'distância no ecrã: ' + await p.textContent('#patDist'));

  // Marcar ponto (tipo viatura) com nota e morada
  await p.click('#patTipos button[data-k="viatura"]');
  await p.click('.pat-marcar'); await p.waitForTimeout(1800);
  await p.fill('#patNotaIn', 'Viatura de teste AA-00-AA'); await p.click('.pat-nota-box .tat-bt.verde'); await p.waitForTimeout(300);
  const pt = await p.evaluate(() => pat.pontos[0]);
  ok(pt && pt.tipo === 'viatura' && pt.nota === 'Viatura de teste AA-00-AA', 'ponto mal gravado: ' + JSON.stringify(pt));
  ok(pt && pt.morada === 'Rua Inventada, 12, Bairro Teste, Lisboa', 'morada do ponto: ' + (pt && pt.morada));
  ok(/Rua Inventada/.test(await p.textContent('#patListaPts')), 'ponto não aparece na lista');
  ok(await p.locator('#patMapa .pat-mk').count() >= 1, 'ponto não aparece no mapa');

  // Parado no mesmo sítio há 11 minutos → pausa registada
  await p.evaluate(() => { pat.ancora.t = Date.now() - 11 * 60000; patVerParagem(Date.now()); patAtualizarUi(); }); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => patPausasReg().length === 1), 'paragem de 11 min não ficou registada');
  ok(/Efetuou 1 pausa/.test(await p.textContent('#patListaPausas')), 'lista de pausas: ' + await p.textContent('#patListaPausas'));
  // Volta a andar → a paragem fecha
  await ctx.setGeolocation({ latitude: 38.7135, longitude: -9.1364, accuracy: 8 }); await p.waitForTimeout(600);
  ok(await p.evaluate(() => pat.pausas.length === 1 && !!pat.pausas[0].fim), 'paragem não fechou ao andar');

  // Pausa curta (< 10 min) não fica registada; tempo pausado não conta
  await p.evaluate(() => patPausar()); await p.waitForTimeout(200);
  ok(await p.evaluate(() => pat.estado === 'pausada'), 'não pausou');
  await p.screenshot({ path: path.join(SAIDA, 'patrulha_pausa.png') });
  await p.evaluate(() => patRetomar()); await p.waitForTimeout(200);
  ok(await p.evaluate(() => pat.estado === 'ativa' && patPausasReg().length === 1), 'pausa curta ficou registada');
  // Pausa longa (simulada com 15 min) fica registada
  await p.evaluate(() => { patPausar(); pat.pausaIni -= 15 * 60000; pat.pausas[pat.pausas.length - 1].ini -= 15 * 60000; patRetomar(); });
  ok(await p.evaluate(() => patPausasReg().length === 2 && pat.pausadoMs >= 15 * 60000), 'pausa de 15 min não ficou registada');
  await ctx.setGeolocation({ latitude: 38.7145, longitude: -9.1364, accuracy: 8 }); await p.waitForTimeout(600);
  ok(await p.evaluate(() => pat.segs.length === 3), 'retomar não começou um troço novo: ' + await p.evaluate(() => pat.segs.length));
  await p.screenshot({ path: path.join(SAIDA, 'patrulha_ativa.png') });

  // Fechar a ferramenta: continua a gravar
  await p.evaluate(() => fecharFerrTatica()); await p.waitForTimeout(200);
  await ctx.setGeolocation({ latitude: 38.7155, longitude: -9.1364, accuracy: 8 }); await p.waitForTimeout(600);
  ok(await p.evaluate(() => patUltimoPonto()[0] === 38.7155), 'deixou de gravar com a ferramenta fechada');

  // Início: mapa da patrulha
  await p.evaluate(() => abrirAba('inicio')); await p.waitForTimeout(1500);
  ok(await p.locator('#iniPatMapa.leaflet-container').count() === 1, 'mapa não aparece no Início');
  ok(/km/.test(await p.textContent('#iniPatNums')), 'números no Início: ' + await p.textContent('#iniPatNums'));
  await p.evaluate(() => document.getElementById('iniPatrulha').scrollIntoView()); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(SAIDA, 'patrulha_inicio.png') });
  // Definições: desligar o mapa no Início
  await p.evaluate(() => { const c = document.getElementById('chkPatInicio'); c.checked = false; patAlternarInicio(c); abrirAba('inicio'); }); await p.waitForTimeout(400);
  ok(await p.locator('#iniPatrulha .ini-pat').count() === 0, 'mapa continua no Início depois de desligar');
  await p.evaluate(() => { const c = document.getElementById('chkPatInicio'); c.checked = true; patAlternarInicio(c); });

  // Terminar (com confirmação) e resumo
  await p.evaluate(() => abrirFerrTatica('patrulha')); await p.waitForTimeout(800);
  await p.click('#patBts .tat-bt.verm'); await p.waitForTimeout(200);
  await p.click('#btnConfirmarAcao'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => pat.estado === 'terminada' && patWatch === null), 'não terminou');
  ok(/Pausas \(10 min ou mais\)\s*2/.test(await p.textContent('#patResumo')), 'resumo: ' + await p.textContent('#patResumo'));
  await p.screenshot({ path: path.join(SAIDA, 'patrulha_resumo.png'), fullPage: false });
  // Guardado no telemóvel: volta igual depois de recarregar
  const antes = await p.evaluate(() => JSON.stringify(pat));
  await p.reload(); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => JSON.stringify(pat)) === antes, 'patrulha não ficou guardada depois de recarregar');

  // Apagar rota
  await p.evaluate(() => { document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); patApagar(true); });
  ok(await p.evaluate(() => pat === null && !localStorage.getItem('sip_patrulha')), 'rota não foi apagada');

  if (erros.length) falhas.push('erros na página: ' + erros.join(' | '));
  await b.close();
  console.log(falhas.length ? 'FALHAS:\n - ' + falhas.join('\n - ') : 'PATRULHA: sem erros');
  process.exit(falhas.length ? 1 : 0);
})();
