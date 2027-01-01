#!/usr/bin/env node
/* SIP — 📚 Legislação: verifica se as leis da app estão atualizadas.
   Para cada lei da lista (leis/lista.js) vai buscar a versão consolidada atual (PGD Lisboa) e compara com a da app:
   lista de diplomas que a alteraram, número de artigos e o texto de CADA artigo (sem contar espaços nem acentos).
   Não muda nada na app (só lê), a não ser com --gravar.

   Uso (na pasta do projeto):
     node leis/verificar.js              → relatório de todas as leis
     node leis/verificar.js cp cpp       → só estas
     node leis/verificar.js carreira     → só os documentos da «👮 Carreira e disciplina» (leis/carreira/)
     (os documentos com o campo drweb são lidos da página do Diário da República, com o Chromium)
     node leis/verificar.js --gravar     → também gera de novo os ficheiros das leis desatualizadas (menos o Código da Estrada)

   Depois, confirmar no Diário da República se saiu alguma alteração ainda não incluída na versão consolidada
   (a versão consolidada pode demorar alguns dias a ser atualizada). */
const fs = require('fs'), path = require('path'), https = require('https');
const LISTA = require('./lista.js');
const { ler, aparar, TODAS } = require('./gerar_lei.js');   // TODAS: leis + documentos da «👮 Carreira e disciplina»

