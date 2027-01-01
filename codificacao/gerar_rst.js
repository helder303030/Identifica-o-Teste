#!/usr/bin/env node
/* SIP — 🚦 Trânsito: tabela de codificação das infrações ao Regulamento de Sinalização do Trânsito (transito_codigos_rst.js),
   gerada a partir do PDF do documento da codificação do RST. Fica SEPARADA da do Código da Estrada (codificacao/gerar.js
   → transito_codigos.js): trocar uma não mexe na outra. Nada é escrito à mão.

   Uso (na pasta do projeto):
     node codificacao/gerar_rst.js documento.pdf            → lê o PDF e mostra o relatório (não grava nada)
     node codificacao/gerar_rst.js documento.pdf --gravar   → grava transito_codigos_rst.js (só depois do «sim» do dono)
     node codificacao/gerar_rst.js --conferir               → só confere a tabela atual com a lei em vigor

   Lê o «Resumo de contraordenações / Codificação de infrações» (a lista completa) e confere:
     1) os códigos que também aparecem no texto anotado do regulamento (gravidade e coima têm de ser iguais);
     2) o 1.º algarismo do código com a gravidade e a sanção acessória (leve: nenhuma; grave: art.º 145.º; muito grave: art.º 146.º);
     3) a coima com o texto da lei em vigor (transito_lei.js: o RST e, quando a coima é a do Código da Estrada, o CE);
        nas coimas com valores próprios para alguns sinais (C15 e C16, D6 e D6a) confere-se o valor desse sinal;
     4) que a alínea citada da lei fala do sinal, da marca ou do artigo da infração.
   O que não bater certo fica «a confirmar» na app, com a nota. Precisa do programa pdftotext (poppler-utils).
   Depois de gravar: node testes/transito.js. */
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const RAIZ = path.join(__dirname, '..');
const SAIDA = path.join(RAIZ, 'transito_codigos_rst.js');

const RX_COD = /^\s*(\d\.89\.\d{3}\.\d{2}\.\d{2,3})\s*$/;
const RX_CODG = /\b\d\.89\.\d{3}\.\d{2}\.\d{2,3}\b/g;
const RX_GRAV = /^\s*(LEVE|GRAVE|MUITO GRAVE)\s*$/;
const RX_ART = /^\s*ARTIGO\s+(\d+)\.?\s*º?\s*(?:-?\s*([A-Z])\b)?\s*(?:n\.?\s*º\s*(\d+))?/;
const GRAV = { LEVE: 'leve', GRAVE: 'grave', 'MUITO GRAVE': 'mg' };
const GRAV_T = { leve: 'leve', grave: 'grave', mg: 'muito grave' };
// Alterações ao RST (conferidas na versão consolidada do Diário da República em 21-12-2026).
//   conhecidas: as que o documento da codificação já inclui;
//   depois: as publicadas depois do documento → artigo: { nota, revisto }. Sem «revisto», as infrações desse artigo ficam
//   «a confirmar» até alguém conferir o artigo com o texto atual. Se o regulamento voltar a mudar, acrescentar aqui.
const ALTERACOES = {
  conhecidas: ['22-A/98', '41/2002', '13/2003', '39/2010', '2/2011', '6/2019'],
  depois: {
    '24.º': { nota: 'Lei n.º 66/2021 acrescentou o sinal C15a (autocaravanas); os outros sinais e as coimas não mudaram', revisto: true },
    '34.º': { nota: 'Lei n.º 66/2021 acrescentou os sinais H14d e H14e (autocaravanas); sinais de informação, sem coima no regulamento', revisto: true }
  }
};
// Leituras diferentes da gravidade (decisão do dono, v424): segue-se a codificação e mostra-se a nota
const NOTAS = [
  // setas: sinais de obrigação D1, D2 e D3, setas de seleção M15 e setas dos semáforos S2 e S4
  [/^1\.89\.027\.01\.(0[1-9]|1[0-2])$|^1\.89\.063\.01\.01$|^1\.89\.069\.02\.0[36]$|^1\.89\.070\.01\.0[1-4]$/,
    'leve na codificação; há orientações que a consideram grave (art.º 145.º n.º 1 f), sinais relativos à mudança de direção ou à posição de marcha)']
];
// Secções do regulamento (pelo número do artigo)
const SECS = [[1, 20, 'Disposições gerais e sinais de perigo'], [21, 23, 'Sinais de cedência de passagem'], [24, 26, 'Sinais de proibição'],
  [27, 29, 'Sinais de obrigação'], [30, 59, 'Sinais de indicação, informação e sinalização temporária'], [60, 65, 'Marcas rodoviárias'],
  [66, 76, 'Sinalização luminosa'], [77, 102, 'Outros sinais'], [103, 105, 'Sinais dos agentes reguladores do trânsito']];
