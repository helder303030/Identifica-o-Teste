// Patrulha e rota (Área Tática): iniciar, percurso com GPS simulado, distância, pontos marcados com morada,
// pausas de 10 minutos ou mais (botão e parado no local), terminar, apagar, mapa no Início e opções nas Definições;
// patrulhas anteriores (lista, pesquisa, filtros), retomar, auto / apeado, início e fim com o turno, GPX e backup.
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
  await p.addInitScript(() => { localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); localStorage.setItem('sip_aspeto', 'novo'); });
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
  // Pergunta do modo bolso ao iniciar
  ok(await p.evaluate(() => document.getElementById('modalPatBolso').classList.contains('open')), 'não perguntou pelo modo bolso');
  await p.screenshot({ path: path.join(SAIDA, 'patrulha_pergunta_bolso.png') });
  await p.click('#btnPatBolsoSim'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => patBolsoAtivo && document.getElementById('patBolso').classList.contains('on')), 'modo bolso não abriu');
  await p.screenshot({ path: path.join(SAIDA, 'patrulha_bolso.png') });
  await p.mouse.click(200, 400); await p.waitForTimeout(300);
  ok(await p.evaluate(() => patBolsoAtivo), 'um toque curto saiu do modo bolso');
  await ctx.setGeolocation({ latitude: 38.7075, longitude: -9.1364, accuracy: 8 }); await p.waitForTimeout(300);
  await p.mouse.move(200, 400); await p.mouse.down(); await p.waitForTimeout(2300); await p.mouse.up(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !patBolsoAtivo), 'carregar 2 s não saiu do modo bolso');
  await p.evaluate(() => patBolsoEntrar()); await p.evaluate(() => navRecuar()); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !patBolsoAtivo && document.getElementById('modalTatica').classList.contains('open')), 'voltar não saiu só do modo bolso');
  ok(await p.locator('#patBts .pat-bt-bolso').count() === 1, 'falta o botão Modo bolso');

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

  // Intervalo sem gravação: 5 min sem posições e ~330 m mais à frente → tracejado, troço novo, fora da distância
  const antesFalha = await p.evaluate(() => { const s = pat.segs[pat.segs.length - 1]; s[s.length - 1][2] -= 5 * 60000; return { d: patDistancia(), n: pat.segs.length }; });
  await ctx.setGeolocation({ latitude: 38.7185, longitude: -9.1364, accuracy: 8 }); await p.waitForTimeout(600);
  const depoisFalha = await p.evaluate(() => ({ d: patDistancia(), n: pat.segs.length, f: patFalhas().length }));
  ok(depoisFalha.f === 1 && depoisFalha.n === antesFalha.n + 1, 'intervalo sem gravação não registado: ' + JSON.stringify(depoisFalha));
  ok(Math.abs(depoisFalha.d - antesFalha.d) < 1, 'o salto contou para a distância');
  await p.evaluate(() => { patSaidaEm = Date.now() - 12 * 60000; patAoVoltar(Date.now()); }); await p.waitForTimeout(200);
  ok(/Esteve 12 min fora da SIP/.test(await p.textContent('#toast')), 'aviso ao voltar: ' + await p.textContent('#toast'));
  await ctx.setGeolocation({ latitude: 38.7195, longitude: -9.1364, accuracy: 8 }); await p.waitForTimeout(600);
  ok(await p.evaluate(() => patFalhas().length === 1), 'um passo normal criou outro intervalo');

  // Início: mapa da patrulha
  await p.evaluate(() => abrirAba('inicio')); await p.waitForTimeout(1500);
  ok(await p.locator('#iniPatMapa.leaflet-container').count() === 1, 'mapa não aparece no Início');
  ok(/km/.test(await p.textContent('#iniPatNums')), 'números no Início: ' + await p.textContent('#iniPatNums'));
  ok(await p.locator('#iniPatrulha .ini-pat-bolso').count() === 1, 'falta o botão Bolso no Início');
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

  await p.evaluate(async () => { document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); await desbloquearBio(); });
  await p.waitForTimeout(600);

  // Patrulhas anteriores: a terminada já está guardada; pesquisa e filtros
  await p.evaluate(() => { abrirAba('tatica'); abrirFerrTatica('patrulha'); }); await p.waitForTimeout(800);
  await p.evaluate(() => patMostrarVista('lista')); await p.waitForTimeout(600);
  ok(await p.locator('#patLista .pat-linha').count() === 1, 'lista de anteriores: ' + await p.locator('#patLista .pat-linha').count());
  await p.fill('#patQ', 'inventada'); await p.waitForTimeout(300);
  ok(await p.locator('#patLista .pat-linha').count() === 1, 'pesquisa "inventada" não encontrou');
  await p.fill('#patQ', 'rua que nao existe'); await p.waitForTimeout(300);
  ok(await p.locator('#patLista .pat-linha').count() === 0, 'pesquisa sem resultados encontrou');
  await p.fill('#patQ', ''); await p.selectOption('#patFModo', 'apeado'); await p.waitForTimeout(300);
  ok(await p.locator('#patLista .pat-linha').count() === 0, 'filtro apeado devia dar 0');
  await p.click('.pat-limpar-f'); await p.waitForTimeout(300);

  // Nova patrulha apeada com ponto "Verão Seguro" → a anterior fica guardada
  await p.evaluate(() => patMostrarVista('atual')); await p.waitForTimeout(400);
  await p.click('#patModos button:nth-child(2)');
  await p.click('#patBts .tat-bt.verde'); await p.waitForTimeout(800);
  await p.click('#modalPatBolso .btn-neutral'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => pat.estado === 'ativa' && pat.modo === 'apeado'), 'nova patrulha apeada não iniciou');
  ok(await p.locator('#patTipos button').count() === 7, 'não há 7 tipos de ponto');
  ok(/Visibilidade/.test(await p.textContent('#patTipos')) && /Verão Seguro/.test(await p.textContent('#patTipos')), 'faltam Visibilidade / Verão Seguro');
  await ctx.setGeolocation({ latitude: 38.7200, longitude: -9.1400, accuracy: 8 }); await p.waitForTimeout(500);
  await p.click('#patTipos button[data-k="verao"]'); await p.click('.pat-marcar'); await p.waitForTimeout(1500);
  await p.screenshot({ path: path.join(SAIDA, 'patrulha_apeado.png') });
  await p.evaluate(() => patTerminar(true)); await p.waitForTimeout(600);
  await p.evaluate(() => patMostrarVista('lista')); await p.waitForTimeout(600);
  ok(await p.locator('#patLista .pat-linha').count() === 2, 'devia haver 2 patrulhas anteriores');
  await p.selectOption('#patFTipo', 'verao'); await p.waitForTimeout(300);
  ok(await p.locator('#patLista .pat-linha').count() === 1, 'filtro Verão Seguro devia dar 1');
  await p.selectOption('#patFTipo', ''); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(SAIDA, 'patrulha_lista.png') });

  // Ver a primeira e retomá-la
  const primeira = await p.evaluate(() => patArq[patArq.length - 1].inicio);
  await p.evaluate((i) => patVerAnterior(i), primeira); await p.waitForTimeout(1200);
  ok(await p.locator('#patMapaVer.leaflet-container').count() === 1, 'mapa da patrulha anterior não abriu');
  await p.screenshot({ path: path.join(SAIDA, 'patrulha_ver.png') });
  ok(/sem gravação/i.test(await p.textContent('#patVista')), 'a patrulha anterior não mostra os períodos sem gravação');
  // A que horas passei aqui?
  const passou = await p.evaluate(() => patHorasAqui(patVerObj, 38.7095, -9.1364, 30).length);
  ok(passou >= 1, 'a que horas passei: não encontrou a passagem');
  ok(await p.evaluate(() => patHorasAqui(patVerObj, 38.7095, -9.1500, 30).length === 0), 'a que horas passei: encontrou passagem longe do percurso');
  await p.evaluate(() => patMapaClique('ver', { lat: 38.7095, lng: -9.1364 })); await p.waitForTimeout(300);
  ok(/Passou aqui/.test(await p.textContent('#patMapaVer .leaflet-popup-content').catch(() => '')), 'o toque no mapa não mostrou as horas');
  await p.screenshot({ path: path.join(SAIDA, 'patrulha_horas_aqui.png') });
  // Locais fixos: um no percurso (pelo toque no mapa) e outro longe
  await p.click('#patMapaVer .pat-pop-bt'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => patVista === 'locais' && !!document.getElementById('patLocNome')), 'Guardar como local fixo não abriu o formulário');
  await p.fill('#patLocNome', 'Escola Inventada'); await p.fill('#patLocNota', 'ver à entrada'); await p.click('.pat-nota-box .tat-bt.verde'); await p.waitForTimeout(400);
  await p.evaluate(() => patLocalNovo(38.80, -9.20)); await p.waitForTimeout(1500);
  await p.fill('#patLocNome', 'Largo Longe'); await p.click('.pat-nota-box .tat-bt.verde'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => patLocais.length === 2 && patLocais[0].morada === 'Rua Inventada, 12, Bairro Teste, Lisboa'), 'locais fixos: ' + await p.evaluate(() => JSON.stringify(patLocais)));
  await p.screenshot({ path: path.join(SAIDA, 'patrulha_locais.png') });
  await p.evaluate((i) => patVerAnterior(i), primeira); await p.waitForTimeout(1200);
  ok(/passou por 1 de 2/i.test(await p.textContent('#patVista')), 'resumo dos locais fixos: ' + (await p.textContent('#patVista')).match(/Locais fixos[^]{0,40}/));
  ok(await p.locator('#patMapaVer .pat-mk').filter({ hasText: '📌' }).count() >= 1, 'local fixo não aparece no mapa');
  const txt = await p.evaluate((i) => patResumoTexto(patArq.find(x => x.inicio === i)), primeira);
  ok(/Patrulha auto/.test(txt) && /Viatura/.test(txt) && /passou por 1 de 2/.test(txt) && /✅ Escola Inventada/.test(txt) && /⬜ Largo Longe/.test(txt), 'texto do resumo:\n' + txt);
  ok(await p.locator('#patVista .pat-bt-partilhar').count() === 1, 'falta o botão Partilhar resumo');
  ok(await p.evaluate(async () => (await patLocaisBackup()).length === 2), 'backup sem os locais fixos');
  // Simular percurso
  await p.click('#patBtSim'); await p.waitForTimeout(700);
  ok(await p.evaluate(() => !!patSim && patSim.i >= 0 && document.getElementById('patSimHud').style.display !== 'none'), 'a simulação não arrancou: ' + await p.evaluate(() => JSON.stringify(patSim && { i: patSim.i, rodar: patSim.rodar })));
  await p.evaluate(() => { patSimPausar(); patSimIr(500); }); await p.waitForTimeout(200);
  const meio = await p.evaluate(() => ({ st: patSim.st, t0: patSim.t0, t1: patSim.t1, n: patSim.i, hora: document.getElementById('patSimHora').textContent }));
  ok(meio.st > meio.t0 && meio.st < meio.t1 && /^\d\d:\d\d:\d\d$/.test(meio.hora), 'simulação a meio: ' + JSON.stringify(meio));
  await p.screenshot({ path: path.join(SAIDA, 'patrulha_simular.png') });
  await p.evaluate(() => patSimIr(1000)); await p.waitForTimeout(150);
  ok(await p.evaluate(() => patSim.i === patSim.pts.length - 1 && patSim.vistos.size >= 1), 'simulação não chegou ao fim com os pontos');
  await p.evaluate(() => patSimParar()); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !patSim && !patMapas.ver.sim && document.getElementById('patSimCtl').style.display === 'none'), 'terminar simulação não repôs o mapa');
  // Percurso inventado realista (10 min, um ponto a cada 5 s para norte): a meio da barra vai a meio do caminho
  const meioReal = await p.evaluate(async () => {
    const t0 = Date.now() - 3600000, seg = [];
    for (let k = 0; k <= 120; k++) seg.push([+(38.70 + k * 0.0001).toFixed(6), -9.13, t0 + k * 5000]);
    const P = { v: 2, inicio: t0, fim: t0 + 600000, estado: 'terminada', modo: 'apeado', segs: [seg], pontos: [{ id: 1, t: t0 + 300000, lat: 38.706, lon: -9.13, tipo: 'visibilidade', nota: '', morada: '' }], pausas: [], pausadoMs: 0 };
    patMostrarVista('ver', P); await new Promise(r => setTimeout(r, 900));
    patSimIniciar(); patSimPausar(); patSimIr(500);
    const r = { km: document.getElementById('patSimKm').textContent, vistos: patSim.vistos.size, total: patDistancia(P) };
    patSimIr(499); r.antes = patSim.vistos.size; patSimParar(true); return r;
  });
  ok(/^0,6\d km/.test(meioReal.km) && meioReal.vistos === 1 && meioReal.antes === 0, 'simulação realista a meio: ' + JSON.stringify(meioReal));
  await p.evaluate(() => patVerAnterior(patArq[patArq.length - 1].inicio)); await p.waitForTimeout(800);
  ok(await p.locator('#patMapaVer path[stroke-dasharray]').count() >= 1, 'falta o tracejado no mapa');
  const gpx = await p.evaluate((i) => patGpx(patArq.find(x => x.inicio === i)), primeira);
  ok(gpx.includes('<trkseg>') && gpx.includes('Viatura') && gpx.includes('Rua Inventada'), 'GPX incompleto');
  for (const [fn, ext] of [['patExportarPdf', 'pdf'], ['patExportarGpx', 'gpx']]) {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.evaluate(([f, i]) => window[f](i), [fn, primeira])]);
    ok(dl && dl.suggestedFilename().endsWith('.' + ext), 'exportar ' + ext + ' não descarregou');
  }
  const tAntes = await p.evaluate((i) => patTempoMs(patArq.find(x => x.inicio === i)), primeira);
  await p.evaluate((i) => patRetomarAnterior(i), primeira); await p.waitForTimeout(200); await p.click('#btnConfirmarAcao'); await p.waitForTimeout(600);
  ok(await p.evaluate((i) => pat.inicio === i && pat.estado === 'ativa', primeira), 'não retomou a patrulha anterior');
  ok(Math.abs(await p.evaluate(() => patTempoMs()) - tAntes) < 5000, 'o tempo fechada contou na patrulha retomada');
  await p.evaluate(() => patTerminar(true)); await p.waitForTimeout(400);
  ok(await p.evaluate(() => patArq.length === 2), 'retomar duplicou a patrulha: ' + await p.evaluate(() => patArq.length));
  ok(await p.evaluate(async () => (await patTodasParaBackup()).length === 2), 'backup sem as 2 patrulhas');

  // Início e fim automáticos com o turno (turno simulado)
  await p.evaluate(() => { cfg.patInicioTurno = true; const a = Date.now(); window.patTurnoAgora = () => ({ ini: a - 60000, fim: a + 3600000 }); patVerTurno(); });
  await p.waitForTimeout(600);
  ok(await p.evaluate(() => pat.estado === 'ativa' && pat.automatica && !!pat.turno), 'não começou com o turno');
  ok(await p.evaluate(() => document.getElementById('modalPatBolso').classList.contains('open')), 'não perguntou pelo modo bolso no início automático');
  await p.evaluate(() => document.getElementById('modalPatBolso').classList.remove('open'));
  await p.evaluate(() => patAoPosicao({ coords: { latitude: 38.7095, longitude: -9.1364, accuracy: 8 }, timestamp: Date.now() })); await p.waitForTimeout(200);
  ok(/Passou por «Escola Inventada»/.test(await p.textContent('#toast')), 'não avisou ao passar pelo local fixo: ' + await p.textContent('#toast'));
  await p.evaluate(() => patBolsoEntrar()); await p.evaluate(() => { pat.turno.fim = Date.now() - 1000; patVerTurno(); }); await p.waitForTimeout(400);
  ok(await p.evaluate(() => !patBolsoAtivo), 'modo bolso não saiu quando o turno acabou');
  ok(await p.evaluate(() => pat.estado === 'terminada'), 'não terminou no fim do turno');
  await p.evaluate(() => patVerTurno()); await p.waitForTimeout(300);
  ok(await p.evaluate(() => pat.estado === 'terminada'), 'voltou a começar no mesmo turno');
  await p.evaluate(() => { patApagar(true); patVerTurno(); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => pat === null), 'depois de apagar voltou a começar no mesmo turno');
  await p.evaluate(() => { cfg.patInicioTurno = false; });

  // Desligar a patrulha nas Definições → sai da Área Tática
  await p.evaluate(() => { fecharFerrTatica(); const c = document.getElementById('chkPatAtiva'); c.checked = false; patAlternarAtiva(c); abrirAba('tatica'); }); await p.waitForTimeout(300);
  ok(await p.locator('#tatGrid .tat-card').count() > 0 && await p.locator('#tatGrid .tat-card', { hasText: 'Patrulha e rota' }).count() === 0, 'patrulha desligada continua na Área Tática');
  await p.evaluate(() => { const c = document.getElementById('chkPatAtiva'); c.checked = true; patAlternarAtiva(c); });

  // Apagar uma patrulha anterior
  await p.evaluate(async () => { const P = patArq[0]; patApagarAnterior(P.inicio); }); await p.waitForTimeout(200); await p.click('#btnConfirmarAcao'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => patArq.length === 1), 'patrulha anterior não foi apagada');

  if (erros.length) falhas.push('erros na página: ' + erros.join(' | '));
  await b.close();
  console.log(falhas.length ? 'FALHAS:\n - ' + falhas.join('\n - ') : 'PATRULHA: sem erros');
  process.exit(falhas.length ? 1 : 0);
})();
