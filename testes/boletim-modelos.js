// Boletim de serviço por comando: caixa de seleção dos comandos nos Dados profissionais, modelos (brasão) criados no Painel,
// e o brasão certo no PDF (sem modelo: sem brasão do comando; Lisboa vem incorporado). Firebase simulado, dados inventados.
// Tem de acabar em «MODELOS: sem erros». Uso: node testes/boletim-modelos.js
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const sessao = require('./sessao.js');
const SAIDA = sessao.SAIDA;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
(async () => {
  const b = await chromium.launch(); const falhas = [];
  const ok = (c, m) => { if (!c) falhas.push(m); };
  const p = await (await b.newContext({ ...devices['Pixel 5'], viewport: { width: 393, height: 820 }, serviceWorkers: 'block' })).newPage();
  p.on('pageerror', e => falhas.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') falhas.push('console: ' + m.text().slice(0, 150)); });
  await sessao(p);
  await p.addInitScript(() => { localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); localStorage.setItem('sip_aspeto', 'novo'); });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
  await p.evaluate(async () => {
    await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); fecharAvisoCentral();
    window.__docs = {};
    const doc = k => ({ k });
    fbDb = { doc, collection: nome => ({ get: async () => { const l = Object.keys(__docs).filter(k => k.startsWith(nome + '/')).map(k => ({ id: k.split('/')[1], data: () => JSON.parse(JSON.stringify(__docs[k])) })); return { forEach: cb => l.forEach(cb) }; } }),
      batch: () => { const ops = []; return { set: (d, v) => ops.push(() => { __docs[d.k] = JSON.parse(JSON.stringify(v)); }), update: (d, v) => ops.push(() => { __docs[d.k] = { ...(__docs[d.k] || {}), ...v }; }), delete: d => ops.push(() => { delete __docs[d.k]; }), commit: async () => ops.forEach(f => f()) }; } };
    acessoAtual = { ...(acessoAtual || {}), admin: true, nome: 'Admin Teste' };
  });
  // Dados profissionais: caixa de seleção com os comandos
  await p.evaluate(() => { abrirAba('definicoes'); });
  await p.evaluate(() => { const c = document.getElementById('boxCfgDadosProf'); if (c) c.classList.add('open'); sincronizarDadosProf(); });
  const n = await p.locator('#dpComandoSel option').count();
  ok(n === 1 + 20 + 1, 'a caixa dos comandos devia ter 22 opções (vazio + 20 + Outro): ' + n);
  ok(await p.locator('#dpComandoSel optgroup').count() === 3, 'faltam os grupos Metropolitanos / Regionais / Distritais');
  await p.selectOption('#dpComandoSel', 'Metropolitano do Porto'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => cfg.dadosProf.comando === 'Metropolitano do Porto') && !(await p.isVisible('#dpComando')), 'escolher o comando não ficou nos dados');
  await p.selectOption('#dpComandoSel', '__outro'); await p.waitForTimeout(100);
  ok(await p.isVisible('#dpComando'), '«Outro» devia mostrar o campo para escrever');
  await p.evaluate(() => { cfg.dadosProf.comando = 'Metropolitano do Porto'; sincronizarDadosProf(); });
  // Outras fichas: a RVD-1L preenche o Comando por extenso; o que se escreve nela volta para a caixa
  ok(await p.evaluate(async () => { abrirRvd({ tipo: 'solta' }); await new Promise(r => setTimeout(r, 600)); const v = rvdA.av.comando; fecharRvd(); return v === 'Comando Metropolitano do Porto'; }), 'a ficha RVD não preencheu «Comando Metropolitano do Porto»');
  ok(await p.evaluate(() => { cfg.dadosProf.comando = ''; lembrarAvaliadorRvd({ av: { comando: 'Comando Distrital de Faro' }, sup: {} }); return cfg.dadosProf.comando === 'Distrital de Faro' && document.getElementById('dpComandoSel').value === 'Distrital de Faro'; }), 'o comando escrito na RVD não voltou para a caixa dos Dados profissionais');
  await p.evaluate(() => { cfg.dadosProf.comando = 'Metropolitano do Porto'; sincronizarDadosProf(); });
  // PDF: nº de imagens da página 1 com / sem brasão do comando
  const imgs = async (comando, forcado) => p.evaluate(async ([c, f]) => {
    await relCarregarPdfLib(); if (!relModeloBytes) relModeloBytes = await (await fetch('modelos/boletim.pdf')).arrayBuffer();
    const R = { id: 1, modo: 'auto', data: '2026-12-10', tIni: '08:00', tFim: '16:00', comando: c, divisao: '1.ª Divisão', esquadra: '1.ª Esquadra', condutor: { nome: 'A', ag: '1' }, chefe: { nome: 'B', ag: '2' }, matricula: 'AA00AA', tipoViat: 'X', kmIni: '1', kmFim: '2', check: {}, mat: {}, ocorr: [], visib: [], outras: [], abast: [] };
    const bytes = await relMontarPdf(R, relModeloBytes, f ? JSON.parse(f) : undefined);
    const d = await PDFLib.PDFDocument.load(bytes), pg = d.getPage(0), xo = pg.node.Resources().lookup(PDFLib.PDFName.of('XObject'), PDFLib.PDFDict);
    return xo.keys().length;
  }, [comando, forcado || '']);
  const lisboa = await imgs('Metropolitano de Lisboa'), porto = await imgs('Metropolitano do Porto');
  ok(lisboa === porto + 1, `Lisboa devia ter o brasão e o Porto não (imagens: ${lisboa} / ${porto})`);
  // Painel: criar um modelo para o Porto e os distritais de Faro
  await p.evaluate(() => { document.getElementById('modalAdmin').classList.add('open'); mudarAbaAdmin('relmod'); }); await p.waitForTimeout(500);
  ok(await p.locator('#adminCorpo', { hasText: 'Modelos do relatório de serviço' }).count() === 1, 'o separador «Relatório» não abriu');
  await p.click('text=➕ Novo modelo'); await p.waitForTimeout(200);
  ok(await p.locator('.rmCmd').count() === 20, 'a lista de comandos do modelo devia ter 20');
  await p.click('text=Guardar e enviar a todos'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => Object.keys(__docs).filter(k => k.startsWith('relModelos/')).length === 0), 'guardou um modelo sem nome nem brasão');
  await p.fill('#rmNome', 'Modelo Norte (teste)');
  const f = path.join(SAIDA, 'brasao_teste.png'); fs.mkdirSync(SAIDA, { recursive: true }); fs.writeFileSync(f, PNG);
  await p.setInputFiles('.admin-item input[type=file]', f); await p.waitForTimeout(500);
  ok(await p.evaluate(() => /^data:image\/png/.test(relModAdmin.ed.img)), 'a imagem do brasão não foi lida');
  await p.check('.rmCmd[value="Metropolitano do Porto"]'); await p.check('.rmCmd[value="Distrital de Faro"]');
  await p.screenshot({ path: path.join(SAIDA, 'boletim_modelo_form.png'), fullPage: true });
  await p.click('text=Pré-visualizar'); await p.waitForTimeout(3500);
  ok(await p.evaluate(() => document.getElementById('modalRelPdf').classList.contains('open')) && await p.locator('#relPdfPaginas canvas').count() >= 1, 'a pré-visualização do modelo não abriu');
  await p.screenshot({ path: path.join(SAIDA, 'boletim_modelo_previa.png') });
  await p.evaluate(() => document.getElementById('modalRelPdf').classList.remove('open'));
  await p.click('text=Guardar e enviar a todos'); await p.waitForTimeout(600);
  const d = await p.evaluate(() => ({ v: __docs['config/geral'] && __docs['config/geral'].relModV, m: Object.entries(__docs).filter(([k]) => k.startsWith('relModelos/')).map(([, x]) => x), loc: relModCache }));
  ok(d.v && d.m.length === 1 && d.m[0].comandos.length === 2 && d.m[0].nome === 'Modelo Norte (teste)' && d.loc && d.loc.v === d.v && d.loc.lista.length === 1, 'o modelo não ficou guardado / sincronizado: ' + JSON.stringify(d).slice(0, 200));
  ok(await p.locator('#adminCorpo', { hasText: 'Modelo Norte (teste)' }).count() === 1, 'o modelo não aparece na lista do Painel');
  await p.screenshot({ path: path.join(SAIDA, 'boletim_modelo_lista.png'), fullPage: true });
  // Com o modelo, o Porto passa a ter brasão; Beja (sem modelo) não
  ok(await imgs('Metropolitano do Porto') === porto + 1 && await imgs('Distrital de Faro') === porto + 1 && await imgs('Distrital de Beja') === porto, 'o brasão do modelo não saiu só nos comandos associados');
  // Outro modelo não pode repetir um comando já usado
  await p.click('text=➕ Novo modelo'); await p.waitForTimeout(200);
  ok(await p.locator('.rmCmd[value="Distrital de Faro"]').isDisabled(), 'um comando já usado devia ficar desativado');
  await p.click('#adminCorpo button:has-text("Cancelar")'); await p.waitForTimeout(100);
  // Apagar
  await p.evaluate(() => { window.confirm = () => true; }); await p.click('#adminCorpo button:has-text("Apagar")'); await p.waitForTimeout(300); await p.click('#btnConfirmarAcao'); await p.waitForTimeout(600);
  ok(await p.evaluate(() => Object.keys(__docs).filter(k => k.startsWith('relModelos/')).length === 0 && relModCache.lista.length === 0), 'apagar o modelo não o retirou');
  ok(await imgs('Metropolitano do Porto') === porto, 'depois de apagar, o Porto devia voltar a sair sem brasão');
  await b.close();
  console.log(falhas.length ? 'FALHAS:\n - ' + falhas.join('\n - ') : 'MODELOS: sem erros');
  process.exit(falhas.length ? 1 : 0);
})();