const secDe = (art) => { const n = parseInt(art, 10); const s = SECS.find(([a, b]) => n >= a && n <= b); return s ? s[2] : ''; };

function textoDoPdf(pdf) { return execFileSync('pdftotext', ['-layout', pdf, '-'], { maxBuffer: 1 << 28 }).toString('utf8'); }

// Linhas úteis: sem números de página («Página N de M») e sem os títulos do resumo
function linhas(txt) {
  return txt.replace(/\f/g, '\n').split('\n').map((l) => l.replace(/\uf0b7/g, '').trim())
    .map((l) => (/^[\d.\s]+$/.test(l) && /\d\.\d/.test(l) ? l.replace(/\s+/g, '') : l))
    .filter((l) => l && !/^Página\s+\d+\s+de\s+\d+$/i.test(l) && !/^(Resumo de Contraordenações|Codificação de Infrações)$/i.test(l));
}
const nume = (s) => Number(String(s).replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(/,(\d*)$/, (z, d) => (d ? '.' + d : '')));

// Uma infração: descrição (linhas antes da gravidade), gravidade, coima, sanções
function infracao(b, cod, art, num) {
  const ig = b.findIndex((x) => RX_GRAV.test(x));
  if (ig < 0) return { erro: cod + ': sem gravidade' };
  const desc = b.slice(0, ig).join(' ').replace(/\s+/g, ' ').replace(/\s+([,.;)])/g, '$1').trim();
  const resto = [];
  b.slice(ig + 1).forEach((x) => { if (/^(Coima|Sanção|Condutor|Pessoa|Obs|Nota)/i.test(x) || !resto.length) resto.push(x); else resto[resto.length - 1] += ' ' + x; });
  const coimaTxt = (resto.find((x) => /^Coima/i.test(x)) || '').replace(/\s+/g, ' ').replace(/€\s*€/g, '€');
  const m = coimaTxt.match(/(\d[\d.\s]*(?:,\d{0,2})?)\s*a\s*€?\s*(\d[\d.]*(?:,\d{0,2})?)/);
  const pune = ((coimaTxt.match(/[-–]\s*(art\.?\s*º.*)$/i) || [])[1] || '').trim();
  const limpa = (x) => x.replace(/\s+/g, ' ').replace(/Conduzir(\d)/, 'Conduzir $1').replace(/\(147\.º(\d)/, '(147.º $1').replace(/C\.E\)/, 'C.E.)');
  return { cod, art, n: num, desc, grav: GRAV[b[ig]], min: m ? nume(m[1]) : null, max: m ? nume(m[2]) : null,
    coima: coimaTxt.replace(/^Coima:\s*/i, '').replace(/(\d),(?:00)?(?=\s|$)/g, '$1'), pune,
    sancao: resto.filter((x) => /^(Sanção|Condutor|Pessoa)/i.test(x)).map(limpa),
    outras: resto.filter((x) => !/^(Coima|Sanção|Condutor|Pessoa)/i.test(x)).map(limpa) };
}

