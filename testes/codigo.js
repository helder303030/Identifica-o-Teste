// 📖 Código da Estrada (Trânsito): leitor com pesquisa (sombreado, ▲▼, contador, ir ao artigo) e
// Painel → 📖 Código: carregar um PDF (inventado, no formato da versão consolidada), ver o que mudou,
// publicar (Firebase simulado, em partes), atualizar outro telemóvel e repor o texto incluído na app.
// Tem de acabar em «CODIGO: sem erros». Uso: node testes/codigo.js
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const sessao = require('./sessao.js');
const { PDFDocument, StandardFonts } = require('../vendor/pdf-lib.min.js');

// ---- PDF inventado, com a mesma arrumação do PDF da versão consolidada ----
// linhas: [texto] ou [texto esquerda, texto direita] (quadro das alterações em 2 colunas)
async function criarPdf(linhas) {
  const doc = await PDFDocument.create(), f = await doc.embedFont(StandardFonts.Helvetica);
  let pg = null, y = 0;
  for (const l of linhas) {
    if (!pg || y < 40) { pg = doc.addPage([595, 841]); y = 805; }
    if (l === '') { y -= 8; continue; }
    if (Array.isArray(l)) { pg.drawText(l[0], { x: 80, y, size: 9, font: f }); if (l[1]) pg.drawText(l[1], { x: 345, y, size: 9, font: f }); }
    else pg.drawText(l, { x: 74, y, size: 9, font: f });
    y -= 10.3;
  }
  return Buffer.from(await doc.save());
}
function codigoInventado(versao) {
  const n = 160, L = [`[ Nº de artigos: ${n + (versao === 2 ? 1 : 0)} ]`, 'DL n.º 114/94, de 03 de Maio (versão actualizada)', 'CÓDIGO DA ESTRADA', 'Contém as seguintes alterações:',
    '- DL n.º 1/2001, de 01 de Janeiro', versao === 2 ? '- Lei n.º 2/2031, de 02 de Fevereiro' : '- Lei n.º 1/2030, de 01 de Janeiro', '',
    'SUMÁRIO', 'Aprova o Código da Estrada (texto inventado para os testes)', '', 'Artigo 1.º', 'É aprovado o Código da Estrada, texto inventado.', '',
    'CÓDIGO DA ESTRADA', 'TÍTULO I', 'Disposições gerais', 'CAPÍTULO I', 'Princípios gerais'];
  for (let i = 1; i <= n; i++) {
    if (i === 80) L.push('TÍTULO II', 'Do trânsito inventado');
    L.push('', `Artigo ${i}.º`, `Título inventado do artigo ${i}`);
    if (i === 7) L.push('1 - O condutor de um veículo inventado deve parar sempre que a sinalização inventada o indique e só pode', 'retomar a marcha depois de verificar que o pode fazer sem perigo.', '2 - Quem infringir o disposto no número anterior é sancionado com coima de (euro) 60 a (euro) 300.');
    else L.push(`1 - Texto inventado do artigo ${i}, com a palavra zebra${i}.`, (i === 5 || i === 81) && versao === 2 ? '2 - Coima de (euro) 250 a (euro) 1250 (texto alterado).' : `2 - Coima de (euro) 60 a (euro) 300.`);
    L.push('', ['Contém as alterações introduzidas pelos seguintes diplomas:', 'Versões anteriores deste artigo:'], ['- DL n.º 1/2001, de 01 de Janeiro', '- 1ª versão: DL n.º 114/94, de 03 de Maio']);
    if (i === 100 && versao === 2) L.push('', 'Artigo 100.º-A', 'Artigo novo inventado', 'Texto do artigo novo com a palavra girafa.', '', 'Aditado pelo seguinte diploma: Lei n.º 2/2031, de 02 de Fevereiro');
  }
  return L;
}

