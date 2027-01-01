#!/usr/bin/env node
/* SIP — 📚 Legislação: gera o ficheiro de um diploma a partir da PÁGINA OFICIAL do Diário da República
   (diariodarepublica.pt), para o que não está na PGD Lisboa. Usa a versão consolidada quando existe
   (já com as alterações) ou o texto do ato original quando o diploma nunca foi alterado.
   O site do Diário da República só mostra o texto num navegador: o programa abre a página no Chromium
   (Playwright) e lê o texto. Nada é escrito à mão.

   Uso (na pasta do projeto):
     node leis/gerar_dr_web.js gnr_estatuto      → um documento (campo drweb em leis/lista.js ou leis/carreira/lista.js)
     node leis/gerar_dr_web.js carreira          → todos os documentos com o campo drweb
     node leis/gerar_dr_web.js gnr_estatuto pagina.txt → usa o texto de uma página já guardada

   Campo drweb (em «anexo», o começo do título do regulamento aprovado, quando a página não escreve «ANEXO»): { pagina: endereço da versão consolidada ou do ato original no diariodarepublica.pt,
                  diploma: como aparece na app, antes: nome do bloco com o texto do diploma que aprova o anexo
                  (quando o diploma tem artigos próprios e um anexo com outra numeração; ex.: 'Lei n.º 145/99') }
   Depois de gerar: conferir o número de artigos com o PDF do Diário da República e correr node testes/legislacao.js. */
const fs = require('fs'), path = require('path');
const LISTA = require('./gerar_lei.js').TODAS;   // leis + documentos da «👮 Carreira e disciplina»

async function lerPagina(url) {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage();
    await p.goto(url, { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {});
    await p.waitForTimeout(5000);
    for (let k = 0; k < 30; k++) { await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(300); }
    return await p.evaluate(() => document.body.innerText);
  } finally { await b.close(); }
}

const RX_ESTR = /^(Livro|Título|Capítulo|Secção|Subsecção|Parte|Divisão)\s+([IVXLCDM]+|\d+|único|única)(\s*-\s*[A-Z])?$/i;
const RX_ART = /^Artigo\s+(\d+\.º(?:-[A-Z]{1,2})?)$/;
const RX_ASSIN = /^(Visto e aprovado|Promulgad[oa] em|Publique-se|O Presidente da República|Referendad[oa] em|O Primeiro-Ministro|Aprovad[oa] em \d|O Presidente da Assembleia|Presidência do Conselho de Ministros, \d)/;
const RX_NOTA = /^(Alterado|Aditado|Revogado|Republicado|Retificado|Rectificado)\s+pel[oa]\/a\b/;
const AVISO_IMG = '(Quadro em imagem, que a app não consegue mostrar: consulte o texto oficial no Diário da República.)';

// «Alterado pelo/a Artigo 3.º do/a Lei n.º 66/2014 - Diário da República n.º 165/2014, Série I de 2014-08-28, em vigor a partir de 2014-09-27»
//  → «Alterado pelo art.º 3.º da Lei n.º 66/2014, de 28-08-2014 (em vigor a partir de 27-09-2014)»
function notaAlt(l) {
  const d = (x) => x.split('-').reverse().join('-');
  const m = l.match(/^(\S+) pel[oa]\/a (?:Artigo (\S+) do\/a )?(.+?) - Diário da República .*?(\d{4}-\d{2}-\d{2})(?:, em vigor a partir de (\d{4}-\d{2}-\d{2}))?$/);
  if (!m) return l.replace(/pel[oa]\/a /, 'pelo ').replace(/ do\/a /, ' da ');
  return `${m[1]} pelo ${m[2] ? 'art.º ' + m[2] + ' da ' : ''}${m[3]}, de ${d(m[4])}${m[5] ? ' (em vigor a partir de ' + d(m[5]) + ')' : ''}`;
}