// Lê uma parte do documento: blocos que acabam num código; o cabeçalho «ARTIGO …» vale para as infrações seguintes
function lerParte(L) {
  const inf = [], erros = []; let art = '', num = '', bloco = [];
  for (const t of L) {
    const ma = t.match(RX_ART);
    if (ma && /^ARTIGO\s/.test(t)) { art = ma[1] + '.º' + (ma[2] ? '-' + ma[2] : ''); num = ma[3] || ''; bloco = []; continue; }
    const mc = t.match(RX_COD);
    if (mc) {
      // no texto anotado, entre infrações há texto da lei: a infração começa na última linha «ARTIGO» ou depois do código anterior
      const e = infracao(bloco, mc[1], art, num); bloco = [];
      if (e.erro) { erros.push(e.erro); continue; }
      const ca = Number(mc[1].slice(5, 8));
      if (parseInt(e.art, 10) !== ca) { e.art = ca + '.º'; e.n = ''; }
      e.sec = secDe(e.art); inf.push(e); continue;
    }
    bloco.push(t);
  }
  return { inf, erros };
}

function ler(txt) {
  const i = Math.max(...[...txt.matchAll(/Resumo de Contraordenações\s*\n\s*Codificação de Infrações\s*\n/gi)].map((z) => z.index), -1);
  if (i < 0) return { inf: [], erros: ['não encontrei o «Resumo de contraordenações / Codificação de infrações»'] };
  const r = lerParte(linhas(txt.slice(i))), anot = lerParte(linhas(txt.slice(0, i)));
  // O texto anotado também traz códigos: têm de ser iguais aos do resumo (só se comparam gravidade e coima)
  const porCod = new Map(r.inf.map((e) => [e.cod, e]));
  anot.inf.forEach((a) => {
    const e = porCod.get(a.cod);
    if (!e) { r.erros.push(a.cod + ': está no texto anotado mas não no resumo'); return; }
    if (a.grav !== e.grav || a.min !== e.min || a.max !== e.max) e.anotado = `o texto anotado diz ${GRAV_T[a.grav]} €${a.min}–€${a.max}`;
  });
  r.inf.forEach((e) => {
    const g = { 1: 'leve', 2: 'grave', 3: 'mg' }[e.cod[0]]; if (g !== e.grav) e.digito = `o código indica ${GRAV_T[g]}`;
    const s = e.sancao.find((x) => /^Sanção/i.test(x)) || '';
    const sg = /146\.?\s*º/.test(s) ? 'mg' : /145\.?\s*º/.test(s) ? 'grave' : 'leve';
    if (sg !== e.grav) e.sanc = `a sanção acessória citada é de ${GRAV_T[sg]}`;
  });
  const lidos = new Set(r.inf.map((e) => e.cod));
  (txt.slice(i).replace(/(\d\.)\s+(\d)/g, '$1$2').match(RX_CODG) || []).forEach((c) => { if (!lidos.has(c)) r.erros.push(c + ': está no texto mas não foi lido'); });
  r.erros.push(...anot.erros.map((x) => 'texto anotado — ' + x));
  r.anotados = anot.inf.length;
  return r;
}

// ---------- Conferência com a lei em vigor ----------
function lei() {
  const ctx = {}; new Function('window', fs.readFileSync(path.join(RAIZ, 'transito_lei.js'), 'utf8'))(ctx);
  const A = { RST: {}, CE: {} };
  ctx.TR_LEI.arts.forEach((a) => { if (A[a[0]]) A[a[0]][a[1]] = a.slice(3).join('\n'); });
  return A;
}
// valores «(euro) 250 a (euro) 1 250» (o milhar pode vir separado por espaço ou por ponto)
const VAL = '(\\d{1,3}(?:[ .]\\d{3})+|\\d+)';
const valores = (lin) => [...String(lin).matchAll(new RegExp(`(?:\\(euro\\)|€)?\\s*${VAL}\\s*(?:€|\\(euro\\))?\\s*a\\s*(?:\\(euro\\)|€)?\\s*${VAL}`, 'g'))]
  .map((z) => [nume(z[1]), nume(z[2])]).filter((z) => z[0] && z[1] > z[0]);
