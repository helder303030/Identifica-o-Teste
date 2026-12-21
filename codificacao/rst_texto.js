#!/usr/bin/env node
/* SIP — 🚦 Trânsito: atualiza o texto do Regulamento de Sinalização do Trânsito em transito_lei.js (artigos da consulta e da
   conferência das coimas), a partir da VERSÃO CONSOLIDADA do Diário da República. Nada é escrito à mão; só mudam os artigos
   do RST (o Código da Estrada e os outros diplomas ficam iguais).

   Uso (na pasta do projeto):
     node codificacao/rst_texto.js                 → lê a página do Diário da República e mostra o que mudaria (não grava)
     node codificacao/rst_texto.js --gravar        → grava (só depois do «sim» do dono)
     node codificacao/rst_texto.js pagina.txt ...  → usa o texto de uma página já guardada

   Os artigos são os do Regulamento (anexo ao Decreto Regulamentar n.º 22-A/98), do 1.º ao 105.º, inteiros (sem cortes).
   Os artigos do decreto que aprova o Regulamento (1.º a 3.º) não entram: têm a mesma numeração e não são regras de trânsito.
   O site do Diário da República só mostra o texto num navegador: o programa abre a página no Chromium (Playwright).
   Depois de gravar: node testes/transito.js e node codificacao/gerar_rst.js --conferir. */
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..'), FICH = path.join(RAIZ, 'transito_lei.js');
const PAGINA = 'https://diariodarepublica.pt/dr/legislacao-consolidada/decreto-regulamentar/1998-169035729';

async function lerPagina(url) {
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  try {
    const p = await b.newPage();
    await p.goto(url, { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {});
    await p.waitForTimeout(6000);
    for (let k = 0; k < 40; k++) { await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(300); }
    return await p.evaluate(() => document.body.innerText);
  } finally { await b.close(); }
}

const RX_ESTR = /^(Livro|Título|Capítulo|Secção|Subsecção|Parte|Divisão)\s+([IVXLCDM]+|\d+|único|única)$/i;
const RX_NOTA = /^(Alterado|Aditado|Revogado|Republicado|Retificado|Rectificado)\s+pel[oa]\/a\b|^Ver alterações ao texto$/;

// Artigos do Regulamento: desde «REGULAMENTO DE SINALIZAÇÃO DO TRÂNSITO» até aos quadros do anexo
function artigos(txt) {
  const L = txt.split('\n').map((l) => l.trim());
  const i0 = L.findIndex((l) => /^REGULAMENTO DE SINALIZAÇÃO DO TRÂNSITO$/.test(l));
  if (i0 < 0) throw new Error('não encontrei o início do Regulamento na página');
  const out = []; let a = null;
  for (let i = i0 + 1; i < L.length; i++) {
    const l = L[i];
    if (/^Anexo$/i.test(l) && L[i + 1] === 'Quadros') break;
    if (!l || RX_NOTA.test(l) || /^Anexo$/.test(l)) continue;
    if (RX_ESTR.test(l)) { i++; continue; }                         // «Capítulo I» e o nome dele
    const m = l.match(/^Artigo\s+(\d+\.º(?:-[A-Z])?)$/);
    if (m) { a = { k: m[1], tit: L[i + 1] || '', lin: [] }; out.push(a); i++; continue; }
    if (a) a.lin.push(l);
  }
  return out;
}

async function main() {
  const args = process.argv.slice(2), grava = args.includes('--gravar'), guardado = args.find((x) => /\.txt$/i.test(x));
  const txt = guardado ? fs.readFileSync(guardado, 'utf8') : await lerPagina(PAGINA);
  const A = artigos(txt);
  // conferências: 105 artigos seguidos (mais os aditados), sem artigos vazios
  const nums = A.map((a) => parseInt(a.k, 10)), erros = [];
  for (let n = 1; n <= 105; n++) if (!nums.includes(n)) erros.push('falta o art.º ' + n + '.º');
  A.forEach((a) => { if (!a.lin.length || !a.tit) erros.push('art.º ' + a.k + ' vazio'); });
  if (new Set(A.map((a) => a.k)).size !== A.length) erros.push('artigos repetidos');
  if (erros.length) { console.log('ERROS:\n' + erros.join('\n')); process.exit(1); }

  const s = fs.readFileSync(FICH, 'utf8'), ctx = {}; new Function('window', s)(ctx);
  const T = ctx.TR_LEI, cab = s.slice(0, s.indexOf('window.TR_LEI = '));
  const velhos = T.arts.filter((x) => x[0] === 'RST'), V = {}; velhos.forEach((x) => { V[x[1]] = x; });
  const novos = A.map((a) => ['RST', a.k, a.tit, a.lin.join('\n')]);
  const mud = [], N = {}; novos.forEach((x) => { N[x[1]] = x; const v = V[x[1]]; if (!v) mud.push(`+ art.º ${x[1]} ${x[2]} (novo)`); else if (v[2] !== x[2] || v[3] !== x[3]) mud.push(`~ art.º ${x[1]} ${x[2]}${/\[…\]$/.test(v[3]) ? ' (estava cortado)' : v[2] !== x[2] ? ' (era: ' + v[2] + ')' : ''}`); });
  velhos.forEach((v) => { if (!N[v[1]]) mud.push(`− art.º ${v[1]} (sai)`); });
  console.log(`Regulamento no Diário da República: ${A.length} artigos · na app: ${velhos.length}\n` + (mud.length ? mud.join('\n') : 'Sem diferenças.'));
  if (!grava) { console.log('\n(Nada gravado. Para gravar, depois do «sim» do dono: acrescentar --gravar.)'); return; }
  // os artigos do RST ficam no mesmo sítio da lista (a seguir ao Código da Estrada)
  const i0 = T.arts.findIndex((x) => x[0] === 'RST');
  T.arts = T.arts.slice(0, i0).concat(novos, T.arts.slice(i0).filter((x) => x[0] !== 'RST'));
  T.leis.RST.r = 'Decreto Regulamentar 22-A/98, versão consolidada (Diário da República)';
  fs.writeFileSync(FICH, cab + 'window.TR_LEI = ' + JSON.stringify(T) + ';\n');
  console.log('Gravado: transito_lei.js');
}
if (require.main === module) main().catch((e) => { console.error(e.message || e); process.exit(1); });
module.exports = { artigos };