function baixar(url, tent = 4) {
  return new Promise((res, rej) => {
    const ir = (n) => https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (SIP verificador)' }, timeout: 120000 }, (r) => {
      if (r.statusCode !== 200) { r.resume(); return n > 1 ? setTimeout(() => ir(n - 1), 4000) : rej(new Error('HTTP ' + r.statusCode)); }
      const p = []; r.on('data', (d) => p.push(d)); r.on('end', () => { const b = Buffer.concat(p); if (b.length < 5000 && n > 1) setTimeout(() => ir(n - 1), 4000); else res(b); });
    }).on('error', (e) => (n > 1 ? setTimeout(() => ir(n - 1), 4000) : rej(e)));
    ir(tent);
  });
}
const texto = (b) => { const u = b.toString('utf8'); return u.includes('\uFFFD') ? b.toString('latin1') : u; };
const dobra = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const chave = (n) => { const m = String(n).match(/^\s*(\d+)\s*\.?\s*º?\s*(?:-\s*([A-Z]{1,2}))?\s*$/); return m ? m[1] + (m[2] ? '-' + m[2] : '') : String(n).trim().toUpperCase(); };
// O aviso dos quadros em imagem (posto por gerar_lei.js) não é texto da lei: não conta na comparação
const AVISO_IMG = /^\((Quadro em imagem|Este artigo tem também um quadro)/;
function artigos(obj) {
  const M = {}; const ini = obj.ic != null && !obj.formato ? 0 : 0;
  obj.b.forEach((b, i) => { if (b[0] === 'a' && (obj.ic == null || i > obj.ic || obj.id !== 'ce')) { const k = chave(b[1]); if (!M[k]) M[k] = { num: b[1], tit: b[2] || '', t: dobra((b[2] || '') + ' ' + (b[3] || []).filter((l) => !AVISO_IMG.test(l)).join(' ')) }; } });
  return M;
}
function atual(info) {
  if (info.ce) { global.window = global; delete require.cache[require.resolve('../codigo_estrada.js')]; require('../codigo_estrada.js'); const ce = global.TR_CE; const b = ce.b.filter((x, i) => i > ce.ic); return { id: 'ce', b, ultima: ce.ultima, nAlteracoes: ce.nAlteracoes }; }
  global.window = global; global.SIP_LEIS = global.SIP_LEIS || {};
  const f = path.join(__dirname, info.pasta || '', info.id + '.js'); if (!fs.existsSync(f)) return null;
  delete require.cache[require.resolve(f)]; require(f);
  return global.SIP_LEIS[info.id];
}

(async () => {
  const args = process.argv.slice(2), gravar = args.includes('--gravar');
  const ids = args.filter((a) => !a.startsWith('--'));
  const leis = TODAS.filter((l) => l.pgd && (!ids.length || ids.includes(l.id) || (ids.includes('carreira') && l.pasta === 'carreira')));
  const resumo = [];
  for (const info of leis) {
    process.stdout.write(`\n▶ ${info.nome} … `);
    let novo;
    try { novo = aparar(info, ler(texto(await baixar(`https://www.pgdlisboa.pt/leis/lei_print_articulado.php?tabela=leis&artigo_id=&nid=${info.pgd}&nversao=&tabela=leis`)))); }
    catch (e) { console.log('NÃO FOI POSSÍVEL LER O SITE (' + e.message + ')'); resumo.push([info, 'erro']); continue; }
    const app = atual(info);
    if (!app) { console.log('sem ficheiro na app'); resumo.push([info, 'falta']); continue; }
    const A = artigos(app), N = artigos({ b: novo.b });
    const altApp = new Set(app.alteracoes || []), novas = (novo.meta.alteracoes || []).filter((x) => !altApp.has(x));
    const ultApp = dobra(app.ultima || ''), ultNova = dobra(novo.meta.ultima || '');
    const mud = [], ent = [], sai = [];
    Object.keys(N).forEach((k) => { if (!A[k]) ent.push(N[k].num); else if (A[k].t !== N[k].t) mud.push(N[k].num); });
    Object.keys(A).forEach((k) => { if (!N[k]) sai.push(A[k].num); });
    const igual = ultApp === ultNova && !mud.length && !ent.length && !sai.length;
    const declarados = novo.meta.artigosDeclarados, lidos = novo.b.filter((x) => x[0] === 'a').length;
    console.log(igual ? '✅ ATUALIZADA' : '⚠️  DESATUALIZADA');
    console.log(`   Na app: última alteração ${app.ultima || '?'} · ${Object.keys(A).length} artigos`);
    console.log(`   Agora:  última alteração ${novo.meta.ultima || '?'} · ${lidos} artigos${declarados && declarados !== lidos ? ` (⚠️ a página diz ${declarados})` : ''}`);
    if (info.ce) { const n = (novo.meta.alteracoes || []).length; if (n !== app.nAlteracoes) console.log(`   Diplomas que alteraram: app ${app.nAlteracoes}, agora ${n}`); }
    else if (novas.length) console.log('   Diplomas novos: ' + novas.join('; '));
    if (mud.length) console.log(`   Artigos com texto diferente (${mud.length}): ` + mud.slice(0, 40).join(', ') + (mud.length > 40 ? '…' : ''));
    if (ent.length) console.log(`   Artigos novos (${ent.length}): ` + ent.join(', '));
    if (sai.length) console.log(`   Artigos que deixaram de existir (${sai.length}): ` + sai.join(', '));
    resumo.push([info, igual ? 'ok' : 'velha', { novo, mud, ent, sai }]);
    if (!igual && gravar && !info.ce) { require('./gerar_lei.js'); const { execFileSync } = require('child_process'); const tmp = path.join(require('os').tmpdir(), 'sip_' + info.id + '.html'); fs.writeFileSync(tmp, await baixar(`https://www.pgdlisboa.pt/leis/lei_print_articulado.php?tabela=leis&artigo_id=&nid=${info.pgd}&nversao=&tabela=leis`)); console.log('   ' + execFileSync(process.execPath, [path.join(__dirname, 'gerar_lei.js'), info.id, tmp]).toString().trim()); fs.unlinkSync(tmp); }
    await new Promise((r) => setTimeout(r, 1500));
  }
  // Documentos sem versão consolidada (texto do PDF oficial do Diário da República): confere o ficheiro com o PDF
  // e lembra que as alterações têm de ser procuradas no Diário da República
  const dr = require('./gerar_dr.js');
  for (const info of TODAS.filter((l) => l.dr && (!ids.length || ids.includes(l.id) || (ids.includes('carreira') && l.pasta === 'carreira')))) {
    process.stdout.write(`\n▶ ${info.nome} … `);
    try {
      const novo = dr.ler(dr.pdfParaTexto(await dr.baixar(info.dr.pdf)), info.dr), app = atual(info);
      const A = artigos(app), N = artigos({ b: novo.b });
      const dif = Object.keys(N).filter((k) => !A[k] || A[k].t !== N[k].t).concat(Object.keys(A).filter((k) => !N[k]));
      console.log(dif.length ? '⚠️  O FICHEIRO NÃO BATE CERTO COM O PDF: ' + dif.join(', ') : '📄 igual ao PDF do Diário da República');
      console.log(`   ${info.dr.diploma} (${info.dr.publicacao}) · sem versão consolidada: confirmar no Diário da República se foi alterado ou revogado`);
      resumo.push([info, dif.length ? 'velha' : 'pdf']);
    } catch (e) { console.log('NÃO FOI POSSÍVEL LER O PDF (' + e.message + ')'); resumo.push([info, 'erro']); }
  }
  // Documentos tirados da página oficial do Diário da República (versão consolidada, ou o original se nunca foi alterado):
  // lê a página de novo e compara a lista de alterações e o texto de cada artigo
  const web = TODAS.filter((l) => l.drweb && (!ids.length || ids.includes(l.id) || (ids.includes('carreira') && l.pasta === 'carreira')));
  if (web.length) {
    const dw = require('./gerar_dr_web.js');
    for (const info of web) {
      process.stdout.write(`\n▶ ${info.nome} … `);
      try {
        const novo = dw.ler(await dw.lerPagina(info.drweb.pagina), info.drweb), app = atual(info);
        if (!app) { console.log('sem ficheiro na app'); resumo.push([info, 'falta']); continue; }
        const A = artigos(app), N = artigos({ b: novo.b });
        const mud = Object.keys(N).filter((k) => A[k] && A[k].t !== N[k].t).map((k) => N[k].num), ent = Object.keys(N).filter((k) => !A[k]).map((k) => N[k].num), sai = Object.keys(A).filter((k) => !N[k]).map((k) => A[k].num);
        const novas = (novo.meta.alteracoes || []).filter((x) => !(app.alteracoes || []).includes(x));
        const igual = !mud.length && !ent.length && !sai.length && !novas.length;
        console.log(igual ? '✅ ATUALIZADA (Diário da República)' : '⚠️  DESATUALIZADA');
        console.log(`   ${info.drweb.diploma} · ${novo.meta.alteracoes.length ? 'última alteração ' + novo.meta.ultima : 'sem alterações na página do Diário da República'}`);
        if (novas.length) console.log('   Diplomas novos: ' + novas.join('; '));
        if (mud.length) console.log(`   Artigos com texto diferente (${mud.length}): ` + mud.slice(0, 40).join(', '));
        if (ent.length) console.log(`   Artigos novos (${ent.length}): ` + ent.join(', '));
        if (sai.length) console.log(`   Artigos que deixaram de existir (${sai.length}): ` + sai.join(', '));
        if (!/legislacao-consolidada/.test(info.drweb.pagina)) console.log('   Texto original (sem versão consolidada): confirmar no separador «Modificações» da página se entretanto foi alterado');
        resumo.push([info, igual ? 'ok' : 'velha']);
        if (!igual && gravar) console.log('   ' + require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'gerar_dr_web.js'), info.id]).toString().trim());
      } catch (e) { console.log('NÃO FOI POSSÍVEL LER A PÁGINA (' + e.message + ')'); resumo.push([info, 'erro']); }
    }
  }
  const velhas = resumo.filter((r) => r[1] === 'velha'), erros = resumo.filter((r) => r[1] === 'erro' || r[1] === 'falta');
  console.log('\n==== RESUMO ====');
  console.log(`Atualizadas: ${resumo.filter((r) => r[1] === 'ok').length} de ${resumo.filter((r) => r[1] !== 'pdf').length}`);
  const pdfs = resumo.filter((r) => r[1] === 'pdf'); if (pdfs.length) console.log('Tirados do PDF do Diário da República (confirmar alterações à mão): ' + pdfs.map((r) => r[0].nome).join(', '));
  if (velhas.length) console.log('Desatualizadas: ' + velhas.map((r) => r[0].nome).join(', '));
  if (erros.length) console.log('Não verificadas: ' + erros.map((r) => r[0].nome).join(', '));
  console.log('Falta ainda: confirmar no Diário da República se há alterações publicadas depois da última alteração de cada lei.');
  process.exitCode = velhas.length || erros.length ? 1 : 0;
})();