// Texto do número / alínea / subalínea citados («art.º 26.º n.º 1», «art.º 65.º c)», «art.º 76.º a), ii)», «art.º 4.º n.º 2 conjugado com o n.º 3, do C.E.»)
function trechoDaLei(A, pune) {
  const doCE = /^[^]*?do\s+C\.?\s*E\b/i.test(pune.split(/ex vi/i)[0]);
  const m = pune.match(/art\.?\s*º?\s*(\d+)\s*\.?\s*º?(?:\s*n\.?\s*º\s*(\d+))?(?:\s*([a-z])\))?(?:,?\s*([ivx]+)\))?/i);
  if (!m) return null;
  const dip = doCE ? 'CE' : 'RST', k = m[1] + '.º', t = A[dip][k];
  if (!t) return { dip, art: k, falta: true };
  let L = t.split('\n'), n = m[2];
  // «n.º 2 conjugado com o n.º 3»: a coima está no número que a tiver
  const ns = [n, ...[...pune.matchAll(/com o n\.?\s*º\s*(\d+)/gi)].map((z) => z[1])].filter(Boolean);
  if (ns.length) {
    const ok = ns.map((x) => { const i0 = L.findIndex((l) => l.startsWith(x + ' - ')); if (i0 < 0) return null; let j = i0 + 1; while (j < L.length && !/^\d+ - /.test(L[j])) j++; return L.slice(i0, j); }).filter(Boolean);
    if (!ok.length) return { dip, art: k, falta: true };
    if (ok.length > 1) return { dip, art: k, n: ns.join(' e '), al: '', sub: '', cs: ok.map((b) => valores(b.join(' '))).flat(), texto: ok.flat().join(' ') };
    L = ok[0];
  }
  if (m[3]) { const i0 = L.findIndex((l) => l.startsWith(m[3] + ') ')); if (i0 >= 0) { let j = i0 + 1; while (j < L.length && !/^(?![ivx]+\) )[a-z]\) /.test(L[j])) j++; L = L.slice(i0, j); } }
  const coima = valores(L.join(' '));
  // «… as marcas referidas na alínea anterior»: a alínea anterior também conta
  if (m[3] && /alínea anterior/.test(L.join(' '))) { const an = String.fromCharCode(m[3].charCodeAt(0) - 1), i0 = t.split('\n').findIndex((l) => l.startsWith(an + ') ')); if (i0 >= 0) L = L.concat(t.split('\n')[i0]); }
  if (m[4]) { const i0 = L.findIndex((l) => l.startsWith(m[4] + ') ')); if (i0 >= 0) { let j = i0 + 1; while (j < L.length && !/^[ivx]+\) /.test(L[j])) j++; L = L.slice(i0, j); } }
  return { dip, art: k, n: ns[ns.length - 1] || '', al: m[3] || '', sub: m[4] || '', cs: coima, texto: L.join(' ') };
}
// Coimas próprias de alguns sinais: art.º 26.º n.º 1 (C15 e C16) e art.º 29.º n.º 1 (D6 e D6a)
function coimaEsperada(e, r) {
  if (r.dip !== 'RST' || r.cs.length < 2) return r.cs.length === 1 ? r.cs[0] : null;
  if (r.art === '26.º' && r.n === '1') return /\bC1[56]\b/.test(e.desc) ? r.cs[1] : r.cs[0];
  if (r.art === '29.º' && r.n === '1') return /\bD6a?\b/.test(e.desc) ? r.cs[1] : r.cs[0];
  return null;
}
function conferir(inf) {
  const A = lei();
  inf.forEach((e) => {
    e.conf = ''; e.lei = '';
    const alt = ALTERACOES.depois[e.art];
    if (alt && !alt.revisto) { e.conf = 'mudou'; e.lei = 'artigo alterado depois do documento: ' + alt.nota; return; }
    let r = trechoDaLei(A, e.pune);
    if (!r) { e.conf = 'dif'; e.lei = 'não consegui ler o artigo que pune'; return; }
    if (r.falta) { e.conf = 'dif'; e.lei = `o art.º ${r.art} do ${r.dip === 'CE' ? 'Código da Estrada' : 'regulamento'} não está no texto da lei da app: confirmar a coima`; return; }
    let esp = coimaEsperada(e, r);
    let ok = esp ? esp[0] === e.min && esp[1] === e.max : r.cs.some(([a, b]) => a === e.min && b === e.max);
    // peões: a coima é a do n.º 2 dos art.º 26.º e 29.º; se a codificação citar o n.º 1, corrige-se o artigo que pune
    if (!ok && /\bpor peão|\bpeão\b/i.test(e.desc) && r.dip === 'RST' && /^(26|29)\.º$/.test(r.art) && r.n === '1') {
      const r2 = trechoDaLei(A, `art.º ${r.art} n.º 2`);
      if (r2 && r2.cs.some(([a, b]) => a === e.min && b === e.max)) {
        e.pune = `art.º ${r.art} n.º 2`; e.coima = e.coima.replace(/art\.?\s*º\s*\d+\s*\.?\s*º\s*n\.?\s*º\s*1\b/, e.pune);
        e.conf = 'lei'; e.lei = `o artigo que pune é o n.º 2 (peões); a codificação cita o n.º 1`; return;
      }
    }
    // coima diferente da lei, com um só valor possível: vale a da lei («lei é lei»)
    if (!ok && esp) {
      e.conf = 'dif'; e.lei = `coima corrigida pela lei (art.º ${r.art}${r.n ? ' n.º ' + r.n : ''}); a codificação diz €${e.min} a €${e.max}`;
      e.min = esp[0]; e.max = esp[1]; return;
    }
    if (!ok) { e.conf = 'dif'; e.lei = `pela lei (art.º ${r.art}${r.n ? ' n.º ' + r.n : ''}${r.al ? ' ' + r.al + ')' : ''}) a coima é ${esp ? '€' + esp[0] + ' a €' + esp[1] : r.cs.map((z) => '€' + z[0] + ' a €' + z[1]).join(' / ') || '(sem valores)'}`; return; }
    // art.º 65.º b): as marcas M7a, M8, M8a, M17, M17a e M17b apostas em vias de trânsito delimitadas por linhas contínuas
    if (r.dip === 'RST' && r.art === '65.º' && r.al !== 'b') {
      const mk = (e.desc.match(/\bM(7a|8a?|17[ab]?)\b/) || [])[0];
      if (mk && /via de trânsito delimitada por linhas? contínuas?/i.test(e.desc)) {
        const rb = trechoDaLei(A, 'art.º 65.º b)');
        if (rb && rb.cs.length === 1 && new RegExp('\\b' + mk + '\\b').test(rb.texto)) {
          e.conf = 'dif'; e.lei = `coima corrigida pela lei (art.º 65.º b), marca ${mk} em via de trânsito delimitada por linhas contínuas); a codificação diz €${e.min} a €${e.max} (alínea ${r.al}))`;
          e.min = rb.cs[0][0]; e.max = rb.cs[0][1]; e.pune = 'art.º 65.º b)'; e.coima = e.coima.replace(/art\.?\s*º\s*65\s*\.?\s*º\s*[a-z]\)/, 'art.º 65.º b)'); return;
        }
      }
    }
    // a alínea / subalínea citada tem de falar da marca (art.º 65.º) ou do artigo da infração (art.º 76.º)
    if (r.dip === 'RST' && r.art === '65.º') {
      const ms = (e.desc.match(/\bM\d+[a-z]?\b/g) || []);
      if (ms.length && !ms.some((x) => new RegExp('\\b' + x + '\\b').test(r.texto))) e.aviso = `a alínea ${r.al}) do art.º 65.º não fala da marca ${ms.join(', ')}`;
    }
    if (r.dip === 'RST' && r.art === '76.º' && r.sub && !new RegExp('artigo ' + parseInt(e.art, 10) + '\\.º').test(r.texto)) e.aviso = `a subalínea ${r.al}) ${r.sub}) do art.º 76.º não fala do art.º ${e.art}`;
  });
}

