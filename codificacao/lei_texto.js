#!/usr/bin/env node
/* SIP — 🚦 Trânsito: atualiza o texto de um diploma em transito_lei.js (artigos da consulta e da conferência das coimas), a partir
   da VERSÃO CONSOLIDADA do Diário da República. Nada é escrito à mão; só mudam os artigos desse diploma (os outros ficam iguais).

   Uso (na pasta do projeto):
     node codificacao/lei_texto.js RST                 → lê a página do Diário da República e mostra o que mudaria (não grava)
     node codificacao/lei_texto.js RST --gravar        → grava (só depois do «sim» do dono)
     node codificacao/lei_texto.js RST pagina.txt ...  → usa o texto de uma página já guardada
   Diplomas (DIPLOMAS, abaixo): RST, RHLC, TVDE, TACO (tacógrafos, DL 84/2026), MTAXI (motorista de táxi, Lei 6/2013). Para juntar outro: acrescentar a página e onde começam e acabam os artigos.

   Os artigos ficam inteiros (sem cortes). Nos regulamentos aprovados em anexo (RST, RHLC) só entram os artigos do anexo:
   os do diploma que os aprova têm a mesma numeração e não são as regras.
   O site do Diário da República só mostra o texto num navegador: o programa abre a página no Chromium (Playwright).
   Depois de gravar: node testes/transito.js e node codificacao/gerar_rst.js --conferir. */
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..'), FICH = path.join(RAIZ, 'transito_lei.js');
const DIPLOMAS = {
  RST: { pagina: 'https://diariodarepublica.pt/dr/legislacao-consolidada/decreto-regulamentar/1998-169035729', r: 'Decreto Regulamentar 22-A/98, versão consolidada (Diário da República)',
    inicio: (L, i) => /^REGULAMENTO DE SINALIZAÇÃO DO TRÂNSITO$/.test(L[i]), fim: (L, i) => /^Anexo$/i.test(L[i]) && L[i + 1] === 'Quadros', ate: 105 },
  RHLC: { pagina: 'https://diariodarepublica.pt/dr/legislacao-consolidada/decreto-lei/2012-114321099', r: 'DL 138/2012, versão consolidada (Diário da República)',
    inicio: (L, i) => /^Anexo$/.test(L[i]) && L[i + 1] === 'Regulamento da Habilitação Legal para Conduzir', fim: (L, i) => /^Anexo I$/.test(L[i]), ate: 63 },
  TVDE: { pagina: 'https://diariodarepublica.pt/dr/legislacao-consolidada/lei/2018-116041777', r: 'Lei 45/2018, versão consolidada (Diário da República)',
    inicio: (L, i) => /^A Assembleia da República decreta/.test(L[i]), fim: (L, i) => /^Aprovada em \d/.test(L[i]), ate: 33 },
  // v426: diplomas sem versão consolidada (texto do ato no Diário da República)
  TACO: { pagina: 'https://diariodarepublica.pt/dr/detalhe/decreto-lei/84-2026-1084345987', n: 'Tacógrafos e tempos de condução e repouso', r: 'DL 84/2026 (Diário da República)',
    inicio: (L, i) => /decreta o seguinte:$/.test(L[i]), fim: (L, i) => /^Visto e aprovado em Conselho de Ministros/.test(L[i]), ate: 66 },
  MTAXI: { pagina: 'https://diariodarepublica.pt/dr/detalhe/lei/6-2013-257176', n: 'Motorista de táxi', r: 'Lei 6/2013 (Diário da República)',
    inicio: (L, i) => /^A Assembleia da República decreta/.test(L[i]), fim: (L, i) => /^Aprovada em \d/.test(L[i]), ate: 34 }
};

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

