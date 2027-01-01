// Relatório Carro Patrulha: ocorrência de apoio a outro meio (botões, meios, texto, resultado, gravar e abrir). Dados inventados.
// Tem de acabar em «APOIO: sem erros». Uso: node testes/relatorio-apoio.js
const { chromium, devices } = require('playwright'), path = require('path'), sessao = require('./sessao.js');
(async () => {
  const falhas = [], igual = (a, b, m) => { if (a !== b) falhas.push(`${m}:\n     saiu   «${a}»\n     devia  «${b}»`); };
  const b = await chromium.launch(), ctx = await b.newContext({ ...devices['Pixel 7'], locale: 'pt-PT', serviceWorkers: 'block', geolocation: { latitude: 38.72, longitude: -9.14 }, permissions: ['geolocation'] }), p = await ctx.newPage();
  p.setDefaultTimeout(8000); p.on('pageerror', e => falhas.push('erro: ' + e.message)); await sessao(p);
  await p.route('**/nominatim.openstreetmap.org/**', r => r.fulfill({ json: { address: { road: 'Largo Inventado', house_number: '3' } } }));
  await p.addInitScript(() => { localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); localStorage.setItem('sip_aspeto', 'novo'); localStorage.setItem('sip_dp_ini_adiar', String(Date.now())); });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
  const nova = (ini = '09:00', fim = '09:30') => p.evaluate(([ini, fim]) => { relEd = { _tipo: 'ocorr', _novo: true, _rid: 1, id: relUid(), ini, fim, origem: 'CCCO', local: REL_LOCAL_INI, livre: true, num: '', andar: '', nivel: '', lados: [], motivo: REL_MOTIVO_INI, resumo: '', resultado: '', nuipc: '', npp: '', fregu: '' }; relMostrar('item'); }, [ini, fim]);
  await p.evaluate(async () => { await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); fecharAvisoCentral(); rel = relPadrao({ id: 1, data: '2026-12-10', tIni: '08:00', tFim: '16:00', modo: 'auto', condutor: {}, chefe: {} }); relGuardar(); abrirRelatorio(); });
  const bt = t => p.locator('#relCorpo button', { hasText: t }).first().click(), txt = () => p.inputValue('#relIt_textoPdf');
  await nova(); await bt('Apoio a outro meio');
  igual(await p.inputValue('#relIt_meio') + '|' + await p.getAttribute('#relIt_meio', 'placeholder') + '|' + await p.inputValue('#relIt_local') + '|' + await p.inputValue('#relIt_origem'), 'CSP |Ex.: CSP 44.30|à |CCCO', 'caixas do apoio');
  const rot = () => p.evaluate(() => [...document.querySelectorAll('.relMeioRot')].map(s => s.parentElement.textContent.trim()).join('|')); igual(await rot(), 'NUIPC do meio apoiado (opcional)|NPP do meio apoiado (opcional)', 'caixas sem meio escrito');
  await p.click('#relIt_meio'); await p.keyboard.press('End'); await p.keyboard.type('44.28'); await p.fill('#relIt_local', 'à Rua Inventada'); await p.fill('#relIt_num', '10'); await p.fill('#relIt_motivo', 'por haver notícia de indivíduos em agressões'); await p.fill('#relIt_resumo', 'No local confirmou-se');
  const fim = ' por haver notícia de indivíduos em agressões. No local confirmou-se.';
  igual(await txt(), 'CCCO: Apoiar CSP 44.28, à Rua Inventada n.º 10' + fim + ' \nExpediente a cargo do CSP 44.28', 'um meio');
  igual(await rot(), 'NUIPC CSP 44.28 (opcional)|NPP CSP 44.28 (opcional)', 'nome do meio nas caixas');
  await p.fill('#relIt_com', 'Lima 44'); igual((await txt()).split(', à')[0], 'CCCO: Apoiar CSP 44.28, juntamente com Lima 44', 'outro meio por juntar'); await bt('➕');
  await p.fill('#relIt_com', 'P.D. 26.3'); await bt('➕'); await p.fill('#relIt_nuipc', '1234/26.0XXXXX');
  igual(await txt(), 'CCCO: Apoiar CSP 44.28, juntamente com Lima 44 e P.D. 26.3, à Rua Inventada n.º 10' + fim + ' \nExpediente a cargo do CSP 44.28 - NUIPC 1234/26.0XXXXX', 'vários meios e NUIPC');
  await p.screenshot({ path: path.join(sessao.SAIDA, 'relatorio_apoio.png') }); await p.evaluate(() => { const c = document.getElementById('relCorpo'); c.scrollTop = c.scrollHeight; }); await p.screenshot({ path: path.join(sessao.SAIDA, 'relatorio_apoio_fim.png') });
  await bt('Lima 44 ✕'); await p.fill('#relIt_com', 'Lima 50'); await bt('Gravar'); await p.waitForTimeout(400);
  const g = await p.evaluate(() => { const o = rel.ocorr[0]; return JSON.stringify({ a: o.apoio, m: o.meio, c: o.com, n: o._comNovo, r: o.resultado, t: relTextoOcorrencia(o), l: relLinhasServico(rel).some(x => /Apoiar CSP 44\.28/.test(x.txt)) }); });
  igual(g, JSON.stringify({ a: true, m: 'CSP 44.28', c: ['P.D. 26.3', 'Lima 50'], r: 'apo', t: 'CCCO: Apoiar CSP 44.28, juntamente com P.D. 26.3 e Lima 50, à Rua Inventada n.º 10' + fim + ' \nExpediente a cargo do CSP 44.28 - NUIPC 1234/26.0XXXXX', l: true }), 'gravado');
  igual(String(await p.locator('#relCorpo', { hasText: 'Apoio a CSP 44.28 · Rua Inventada n.º 10 · Expediente a cargo do CSP 44.28' }).count()), '1', 'linha na lista');
  // Outro apoio: sugestões, GPS, CSP apagado, sem procedimento; e voltar a ocorrência nossa
  await nova('10:00', '10:30'); await bt('Apoio a outro meio'); await bt('CSP 44.28'); igual(await p.inputValue('#relIt_meio'), 'CSP 44.28', 'sugestão dos últimos');
  await p.fill('#relIt_meio', ''); await p.evaluate(() => relGpsLocal()); igual(await txt(), 'CCCO: Apoiar outro meio, ao Largo Inventado n.º 3. \nExpediente a cargo do meio apoiado', 'GPS e meio por escrever');
  await p.fill('#relIt_meio', 'Lima 44'); await bt('Sem procedimento'); igual(await txt(), 'CCCO: Apoiar Lima 44, ao Largo Inventado n.º 3. \nSem Procedimento', 'sem procedimento');
  await p.fill('#relIt_origem', 'Esquadra'); await bt('Registado por nós'); await p.fill('#relIt_npp', '45/2026'); igual(await txt(), 'Esquadra: Apoiar Lima 44, ao Largo Inventado n.º 3. \nRegistado - NPP 45/2026', 'registado por nós');
  await bt('Ocorrência nossa'); igual(await txt(), 'Esquadra: Deslocação ao Largo Inventado n.º 3. \nRegistado - NPP 45/2026', 'de volta a ocorrência nossa'); igual(String(await p.locator('#relIt_meio').count()), '0', 'sem caixa do meio');
  await bt('Gravar'); await p.waitForTimeout(300); igual(await p.evaluate(() => JSON.stringify([rel.ocorr.length, 'meio' in rel.ocorr[1], 'apoio' in rel.ocorr[1]])), '[2,false,false]', 'ocorrência nossa gravada limpa');
  // Apoio na via pública
  await nova('11:00', '11:30'); await bt('Apoio a outro meio'); await p.fill('#relIt_meio', 'CSP 44.30'); await p.fill('#relIt_local', 'à Rua Inventada'); await p.fill('#relIt_num', '10'); await bt('Via pública');
  const via = async (t, m) => igual(await txt(), 'CCCO: Apoiar CSP 44.30, à Rua Inventada, via pública' + t + '. \nExpediente a cargo do CSP 44.30', m);
  await via(', em frente ao n.º 10', 'via pública com número'); igual(String(await p.locator('#relIt_andar').count()), '0', 'sem andar na via pública'); await p.locator('#relCorpo button', { hasText: 'Via pública' }).scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(sessao.SAIDA, 'relatorio_apoio_via.png') });
  await bt('Junto ao n.º'); await via(', junto ao n.º 10', 'junto'); await bt('Cruzamento com'); await via('', 'cruzamento por escrever'); await p.fill('#relIt_vtxt', 'Largo Fictício'); await via(', no cruzamento com o Largo Fictício', 'cruzamento');
  await bt('Gravar'); await p.waitForTimeout(300); const idv = await p.evaluate(() => rel.ocorr[2].id); await p.evaluate(id => relEditarItem('ocorr', id), idv); await p.waitForTimeout(200); await via(', no cruzamento com o Largo Fictício', 'abrir outra vez'); igual(await p.inputValue('#relIt_vtxt'), 'Largo Fictício', 'caixa do cruzamento');
  await bt('Morada'); igual((await txt()).split('\n')[0].trim(), 'CCCO: Apoiar CSP 44.30, à Rua Inventada n.º 10.', 'de volta a morada');
  await bt('Via pública'); await bt('Outra'); await p.fill('#relIt_vtxt', 'junto à paragem'); await via(', junto à paragem', 'outra'); await bt('Ocorrência nossa'); igual((await txt()).split('\n')[0].trim(), 'CCCO: Deslocação à Rua Inventada, via pública, junto à paragem.', 'via pública mantém-se na ocorrência nossa');
  // Via pública numa ocorrência nossa (v443)
  await nova('12:00', '12:30'); const l1 = async () => (await txt()).split('\n')[0].trim();
  igual(String(await p.locator('#relIt_andar').count()), '1', 'vem em Morada'); await p.fill('#relIt_num', ''); await bt('Via pública'); igual(await l1(), 'CCCO: Deslocação à via pública.', 'via pública sem rua');
  await p.evaluate(() => relGpsLocal()); igual(await l1(), 'CCCO: Deslocação ao Largo Inventado, via pública, em frente ao n.º 3.', 'GPS na via pública'); await p.fill('#relIt_motivo', 'por haver notícia de ruído');
  await p.screenshot({ path: path.join(sessao.SAIDA, 'relatorio_via_nossa.png') }); await bt('Gravar'); await p.waitForTimeout(300);
  const nv = await p.evaluate(() => { const o = rel.ocorr[rel.ocorr.length - 1]; return [o.via, o.vref, relLinhasServico(rel).some(x => x.txt.includes('Deslocação ao Largo Inventado, via pública, em frente ao n.º 3 por haver notícia de ruído'))].join(); }); igual(nv, 'true,frente,true', 'gravada e no relatório');
  await nova('13:00', '13:30'); igual(await p.inputValue('#relIt_origem') + '|' + await p.inputValue('#relIt_local'), 'CCCO|Deslocação à ', 'a seguinte volta ao normal');
  await b.close(); console.log(falhas.length ? 'FALHAS:\n - ' + falhas.join('\n - ') : 'APOIO: sem erros'); process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(String(e.message).slice(0, 900)); process.exit(1); });