// ---------- Tabela atual ----------
function atual() {
  if (!fs.existsSync(SAIDA)) return null;
  const ctx = {}; new Function('window', fs.readFileSync(SAIDA, 'utf8'))(ctx); const T = ctx.TR_COD_RST;
  T.inf = T.inf.map((x) => ({ cod: x[0], art: x[1], n: x[2], desc: x[3], grav: x[4], min: x[5], max: x[6], coima: x[7], pune: x[8], sancao: x[9], outras: x[10], sec: T.secs[x[11]], conf: x[12], lei: x[13], avisos: x[14], nota: x[15] || '' }));
  return T;
}
const avisos = (e) => (e.avisos != null ? e.avisos : [e.anotado, e.digito, e.sanc, e.aviso].filter(Boolean).join('; '));
const nota = (e) => (e.nota != null ? e.nota : NOTAS.filter(([rx]) => rx.test(e.cod)).map((x) => x[1]).join('; '));

function relatorio(novo, velho) {
  const R = [], idx = (t) => { const m = {}; t.inf.forEach((e) => { m[e.cod] = e; }); return m; }, N = idx(novo);
  if (velho) {
    const V = idx(velho);
    const novos = Object.keys(N).filter((c) => !V[c]), tirados = Object.keys(V).filter((c) => !N[c]);
    const dif = Object.keys(N).filter((c) => V[c] && (N[c].grav !== V[c].grav || N[c].min !== V[c].min || N[c].max !== V[c].max || N[c].desc !== V[c].desc));
    R.push(`Comparação com a tabela atual (${velho.versao}): ${novos.length} novos · ${tirados.length} retirados · ${dif.length} alterados`);
    novos.forEach((c) => R.push(`  + ${c} ${N[c].grav} €${N[c].min}–€${N[c].max} · art.º ${N[c].art} · ${N[c].desc.slice(0, 90)}`));
    tirados.forEach((c) => R.push(`  − ${c} ${V[c].grav} · art.º ${V[c].art} · ${V[c].desc.slice(0, 90)}`));
    dif.forEach((c) => R.push(`  ~ ${c}: ${V[c].grav} €${V[c].min}–€${V[c].max} → ${N[c].grav} €${N[c].min}–€${N[c].max}${N[c].desc !== V[c].desc ? ' (descrição mudou)' : ''}`));
  }
  // códigos do RST que a calculadora usa e que não estão na tabela
  const usados = [...new Set(fs.readFileSync(path.join(RAIZ, 'transito.js'), 'utf8').match(RX_CODG) || [])], falta = usados.filter((c) => !N[c]);
  R.push(`Códigos do RST usados pela calculadora: ${usados.length}` + (falta.length ? ` · que não estão na tabela: ${falta.join(', ')}` : ' · todos na tabela'));
  Object.entries(ALTERACOES.depois).forEach(([a, x]) => R.push(`Alterado depois do documento: art.º ${a} — ${x.nota}${x.revisto ? ' (revisto)' : ' (a confirmar)'}`));
  const dif = novo.inf.filter((e) => e.conf), inc = novo.inf.filter((e) => avisos(e));
  const corrigido = (e) => e.conf === 'lei' || /^coima corrigida/.test(e.lei || '');
  R.push(`Conferência com a lei em vigor: ${dif.filter((e) => !corrigido(e)).length} a confirmar · ${dif.filter(corrigido).length} conferidos ou corrigidos pela lei`);
  dif.forEach((e) => R.push(`  ${corrigido(e) ? '✔' : '≠'} ${e.cod} art.º ${e.art} (${e.grav} €${e.min}–€${e.max}, ${e.pune}): ${e.lei}`));
  R.push(`Diferenças dentro do próprio documento: ${inc.length}`);
  inc.forEach((e) => R.push(`  ! ${e.cod} (${e.grav} €${e.min}–€${e.max}, art.º ${e.art}): ${avisos(e)}`));
  const nt = novo.inf.filter((e) => nota(e));
  R.push(`Notas informativas (decisões do dono): ${nt.length}`);
  nt.forEach((e) => R.push(`  ℹ ${e.cod} (${e.grav}, art.º ${e.art}): ${nota(e)}`));
  return R.join('\n');
}