// Artigos do diploma: entre o início e o fim definidos em DIPLOMAS
function artigos(txt, D) {
  D = D || DIPLOMAS.RST;
  const L = txt.split('\n').map((l) => l.trim()).filter(Boolean);   // sem linhas vazias (algumas páginas têm linhas em branco entre o artigo e o título)
  const i0 = L.findIndex((l, i) => D.inicio(L, i));
  if (i0 < 0) throw new Error('não encontrei o início dos artigos na página');
  const out = []; let a = null;
  for (let i = i0 + 1; i < L.length; i++) {
    const l = L[i];
    if (D.fim(L, i)) break;
    if (!l || RX_NOTA.test(l) || /^Anexo$/.test(l)) continue;
    // «Notas» do Diário da República (efeitos das alterações): não são texto da lei; saltam-se até ao artigo seguinte
    if (/^Notas$/.test(l)) { while (i + 1 < L.length && !/^Artigo\s+\d+\.º(?:-[A-Z])?$/.test(L[i + 1]) && !RX_ESTR.test(L[i + 1]) && !D.fim(L, i + 1)) i++; continue; }
    if (RX_ESTR.test(l)) { i++; continue; }                         // «Capítulo I» e o nome dele
    const m = l.match(/^Artigo\s+(\d+\.º(?:-[A-Z])?)$/);
    if (m) { a = { k: m[1], tit: L[i + 1] || '', lin: [] }; out.push(a); i++; continue; }
    if (a) a.lin.push(l);
  }
  return out;
}

async function main() {
  const args = process.argv.slice(2), grava = args.includes('--gravar'), guardado = args.find((x) => /\.txt$/i.test(x));
  const dip = (args.find((x) => DIPLOMAS[x.toUpperCase()]) || '').toUpperCase(), D = DIPLOMAS[dip];
  if (!D) { console.log('Uso: node codificacao/lei_texto.js ' + Object.keys(DIPLOMAS).join(' | ') + ' [pagina.txt] [--gravar]'); process.exit(1); }
  const txt = guardado ? fs.readFileSync(guardado, 'utf8') : await lerPagina(D.pagina);
  const A = artigos(txt, D);
  // conferências: os artigos todos seguidos (mais os aditados), sem artigos vazios
  const nums = A.map((a) => parseInt(a.k, 10)), erros = [];
  for (let n = 1; n <= D.ate; n++) if (!nums.includes(n)) erros.push('falta o art.º ' + n + '.º');
  A.forEach((a) => { if (!a.lin.length || !a.tit) erros.push('art.º ' + a.k + ' vazio'); });
  if (new Set(A.map((a) => a.k)).size !== A.length) erros.push('artigos repetidos');
  if (erros.length) { console.log('ERROS:\n' + erros.join('\n')); process.exit(1); }

  const s = fs.readFileSync(FICH, 'utf8'), ctx = {}; new Function('window', s)(ctx);
  const T = ctx.TR_LEI, cab = s.slice(0, s.indexOf('window.TR_LEI = '));
  const velhos = T.arts.filter((x) => x[0] === dip), V = {}; velhos.forEach((x) => { V[x[1]] = x; });
  const novos = A.map((a) => [dip, a.k, a.tit, a.lin.join('\n')]);
  const mud = [], N = {}; novos.forEach((x) => { N[x[1]] = x; const v = V[x[1]]; if (!v) mud.push(`+ art.º ${x[1]} ${x[2]} (novo)`); else if (v[2] !== x[2] || v[3] !== x[3]) mud.push(`~ art.º ${x[1]} ${x[2]}${/\[…\]$/.test(v[3]) ? ' (estava cortado)' : v[2] !== x[2] ? ' (era: ' + v[2] + ')' : ''}`); });
  velhos.forEach((v) => { if (!N[v[1]]) mud.push(`− art.º ${v[1]} (sai)`); });
  console.log(`${dip} no Diário da República: ${A.length} artigos · na app: ${velhos.length}\n` + (mud.length ? mud.join('\n') : 'Sem diferenças.'));
  if (!grava) { console.log('\n(Nada gravado. Para gravar, depois do «sim» do dono: acrescentar --gravar.)'); return; }
  // os artigos do diploma ficam no mesmo sítio da lista
  const i0 = T.arts.findIndex((x) => x[0] === dip);
  T.arts = i0 < 0 ? T.arts.concat(novos) : T.arts.slice(0, i0).concat(novos, T.arts.slice(i0).filter((x) => x[0] !== dip));   // diploma novo: fica no fim
  T.leis[dip] = Object.assign(T.leis[dip] || { n: D.n }, { r: D.r });
  fs.writeFileSync(FICH, cab + 'window.TR_LEI = ' + JSON.stringify(T) + ';\n');
  console.log('Gravado: transito_lei.js');
}
if (require.main === module) main().catch((e) => { console.error(e.message || e); process.exit(1); });
module.exports = { artigos, DIPLOMAS };