function ler(txt, cfg) {
  const L = txt.split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const meta = { diploma: cfg.diploma, titulo: '', sumario: '', alteracoes: [], ultima: '', notas: [], artigosDeclarados: 0, publicacao: '' };
  // Diplomas que alteraram (versão consolidada): lista no topo, do mais recente para o original
  const iA = L.indexOf('Ver todos os detalhes'), iI = L.indexOf('Índice');
  if (iA >= 0 && iI > iA) {
    const ent = [];
    for (let i = iA + 1; i < iI; i++) if (/^\d{4}-\d{2}-\d{2}$/.test(L[i]) && L[i + 1]) ent.push({ data: L[i], nome: L[i + 1].replace(/\s+-\s+\d\.ª Série$/, '') });
    const alt = ent.slice(0, -1).reverse();   // sem o original; do mais antigo para o mais recente
    meta.alteracoes = alt.map((e) => e.nome + ' (' + e.data.split('-').reverse().join('-') + ')');
    if (alt.length) meta.ultima = meta.alteracoes[meta.alteracoes.length - 1];
  }
  const iS = L.indexOf('SUMÁRIO'); if (iS >= 0) { meta.sumario = L[iS + 1] || ''; meta.titulo = meta.sumario.replace(/\.$/, ''); }
  // «Diário da República n.º 58/2017, Série I de 2017-03-22» → «1.ª série, n.º 58, de 22 de março de 2017»
  const iP = L.findIndex((l) => /^Publicação:/.test(l));
  if (iP >= 0) {
    const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const m = L[iP].match(/n\.º (\d+)\/\d{4}, Série (I-[AB]|II|I) de (\d{4})-(\d{2})-(\d{2})/);
    meta.publicacao = m ? `${m[2] === 'II' ? '2.ª série' : '1.ª série' + (m[2].includes('-') ? m[2].slice(1) : '')}, n.º ${m[1]}, de ${+m[5]} de ${MES[m[4] - 1]} de ${m[3]}` : L[iP].replace(/^Publicação:\s*/, '');
  }
  const ini = L.indexOf('TEXTO'); if (ini < 0) throw new Error('A página não tem «TEXTO» (não abriu bem?)');
  let fim = L.findIndex((l, i) => i > ini && (/^A versão consolidada não tem valor legal/.test(l) || l === 'Serviços e Recursos'));
  if (fim < 0) fim = L.length;
  // Sem assinaturas: de «Visto e aprovado»/«Promulgado»… até ao anexo, à estrutura ou ao artigo seguinte
  const T = []; let ass = false;
  for (const l of L.slice(ini + 1, fim)) {
    if (l === 'Ver alterações ao texto') continue;
    if (RX_ASSIN.test(l)) { ass = true; continue; }
    if (ass && !(cfg.anexo && l.startsWith(cfg.anexo)) && !/^ANEXO\b/.test(l) && !RX_ART.test(l) && !RX_ESTR.test(l)) continue;
    ass = false; T.push(l);
  }
  // cfg.anexo: a página não escreve «ANEXO» antes do regulamento aprovado (só o título dele, em maiúsculas)
  if (cfg.anexo) {
    const k = T.findIndex((l) => l.startsWith(cfg.anexo)); if (k < 0) throw new Error('não encontrei o título do anexo');
    const p = T.findIndex((l) => RX_ART.test(l));                                    // o preâmbulo fica de fora
    const R = T.slice(p, k).map((l) => (RX_NOTA.test(l) ? '(' + notaAlt(l) + '.)' : l)).concat('ANEXO', T.slice(k)).filter((l) => l !== 'Notas').map((l) => (/^Anexo [IVX]+$/.test(l) ? l.toUpperCase() : l));
    T.length = 0; T.push(...R);
  }
  while (T.length && T[T.length - 1].length <= 2) T.pop();   // restos da página (ex.: botões «A» de tamanho de letra)
  // Diploma que aprova um anexo com artigos próprios: o texto do diploma fica num bloco à parte
  const temAnexoArt = (() => { const a = T.findIndex((l) => /^ANEXO\b/.test(l)); return a >= 0 && T.slice(a).some((l) => RX_ART.test(l)); })();
  const b = []; const antes = []; let art = null, emAnexo = false, comecou = false;
  for (let i = 0; i < T.length; i++) {
    const l = T[i];
    // «ANEXO A», «ANEXO B»… depois dos artigos do anexo: quadros (o site não mostra o quadro)
    if (/^ANEXO [A-Z0-9]{1,4}$/.test(l) && emAnexo && b.some((x) => x[0] === 'a')) {
      art = ['a', l, T[i + 1] && !/^\(ver |^Modelo /.test(T[i + 1]) ? T[++i] : '', []]; b.push(art); continue;
    }
    if (/^ANEXO\b/.test(l) && (temAnexoArt || comecou)) {
      emAnexo = true; art = null; comecou = true;
      const c = ['c', [l]]; let j = i + 1;
      if (T[j] && !RX_ART.test(T[j]) && !RX_ESTR.test(T[j]) && T[j].length < 200) { c[1].push(T[j]); j++; }
      if (T[j] && /^anexo$/i.test(T[j])) j++;   // a página repete «Anexo»
      b.push(c); i = j - 1;
      if (T[i + 1] && !RX_ART.test(T[i + 1]) && !RX_ESTR.test(T[i + 1])) { art = ['a', 'Introdução', '', []]; b.push(art); }   // texto antes do 1.º artigo do anexo
      continue;
    }
    if (temAnexoArt && !emAnexo) { antes.push(l); continue; }
    if (RX_ESTR.test(l) && l.length < 40) {
      comecou = true; art = null;
      const c = ['c', [l]]; if (T[i + 1] && !RX_ART.test(T[i + 1]) && !RX_ESTR.test(T[i + 1])) { c[1].push(T[i + 1]); i++; }
      b.push(c); continue;
    }
    const m = l.match(RX_ART);
    if (m) {
      comecou = true; art = ['a', m[1], '', []]; b.push(art); meta.artigosDeclarados++;
      const s = T[i + 1];
      if (s && !RX_ART.test(s) && !RX_ESTR.test(s) && !RX_NOTA.test(s) && !/^\d+ - |^[a-z]\) /.test(s) && !/[.;:]$/.test(s) && s.length < 200) { art[2] = s; i++; }
      continue;
    }
    if (/^QUADRO ANEXO\b/i.test(l)) { comecou = true; art = ['a', l, T[i + 1] && !/^\(ver /.test(T[i + 1]) ? T[++i] : '', []]; b.push(art); continue; }
    if (!comecou) continue;                                   // preâmbulo (como nas versões da PGD, não entra)
    if (RX_NOTA.test(l)) { b.push(['x', [notaAlt(l)], []]); continue; }
    if (cfg.anexo && /^Artigo \S+, .+ - Diário da República /.test(l)) { b.push(['x', ['Nota: ' + l], []]); continue; }
    if (!art) continue;
    art[3].push(/^\(ver ((quadro|modelos) no )?documento original\)$/i.test(l) ? AVISO_IMG : l);
  }
  if (antes.length) b.unshift(['a', cfg.antes || 'Diploma', 'Texto do diploma que aprova o anexo', antes.filter((l) => !/^(Lei|Decreto-Lei|Resolução do Conselho de Ministros) n\.º [\d/-]+$/.test(l) && !/^de \d+ de [a-zç]+$/i.test(l))]);
  // Notas «Alterado pelo…» de um artigo do diploma que aprova (sem número no anexo) não se perdem: já ficam a seguir ao artigo
  return { meta, b };
}

function escrever(info, dados, data) {
  const arts = dados.b.filter((x) => x[0] === 'a');
  const obj = Object.assign({ formato: 1, id: info.id, nome: info.nome, fonte: 'Diário da República (' + (/legislacao-consolidada/.test(info.drweb.pagina) ? 'versão consolidada' : 'texto original, sem alterações') + ')', obtido: data,
    nArtigos: arts.length, nAlteracoes: dados.meta.alteracoes.length }, dados.meta, { b: dados.b });
  const cab = `/* SIP — 📚 Legislação: ${info.nome} (${dados.meta.diploma}), texto da página oficial do Diário da República.\n   Gerado por leis/gerar_dr_web.js em ${data}; não editar à mão (para atualizar: node leis/gerar_dr_web.js ${info.id}). */\n`;
  const js = cab + `(window.SIP_LEIS = window.SIP_LEIS || {})[${JSON.stringify(info.id)}] = ${JSON.stringify(obj)};\n`;
  fs.writeFileSync(path.join(__dirname, info.pasta || '', info.id + '.js'), js);
  return { artigos: arts.length, kb: Math.round(js.length / 1024) };
}

async function gerar(id, ficheiro) {
  const info = LISTA.find((l) => l.id === id);
  if (!info || !info.drweb) throw new Error('Documento desconhecido (ou sem o campo drweb): ' + id);
  const txt = ficheiro ? fs.readFileSync(ficheiro, 'utf8') : await lerPagina(info.drweb.pagina);
  const dados = ler(txt, info.drweb);
  if (!dados.b.some((x) => x[0] === 'a')) throw new Error('Não encontrei artigos em ' + id);
  const r = escrever(info, dados, new Date().toISOString().slice(0, 10));
  console.log(`${id}: ${dados.meta.diploma} · ${dados.meta.artigosDeclarados} artigos · ${dados.meta.alteracoes.length} alteração(ões)${dados.meta.ultima ? ' · última: ' + dados.meta.ultima : ''} · ${r.kb} KB`);
}

if (require.main === module) {
  (async () => {
    const [id, fich] = process.argv.slice(2);
    if (!id) { console.log('Uso: node leis/gerar_dr_web.js <id|carreira> [pagina.txt]'); process.exit(1); }
    const ids = id === 'carreira' ? LISTA.filter((l) => l.drweb && l.pasta === 'carreira').map((l) => l.id) : [id];
    for (const i of ids) { try { await gerar(i, id === 'carreira' ? null : fich); } catch (e) { console.error(i + ': ERRO — ' + e.message); process.exitCode = 1; } }
  })();
}
module.exports = { ler, lerPagina };