function gravar(t) {
  const cab = `/* SIP — 🚦 Trânsito: tabela de codificação das infrações ao Regulamento de Sinalização do Trânsito (código, gravidade, coima, sanções).
   Separada da do Código da Estrada (transito_codigos.js): trocar uma não mexe na outra.
   Gerada por codificacao/gerar_rst.js em ${t.gerado}; não editar à mão (para trocar: node codificacao/gerar_rst.js documento.pdf --gravar).
   inf: [código, artigo, número, descrição, gravidade (leve | grave | mg), coima mín., coima máx., coima (texto), artigo que pune,
         sanções, outras medidas, secção (índice em secs), conferência com a lei ('' | 'mudou' | 'dif'), nota da conferência,
         diferenças dentro do próprio documento («a confirmar»), nota informativa (decisão do dono; não é «a confirmar»)]
   O que não bate certo com a lei em vigor fica «a confirmar» na app, com a nota. */\n`;
  const secs = [...new Set(t.inf.map((e) => e.sec || ''))];
  const inf = t.inf.map((e) => [e.cod, e.art, e.n, e.desc, e.grav, e.min, e.max, e.coima, e.pune, e.sancao, e.outras, secs.indexOf(e.sec || ''), e.conf || '', e.lei || '', avisos(e), nota(e)]);
  const obj = { vel: [], versao: t.versao, base: t.base, gerado: t.gerado, conhecidos: t.conhecidos, mudados: t.mudados, troca: t.troca || {}, secs, inf };
  fs.writeFileSync(SAIDA, cab + 'window.TR_COD_RST = ' + JSON.stringify(obj) + ';\n');
}