(async () => {
  const SAIDA = path.join(sessao.SAIDA, 'codigo'); fs.mkdirSync(SAIDA, { recursive: true });
  const F1 = path.join(SAIDA, 'codigo1.pdf'), F2 = path.join(SAIDA, 'codigo2.pdf'), FX = path.join(SAIDA, 'outro.pdf');
  fs.writeFileSync(F1, await criarPdf(codigoInventado(1)));
  fs.writeFileSync(F2, await criarPdf(codigoInventado(2)));
  fs.writeFileSync(FX, await criarPdf(['Um documento qualquer', 'que não é o Código da Estrada.']));

  const b = await chromium.launch(); const falhas = [];
  const ok = (c, m) => { if (!c) falhas.push(m); };
  for (const novo of [true, false]) {
    const tag = novo ? 'NOVO' : 'CLASSICO';
    const p = await (await b.newContext({ ...devices['Pixel 5'], viewport: { width: 393, height: 820 }, serviceWorkers: 'block' })).newPage();
    p.on('pageerror', e => falhas.push(tag + ' pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') falhas.push(tag + ' console: ' + m.text().slice(0, 150)); });
    await sessao(p);
    await p.addInitScript((novo) => { localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); if (novo) localStorage.setItem('sip_aspeto', 'novo'); }, novo);
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
    await p.evaluate(async () => {
      await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); fecharAvisoCentral();
      // Firebase simulado (só o que o Código da Estrada usa)
      window.__docs = { 'config/geral': { adminUid: 't' } };
      const doc = k => ({ k, get: async () => ({ exists: k in __docs, data: () => JSON.parse(JSON.stringify(__docs[k])) }) });
      fbDb = { doc, batch: () => { const ops = []; return { set: (d, v) => ops.push(() => { __docs[d.k] = JSON.parse(JSON.stringify(v)); }), update: (d, v) => ops.push(() => { const o = { ...(__docs[d.k] || {}), ...v }; Object.keys(v).forEach(k => { if (v[k] && v[k].__apagar) delete o[k]; }); __docs[d.k] = o; }), delete: d => ops.push(() => { delete __docs[d.k]; }), commit: async () => ops.forEach(f => f()) }; } };
      window.firebase = window.firebase || {}; firebase.firestore = firebase.firestore || {}; firebase.firestore.FieldValue = firebase.firestore.FieldValue || { delete: () => ({ __apagar: true }) };
      acessoAtual = { ...(acessoAtual || {}), admin: true, nome: 'Admin Teste' };
    });
    const abrirLeitor = async () => {
      await p.evaluate(() => { abrirAba('transito'); trComecar(); trVoltar(); }); await p.waitForTimeout(150);
      await p.click('#trRaiz button:has-text("Código da Estrada")');
      await p.waitForSelector('#ceTexto', { timeout: 10000 });
    };
    const pesquisar = async (q) => { await p.fill('#ceQ', q); await p.waitForTimeout(450); return p.textContent('#ceN'); };

    // 1) Leitor com o texto incluído na app
    await abrirLeitor();
    let txt = await p.locator('#trRaiz').innerText();
    ok(/199 artigos/.test(txt) && /texto incluído na app/.test(txt) && /Lei n\.º 24\/2025/.test(txt), tag + ': o leitor não mostra a versão do texto incluído: ' + txt.slice(0, 300));
    ok(await p.locator('#ceTexto .ce-art').count() >= 199 && /Artigo 85\.º/.test(txt) && /Documentos de que o condutor deve ser portador/.test(txt), tag + ': faltam artigos no leitor');
    ok(await pesquisar('radiotelefonicos') === '1 de 1' && await p.locator('#ceTexto mark').count() === 1, tag + ': pesquisa sem acentos não encontrou «radiotelefónicos»');
    const nCoima = await pesquisar('Coima');
    const total = +(nCoima.match(/de (\d+)/) || [])[1];
    ok(total > 100 && await p.locator('#ceTexto mark').count() === total && await p.locator('#ceTexto mark.ce-cur').count() === 1, tag + ': pesquisa de «coima» com poucos resultados: ' + nCoima);
    await p.click('#ceSeg'); await p.waitForTimeout(150);
    ok(await p.textContent('#ceN') === `2 de ${total}`, tag + ': ▼ não passou para o 2.º resultado: ' + await p.textContent('#ceN'));
    const vis = await p.evaluate(() => { const r = document.querySelector('#ceTexto mark.ce-cur').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; });
    ok(vis, tag + ': o resultado atual não ficou à vista');
    await p.click('#ceAnt'); await p.click('#ceAnt'); await p.waitForTimeout(150);
    ok(await p.textContent('#ceN') === `${total} de ${total}`, tag + ': ▲ não deu a volta ao último: ' + await p.textContent('#ceN'));
    await p.press('#ceQ', 'Enter'); await p.waitForTimeout(100);
    ok(await p.textContent('#ceN') === `1 de ${total}`, tag + ': Enter não passou ao seguinte');
    await p.screenshot({ path: path.join(SAIDA, tag.toLowerCase() + '-pesquisa.png') });
    ok(/Sem resultados/.test(await pesquisar('xyzxyz')) && await p.locator('#ceTexto mark').count() === 0, tag + ': pesquisa sem resultados mal indicada');
    await pesquisar('art. 85');
    ok(await p.locator('#ceIrArt button').count() === 1, tag + ': falta o botão para ir ao art.º 85.º');
    await p.click('#ceIrArt button'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => { const r = document.getElementById('ceA-85__').getBoundingClientRect(); return r.top >= -5 && r.top < innerHeight / 2; }), tag + ': não foi ao art.º 85.º');
    await p.fill('#ceQ', ''); await p.waitForTimeout(400);
    await p.evaluate(() => trVoltar()); await p.waitForTimeout(100);
    ok(await p.locator('#trRaiz button:has-text("Começar")').count() === 1, tag + ': voltar do leitor não voltou ao início do Trânsito');

    // Artigo do Código aberto na consulta: mostra o texto do PDF e abre-o no leitor
    await p.evaluate(() => { trConsulta(); }); await p.waitForFunction(() => window.TR_LEI, null, { timeout: 8000 });
    await p.evaluate(() => { const i = window.TR_LEI.arts.findIndex(a => a[0] === 'CE' && a[1] === '85.º'); trVer('a' + i); }); await p.waitForTimeout(300);
    txt = await p.locator('#trRaiz').innerText();
    ok(/Texto do Código da Estrada/.test(txt) && /Documento legal de identificação pessoal/.test(txt), tag + ': o art.º 85.º da consulta não mostra o texto do PDF: ' + txt.slice(0, 200));
    await p.click('#trRaiz button:has-text("Ver no Código da Estrada")'); await p.waitForTimeout(300);
    ok(await p.locator('#ceTexto').count() === 1 && await p.evaluate(() => { const r = document.getElementById('ceA-85__').getBoundingClientRect(); return r.top >= -5 && r.top < innerHeight / 2; }), tag + ': «Ver no Código da Estrada» não abriu no art.º 85.º');
    await p.evaluate(() => trVoltar()); await p.waitForTimeout(100);
    ok(/Texto do Código da Estrada/.test(await p.locator('#trRaiz').innerText()), tag + ': voltar do leitor não voltou ao artigo');

    if (novo) {
      // Artigos do Código usados pela calculadora (lidos do próprio código): os principais e nada do Código Penal / RST
      const usa = await p.evaluate(async () => { await ceCarregarScript('codigo_estrada_pdf.js', () => !!window.CE_PDF); return CE_PDF.artigosCitados(await (await fetch('transito.js')).text()); });
      ok(['27.º', '81.º', '82.º', '84.º', '85.º', '121.º', '145.º', '146.º', '147.º', '148.º', '150.º', '173.º', '174.º'].every(n => usa.includes(n)) && !usa.includes('292.º') && !usa.includes('353.º'), 'artigos usados pela calculadora: ' + usa.join(' '));
      ok(JSON.stringify(await p.evaluate(() => CE_PDF.artigosCitados("a (art.os 60.º a 62.º) e art.º 21.º do RST, Código Penal, art.º 292.º, n.º 5 do artigo 161.º, CE 49.º // art.º 7.º"))) === '["49.º","60.º","61.º","62.º","161.º"]', 'leitura das referências aos artigos');
      // 2) Painel → 📖 Código: PDF que não é o Código → não deixa publicar
      await p.evaluate(() => { document.getElementById('modalAdmin').classList.add('open'); mudarAbaAdmin('codigo'); });
      await p.waitForSelector('#ceFicheiro', { state: 'attached' });
      ok(/Incluído na app/.test(await p.textContent('#adminCorpo')), 'o Painel não diz que o texto em uso é o incluído na app');
      await p.setInputFiles('#ceFicheiro', FX); await p.waitForSelector('#cePrevia .admin-item, #cePrevia .ct-aviso', { timeout: 15000 });
      txt = await p.textContent('#cePrevia');
      ok(/Não encontrei o início do Código/.test(txt) && await p.locator('#cePrevia button:has-text("Publicar para todos")').isDisabled(), 'um PDF que não é o Código deixava publicar: ' + txt.slice(0, 200));
      // PDF inventado (versão 1): lê, compara e publica
      await p.setInputFiles('#ceFicheiro', F1); await p.waitForSelector('#cePrevia button:has-text("Publicar para todos")', { timeout: 15000 });
      txt = await p.textContent('#cePrevia');
      ok(/PDF lido: 160 artigos/.test(txt) && /Lei n\.º 1\/2030/.test(txt) && /artigos alterados/.test(txt) && /deixaram de existir/.test(txt) && !/❌/.test(txt), 'leitura do PDF inventado: ' + txt.slice(0, 300));
      await p.screenshot({ path: path.join(SAIDA, 'admin-previa1.png') });
      await p.click('#cePrevia button:has-text("Publicar para todos")'); await p.waitForTimeout(600);
      const d1 = await p.evaluate(() => ({ meta: __docs['codigoEstrada/meta'], v: __docs['config/geral'].codigoEstradaV, p0: !!__docs['codigoEstrada/p0'], p1: !!__docs['codigoEstrada/p1'] }));
      ok(d1.meta && d1.meta.nArtigos === 160 && d1.meta.ultima === 'Lei n.º 1/2030, de 01 de Janeiro' && d1.v === d1.meta.v && d1.p0 && !d1.p1 && d1.meta.partes === 1 && d1.meta.ficheiro === 'codigo1.pdf', 'publicação no Firebase: ' + JSON.stringify(d1));
      ok(/Carregado pelo administrador/.test(await p.textContent('#adminCorpo')) && /Repor o texto incluído na app/.test(await p.textContent('#adminCorpo')), 'o Painel não mostra o texto publicado');
      // O leitor passa a usar o texto publicado
      await p.evaluate(() => fecharAdmin());
      await abrirLeitor();
      txt = await p.locator('#trRaiz').innerText();
      ok(/160 artigos/.test(txt) && /carregado pelo administrador/.test(txt) && /Lei n\.º 1\/2030/.test(txt), 'o leitor não usa o texto publicado: ' + txt.slice(0, 200));
      ok(await pesquisar('zebra160') === '1 de 1', 'pesquisa no texto publicado');
      ok(/O condutor de um veículo inventado deve parar sempre que a sinalização inventada o indique e só pode retomar a marcha/.test(txt), 'as linhas do mesmo parágrafo não foram juntas');
      ok(/TÍTULO II/.test(txt) && /Do trânsito inventado/.test(txt), 'faltam os títulos do PDF');
      await p.screenshot({ path: path.join(SAIDA, 'leitor-publicado.png') });
      await p.evaluate(() => trVoltar());

      // Versão 2: 1 artigo alterado e 1 novo
      await p.evaluate(() => { document.getElementById('modalAdmin').classList.add('open'); mudarAbaAdmin('codigo'); });
      await p.waitForSelector('#ceFicheiro', { state: 'attached' }); await p.waitForTimeout(200);
      await p.setInputFiles('#ceFicheiro', F2); await p.waitForSelector('#cePrevia button:has-text("Publicar para todos")', { timeout: 15000 });
      txt = await p.textContent('#cePrevia');
      ok(/🟡 2 artigos alterados · 🟢 1 novos · 🔴 0/.test(txt) && /Art\.º 5\.º/.test(txt) && /Art\.º 100\.º-A/.test(txt) && /Lei n\.º 2\/2031/.test(txt), 'comparação com o texto publicado: ' + txt.slice(0, 400));
      // Aviso: o art.º 81.º (álcool) é usado pela calculadora; o 5.º não (só nas perguntas e respostas)
      ok(/A calculadora usa um dos artigos alterados: art\.º 81\.º\./.test(txt) && /Art\.º 81\.º — Título inventado do artigo 81 \(🧮 calculadora/.test(txt) && !/Art\.º 5\.º — Título inventado do artigo 5 \(🧮/.test(txt), 'falta o aviso dos artigos usados pela calculadora: ' + txt.slice(0, 600));
      await p.click('#cePrevia summary:has-text("Art.º 5.º")');
      txt = await p.textContent('#cePrevia');
      ok(/Antes:[\s\S]*60 a \(euro\) 300[\s\S]*Agora:[\s\S]*250 a \(euro\) 1250/.test(txt), 'o artigo alterado não mostra antes e agora');
      await p.screenshot({ path: path.join(SAIDA, 'admin-previa2.png') });
      await p.click('#cePrevia button:has-text("Publicar para todos")'); await p.waitForTimeout(600);
      const v2 = await p.evaluate(() => __docs['config/geral'].codigoEstradaV);
      ok(v2 && v2 !== d1.v, 'a versão não mudou ao publicar de novo');
      ok(JSON.stringify(await p.evaluate(() => __docs['codigoEstrada/meta'].rever)) === '["81.º"]' && /Regras da calculadora a rever[\s\S]*art\.º 81\.º/.test(await p.textContent('#adminCorpo')), 'o Painel não guarda os artigos a rever na calculadora');
      // O texto anterior fica guardado como «PDF anterior»
      const da = await p.evaluate(() => ({ ant: __docs['codigoEstrada/ant_meta'], ap0: !!__docs['codigoEstrada/ant_p0'] }));
      ok(da.ant && /1\/2030/.test(da.ant.ultima) && da.ant.v === d1.v && da.ap0, 'o PDF anterior não ficou guardado: ' + JSON.stringify(da));
      ok(/PDF anterior[\s\S]*1\/2030[\s\S]*Voltar ao PDF anterior/.test(await p.textContent('#adminCorpo')) && /Apagar tudo/.test(await p.textContent('#adminCorpo')), 'o Painel não mostra o PDF anterior nem «Apagar tudo»');
      // Voltar ao anterior: troca os dois
      p.once('dialog', d => d.accept());
      await p.click('#adminCorpo button:has-text("Voltar ao PDF anterior")'); await p.waitForTimeout(600);
      const dv = await p.evaluate(async () => { const l = await window.sipCodigoEstradaPublicado(); return { u: __docs['codigoEstrada/meta'].ultima, a: __docs['codigoEstrada/ant_meta'].ultima, v: __docs['config/geral'].codigoEstradaV, mv: __docs['codigoEstrada/meta'].v, loc: l && l.nArtigos }; });
      ok(/1\/2030/.test(dv.u) && /2\/2031/.test(dv.a) && dv.v === dv.mv && dv.v !== v2 && dv.loc === 160, 'voltar ao PDF anterior: ' + JSON.stringify(dv));
      // E outra vez (volta ao 2/2031)
      p.once('dialog', d => d.accept());
      await p.waitForSelector('#adminCorpo button:has-text("Voltar ao PDF anterior")');
      await p.click('#adminCorpo button:has-text("Voltar ao PDF anterior")'); await p.waitForTimeout(600);
      const v2b = await p.evaluate(() => __docs['config/geral'].codigoEstradaV);
      ok(/2\/2031/.test(await p.evaluate(() => __docs['codigoEstrada/meta'].ultima)) && /1\/2030/.test(await p.evaluate(() => __docs['codigoEstrada/ant_meta'].ultima)), 'voltar outra vez não trocou os PDF');

      // Outro telemóvel (sem o texto guardado): sincroniza quando a versão muda
      await p.evaluate(async () => { await idbGravar('codigo_estrada', null); ceCache = undefined; window.dispatchEvent(new Event('sip-codigo-estrada')); });
      ok(await p.evaluate(async () => (await window.sipCodigoEstradaPublicado()) === null), 'o texto guardado não foi apagado para a simulação');
      await p.evaluate(async (v) => { await codigoEstradaSincronizar(v); }, v2b);
      const loc = await p.evaluate(async () => { const d = await window.sipCodigoEstradaPublicado(); return d && { n: d.nArtigos, u: d.ultima, pub: d.publicado }; });
      ok(loc && loc.n === 161 && /2\/2031/.test(loc.u) && loc.pub, 'a sincronização não trouxe o texto novo: ' + JSON.stringify(loc));
      await p.evaluate(() => fecharAdmin());
      await abrirLeitor();
      ok(await pesquisar('girafa') === '1 de 1', 'o leitor não mostra o artigo novo depois de sincronizar');
      ok(await p.locator('#ceTexto details').filter({ hasText: 'Aditado pelo seguinte diploma' }).count() === 1, 'falta a nota «Aditado pelo seguinte diploma»');
      await p.evaluate(() => trVoltar());

      // Repor o texto incluído na app
      await p.evaluate(() => { document.getElementById('modalAdmin').classList.add('open'); mudarAbaAdmin('codigo'); });
      await p.waitForSelector('#adminCorpo button:has-text("Repor o texto incluído na app")');
      p.once('dialog', d => d.accept());
      await p.click('#adminCorpo button:has-text("Repor o texto incluído na app")'); await p.waitForTimeout(600);
      const d3 = await p.evaluate(() => ({ meta: !!__docs['codigoEstrada/meta'], p0: !!__docs['codigoEstrada/p0'], v: __docs['config/geral'].codigoEstradaV, ant: (__docs['codigoEstrada/ant_meta'] || {}).ultima }));
      ok(!d3.meta && !d3.p0 && d3.v === undefined && /2\/2031/.test(d3.ant || ''), 'repor não apagou o texto publicado ou não o guardou como anterior: ' + JSON.stringify(d3));
      await p.evaluate(() => fecharAdmin());
      await abrirLeitor();
      ok(/199 artigos/.test(await p.locator('#trRaiz').innerText()), 'depois de repor, o leitor não voltou ao texto incluído');
      await p.evaluate(() => trVoltar());
      // Apagar tudo
      await p.evaluate(() => { document.getElementById('modalAdmin').classList.add('open'); mudarAbaAdmin('codigo'); });
      await p.waitForSelector('#adminCorpo button:has-text("Apagar tudo")');
      ok(!/Repor o texto incluído na app/.test(await p.textContent('#adminCorpo')) && /Voltar ao PDF anterior/.test(await p.textContent('#adminCorpo')), 'depois de repor, o Painel não mostra só o anterior');
      p.once('dialog', d => d.accept());
      await p.click('#adminCorpo button:has-text("Apagar tudo")'); await p.waitForTimeout(600);
      const d4 = await p.evaluate(() => Object.keys(__docs).filter(k => k.startsWith('codigoEstrada/')));
      ok(!d4.length && !/Apagar tudo|Voltar ao PDF anterior/.test(await p.textContent('#adminCorpo')), 'apagar tudo deixou documentos: ' + JSON.stringify(d4));
      await p.evaluate(() => fecharAdmin());
    }
    await p.close();
  }
  await b.close();
  if (falhas.length) { console.log('FALHAS:\n- ' + falhas.join('\n- ')); process.exit(1); }
  console.log('CODIGO: sem erros');
})();
