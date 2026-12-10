// Área Tática (os dois aspetos): menu Mais, atalho do Início, bússola, lanterna, relógio/cronómetro e soletrador.
// Uso: node testes/tatica.js   → tem de acabar em "TATICA: sem erros"
const { chromium, devices } = require('playwright');
const path = require('path');
const SAIDA = path.join(__dirname, 'saida');
(async () => {
  const b = await chromium.launch();
  const falhas = [];
  for (const novo of [false, true]) {
    const nome = novo ? 'NOVO' : 'CLASSICO';
    const ctx = await b.newContext({ ...devices['Pixel 5'], viewport: { width: 393, height: 820 }, serviceWorkers: 'block', geolocation: { latitude: 38.7075, longitude: -9.1364, accuracy: 12 }, permissions: ['geolocation'] });
    const p = await ctx.newPage();
    const erros = []; p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push('console: ' + m.text().slice(0, 150)); });
    await require('./sessao.js')(p);
    await p.addInitScript((novo) => { localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.3' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); if (novo) localStorage.setItem('sip_aspeto', 'novo'); }, novo);
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
    await p.evaluate(async () => { await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); fecharAvisoCentral(); });
    const ok = (cond, txt) => { if (!cond) falhas.push(`${nome}: ${txt}`); };

    // Entrada pelo menu Mais
    await p.evaluate(() => abrirMenuMais()); await p.waitForTimeout(200);
    await p.click('#menuMaisTat'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => abaAtual() === 'tatica'), 'menu Mais não abriu a Área Tática');
    ok(await p.locator('#tatGrid .tat-card').count() === 5, 'não há 5 ferramentas');
    await p.screenshot({ path: path.join(SAIDA, `tatica_${nome.toLowerCase()}_pagina.png`) });

    // Atalho no Início (só no aspeto Novo)
    if (novo) {
      await p.evaluate(() => abrirAba('inicio')); await p.waitForTimeout(400);
      ok(await p.locator('#inicioCorpo .ini-tat').count() === 1, 'falta o atalho no Início');
      await p.click('#inicioCorpo .ini-tat'); await p.waitForTimeout(300);
      ok(await p.evaluate(() => abaAtual() === 'tatica'), 'atalho do Início não abriu a Área Tática');
    }

    // Bússola (sensor simulado: alpha 315 → rumo 045° NE)
    await p.evaluate(() => abrirFerrTatica('bussola')); await p.waitForTimeout(200);
    await p.evaluate(() => { const ev = new Event('deviceorientationabsolute'); Object.assign(ev, { alpha: 315, beta: 0, gamma: 0, absolute: true }); window.dispatchEvent(ev);
      const ev2 = new Event('deviceorientation'); Object.assign(ev2, { alpha: 315, absolute: true }); window.dispatchEvent(ev2); });
    await p.waitForTimeout(150);
    const bus = await p.evaluate(() => [document.getElementById('busGraus').textContent, document.getElementById('busCard').textContent, document.getElementById('busMils').textContent]);
    ok(bus[0] === '045°' && bus[1] === 'NE' && bus[2].startsWith('0800'), 'bússola mostra ' + bus.join(' / '));
    await p.evaluate(() => busFixarRumo());
    ok(/No rumo/.test(await p.evaluate(() => document.getElementById('busRumoTxt').textContent)), 'rumo fixado não diz "No rumo"');
    await p.screenshot({ path: path.join(SAIDA, `tatica_${nome.toLowerCase()}_bussola.png`) });
    // O botão "voltar" do telemóvel fecha a ferramenta
    await p.evaluate(() => navRecuar()); await p.waitForTimeout(150);
    ok(await p.evaluate(() => !document.getElementById('modalTatica').classList.contains('open') && abaAtual() === 'tatica'), 'voltar não fechou a ferramenta');

    // Lanterna (sem câmara no teste → ecrã branco)
    await p.evaluate(() => abrirFerrTatica('lanterna')); await p.waitForTimeout(150);
    await p.evaluate(() => lanAlternar()); await p.waitForTimeout(600);
    ok(await p.evaluate(() => document.getElementById('lanEcra').classList.contains('on')), 'lanterna não acendeu o ecrã');
    await p.evaluate(() => lanApagarTudo());
    await p.evaluate(() => lanSos()); await p.waitForTimeout(400);
    ok(await p.evaluate(() => !!lanSosTimer), 'SOS não arrancou');
    await p.evaluate(() => fecharFerrTatica());
    ok(await p.evaluate(() => !lanSosTimer), 'SOS continuou depois de fechar');


    // Coordenadas e socorro (GPS simulado em Lisboa; valores de referência calculados com pyproj, mgrs e openlocationcode)
    await p.evaluate(() => abrirFerrTatica('coordenadas')); await p.waitForTimeout(1200);
    const fm = await p.evaluate(() => tatFmts.map(f => f.valor));
    ok(fm.length === 9, 'coordenadas: ' + fm.length + ' formatos');
    ok(fm[0] === '38.70750, -9.13640', 'decimal: ' + fm[0]);
    ok(fm[1] === `38°42'27.0"N 9°08'11.0"W`, 'GMS: ' + fm[1]);
    ok(fm[2] === `N 38°42.450' W 009°08.184'`, 'GMD: ' + fm[2]);
    ok(fm[3] === '29S 488140 4284327', 'UTM: ' + fm[3]);
    ok(fm[4] === '29S MC 88140 84327', 'MGRS: ' + fm[4]);
    ok(fm[5] === 'M -87269.2  P -106184.7', 'PT-TM06: ' + fm[5]);
    ok(fm[6] === 'M -87271.6  P -106183.6', 'Datum 73: ' + fm[6]);
    ok(fm[7] === 'M 112728.6  P 193814.5', 'Datum Lisboa: ' + fm[7]);
    ok(fm[8] === '8CCGPV57+2C', 'Plus Code: ' + fm[8]);
    ok(/±12 m/.test(await p.textContent('#coStatus')), 'precisão não aparece');
    const sms = await p.evaluate(() => coMensagemSms());
    ok(sms.length <= 160 && /^[\x20-\x7e]+$/.test(sms) && sms.includes('29SMC8814084327') && sms.includes('maps.google.com/?q=38.707500,-9.136400'), 'SMS: ' + sms.length + ' caracteres: ' + sms);
    // Converter coordenadas escritas: mesmas coordenadas escritas de várias formas dão o mesmo ponto
    const formas = ['38.7075 -9.1364', '38,7075 -9,1364', `38°42'27"N 9°08'11"W`, `N 38°42.450' W 009°08.184'`, '29S 488140 4284327', '29S MC 88140 84327', '8CCGPV57+2C'];
    for (const f of formas) {
      await p.fill('#coEntrada', f); await p.press('#coEntrada', 'Enter'); await p.waitForTimeout(80);
      const q = await p.evaluate(() => { const r = coPosicaoConv(); return r && [r.lat, r.lon]; });
      ok(q && Math.abs(q[0] - 38.7075) < 0.0002 && Math.abs(q[1] + 9.1364) < 0.0002, `converter «${f}»: ${q}`);
    }
    await p.fill('#coEntrada', 'M -87271.6 P -106183.6'); await p.press('#coEntrada', 'Enter'); await p.waitForTimeout(80);
    await p.evaluate(() => coSistemaMP('datum73'));
    ok(await p.evaluate(() => { const r = coPosicaoConv(); return Math.abs(r.lat - 38.7075) < 0.0001 && Math.abs(r.lon + 9.1364) < 0.0001; }), 'M e P em Datum 73 não deu Lisboa');
    await p.evaluate(() => coSistemaMP('pttm06'));
    ok(await p.evaluate(() => Math.abs(coPosicaoConv().lat - 38.7075) < 0.001), 'M e P em PT-TM06 (3 m de diferença) deveria ficar perto');
    // Rumo e distância a partir da posição simulada (Lisboa), para um ponto 1,67 km a norte
    await p.fill('#coEntrada', '38.7225 -9.1364'); await p.press('#coEntrada', 'Enter'); await p.waitForTimeout(80);
    const dr = await p.textContent('#coConv');
    ok(/A 1,67 km · rumo 000°/.test(dr), 'rumo e distância: ' + dr.slice(0, 160));
    await p.evaluate(() => coFixarRumoConv()); await p.waitForTimeout(250);
    ok(await p.evaluate(() => tatAberta === 'bussola' && busRumo === 0), 'não fixou o rumo na bússola');
    await p.evaluate(() => fecharFerrTatica()); await p.waitForTimeout(200);
    ok(await p.evaluate(() => tatAberta === 'coordenadas' && !!tatConv && !!tatConv.lat), 'depois da bússola não voltou às coordenadas com a conversão');
    await p.fill('#coEntrada', 'isto não é uma coordenada'); await p.press('#coEntrada', 'Enter'); await p.waitForTimeout(80);
    ok(/Não reconheci/.test(await p.textContent('#coConv')), 'erro de formato não aparece');
    await p.screenshot({ path: path.join(SAIDA, `tatica_${nome.toLowerCase()}_converter.png`) });
    await p.fill('#coEntrada', '29S MC 88140 84327'); await p.press('#coEntrada', 'Enter'); await p.waitForTimeout(80);
    await p.evaluate(() => { document.getElementById('coConverter').scrollIntoView(); }); await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(SAIDA, `tatica_${nome.toLowerCase()}_converter_ok.png`) });
    await p.evaluate(() => { tatConv = null; });
    // GPS sem sinal: mostra o tempo e as dicas (modo de voo, interior)
    await p.evaluate(() => { tatPos = null; coInicio = Date.now() - 20000; coErro = 2; coStatusSemPosicao(); });
    const sem = await p.textContent('#coStatus');
    ok(/modo de voo/i.test(sem) && /há 20 s/.test(sem) && /Dentro de casa/.test(sem), 'diagnóstico sem GPS: ' + sem.slice(0, 120));

    // Destinatário: sem ninguém, depois contacto de emergência, depois lista telefónica (simulada)
    ok(await p.evaluate(() => !tatDestinoAtual()), 'havia destinatário sem ser escolhido');
    await p.evaluate(() => { tatEditDest = true; coDesenharDest(); });
    await p.fill('#coNome', 'Central'); await p.fill('#coTel', '910 000 000');
    await p.evaluate(() => coUsarEscrito(true));
    ok(await p.evaluate(() => tatDestinoAtual().tel === '910000000' && cfg.contactoEmergencia.nome === 'Central'), 'contacto de emergência não ficou guardado');
    ok(await p.evaluate(() => coUrlSms(tatDestinoAtual()).startsWith('sms:910000000?body=SOCORRO')), 'ligação sms: ' + await p.evaluate(() => coUrlSms(tatDestinoAtual()).slice(0, 40)));
    await p.evaluate(() => { navigator.contacts = { select: async () => [{ name: ['Maria Exemplo'], tel: ['+351 931 111 222'] }] }; });
    await p.evaluate(() => coEscolherLista()); await p.waitForTimeout(150);
    ok(await p.evaluate(() => tatDestinoAtual().tel === '+351931111222' && tatDestinoAtual().nome === 'Maria Exemplo'), 'lista telefónica não preencheu o destinatário');
    await p.evaluate(() => { delete navigator.contacts; coUsarEmerg(); });
    ok(await p.evaluate(() => tatDestinoAtual().tel === '910000000'), 'voltar ao contacto de emergência');
    ok(await p.locator('#coSocorro a[href="tel:112"]').count() === 1, 'falta o botão Ligar 112');
    // «Ditar» abre o soletrador com o texto e, ao fechar, volta às coordenadas
    await p.evaluate(() => coDitar(4)); await p.waitForTimeout(200);
    ok(await p.evaluate(() => tatAberta === 'soletrador' && document.getElementById('solTexto').value === '29S MC 88140 84327'), 'ditar não abriu o soletrador com o texto');
    await p.evaluate(() => fecharFerrTatica()); await p.waitForTimeout(200);
    ok(await p.evaluate(() => tatAberta === 'coordenadas'), 'depois de ditar não voltou às coordenadas');
    // SOS com som a partir das coordenadas
    await p.evaluate(() => coSosLuzSom()); await p.waitForTimeout(500);
    ok(await p.evaluate(() => tatAberta === 'lanterna' && !!lanSosTimer && !!lanOsc), 'SOS luz e som não arrancou');
    await p.screenshot({ path: path.join(SAIDA, `tatica_${nome.toLowerCase()}_sos.png`) });
    await p.evaluate(() => fecharFerrTatica(true)); await p.waitForTimeout(100);
    ok(await p.evaluate(() => !lanSosTimer && !lanOsc), 'SOS não parou ao fechar');
    await p.evaluate(() => { abrirFerrTatica('coordenadas'); }); await p.waitForTimeout(800);
    await p.screenshot({ path: path.join(SAIDA, `tatica_${nome.toLowerCase()}_coordenadas.png`), fullPage: false });
    await p.evaluate(() => { tatEditDest = true; coDesenharDest(); document.getElementById('coSocorro').scrollIntoView(); }); await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(SAIDA, `tatica_${nome.toLowerCase()}_socorro.png`) });
    await p.evaluate(() => { fecharFerrTatica(true); tatEditDest = false; });

    // Definições: o cartão do contacto de emergência só existe no aspeto Novo (o Clássico fica igual à v215)
    await p.evaluate(() => abrirAba('definicoes')); await p.waitForTimeout(400);
    const visivel = await p.evaluate(() => { const e = document.getElementById('boxCfgEmerg'); return !!e && getComputedStyle(e).display !== 'none'; });
    ok(visivel === novo, `cartão do contacto de emergência nas Definições: ${visivel}`);
    if (novo) {
      ok(await p.evaluate(() => document.getElementById('cfgEmgTel').value === '910000000'), 'Definições não mostram o contacto guardado');
      await p.evaluate(() => { document.getElementById('cfgEmgNome').value = 'Família'; document.getElementById('cfgEmgTel').value = '96 222 33 44'; gravarSecCfg('boxCfgEmerg', 'ok'); });
      ok(await p.evaluate(() => cfg.contactoEmergencia.tel === '962223344' && cfg.contactoEmergencia.nome === 'Família'), 'Definições não gravaram o contacto');
    }

    // Relógio, cronómetro e contagem decrescente
    await p.evaluate(() => abrirFerrTatica('relogio')); await p.waitForTimeout(200);
    ok(/^\d\d:\d\d:\d\d$/.test(await p.textContent('#relHora')), 'relógio sem hora');
    ok(/^\d{6}Z[A-Z]{3}\d\d$/.test(await p.textContent('#relDtg')), 'DTG mal formado');
    await p.evaluate(() => croAlternar()); await p.waitForTimeout(1100);
    await p.evaluate(() => croVolta());
    ok(await p.locator('#croVoltas > div').count() === 1, 'volta não registada');
    ok(/^00:01,\d$/.test(await p.textContent('#croTempo')), 'cronómetro mostra ' + await p.textContent('#croTempo'));
    await p.evaluate(() => { conSomar(60); conSomar(30); }); await p.waitForTimeout(150);
    ok((await p.textContent('#conTempo')) === '01:30', 'contagem mostra ' + await p.textContent('#conTempo'));
    await p.evaluate(() => { conRepor(); conSomar(1); conAlternar(); }); await p.waitForTimeout(1400);
    ok(await p.evaluate(() => tatCont.tocou && document.getElementById('conTempo').classList.contains('fim')), 'contagem não terminou');
    await p.screenshot({ path: path.join(SAIDA, `tatica_${nome.toLowerCase()}_relogio.png`) });
    await p.evaluate(() => { croRepor(); conRepor(); fecharFerrTatica(); });

    // Soletrador nos dois alfabetos
    await p.evaluate(() => abrirFerrTatica('soletrador')); await p.waitForTimeout(150);
    await p.fill('#solTexto', 'aç-9 /é');
    const sol = (await p.evaluate(() => solTextoSoletrado()));
    ok(sol === 'Alfa – Charlie – Dash – Nine – (Break) – Slash – Echo', 'soletrador internacional: ' + sol);
    await p.evaluate(() => { solEscolher('pt'); solAlternarTabela(); }); await p.waitForTimeout(150);
    const solPt = (await p.evaluate(() => solTextoSoletrado()));
    ok(solPt === 'Aveiro – Coimbra – Hífen – Nove – (Espaço) – Barra – Évora', 'soletrador português: ' + solPt);
    ok(await p.locator('#solTabela .tat-tabela > div').count() === 36, 'tabela do alfabeto incompleta');
    await p.screenshot({ path: path.join(SAIDA, `tatica_${nome.toLowerCase()}_soletrador.png`) });
    // Gravações (inglês e português): cada letra, número e sinal tem o seu ficheiro e a app toca a sequência certa
    await p.evaluate(() => solEscolher('int'));
    await p.fill('#solTexto', 'Ax9 -/');
    const fich = await p.evaluate(() => solItens(document.getElementById('solTexto').value).map(solFicheiroGrav));
    ok(JSON.stringify(fich) === JSON.stringify(['a', 'x', '9', 'break', 'dash', 'slash']), 'ficheiros de áudio: ' + fich.join(','));
    const faltam = await p.evaluate(async () => { const f = [...'abcdefghijklmnopqrstuvwxyz0123456789'].concat(['dash', 'slash', 'decimal', 'comma', 'at', 'plus', 'break']); const m = []; for (const l of ['en', 'pt']) for (const n of f) { const r = await fetch(`audio/${l}/${n}.wav`); if (!r.ok) m.push(l + '/' + n); } return m; });
    ok(!faltam.length, 'faltam gravações: ' + faltam.join(','));
    await p.click('#solFalarBt'); await p.waitForTimeout(800);
    ok(await p.evaluate(() => solAtivo && solFontes.length === 6), 'a leitura em inglês não agendou as 6 gravações');
    await p.click('#solFalarBt'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => !solAtivo && solFontes.length === 0), 'segundo toque não parou a leitura');
    // Português: por defeito a voz masculina gravada
    await p.evaluate(() => { try { localStorage.removeItem('sip_tat_voz_pt'); } catch (_) {} solEscolher('pt'); });
    ok(await p.evaluate(() => document.getElementById('solVoz').value === SOL_GRAVADA && solUsaGravada()), 'português não começa com a voz gravada');
    await p.click('#solFalarBt'); await p.waitForTimeout(800);
    ok(await p.evaluate(() => solAtivo && solFontes.length === 6), 'a leitura em português não agendou as gravações');
    await p.click('#solFalarBt'); await p.waitForTimeout(150);
    // Português: a lista de vozes só mostra pt-PT e a masculina fica à frente
    await p.evaluate(() => solEscolher('pt'));
    const ordem = await p.evaluate(() => { const fake = [{ name: 'Joana', lang: 'pt-PT', localService: true, voiceURI: 'j' }, { name: 'Maria', lang: 'pt-BR', localService: true, voiceURI: 'm' }, { name: 'Microsoft Duarte', lang: 'pt-PT', localService: true, voiceURI: 'd' }];
      const orig = speechSynthesis.getVoices; speechSynthesis.getVoices = () => fake; const r = solVozesPt().map(v => v.voiceURI); speechSynthesis.getVoices = orig; return r; });
    ok(JSON.stringify(ordem) === JSON.stringify(['d', 'j']), 'ordem das vozes pt-PT: ' + ordem.join(','));
    await p.evaluate(() => { solEscolher('int'); fecharFerrTatica(); });

    if (erros.length) falhas.push(`${nome}: erros na página: ${erros.join(' | ')}`);
    console.log(nome, 'feito');
    await p.context().close();
  }
  await b.close();
  console.log(falhas.length ? 'TATICA: FALHAS\n - ' + falhas.join('\n - ') : 'TATICA: sem erros');
})();