if (require.main === module) {
  const args = process.argv.slice(2), pdf = args.find((a) => /\.pdf$/i.test(a)), grava = args.includes('--gravar');
  const velho = atual();
  if (!pdf) {
    if (!velho) { console.log('Uso: node codificacao/gerar_rst.js documento.pdf [--gravar]  |  --conferir'); process.exit(1); }
    // as correções já gravadas (coima corrigida pela lei, artigo que pune corrigido) não se conferem de novo
    const t = Object.assign({}, velho, { inf: velho.inf.map((e) => Object.assign({}, e)) }); conferir(t.inf.filter((e) => !/^coima corrigida/.test(e.lei || '') && e.conf !== 'lei'));
    console.log(relatorio(t, null)); process.exit(0);
  }
  const txt = textoDoPdf(pdf), r = ler(txt);
  if (r.erros.length) { console.log('ERROS ao ler o PDF:\n' + r.erros.join('\n')); process.exitCode = 1; }
  const vistos = new Set(), rep = [];
  r.inf = r.inf.filter((e) => { if (vistos.has(e.cod)) { rep.push(e.cod); return false; } vistos.add(e.cod); return true; });
  conferir(r.inf);
  const ano = (txt.match(/(?:Janeiro|Fevereiro|Março|Abril|Maio|Junho|Julho|Agosto|Setembro|Outubro|Novembro|Dezembro)\s+de\s+(\d{4})/) || [])[1] || '';
  const ult = ALTERACOES.conhecidas[ALTERACOES.conhecidas.length - 1];
  const novo = { versao: 'Codificação RST ' + ano, base: 'Regulamento de Sinalização do Trânsito até ao Decreto Regulamentar n.º ' + ult,
    gerado: new Date().toISOString().slice(0, 10), conhecidos: ALTERACOES.conhecidas, mudados: Object.keys(ALTERACOES.depois), inf: r.inf, troca: Object.assign({}, velho && velho.troca) };
  console.log(`Lidas ${r.inf.length} infrações do resumo (${rep.length ? 'repetidas e ignoradas: ' + rep.join(', ') : 'sem repetidas'}) · ${r.anotados} também no texto anotado · ${novo.versao} · ${novo.base}`);
  const sem = r.inf.filter((e) => e.min == null); if (sem.length) { console.log('Sem coima legível: ' + sem.map((e) => e.cod).join(', ')); process.exitCode = 1; }
  console.log(relatorio(novo, velho));
  if (grava) { gravar(novo); console.log('Gravado: transito_codigos_rst.js'); }
  else console.log('\n(Nada gravado. Para gravar, depois do «sim» do dono: acrescentar --gravar.)');
}
module.exports = { ler, linhas, conferir, trechoDaLei, atual };
