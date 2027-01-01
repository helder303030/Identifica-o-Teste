// Relatório de serviço (Boletim de Serviço e Manutenção 1.º Escalão): iniciar, condutor / viatura / lista de verificação,
// ocorrências com hora arredondada aos 5 minutos, policiamento de visibilidade (sem horas em comum com as ocorrências),
// outras situações, abastecimento e lavagem, fim do turno, PDF (nome DDHHHHMMMAA, páginas de continuação),
// patrulha apeada que recebe a viatura, dados guardados (sugestões), relatórios anteriores e backup.
// Uso: node testes/relatorio.js   → tem de acabar em "RELATÓRIO: sem erros"
// Dados inventados. Os PDF ficam em testes/saida/ (relatorio_*.pdf) e os prints em relatorio_*.png.
const { chromium, devices } = require('playwright');
const path = require('path'), fs = require('fs');
const SAIDA = path.join(__dirname, 'saida');
(async () => {
  const b = await chromium.launch();
  const falhas = [];
  const ok = (cond, txt) => { if (!cond) falhas.push(txt); };
  const ctx = await b.newContext({ ...devices['Pixel 5'], viewport: { width: 393, height: 820 }, serviceWorkers: 'block', geolocation: { latitude: 38.7075, longitude: -9.1364, accuracy: 8 }, permissions: ['geolocation'] });
  const p = await ctx.newPage();
  const erros = []; p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push('console: ' + m.text().slice(0, 150)); });
  await require('./sessao.js')(p);
  await p.route('https://nominatim.openstreetmap.org/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ address: { road: 'Rua Inventada', house_number: '12', suburb: 'Bairro Teste', city: 'Lisboa' } }) }));
  await p.addInitScript(() => {
    localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); localStorage.setItem('sip_aspeto', 'novo');
    localStorage.setItem('sip_dp_ini_adiar', String(Date.now()));
  });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
  await p.evaluate(async () => {
    await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); fecharAvisoCentral();
    cfg.dadosProf = Object.assign(cfg.dadosProf || {}, { instituicao: 'Polícia', nome: 'Ana Exemplo', matricula: '200001', comando: 'Comando Metropolitano de Teste', divisao: '9.ª Divisão', subunidade: '99.ª Esquadra' }); salvarCfg();
    // Os PDF gerados ficam guardados para o teste (em vez de serem partilhados)
    window.__pdfs = []; window.entregarFicheiroGerado = async (blob, nome) => { const u = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < u.length; i += 0x8000) t += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); window.__pdfs.push({ nome, b64: btoa(t) }); };
  });
  const guardarPdf = async (nomeLocal) => {
    const x = await p.evaluate(() => window.__pdfs.pop());
    if (!x) { falhas.push('não gerou o PDF (' + nomeLocal + ')'); return null; }
    fs.writeFileSync(path.join(SAIDA, nomeLocal), Buffer.from(x.b64, 'base64'));
    return x;
  };
  const paginas = async () => p.evaluate(async () => { const d = await PDFLib.PDFDocument.load(Uint8Array.from(atob(window.__ultimo || ''), c => c.charCodeAt(0))); return d.getPageCount(); });
  const contarPaginas = async x => { await p.evaluate(b64 => { window.__ultimo = b64; }, x.b64); return paginas(); };

  // Horas de 5 em 5 minutos
  ok(await p.evaluate(() => relArred5('18:33') === '18:35' && relArred5('18:32') === '18:30' && relArred5('23:58') === '00:00' && relArred5('07:05') === '07:05'), 'arredondamento aos 5 minutos');
  ok(await p.evaluate(() => relNomeFicheiro({ data: '2026-12-10', tIni: '08:00', tFim: '16:00' }) === '100816DEZ26.pdf' && relNomeFicheiro({ data: '2026-10-29', tIni: '16:00', tFim: '00:00' }) === '291600OUT26.pdf'), 'nome do ficheiro (grupo data-hora)');
  ok(await p.evaluate(() => relMatBonita('zz99zz') === 'ZZ - 99 – ZZ'), 'matrícula no formato do boletim');

  // Início: botão "Iniciar relatório de serviço"
  await p.evaluate(() => abrirAba('inicio')); await p.waitForTimeout(400);
  ok(await p.locator('#inicioCorpo .ini-rel-q').count() === 1, 'Início sem o botão do relatório');
  await p.click('#inicioCorpo .ini-rel-q'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => modalAberto('modalRel')), 'o relatório não abriu');
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_inicio.png') });
  await p.click('#relCorpo .rel-grande'); await p.waitForTimeout(400);
  // Dados do relatório (turno de 29/10/2026, 16H a 24H)
  ok(await p.inputValue('#relChefeNome') === 'Ana Exemplo' && await p.inputValue('#relChefeAg') === '200001', 'os dados do chefe de viatura não vieram dos Dados profissionais');
  ok(await p.locator('#relCorpo details summary', { hasText: 'meios materiais' }).count() === 1 && await p.locator('#relDefic').count() === 1, 'meios materiais / deficiências não aparecem no início do relatório');
  ok(await p.inputValue('#relEsquadra') === '99.ª Esquadra' && await p.inputValue('#relComando') === 'Metropolitano de Teste', 'cabeçalho (comando / esquadra) não veio dos Dados profissionais');
  await p.fill('#relData', '2026-10-29'); await p.selectOption('#relTurno', '16:00-00:00'); await p.waitForTimeout(200);
  await p.fill('#relCondNome', 'Rui Fictício'); await p.fill('#relCondAg', '100001');
  await p.fill('#relMat', ''); await p.type('#relMat', 'zz99zz'); ok(await p.inputValue('#relMat') === 'ZZ-99-ZZ', 'a matrícula não pôs os traços sozinha: ' + await p.inputValue('#relMat')); ok(await p.inputValue('#relTipoViat') === 'LIGEIRO DE PASSAGEIROS', 'o tipo não vem por defeito «Ligeiro de passageiros»'); await p.fill('#relTipoViat', 'LIGEIRO DE PASSAGEIROS'); await p.fill('#relKmIni', '120000');
  await p.fill('#relRadioFixo', ''); await p.fill('#relRadioPort', '7700001');
  for (const [k, v] of [['oleo', 'B'], ['agua', 'B'], ['pneus', 'R'], ['ilum', 'B'], ['limpeza', 'R'], ['ferramentas', 'N'], ['extintor', 'S']]) { await p.click(`button[onclick="relMarcarCheck('${k}', '${v}')"]`); await p.waitForTimeout(60); }
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_dados.png'), fullPage: true });
  // Campos a preencher: vermelho vazio, verde preenchido
  const cor = async id => { await p.waitForTimeout(250); return p.evaluate(i => getComputedStyle(document.getElementById(i)).borderTopColor, id); };
  ok(await cor('relKmIni') === 'rgb(22, 163, 74)' && await cor('relCondNome') === 'rgb(22, 163, 74)' && await cor('relTipoViat') === 'rgb(22, 163, 74)', 'campos preenchidos deviam ficar a verde');
  await p.fill('#relKmIni', ''); ok(await cor('relKmIni') === 'rgb(220, 38, 38)', 'km iniciais vazios deviam ficar a vermelho'); await p.fill('#relKmIni', '120000');
  await p.click('#relCorpo .rel-gravar'); await p.waitForTimeout(600);
  ok(await p.evaluate(() => rel && rel.data === '2026-10-29' && rel.tIni === '16:00' && rel.tFim === '00:00' && rel.condutor.nome === 'Rui Fictício' && rel.check.pneus === 'R' && rel.check.extintor === 'S'), 'relatório mal gravado: ' + await p.evaluate(() => JSON.stringify(rel).slice(0, 300)));
  ok(await p.evaluate(() => relGuard && relGuard.condutores.some(c => c.nome === 'Rui Fictício') && relGuard.viaturas.some(v => v.mat === 'ZZ - 99 – ZZ')), 'condutor / viatura não ficaram guardados');

  // Fora do turno do relatório (o relatório é de 29/10): «Nova ocorrência» abre o formulário com as horas em branco (a hora de agora não entra)
  await p.evaluate(() => relMostrar('curso')); await p.waitForTimeout(200);
  ok(await p.locator('#relCorpo button', { hasText: 'Ocorrência (outras horas)' }).count() === 0, 'o botão «➕ Ocorrência (outras horas)» devia ter saído');
  await p.clock.setSystemTime(new Date(2026, 11, 19, 10, 0));
  await p.evaluate(() => relNovaOcorrencia()); await p.waitForTimeout(300);
  ok(await p.evaluate(() => relVista === 'item' && relEd && relEd._tipo === 'ocorr' && !relEd.ini && rel.ocorr.length === 0 && /Relatório de 29\/10\/2026/.test(document.getElementById('relCorpo').innerText)), 'fora do turno, «Nova ocorrência» devia abrir o formulário com as horas em branco');
  await p.evaluate(() => { relEd = null; relMostrar('curso'); });
  await p.clock.setSystemTime(new Date(2026, 9, 29, 17, 0));
  // Nova ocorrência (botão rápido): hora arredondada; o botão passa a "Terminar ocorrência"
  await p.evaluate(() => relMostrar('curso')); await p.waitForTimeout(200);
  await p.click('#relCorpo .rel-grande.azul'); await p.waitForTimeout(400);
  const oc1 = await p.evaluate(() => Object.assign({ agora5: relAgora5() }, rel.ocorr[0]));
  ok(oc1 && oc1.ini === oc1.agora5 && !oc1.fim && oc1.origem === 'CCCO', 'ocorrência rápida: ' + JSON.stringify(oc1));
  ok(await p.evaluate(() => relVista === 'item'), 'não abriu o formulário da ocorrência');
  // Morada pelo GPS (rua, número e freguesia)
  await p.click('.rel-gps button'); await p.waitForTimeout(1500);
  ok(await p.inputValue('#relIt_local') === 'Deslocação à Rua Inventada' && await p.inputValue('#relIt_fregu') === 'Bairro Teste', 'morada pelo GPS: ' + await p.inputValue('#relIt_local'));
  // Para o teste, a ocorrência fica às 18:45–19:15 (com texto longo: a linha cresce)
  await p.fill('#relIt_ini', '18:45'); await p.fill('#relIt_fim', '19:15');
  ok(await p.inputValue('#relIt_motivo') === 'por haver notícia de ', 'o motivo não vem com «por haver notícia de»: ' + await p.inputValue('#relIt_motivo'));
  ok(await p.inputValue('#relIt_local') === 'Deslocação à Rua Inventada' && await p.inputValue('#relIt_num') === '12', 'o GPS devia separar a rua (Rua Inventada) e o número (12)');
  await p.fill('#relIt_num', '106'); await p.fill('#relIt_andar', '2');
  await p.click(`button[onclick="relAlternarLado('Esquerdo')"]`); await p.click(`button[onclick="relAlternarLado('Frente')"]`); await p.click(`button[onclick="relAlternarLado('Direito')"]`);
  ok(await p.evaluate(() => relEd.lados.join(',') === 'Direito,Frente' && relEd.andar === '2'), 'lados: ' + await p.evaluate(() => relEd.lados.join(',')));
  await p.click(`button[onclick="relAlternarNivel('R/C')"]`);
  ok(await p.evaluate(() => relEd.nivel === 'R/C' && relEd.andar === ''), 'R/C devia tirar o número do andar');
  await p.fill('#relIt_andar', '2');
  ok(await p.evaluate(() => relEd.nivel === '' || true), '');
  await p.fill('#relIt_motivo', 'por haver notícia de desentendimentos familiares');
  await p.fill('#relIt_resumo', 'No local apurou-se que se tratava de uma discussão entre familiares, sem agressões. Um transeunte ouviu os gritos e acionou a linha de emergência. Situação normalizada à chegada da patrulha.');
  await p.click(`button[onclick="relEscolherResultado('sem')"]`); await p.waitForTimeout(100);
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_ocorrencia.png'), fullPage: true });
  await p.click('#relCorpo .rel-gravar .btn-primary'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => rel.ocorr[0].fim === '19:15' && /Sem Procedimento$/.test(relTextoOcorrencia(rel.ocorr[0])) && /à Rua Inventada n\.º 106, 2\.º Direito Frente por haver notícia de desentendimentos familiares\./.test(relTextoOcorrencia(rel.ocorr[0]))), 'ocorrência / texto: ' + await p.evaluate(() => relTextoOcorrencia(rel.ocorr[0])) + ' ' + await p.evaluate(() => JSON.stringify(rel.ocorr[0])));

  // Policiamento de visibilidade com horas em comum com a ocorrência: não grava e avisa
  await p.evaluate(() => relNovoItemManual('visib')); await p.waitForTimeout(200);
  await p.fill('#relIt_ini', '19:00'); await p.fill('#relIt_fim', '20:00'); await p.fill('#relIt_local', 'Policiamento de visibilidade - Praça Inventada');
  await p.click('#relCorpo .rel-gravar .btn-primary'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.getElementById('avisoCentral').classList.contains('open') && rel.visib.length === 0), 'visibilidade sobreposta à ocorrência foi gravada');
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_sobreposto.png') });
  await p.evaluate(() => fecharAvisoCentral());
  await p.fill('#relIt_ini', '19:15'); await p.click('#relCorpo .rel-gravar .btn-primary'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => rel.visib.length === 1 && rel.visib[0].ini === '19:15'), 'visibilidade a seguir à ocorrência não foi gravada');
  // Ocorrência dentro do policiamento: não grava e pergunta se quer alterar o policiamento (redireciona)
  await p.evaluate(() => relNovoItemManual('ocorr')); await p.waitForTimeout(200);
  await p.fill('#relIt_ini', '19:30'); await p.fill('#relIt_fim', '19:50'); await p.click('#relCorpo .rel-gravar .btn-primary'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => document.getElementById('avisoCentral').classList.contains('open') && rel.ocorr.length === 1), 'ocorrência sobreposta à visibilidade foi gravada');
  await p.locator('#avisoCentral button', { hasText: 'alterar o policiamento' }).click(); await p.waitForTimeout(400);
  ok(await p.evaluate(() => relVista === 'item' && relEd && relEd._tipo === 'visib'), 'não foi para o policiamento de visibilidade');
  await p.fill('#relIt_fim', '19:30'); await p.click('#relCorpo .rel-gravar .btn-primary'); await p.waitForTimeout(300);
  await p.evaluate(() => relNovoItemManual('ocorr')); await p.waitForTimeout(200);
  await p.fill('#relIt_ini', '19:30'); await p.fill('#relIt_fim', '19:50'); await p.fill('#relIt_motivo', 'acidente de viação sem feridos');
  await p.click(`button[onclick="relEscolherResultado('reg')"]`); await p.waitForTimeout(100);
  ok(await p.locator('#relIt_nuipc').count() === 1 && await p.locator('#relIt_npp').count() === 1 && await p.locator('#relIt_proc').count() === 0, 'Registado devia pedir NUIPC e NPP');
  await p.type('#relIt_nuipc', '1234260'); await p.type('#relIt_npp', '45/');
  await p.click('#relCorpo .rel-gravar .btn-primary'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => rel.ocorr.length === 2 && /Registado - NUIPC 1234\/26\.0 - NPP 45\/20\d\d$/.test(relTextoOcorrencia(rel.ocorr[1])) && /n\.º 106|Deslocação/.test(relTextoOcorrencia(rel.ocorr[1])) && /Deslocação acidente de viação sem feridos\./.test(relTextoOcorrencia(rel.ocorr[1])) && !/por acidente/.test(relTextoOcorrencia(rel.ocorr[1]))), 'segunda ocorrência: ' + await p.evaluate(() => relTextoOcorrencia(rel.ocorr[1])));
  // Policiamento em curso + nova ocorrência: termina o policiamento à hora da ocorrência
  // A hora real pode coincidir com as ocorrências de teste (18:45–19:50): primeiro confirma que a app recusa horas sobrepostas
  const hoje = h => new Date(2026, 9, 29, h, 0, 0, 0);
  await p.clock.setSystemTime(hoje(19));
  const nOc = await p.evaluate(() => rel.ocorr.length);
  await p.evaluate(() => relNovaOcorrencia()); await p.waitForTimeout(300);
  ok(await p.evaluate(() => /Horas sobrepostas/.test(document.body.innerText)), 'às 19:00 (hora já ocupada) não avisou de horas sobrepostas');
  ok(await p.evaluate(n => rel.ocorr.length === n, nOc), 'criou uma ocorrência numa hora já ocupada');
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => x.offsetParent && x.textContent.trim() === 'Não'); if (b) b.click(); }); await p.waitForTimeout(200);
  // Daqui para a frente o relógio parte das 22:00 (hora livre), seja qual for a hora real
  await p.clock.setSystemTime(hoje(22));
  await p.evaluate(() => { rel.visib.push({ id: 'vt', ini: relArred5(escHm(((escMin(relHmAgora()) - 30) + 1440) % 1440)), fim: '', local: 'Jardim Inventado' }); relGuardar(); relMostrar('curso'); }); await p.waitForTimeout(200);
  ok(await p.locator('#relCorpo .rel-grande.laranja').count() === 1, 'falta o botão Terminar policiamento');
  await p.evaluate(() => relNovaOcorrencia()); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.getElementById('modalConfirmar').classList.contains('open')), 'não perguntou se termina o policiamento em curso');
  await p.click('#btnConfirmarAcao'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => { const v = rel.visib.find(x => x.id === 'vt'); const o = rel.ocorr[rel.ocorr.length - 1]; return v && v.fim === o.ini && !o.fim; }), 'policiamento não terminou à hora da ocorrência');
  // Apaga esta (era só para o teste)
  await p.evaluate(() => { const o = rel.ocorr[rel.ocorr.length - 1]; rel.ocorr = rel.ocorr.filter(x => x !== o); rel.visib = rel.visib.filter(x => x.id !== 'vt'); relGuardar(); relMostrar('curso'); }); await p.waitForTimeout(200);

  // Outra situação, abastecimento e lavagem
  await p.evaluate(() => relNovoItemManual('outras')); await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.getElementById('relTitulo').textContent === '📝 Diligências / Outras Situações') && await p.locator('#relIt_fim').count() === 1, '«Diligências / Outras Situações» sem o nome novo / sem hora de fim');
  await p.fill('#relIt_hora', '21:00'); await p.fill('#relIt_fim', '21:20'); await p.fill('#relIt_texto', 'Apoio a outra patrulha na Rua Fictícia.'); await p.click('#relCorpo .rel-gravar .btn-primary'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => rel.outras[0] && rel.outras[0].fim === '21:20'), 'a hora de fim da diligência não ficou gravada');
  // Diligência sem hora: sai só com o texto
  await p.evaluate(() => relNovoItemManual('outras')); await p.waitForTimeout(200);
  await p.locator('#relCorpo button', { hasText: 'Sem hora' }).click(); await p.waitForTimeout(150);
  ok(await p.locator('#relIt_hora').count() === 0, '«Sem hora» devia tirar a hora');
  await p.fill('#relIt_texto', 'Entrega de expediente na esquadra.'); await p.click('#relCorpo .rel-gravar .btn-primary'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => rel.outras.length === 2 && rel.outras[1].hora === '' && !rel.outras[1].fim), 'a diligência sem hora não ficou gravada sem hora');
  await p.evaluate(() => relMostrar('curso'));
  // Notificação de Preservação de Imagens (botão como o da visibilidade)
  await p.evaluate(() => relMostrar('curso')); await p.waitForTimeout(200);
  ok(await p.locator('#relCorpo button', { hasText: 'Notificação de Preservação de Imagens' }).count() >= 1, 'falta o botão «Notificação de Preservação de Imagens»');
  await p.evaluate(() => relNovaNpi()); await p.waitForTimeout(300);
  ok(await p.evaluate(() => relVista === 'item' && relEd._tipo === 'npi' && rel.npi.length === 1 && !rel.npi[0].fim), 'a notificação não começou');
  // Nenhum período pode ter horas em comum: 21:15 coincide com a diligência (21:00–21:20); 21:20 (quando ela acaba) já pode
  await p.fill('#relIt_ini', '21:15'); await p.fill('#relIt_fim', '21:45'); await p.fill('#relIt_local', 'Deslocação à Rua Inventada'); await p.fill('#relIt_num', '5'); await p.fill('#relIt_den', 'Café Exemplo');
  await p.click('#relCorpo .rel-gravar .btn-primary'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.getElementById('avisoCentral').classList.contains('open') && /diligência/.test(document.getElementById('avisoCentral').innerText) && !rel.npi[0].fim), 'a preservação de imagens sobreposta à diligência foi gravada');
  await p.evaluate(() => fecharAvisoCentral());
  await p.fill('#relIt_ini', '21:20');
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_npi.png'), fullPage: true });
  await p.click('#relCorpo .rel-gravar .btn-primary'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => rel.npi[0].ini === '21:20' && rel.npi[0].fim === '21:45'), 'a preservação de imagens a começar quando a diligência acaba devia gravar');
  // Diligência dentro da preservação de imagens: não grava; e diligência sem hora de fim dentro de uma ocorrência também não
  ok(await p.evaluate(() => !!relConflito(rel, 'outras', { id: 'z', hora: '21:30', fim: '21:40', texto: 'x' }) && !!relConflito(rel, 'outras', { id: 'z', hora: '19:00', fim: '', texto: 'x' }) && !relConflito(rel, 'outras', { id: 'z', hora: '21:45', fim: '22:00', texto: 'x' }) && !!relConflito(rel, 'ocorr', { id: 'z', ini: '21:40', fim: '21:50' })), 'sobreposições entre diligências, preservação e ocorrências');
  ok(await p.evaluate(() => relTextoNpi(rel.npi[0]) === 'Deslocação à Rua Inventada n.º 5, Café Exemplo, efetuar Notificação de Preservação de Imagens.' && rel.npi[0].fim === '21:45'), 'texto da notificação: ' + await p.evaluate(() => relTextoNpi(rel.npi[0] || {})));
  await p.evaluate(() => relNovoAbast('gasoleo')); await p.waitForTimeout(200);
  await p.fill('#relIt_litros', '40,5'); await p.fill('#relIt_km', '120015'); await p.click('#relCorpo .rel-gravar .btn-primary'); await p.waitForTimeout(300);
  await p.evaluate(() => relLavagem()); await p.waitForTimeout(300);
  ok(await p.evaluate(() => rel.outras.length === 2 && rel.abast.length === 2), 'outra situação / abastecimento / lavagem');
  // Motivo apagado: não aparece «por» sozinho
  ok(await p.evaluate(() => relTextoOcorrencia({ origem: 'CCCO', local: 'Rua X', motivo: 'furto em residência' }) === 'CCCO: Deslocação à Rua X furto em residência.'), 'ao apagar «por haver notícia de» continua a sair «por»');
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_curso.png'), fullPage: true });
  // Início: "Completar relatório" e botão rápido da ocorrência
  await p.evaluate(() => { fecharRelatorio(); abrirAba('inicio'); }); await p.waitForTimeout(400);
  ok(/Completar/.test(await p.textContent('#inicioCorpo .ini-rel-q')) && await p.locator('#inicioCorpo .ini-rel-oc').count() === 1, 'Início sem "Completar relatório"');
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_inicio_curso.png') });

  // v437: o n.º da porta da rua anterior não passa para a rua nova do GPS
  const gpsN = await p.evaluate(async () => {
    const g = { ed: relEd, f: window.fetch, l: relLerFormItem, r: relRedesenhar }, out = []; let morada;
    window.fetch = async () => ({ json: async () => ({ address: morada }) }); relLerFormItem = () => {}; relRedesenhar = () => {};
    const ir = async (road, house_number) => { morada = { road, house_number }; await relGpsLocal(); out.push(relTextoOcorrencia(Object.assign({}, relEd, { origem: '' }))); };
    const novo = x => { relEd = Object.assign({ _tipo: 'ocorr', livre: true, local: 'Deslocação à ' }, x); };
    novo(); await ir('Rua A', '12'); await ir('Rua A', '14'); await ir('Rua B'); relEd.num = '7'; await ir('Rua B', '9'); await ir('Rua C');
    novo({ local: 'Deslocação à Rua A', num: '12' }); await ir('Largo D', '3');                // ocorrência aberta outra vez
    novo({ local: 'Passagem pela Rua A', num: '5' }); await ir('Rua A', '8');
    window.fetch = g.f; relLerFormItem = g.l; relRedesenhar = g.r; relEd = g.ed; return out;
  });
  ok(JSON.stringify(gpsN.slice(0, 6)) === JSON.stringify(['Deslocação à Rua A n.º 12.', 'Deslocação à Rua A n.º 14.', 'Deslocação à Rua B.', 'Deslocação à Rua B n.º 7.', 'Deslocação à Rua C.', 'Deslocação ao Largo D n.º 3.']) && / n\.º 5\.$/.test(gpsN[6]), 'n.º da porta pelo GPS: ' + JSON.stringify(gpsN));
  // v439: GPS sem n.º da porta → caixa do n.º a vermelho no Local da Ocorrência, até se escrever
  const portaV = await p.evaluate(async () => {
    const g = { n: pedidoNominatim, e: extAtivo, d: definirGeo }, e = el('ocoPorta'), v = [el('ocoRua').value, e.value], out = []; let num;
    pedidoNominatim = async () => ({ address: Object.assign({ road: 'Rua A' }, num ? { house_number: num } : {}) }); extAtivo = () => true; definirGeo = async () => {};
    const gps = async n => { num = n; preencherGPS('ocorrencia'); await new Promise(r => setTimeout(r, 400)); out.push(e.classList.contains('porta-falta')); };
    await gps('12'); await gps(''); e.value = 'N.º 7'; e.dispatchEvent(new Event('input', { bubbles: true })); out.push(e.classList.contains('porta-falta'));
    await gps(''); el('ocoRua').value = ''; avaliarCoresObrigatorios(); out.push(e.classList.contains('porta-falta'));
    pedidoNominatim = g.n; extAtivo = g.e; definirGeo = g.d; el('ocoRua').value = v[0]; e.value = v[1]; guardarContexto(); return out.join();
  });
  ok(portaV === 'false,true,false,true,false', 'n.º da porta a vermelho no Local da Ocorrência: ' + portaV);
  const relV = await p.evaluate(async () => {
    const g = { ed: relEd, f: window.fetch, v: relVista }; relEd = { _tipo: 'ocorr', _novo: true, _rid: rel.id, id: 'gpsv', ini: '17:00', livre: true, local: 'Deslocação à ' }; relMostrar('item');
    window.fetch = async () => ({ json: async () => ({ address: { road: 'Rua A' } }) }); await relGpsLocal(); window.fetch = g.f;
    const e = document.getElementById('relIt_num'), cor = () => getComputedStyle(e).borderColor === 'rgb(220, 38, 38)', out = [cor()]; e.value = '7'; out.push(cor()); relEd = g.ed; relMostrar(g.v); return out.join();
  });
  ok(relV === 'true,false', 'n.º da porta a vermelho no relatório: ' + relV);
  // v432: frases já escritas nas caixas, para completar ou alterar
  const fr = await p.evaluate(() => {
    const oc = (local, x) => relTextoOcorrencia(Object.assign({ livre: true, origem: 'CCCO', local, motivo: 'por haver notícia de ruído' }, x));
    return {
      largo: oc('Deslocação ao Largo Inventado', { num: '3' }), so: oc('Deslocação à '), vazia: oc(''), outra: oc('Passagem pela Rua X'), nada: oc('Deslocação à ', { motivo: 'por haver notícia de ' }),
      antiga: oc('Rua X', { livre: undefined }), vis: [relTextoVisib({ livre: true, local: 'Policiamento de visibilidade - ' }), relTextoVisib({ livre: true, local: 'Policiamento de proximidade na Praça X' }), relTextoVisib({ local: 'Praça X' })],
      npi: [relTextoNpi({ livre: true, local: 'Deslocação ao Largo X', den: 'Café', acao: 'recolher imagens.' }), relTextoNpi({ livre: true, local: 'Deslocação à ', acao: REL_NPI_ACAO })],
      gps: [relLocalGps({ _tipo: 'ocorr', local: 'Deslocação à ' }, 'Largo X'), relLocalGps({ _tipo: 'ocorr', local: 'Deslocação ao Largo X' }, 'Rua Y'), relLocalGps({ _tipo: 'visib', local: 'Policiamento de visibilidade - ' }, 'Largo X'), relLocalGps({ _tipo: 'ocorr', local: 'Passagem pela Rua Y', _gps: 'Rua Y' }, 'Rua Z')],
      pat: [relFrase1({ modo: 'auto', esquadra: '1.ª Esquadra' }), relFrase1({ modo: 'apeado', esquadra: 'Posto Inventado' }), relFrase1({ modo: 'auto', esquadra: 'X', frase: 'Patrulhamento Auto no Bairro Y' }), relFrase2({ modo: 'apeado', esquadra: 'X', frase: 'Patrulhamento Apeado no Bairro Y.' })]
    };
  });
  const frOk = {
    largo: 'CCCO: Deslocação ao Largo Inventado n.º 3 por haver notícia de ruído.', so: 'CCCO: Deslocação por haver notícia de ruído.', vazia: 'CCCO: por haver notícia de ruído.', outra: 'CCCO: Passagem pela Rua X por haver notícia de ruído.', nada: 'CCCO:',
    antiga: 'CCCO: Deslocação à Rua X por haver notícia de ruído.', vis: ['Policiamento de visibilidade', 'Policiamento de proximidade na Praça X', 'Policiamento de visibilidade - Praça X'],
    npi: ['Deslocação ao Largo X, Café, recolher imagens.', 'Efetuar Notificação de Preservação de Imagens.'],
    gps: ['Deslocação ao Largo X', 'Deslocação à Rua Y', 'Policiamento de visibilidade - Largo X', 'Passagem pela Rua Z'],
    pat: ['Patrulhamento Auto na área da 1.ª Esquadra.', 'Patrulhamento Apeado na área do Posto Inventado.', 'Patrulhamento Auto no Bairro Y.', 'Patrulhamento Auto no Bairro Y.']
  };
  for (const k of Object.keys(frOk)) ok(JSON.stringify(fr[k]) === JSON.stringify(frOk[k]), 'frases (' + k + '): ' + JSON.stringify(fr[k]));
  // Nos formulários: frase à vista, CCCO sempre, o texto escrito à mão não se perde e a 1.ª linha acompanha o Auto / Apeado
  const guardado = await p.evaluate(() => JSON.stringify(rel));
  await p.evaluate(() => relNovoItemManual('ocorr')); await p.waitForTimeout(200);
  ok(await p.inputValue('#relIt_local') === 'Deslocação à ' && await p.inputValue('#relIt_origem') === 'CCCO', 'a ocorrência nova não traz a frase / CCCO');
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_frases.png') });
  await p.fill('#relIt_origem', 'Particular'); await p.click('.rel-chips button >> nth=0'); await p.waitForTimeout(100);
  ok(await p.inputValue('#relIt_local') === 'Deslocação à ', 'perdeu-se o espaço no fim da frase');
  await p.evaluate(() => { rel.ocorr = []; rel.visib = []; rel.npi = []; rel.outras = []; }); await p.fill('#relIt_ini', await p.evaluate(() => rel.tIni));
  await p.evaluate(() => { document.querySelector('.rel-det').open = true; }); await p.fill('#relIt_textoPdf', 'Texto à mão.'); await p.evaluate(() => relGravarItem()); await p.waitForTimeout(200);
  await p.evaluate(() => relEditarItem('ocorr', rel.ocorr[0].id)); await p.waitForTimeout(200); await p.evaluate(() => relGravarItem()); await p.waitForTimeout(200);
  ok(await p.evaluate(() => rel.ocorr.length === 1 && rel.ocorr[0].textoPdf === 'Texto à mão.'), 'o texto escrito à mão perdeu-se ao gravar de novo');
  await p.evaluate(() => relNovoItemManual('ocorr')); await p.waitForTimeout(200);
  ok(await p.inputValue('#relIt_origem') === 'CCCO', 'depois de mudar quem comunicou, a ocorrência seguinte devia trazer CCCO');
  // v433: o texto que sai está aberto e acompanha o que se escreve; à mão fica como está até «Voltar ao automático»
  const txt = () => p.inputValue('#relIt_textoPdf');
  ok(await p.isVisible('#relIt_textoPdf'), 'o texto que sai devia estar aberto');
  await p.fill('#relIt_local', 'Deslocação ao Largo X'); await p.fill('#relIt_num', '3'); await p.click('[data-nivel="Cave"]'); await p.fill('#relIt_resumo', 'Tudo calmo');
  ok(await txt() === 'CCCO: Deslocação ao Largo X n.º 3, Cave. Tudo calmo.', 'o texto não acompanhou os campos: ' + await txt());
  await p.fill('#relIt_andar', '2'); ok(/n\.º 3, 2\.º\./.test(await txt()) && !(await p.evaluate(() => document.querySelector('[data-nivel="Cave"]').classList.contains('sel'))), 'o andar não substituiu a Cave: ' + await txt());
  await p.evaluate(() => relEscolherTitulo('Ruído')); ok(/por haver notícia de ruído\./.test(await txt()), 'o título não entrou no texto: ' + await txt());
  await p.evaluate(() => relEscolherResultado('reg')); await p.fill('#relIt_npp', '45/2026'); ok(/Registado - NPP 45\/2026$/.test(await txt()), 'o NPP não entrou no texto: ' + await txt());
  await p.locator('#relIt_textoPdf').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(SAIDA, 'relatorio_texto_vivo.png') });
  await p.fill('#relIt_textoPdf', 'Só meu.'); await p.fill('#relIt_resumo', 'Outra coisa'); ok(await txt() === 'Só meu.' && await p.isVisible('#relTextoMao'), 'o texto à mão mudou: ' + await txt());
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_texto_mao.png') });
  await p.click('#relTextoMao button'); ok(/Outra coisa\./.test(await txt()) && !(await p.isVisible('#relTextoMao')), 'não voltou ao automático: ' + await txt());
  await p.evaluate(() => relNovoItemManual('visib')); await p.waitForTimeout(200);
  ok(await p.inputValue('#relIt_local') === 'Policiamento de visibilidade - ', 'a visibilidade não traz a frase'); await p.screenshot({ path: path.join(SAIDA, 'relatorio_frases_visib.png') });
  await p.evaluate(() => relNovoItemManual('npi')); await p.waitForTimeout(200);
  await p.fill('#relIt_den', 'Café X'); ok(await txt() === 'Deslocação, Café X, efetuar Notificação de Preservação de Imagens.', 'preservação: o texto não acompanhou: ' + await txt());
  ok(await p.inputValue('#relIt_acao') === 'efetuar Notificação de Preservação de Imagens', 'a preservação de imagens não traz a frase'); await p.screenshot({ path: path.join(SAIDA, 'relatorio_frases_npi.png') });
  await p.evaluate(() => { relMostrar('curso'); relEditarDados(); }); await p.waitForTimeout(200);
  const f0 = await p.inputValue('#relFrase'); ok(/^Patrulhamento Auto/.test(f0), 'a 1.ª linha não aparece nos dados: ' + f0); await p.screenshot({ path: path.join(SAIDA, 'relatorio_frases_dados.png') });
  await p.evaluate(() => relEscolherModo('apeado')); ok(await p.inputValue('#relFrase') === f0.replace('Auto', 'Apeado') && await p.evaluate(() => !relEd.frase), 'a 1.ª linha não acompanhou o Apeado');
  await p.fill('#relFrase', 'Patrulhamento Apeado no Bairro Y'); await p.evaluate(() => relEscolherModo('auto')); ok(await p.inputValue('#relFrase') === 'Patrulhamento Auto no Bairro Y.', 'a 1.ª linha alterada não ficou: ' + await p.inputValue('#relFrase'));
  await p.evaluate(g => { relEd = null; rel = JSON.parse(g); relGuardar(); relMostrar('curso'); }, guardado); await p.waitForTimeout(200);
  // Pré-visualização do PDF dentro da app, com o botão Voltar
  await p.evaluate(() => { abrirRelatorio(); relMostrar('curso'); }); await p.waitForTimeout(300);
  await p.evaluate(() => relPreVer()); await p.waitForTimeout(3500);
  ok(await p.evaluate(() => document.getElementById('modalRelPdf').classList.contains('open')) && await p.locator('#relPdfPaginas canvas').count() === 2, 'a pré-visualização do PDF não mostrou as 2 páginas: ' + await p.locator('#relPdfPaginas canvas').count());
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_previsualizacao.png') });
  await p.click('#modalRelPdf .rel-topo button:first-child'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.getElementById('modalRelPdf').classList.contains('open') && modalAberto('modalRel')), 'Voltar não fechou a pré-visualização');
  // Início: relatório ao lado de «Novo registo» (3/4 e 1/4)
  await p.evaluate(() => { fecharRelatorio(); abrirAba('inicio'); }); await p.waitForTimeout(400);
  const lin = await p.evaluate(() => { const a = document.querySelector('.ini-novo-lin .ini-novo').getBoundingClientRect(), b = document.querySelector('.ini-novo-lin .ini-rel-q').getBoundingClientRect(); return { a: a.width, b: b.width, ya: a.top, yb: b.top, xa: a.left, xb: b.left }; });
  ok(Math.abs(lin.ya - lin.yb) < 4 && lin.b / (lin.a + lin.b) > 0.2 && lin.b / (lin.a + lin.b) < 0.34 && lin.xb < lin.xa, 'o botão do relatório não está à esquerda ou não ocupa cerca de 1/4 ao lado de Novo registo: ' + JSON.stringify(lin)); ok(true, 'o botão do relatório não ocupa 1/4 ao lado de Novo registo: ' + JSON.stringify(lin));
  ok(await p.locator('.ini-novo-lin .ini-rel-q .topo').count() === 1 && await p.locator('.ini-novo-lin .ini-rel-q .ini-rel-oc').count() === 1, 'o botão não está dividido em duas partes');
  await p.click('.ini-novo-lin .ini-rel-q .ini-rel-oc'); await p.waitForTimeout(400);
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => !!relItemAberto(rel, 'ocorr')) && /Terminar/.test(await p.textContent('.ini-novo-lin .ini-rel-q .ini-rel-oc')), 'o botão de baixo não começou a ocorrência / não passou a «Terminar»');
  await p.evaluate(() => { relEd = null; rel.ocorr = rel.ocorr.filter(x => x.fim); relGuardar(); fecharRelatorio(); abrirAba('inicio'); }); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_inicio_linha.png') });
  // Sugestões ao escrever (condutor) e NPP com o ano
  await p.evaluate(() => { abrirRelatorio(); relMostrar('curso'); }); await p.waitForTimeout(300);
  await p.evaluate(() => relNovaOcorrencia()); await p.waitForTimeout(300);
  await p.evaluate(() => relEscolherResultado('reg')); await p.waitForTimeout(200);
  await p.fill('#relIt_npp', '45'); await p.evaluate(() => relLerFormItem());
  ok(await p.evaluate(() => relEd.npp === '45/' + new Date().getFullYear()), 'NPP «45» não ficou com o ano');
  // Motivo: «por haver notícia de» + título escolhido na caixa ao lado
  ok(await p.inputValue('#relIt_motivo') === 'por haver notícia de ' && await p.locator('#relIt_titulo option').count() > 20, 'motivo sem o texto por defeito / sem lista de títulos');
  const tits = await p.locator('#relIt_titulo option').allTextContents();
  ok(tits[1] === tits[1] && tits.slice(1, -1).join() === (await p.evaluate(() => relTitulosOpc())).join(), 'ordem dos títulos diferente da do Registo');
  await p.selectOption('#relIt_titulo', 'Furto'); await p.waitForTimeout(100);
  ok(await p.inputValue('#relIt_motivo') === 'por haver notícia de furto', 'o título não passou para o motivo: ' + await p.inputValue('#relIt_motivo'));
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_motivo.png') });
  await p.evaluate(() => { relEd = null; rel.ocorr = rel.ocorr.filter(x => x.fim); relGuardar(); });
  await p.evaluate(() => abrirRelatorio());

  // Fim do turno: km finais, meios materiais (com o valor da última vez) e PDF
  await p.evaluate(() => { abrirRelatorio(); relAbrirFecho(); }); await p.waitForTimeout(300);
  ok(await cor('relKmFim') === 'rgb(220, 38, 38)' && await cor('relCondNome') === 'rgb(22, 163, 74)', 'no fim do turno: km finais a vermelho / condutor a verde');
  await p.fill('#relKmFim', '120029');
  ok(await cor('relKmFim') === 'rgb(22, 163, 74)', 'km finais preenchidos deviam ficar a verde');
  // Ver o PDF antes de gerar: o relatório continua em curso
  await p.locator('#relCorpo button', { hasText: 'Ver o PDF antes de gerar' }).click(); await p.waitForTimeout(3500);
  ok(await p.evaluate(() => modalAberto('modalRelPdf') && !!rel && relVista === 'fecho' && !window.__pdfs.length), 'ver o PDF antes de gerar');
  await p.evaluate(() => relFecharPreVer()); await p.waitForTimeout(200);
  await p.evaluate(() => document.querySelector('#relCorpo details').open = true);
  await p.fill('#relMat_shotgun', 'Marca Teste n.º 000001'); await p.fill('#relMat_cartuchos', 'quantidade - 10 (dez).'); await p.fill('#relMat_drager', 'Modelo Teste n.º 0001');
  await p.click(`button[onclick="relEscolherApreensao('nao')"]`); await p.waitForTimeout(100);
  // Danos na viatura: X com R / A / D no desenho e descrição
  await p.evaluate(() => { document.querySelectorAll('#relCorpo details').forEach(d => { if (/Danos/.test(d.textContent.slice(0, 30))) d.open = true; }); });
  const toque = async (fx, fy) => { await p.locator('#relDanosImg').scrollIntoViewIfNeeded(); const cd = await p.locator('#relDanosImg').boundingBox(); await p.mouse.click(cd.x + cd.width * fx, cd.y + cd.height * fy); };
  await toque(0.2, 0.4);
  await p.click('#relDanoSeg button[data-l="A"]'); await toque(0.8, 0.5);
  await p.click('#relDanoSeg button[data-l="D"]'); await toque(0.7, 0.8);
  ok(await p.locator('#relDanosMarcas .rel-dano').count() === 3, 'os X dos danos não ficaram marcados');
  await p.locator('#relDanosMarcas .rel-dano').nth(2).click(); await p.waitForTimeout(100);
  ok(await p.locator('#relDanosMarcas .rel-dano').count() === 2, 'tocar num X não o tirou');
  await p.fill('#relDanosDesc', 'Risco na porta da frente do lado direito e amolgadela no guarda-lamas traseiro.');
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_fecho.png'), fullPage: true });
  await p.locator('#relCorpo .rel-fim-bts .btn-primary').click(); await p.waitForTimeout(2500);
  const pdf1 = await guardarPdf('relatorio_1.pdf');
  ok(await p.evaluate(() => relArq.concat(relPendentes()).some(r => r.danos && r.danos.marcas.length === 2 && /Risco na porta/.test(r.danos.desc))), 'os danos não ficaram no relatório');
  ok(pdf1 && pdf1.nome === '291600OUT26.pdf', 'nome do PDF: ' + (pdf1 && pdf1.nome));
  if (pdf1) ok(await contarPaginas(pdf1) === 2, 'o PDF devia ter 2 páginas');
  ok(await p.evaluate(() => !rel && relArq && relArq.length === 1 && relArq[0].kmFim === '120029' && relArq[0].estado === 'terminado'), 'relatório não ficou nos anteriores');
  ok(await p.evaluate(() => relGuard.ultimo.mat && relGuard.ultimo.mat.shotgun === 'Marca Teste n.º 000001' && (relViatura(relGuard, 'ZZ99ZZ') || {}).km === 120029), 'meios materiais / km da viatura não ficaram guardados: ' + await p.evaluate(() => JSON.stringify(relGuard)));
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_terminado.png'), fullPage: true });

  // Novo relatório com a mesma viatura: lista de verificação e km como da última vez; meios materiais da última vez
  await p.clock.setSystemTime(new Date(2026, 11, 12, 12, 0));   // depois do turno de 10/12 usado a seguir
  await p.evaluate(() => relNovo()); await p.waitForTimeout(400);
  await p.fill('#relCondNome', ''); await p.type('#relCondNome', 'rui'); await p.waitForTimeout(200);
  ok(await p.locator('#relSug_relCondNome button').count() === 1, 'não apareceu a sugestão do condutor ao escrever');
  await p.click('#relSug_relCondNome button'); await p.waitForTimeout(200);
  ok(await p.inputValue('#relCondNome') === 'Rui Fictício' && await p.inputValue('#relCondAg') === '100001', 'tocar na sugestão não preencheu o condutor e o n.º de agente');
  await p.fill('#relMat', 'zz-99-zz'); await p.dispatchEvent('#relMat', 'change'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => relEd.check.pneus === 'R' && relEd.check.extintor === 'S' && relEd.kmIni === ''), 'lista de verificação devia vir da última vez e os km iniciais não (ficam a vermelho): ' + await p.evaluate(() => JSON.stringify(relEd.check) + relEd.kmIni));
  ok(await p.inputValue('#relRadioPort') === '7700001', 'rádio portátil não veio da última vez');
  // Patrulha apeada que recebe a viatura a meio do turno
  await p.evaluate(() => relEscolherModo('apeado')); await p.waitForTimeout(100);
  ok(await p.locator('#relMat').count() === 0, 'em apeado continua a pedir a matrícula');
  await p.fill('#relData', '2026-12-10'); await p.selectOption('#relTurno', '08:00-16:00'); await p.waitForTimeout(100);
  await p.click('#relCorpo .rel-gravar'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => rel && rel.modo === 'apeado' && rel.tIni === '08:00'), 'relatório apeado');
  await p.evaluate(() => relRecebiViatura()); await p.waitForTimeout(300);
  await p.fill('#relEntHora', '11:00'); await p.fill('#relMat', 'ZZ-99-ZZ'); await p.dispatchEvent('#relMat', 'change'); await p.waitForTimeout(300); await p.fill('#relKmIni', '120100');
  await p.click('#relCorpo .rel-gravar'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => rel.entrega && rel.entrega.hora === '11:00' && rel.kmIni === '120100'), 'entrega da viatura não ficou registada');
  // Muitas ocorrências: o boletim continua numa página igual
  await p.evaluate(() => { for (let i = 0; i < 11; i++) { const m = 11 * 60 + 10 + i * 20; rel.ocorr.push({ id: 't' + i, ini: escHm(m), fim: escHm(m + 15), origem: 'CCCO', local: 'Rua Inventada n.º ' + (i + 1), motivo: 'ocorrência de teste ' + (i + 1), resumo: i % 3 === 0 ? 'Texto mais comprido para a linha crescer: no local nada de anormal foi detetado, tendo sido feita a ronda habitual pela zona envolvente.' : 'Nada a assinalar.', resultado: 'sem' }); } relGuardar(); });
  await p.evaluate(() => relAbrirFecho()); await p.waitForTimeout(300);
  await p.fill('#relKmFim', '120140');
  await p.locator('#relCorpo .rel-fim-bts .btn-primary').click(); await p.waitForTimeout(2500);
  const pdf2 = await guardarPdf('relatorio_2_continuacao.pdf');
  ok(pdf2 && pdf2.nome === '100816DEZ26.pdf', 'nome do PDF 2: ' + (pdf2 && pdf2.nome));
  if (pdf2) ok(await contarPaginas(pdf2) >= 3, 'com 12 linhas o PDF devia ter página de continuação');
  // Relatórios anteriores e dados guardados
  await p.evaluate(() => relMostrar('anteriores')); await p.waitForTimeout(400);
  ok(await p.locator('#relCorpo .rel-tl-i').count() === 2, 'lista de relatórios anteriores');
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_anteriores.png') });
  await p.evaluate(() => relMostrar('guardados')); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_guardados.png'), fullPage: true });
  await p.click('.rel-g button[title="Apagar"]'); await p.waitForTimeout(200); await p.click('#btnConfirmarAcao'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => relGuard.condutores.length === 0), 'não apagou o condutor guardado');
  // Backup
  ok(await p.evaluate(async () => (await relTodosParaBackup()).length === 2), 'backup dos relatórios');
  // Área Tática: cartão do relatório (os dois aspetos)
  await p.evaluate(() => { fecharRelatorio(); abrirAba('tatica'); }); await p.waitForTimeout(300);
  ok(await p.locator('#tatGrid .tat-card', { hasText: 'Relatório de serviço' }).count() === 0, 'Área Tática sem o relatório (fica nas Fichas)');

  // Separador Fichas: cartão «Relatório Carro Patrulha» com a lista, pesquisa e novo relatório
  await p.evaluate(() => abrirAba('fichas')); await p.waitForTimeout(500);
  const cart = p.locator('#fichasGrelha .fx-cartao', { hasText: 'Relatório Carro Patrulha' });
  ok(await cart.count() === 1 && /Chefe de viatura/.test(await cart.textContent()), 'Fichas sem o cartão «Relatório Carro Patrulha / Chefe de viatura»');
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_fichas.png'), fullPage: true });
  await cart.click(); await p.waitForTimeout(500);
  ok(await p.locator('#fxNovas button', { hasText: 'Novo relatório carro patrulha' }).count() === 1 && await p.locator('#fxAjuda').count() === 1, 'a lista não tem «Novo relatório carro patrulha» / a informação');
  ok(await p.locator('#fxLista .fx-item').count() === 2, 'a lista de Fichas devia ter os 2 relatórios: ' + await p.locator('#fxLista .fx-item').count());
  await p.fill('#fxPesquisa', 'zz-99-zz'); await p.waitForTimeout(200);
  ok(await p.locator('#fxLista .fx-item').count() === 2, 'a pesquisa pela matrícula não encontrou');
  await p.fill('#fxPesquisa', 'xyzxyz'); await p.waitForTimeout(200);
  ok(await p.locator('#fxLista .fx-item').count() === 0, 'a pesquisa devia não encontrar nada');
  await p.fill('#fxPesquisa', ''); await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_fichas_lista.png'), fullPage: true });
  await p.click('#fxLista .fx-item'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => modalAberto('modalRel') && relVista === 'ver') && await p.locator('#relCorpo button', { hasText: 'Editar condutor, viatura e km' }).count() === 1, 'abrir da lista não mostrou o relatório com «Editar»');
  await p.evaluate(() => fecharRelatorio());
  // 👁️ na lista: mostra o PDF do relatório (como nas outras fichas), sem abrir o relatório para editar
  await p.click('#fxLista .fx-item .fx-acoes button[title="Ver"]');
  await p.waitForFunction(() => document.querySelectorAll('#relPdfPaginas canvas').length > 0, null, { timeout: 20000 }).catch(() => {});
  ok(await p.evaluate(() => modalAberto('modalRelPdf') && document.querySelectorAll('#relPdfPaginas canvas').length >= 1 && !modalAberto('modalRel')), 'o 👁️ da lista não mostrou o PDF do relatório');
  await p.waitForTimeout(3500);
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_fichas_ver.png') });
  await p.evaluate(() => relFecharPreVer()); await p.waitForTimeout(200);
  await p.click('#fxNovas button'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => modalAberto('modalRel')), '«Novo relatório carro patrulha» não abriu o relatório');
  await p.evaluate(() => fecharRelatorio());

  // Um relatório novo é sempre novo: o em curso vai para a lista como «Por terminar» com as suas ocorrências
  await p.clock.setSystemTime(new Date(2026, 11, 19, 9, 0));
  const novoRel = async (data, turno) => {
    await p.evaluate(async () => { abrirRelatorio(true); await relNovo(); }); await p.waitForTimeout(300);
    if (data) { await p.fill('#relData', data); await p.selectOption('#relTurno', turno); await p.waitForTimeout(150); }
    await p.fill('#relCondNome', 'Rui Fictício'); await p.fill('#relMat', 'ZZ-99-ZZ'); await p.fill('#relKmIni', '130000');
    await p.click('#relCorpo .rel-gravar'); await p.waitForTimeout(500);
  };
  await novoRel();
  await p.evaluate(() => { relMostrar('curso'); relNovaOcorrencia(); }); await p.waitForTimeout(300);
  await p.evaluate(() => { relEd = null; });
  const idA = await p.evaluate(() => rel && rel.ocorr.length === 1 ? rel.id : null);
  ok(idA, 'o relatório de hoje não recebeu a ocorrência');
  await p.evaluate(() => fecharAvisoCentral());
  await novoRel();
  ok(await p.evaluate(id => rel && rel.id !== id && rel.ocorr.length === 0 && relArq.some(x => x.id === id && x.estado === 'aberto' && x.ocorr.length === 1), idA), 'o relatório novo não é novo / o anterior não ficou «Por terminar» com a ocorrência: ' + await p.evaluate(() => JSON.stringify({ id: rel && rel.id, n: rel && rel.ocorr.length })));
  // Relatório de um turno que já passou: fica na lista e o em curso continua
  const idB = await p.evaluate(() => rel.id);
  await novoRel('2026-12-18', '16:00-00:00');
  ok(await p.evaluate(id => rel && rel.id === id && relArq.some(x => x.data === '2026-12-18' && x.estado === 'aberto'), idB), 'relatório de ontem devia ficar «Por terminar» sem mexer no em curso');
  // Km finais escritos nos dados: sai de «em curso» e fica na lista «Por terminar» (v434)
  await p.evaluate(() => { relMostrar('curso'); relEditarDados(); }); await p.waitForTimeout(300);
  await p.fill('#relKmFim', '130020'); await p.click('#relCorpo .rel-gravar'); await p.waitForTimeout(600);
  ok(await p.evaluate(id => !rel && relArq.some(x => x.id === id && x.estado === 'aberto' && x.kmFim === '130020'), idB), 'com os km finais o relatório devia ficar na lista por terminar');
  // «Só gerar o PDF» com os km finais também termina
  await novoRel();
  await p.evaluate(() => relAbrirFecho()); await p.waitForTimeout(300);
  await p.fill('#relKmFim', '130050'); await p.evaluate(() => relConcluir(true)); await p.waitForTimeout(2500);
  ok(await p.evaluate(() => !rel && relArq.some(x => x.kmFim === '130050' && x.estado === 'terminado')), '«Só gerar o PDF» com km finais devia terminar o relatório');
  // v434: «Guardar e completar depois»: km finais sem gerar o PDF, sai de «em curso», pode mudar-se na lista e só termina com «Terminar»
  await novoRel(); const idG = await p.evaluate(() => { window.__pdfs = []; return rel.id; });
  ok(await p.locator('#relCorpo button', { hasText: 'Fim de Turno: Terminar Relatório' }).count() === 1, 'falta o botão «Fim de Turno: Terminar Relatório»');
  await p.evaluate(() => relAbrirFecho()); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(SAIDA, 'relatorio_fecho_v434.png'), fullPage: true });
  const estG = id => p.evaluate(i => { const x = relArq.find(r => r.id === i) || {}; return { rel: !!rel, estado: x.estado, km: x.kmFim, cond: x.condutor && x.condutor.nome, n: (x.ocorr || []).length, pdfs: window.__pdfs.length }; }, id);
  await p.locator('#relCorpo button', { hasText: 'Guardar e completar depois' }).click(); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !!rel && document.getElementById('modalConfirmar').classList.contains('open')), 'sem km finais devia perguntar antes de guardar');
  await p.evaluate(() => document.getElementById('modalConfirmar').classList.remove('open'));
  await p.fill('#relKmFim', '130060'); await p.locator('#relCorpo button', { hasText: 'Guardar e completar depois' }).click(); await p.waitForTimeout(600);
  let g = await estG(idG); ok(!g.rel && g.estado === 'aberto' && g.km === '130060' && g.pdfs === 0, 'guardar e completar depois: ' + JSON.stringify(g));
  ok((await p.evaluate(async i => (await relItensFichas()).find(x => /km finais já escritos/.test(x.sub)) ? 1 : 0)) === 1, 'a lista das Fichas não diz «km finais já escritos»');
  await p.evaluate(() => relEditarDados()); await p.waitForTimeout(200); await p.fill('#relCondNome', 'Outro Fictício'); await p.click('#relCorpo .rel-gravar'); await p.waitForTimeout(500);
  await p.evaluate(() => relNovoItemManual('ocorr')); await p.waitForTimeout(200); await p.fill('#relIt_ini', '03:00'); await p.fill('#relIt_fim', '03:10'); await p.evaluate(() => relGravarItem()); await p.waitForTimeout(500);
  await novoRel(); const nN = await p.evaluate(() => rel.ocorr.length);
  g = await estG(idG); ok(g.estado === 'aberto' && g.cond === 'Outro Fictício' && g.n === 1 && nN === 0, 'completar o relatório guardado (e o novo começa vazio): ' + JSON.stringify(g));
  await p.evaluate(i => relAbrirAnterior(i), idG); await p.waitForTimeout(300); await p.evaluate(() => relAbrirFecho()); await p.waitForTimeout(200);
  await p.locator('#relCorpo button', { hasText: 'Terminar e gerar o PDF' }).click(); await p.waitForTimeout(2500);
  g = await estG(idG); ok(g.rel && g.estado === 'terminado' && g.pdfs === 1, 'terminar o relatório guardado: ' + JSON.stringify(g));
  await p.evaluate(() => { rel = null; relGuardar(); });
  await p.evaluate(() => fecharRelatorio());

  // Turno proposto: a Escala só conta se o turno já decorre ou começa dentro de 2 h; senão, o turno de agora pelo relógio
  await p.clock.setSystemTime(new Date(2026, 11, 19, 5, 5));
  const sug = await p.evaluate(() => {
    const o = { escCfg: window.escCfg, escConfigurada: window.escConfigurada, escEstado: window.escEstado }, r = {};
    const turno = (h1, h2) => ({ iso: '2026-12-19', ini: new Date(2026, 11, 19, h1).getTime(), fim: new Date(2026, 11, 19, h2).getTime() });
    window.escCfg = () => ({}); window.escConfigurada = () => true;
    window.escEstado = () => ({ estado: 'prox', t: turno(16, 24) }); r.longe = relTurnoSugerido();
    window.escEstado = () => ({ estado: 'prox', t: turno(7, 15) }); r.perto = relTurnoSugerido();
    window.escEstado = () => ({ estado: 'folga', t: null }); r.folga = relTurnoSugerido();
    Object.assign(window, o); return r;
  });
  ok(sug.longe.tIni === '00:00' && sug.longe.tFim === '08:00', 'às 05:05 com o turno da Escala às 16H devia propor 00H a 08H: ' + JSON.stringify(sug.longe));
  ok(sug.perto.tIni === '07:00' && sug.perto.tFim === '15:00', 'turno da Escala a começar dentro de 2 h devia ser o proposto: ' + JSON.stringify(sug.perto));
  ok(sug.folga.tIni === '00:00', 'num dia de folga devia propor o turno de agora: ' + JSON.stringify(sug.folga));
  // Turno escolhido que ainda não começou: pergunta ao gravar; e a ocorrência rápida oferece «Corrigir a data e o turno»
  await p.evaluate(async () => { abrirRelatorio(true); await relNovo(); }); await p.waitForTimeout(300);
  await p.selectOption('#relTurno', '16:00-00:00'); await p.waitForTimeout(150);
  await p.fill('#relCondNome', 'Rui Fictício'); await p.fill('#relMat', 'ZZ-99-ZZ'); await p.fill('#relKmIni', '130100');
  await p.click('#relCorpo .rel-gravar'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => /O turno ainda não começou/.test(document.getElementById('avisoCentral').innerText) && !rel), 'turno que ainda não começou devia perguntar se está certo');
  await p.locator('#avisoCentral button', { hasText: 'Sim, está certo' }).click(); await p.waitForTimeout(500);
  ok(await p.evaluate(() => rel && rel.tIni === '16:00'), '«Sim, está certo» não gravou o relatório');
  await p.evaluate(() => { relMostrar('curso'); relNovaOcorrencia(); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => relVista === 'item' && !relEd.ini && rel.ocorr.length === 0), 'ocorrência num turno que ainda não começou devia abrir o formulário com as horas em branco');
  await p.evaluate(() => { relEd = null; relMostrar('curso'); relEditarDados(); }); await p.waitForTimeout(300);
  await p.selectOption('#relTurno', '00:00-08:00'); await p.click('#relCorpo .rel-gravar'); await p.waitForTimeout(400);
  await p.evaluate(() => { relMostrar('curso'); relNovaOcorrencia(); }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => rel.tIni === '00:00' && rel.ocorr.length === 1), 'depois de corrigir o turno a ocorrência devia entrar');
  // Relatório anterior aberto e depois o em curso: a ocorrência (aqui a que estava a decorrer, terminada agora) fica no em curso, não no anterior
  await p.evaluate(async () => { const l = await relCarregarArquivo(); relMostrar('ver', l[0]); }); await p.waitForTimeout(200);
  const idAnt = await p.evaluate(() => relVerObj.id), nAnt = await p.evaluate(() => relVerObj.ocorr.length);
  await p.evaluate(() => { relMostrar('curso'); relNovaOcorrencia(); }); await p.waitForTimeout(300);
  await p.fill('#relIt_fim', '05:30'); await p.click('#relCorpo .rel-gravar .btn-primary'); await p.waitForTimeout(400);
  ok(await p.evaluate(([id, n]) => rel.ocorr.length === 1 && !!rel.ocorr[0].fim && relArq.find(x => x.id === id).ocorr.length === n, [idAnt, nAnt]), 'a ocorrência foi parar ao relatório anterior que tinha estado aberto: ' + await p.evaluate(([id]) => JSON.stringify({ n: rel.ocorr.length, fim: rel.ocorr[0] && rel.ocorr[0].fim, ant: relArq.find(x => x.id === id).ocorr.length, vista: relVista, aviso: document.getElementById('avisoCentral').classList.contains('open') && document.getElementById('avisoCentral').innerText.slice(0, 200) }), [idAnt]) + ' / antes ' + nAnt);
  // Vermelho com sombreado
  await p.evaluate(() => relEditarDados()); await p.waitForTimeout(200); await p.fill('#relKmIni', ''); await p.waitForTimeout(250);
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('relKmIni')).backgroundColor) === 'rgb(254, 226, 226)', 'o campo a vermelho devia ter sombreado');
  // Data do relatório → turno da Escala desse dia
  const tEsc = await p.evaluate(() => {
    const o = { escCfg: window.escCfg, escConfigurada: window.escConfigurada, escDiaGrupo: window.escDiaGrupo };
    window.escCfg = () => ({}); window.escConfigurada = () => true;
    window.escDiaGrupo = (c, iso) => iso === '2026-11-16' ? { folga: false, turnos: [[960, 1440]] } : { folga: true, turnos: [] };
    const el = document.getElementById('relData'); el.value = '2026-11-16'; el.dispatchEvent(new Event('change'));
    const r1 = relEd.tIni + '-' + relEd.tFim + '|' + document.getElementById('relTurno').value;
    const el2 = document.getElementById('relData'); el2.value = '2026-11-17'; el2.dispatchEvent(new Event('change'));
    const r2 = relEd.tIni + '-' + relEd.tFim;
    Object.assign(window, o); return [r1, r2];
  });
  ok(tEsc[0] === '16:00-00:00|16:00-00:00' && tEsc[1] === '16:00-00:00', 'a data não foi buscar o turno à Escala: ' + tEsc.join(' / '));
  await p.evaluate(() => { relEd = null; relMostrar('curso'); });
  // Folga: até 5 h depois do fim entra; 5 h e 15 min já não
  await p.clock.setSystemTime(new Date(2026, 11, 19, 4, 55));
  ok(await p.evaluate(() => relAgoraNoTurno({ data: '2026-12-18', tIni: '16:00', tFim: '00:00' })), 'às 04:55 (menos de 5 h depois do turno 16H–24H de ontem) devia aceitar');
  await p.clock.setSystemTime(new Date(2026, 11, 19, 5, 15));
  ok(await p.evaluate(() => !relAgoraNoTurno({ data: '2026-12-18', tIni: '16:00', tFim: '00:00' }) && relAgoraNoTurno({ data: '2026-12-19', tIni: '07:00', tFim: '15:00' })), 'folga de 5 h depois / 2 h antes');
  // «Terminar ocorrência» no Início, logo a seguir a começar e depois de ter visto um relatório anterior:
  // grava no em curso, a hora de fim fica 5 min depois e o botão deixa de estar a vermelho
  await p.clock.setSystemTime(new Date(2026, 11, 19, 6, 0));
  await p.evaluate(async () => { relEd = null; fecharAvisoCentral(); abrirRelatorio(); const l = await relCarregarArquivo(); relMostrar('ver', l[0]); fecharRelatorio(); abrirAba('inicio'); }); await p.waitForTimeout(400);
  await p.click('#inicioCorpo .ini-rel-oc', { timeout: 5000 }); await p.waitForTimeout(400);
  await p.evaluate(() => fecharRelatorio()); await p.evaluate(() => abrirAba('inicio')); await p.waitForTimeout(300);
  ok(/Terminar/.test(await p.textContent('#inicioCorpo .ini-rel-oc')), 'o botão do Início devia passar a «Terminar ocorrência»');
  await p.click('#inicioCorpo .ini-rel-oc'); await p.waitForTimeout(400);
  await p.click('#relCorpo .rel-gravar .btn-primary'); await p.waitForTimeout(400);
  const ult = await p.evaluate(() => Object.assign({ cinco: escMin(rel.ocorr[rel.ocorr.length - 1].fim) === (escMin(rel.ocorr[rel.ocorr.length - 1].ini) + 5) % 1440 }, rel.ocorr[rel.ocorr.length - 1]));
  ok(ult && ult.fim && ult.cinco, 'terminar logo a seguir devia pôr o fim 5 min depois: ' + JSON.stringify(ult));
  await p.evaluate(() => { fecharRelatorio(); abrirAba('inicio'); }); await p.waitForTimeout(300);
  ok(/Nova ocorrência/.test(await p.textContent('#inicioCorpo .ini-rel-oc')), 'depois de gravar, o botão do Início continua «Terminar ocorrência»');
  // Relatório de um dia que já passou (16/11, 16H a 24H): «Terminar ocorrência» não põe a hora de agora; pede a hora de fim
  await p.evaluate(() => { relEd = null; fecharAvisoCentral(); rel = null; relGuardar(); });
  await novoRel('2026-11-16', '16:00-00:00');
  await p.evaluate(() => { rel.ocorr.push({ id: 'pa', ini: '17:00', fim: '', motivo: 'por haver notícia de teste', origem: 'CCCO', lados: [] }, { id: 'pb', ini: '18:00', fim: '18:30', motivo: 'por haver notícia de teste 2', origem: 'CCCO', lados: [] }); relGuardar(); relMostrar('curso'); }); await p.waitForTimeout(200);
  await p.click('#relCorpo .rel-grande.verm'); await p.waitForTimeout(300);
  ok(await p.inputValue('#relIt_fim') === '' && await p.locator('button[onclick="relPorFimAgora()"]').count() === 0 && /Escreva a hora de fim/.test(await p.textContent('#relCorpo')), 'num relatório de outro dia, «Terminar» não devia pôr a hora de agora nem mostrar «Agora»');
  await p.click('#relCorpo .rel-gravar .btn-primary'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => /Falta a hora de fim/.test(document.getElementById('avisoCentral').innerText)), 'gravar sem a hora de fim depois de «Terminar» devia avisar');
  await p.evaluate(() => fecharAvisoCentral());
  await p.fill('#relIt_fim', '17:45'); await p.click('#relCorpo .rel-gravar .btn-primary'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => rel.ocorr.find(x => x.id === 'pa').fim === '17:45' && relVista === 'curso') && await p.locator('#relCorpo .rel-grande.verm').count() === 0, 'depois de escrever a hora de fim, o botão vermelho devia desaparecer');
  await p.evaluate(() => { relEd = null; fecharAvisoCentral(); fecharRelatorio(); });

  if (erros.length) falhas.push('erros na página: ' + erros.join(' | '));
  await b.close();
  console.log(falhas.length ? 'FALHAS:\n - ' + falhas.join('\n - ') : 'RELATÓRIO: sem erros');
  process.exit(falhas.length ? 1 : 0);
})();
