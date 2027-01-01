#!/usr/bin/env node
/* SIP — 🚦 Trânsito: tabela de codificação das infrações (transito_codigos.js), gerada a partir do PDF do documento
   da codificação (código, gravidade, coima, sanções de cada infração do Código da Estrada). Nada é escrito à mão.

   Uso (na pasta do projeto):
     node codificacao/gerar.js documento.pdf            → lê o PDF e mostra o relatório (não grava nada)
     node codificacao/gerar.js documento.pdf --gravar   → grava transito_codigos.js (só depois do «sim» do dono)
     node codificacao/gerar.js --conferir               → só confere a tabela atual com a lei em vigor

   O relatório mostra:
     1) a comparação com a tabela atual: códigos novos, retirados e com gravidade, coima ou descrição diferentes;
     2) os códigos que a calculadora usa e que deixaram de existir, com a sugestão do código novo
        (mesmo artigo e número, descrição mais parecida) — com --gravar, as sugestões únicas vão para «troca»;
     3) a conferência com o texto da lei em vigor (transito_lei.js): coimas que não batem certo e artigos
        alterados depois do documento (ficam «a confirmar» na app).
   Precisa do programa pdftotext (poppler-utils). Depois de gravar: node testes/transito.js. */
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const RAIZ = path.join(__dirname, '..');
const SAIDA = path.join(RAIZ, 'transito_codigos.js');

// o último grupo tem 2 ou 3 algarismos (ex.: 2.90.049.01.235)
const RX_COD = /^\s*(\d\.\d{2}\.\d{3}\.\d{2}\.\d{2,3})\s*$/;
const RX_CODG = /\b\d\.\d{2}\.\d{3}\.\d{2}\.\d{2,3}\b/g;
// linha de um quadro (velocidade): «… Até 20 km/h … Leve 60€ / 300€ 1.86.027.01.01 …»
const RX_QUADRO = /(Leve|Grave|M\.\s*Grave)\s+(\d+)\s*€\s*\/\s*(\d+)\s*€\s+(\d\.\d{2}\.\d{3}\.\d{2}\.\d{2,3})/i;
const RX_GRAV = /^\s*(LEVE|GRAVE|MUITO GRAVE)\s*$/;
const RX_ART = /^\s*ARTIGOS?\s+(?:n\.?\s*º\s*)?(\d+)\.?\s*º?\s*(?:-?\s*([A-Z])\b)?\s*(?:n\.?\s*º\s*(\d+))?(.*)$/;
const GRAV = { LEVE: 'leve', GRAVE: 'grave', 'MUITO GRAVE': 'mg' };

function textoDoPdf(pdf) { return execFileSync('pdftotext', ['-layout', pdf, '-'], { maxBuffer: 1 << 28 }).toString('utf8'); }

// Linhas úteis: sem rodapés (©), cabeçalhos de página e números de página; o cabeçalho de página dá a secção
function linhas(txt) {
  const L = txt.replace(/\f/g, '\n').split('\n').map((l) => l.replace(/\uf0b7/g, '').replace(/\s+$/, ''));
  const out = []; let sec = '';
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    if (!l.trim()) continue;
    if (/^\s*©\s*\d{4}/.test(l)) {
      // rodapé: «© ano … autor», a linha seguinte (cargo) e o cabeçalho da página seguinte (secção)
      let j = i + 1; while (j < L.length && !L[j].trim()) j++;
      if (j < L.length && /^\s{40,}\S/.test(L[j])) j++;
      while (j < L.length && !L[j].trim()) j++;
      if (j < L.length && /^\s{15,}\S/.test(L[j]) && !RX_COD.test(L[j])) { sec = L[j].trim(); j++; }
      i = j - 1; continue;
    }
    if (/^\s*\d{1,3}\s*$/.test(l)) continue;
    // códigos partidos por espaços («2.86.061. 01.07»)
    const t = /^[\d.\s]+$/.test(l) && /\d\.\d/.test(l) ? l.replace(/\s+/g, '') : l.trim();
    out.push({ t, sec });
  }
  return out;
}

// Diplomas que alteraram o Código da Estrada, segundo o documento («Legislação aplicável»)
function versoes(txt) {
  const fim = txt.indexOf('Código da Estrada (Sumário)'); const parte = txt.slice(0, fim > 0 ? fim : 20000);
  return [...parte.matchAll(/(Decreto-Lei|Lei|Declaração de Rectificação|Declaração de Retificação)\s+n\.?\s*º\s*([\d\-A-Z]+\/\d{2,4})/gi)].map((m) => m[2].toUpperCase());
}

function ler(txt) {
  const L = linhas(txt);
  const inf = [], quadro = []; let art = '', num = '', bloco = [], qTit = '', qLin = 0, legis = false, legisSec = '';
  const fechar = (cod, sec) => {
    const b = bloco; bloco = [];
    const ig = b.findIndex((x) => RX_GRAV.test(x));
    if (ig < 0) return { erro: cod + ': sem gravidade' };
    const desc = b.slice(0, ig).join(' ').replace(/\(Atendendo[^)]*\)/g, ' ').replace(/\s+/g, ' ').replace(/\s+([,.;)])/g, '$1').trim();
    // depois da gravidade: coima, sanção acessória, inibição/apreensão e outras medidas (as linhas partidas juntam-se)
    const resto = [];
    b.slice(ig + 1).forEach((x) => { if (/^(Coima|Sanção|Condutor|Pessoa|Remoção|Apreensão|Imobiliza|Cassação|Perda|Proibi|Inibi|Obs|Nota|\(|Bloqueamento|Reboque)/i.test(x) || !resto.length) resto.push(x); else resto[resto.length - 1] += ' ' + x; });
    const coimaTxt = (resto.find((x) => /^Coima/i.test(x)) || '').replace(/\s+/g, ' ');
    const m = coimaTxt.match(/€\s*([\d.\s]+?)\s*a\s*€\s*([\d.\s]+?)(?=\s|$|[^\d.])/);
    const nume = (s) => Number(String(s).replace(/[.\s]/g, ''));
    const pune = (coimaTxt.match(/[-–]\s*(art\.?º.*)$/i) || [])[1] || '';
    return { cod, art, n: num, desc, grav: GRAV[b[ig].trim()], min: m ? nume(m[1]) : null, max: m ? nume(m[2]) : null,
      coima: coimaTxt.replace(/^Coima:\s*/i, ''), pune: pune.trim(),
      sancao: resto.filter((x) => /^(Sanção|Condutor|Pessoa)/i.test(x)).map((x) => x.replace(/\s+/g, ' ')),
      outras: resto.filter((x) => !/^(Coima|Sanção|Condutor|Pessoa)/i.test(x)).map((x) => x.replace(/\s+/g, ' ')), sec };
  };
  const erros = [];
  for (const { t, sec } of L) {
    const ma = t.match(RX_ART);
    if (ma && /^ARTIGOS?\s/.test(t)) { art = ma[1] + '.º' + (ma[2] ? '-' + ma[2] : ''); num = ma[3] || ''; bloco = []; legis = false; continue; }
    // «Legislação relacionada»: salta-se até ao artigo seguinte ou até mudar de página com outra secção
    if (legis) { if (/^Artigo\s+\d/.test(t) || sec !== legisSec) legis = false; else continue; }
    if (/^Legislação relacionada/i.test(t)) { legis = true; legisSec = sec; bloco = []; continue; }
    if (/^VELOCIDADE\s/.test(t)) { qTit = t; qLin = 0; bloco = []; continue; }
    const mq = t.match(RX_QUADRO);
    if (mq) {
      // linhas dos quadros: 4 escalões para ligeiros e motociclos e 4 para os outros veículos
      const esc = (t.match(/(Até\s+\d+|\d+\s+a\s+\d+|Sup\.?\s+a\s+\d+)\s*km\/h/i) || [])[1] || '';
      const veic = qLin < 4 ? 'automóvel ligeiro ou motociclo' : 'outros veículos'; qLin++;
      quadro.push({ cod: mq[4], grav: { leve: 'leve', grave: 'grave' }[mq[1].toLowerCase()] || 'mg', min: Number(mq[2]), max: Number(mq[3]),
        desc: `${qTit.replace(/^VELOCIDADE\s+/, 'Velocidade ').toLowerCase().replace(/^v/, 'V')} (${sec.replace(/^Velocidade\s*/i, '').replace(/[()]/g, '') || sec}) — ${veic}, excesso ${esc.replace(/^Sup\.?/, 'superior')} km/h`.replace(/\s+/g, ' '), sec });
      bloco = []; continue;
    }
    if (/^Artigo\s+\d/.test(t)) { bloco = []; continue; }
    const mc = t.match(RX_COD);
    if (mc) {
      const e = fechar(mc[1], sec);
      if (e.erro) { erros.push(e.erro); continue; }
      const ca = Number(mc[1].slice(5, 8));
      if (parseInt(e.art, 10) !== ca) { e.art = ca + '.º'; e.n = String(Number(mc[1].slice(9, 11))); }
      inf.push(e); continue;
    }
    bloco.push(t);
  }
  // Quadros: os códigos que só estão nos quadros entram com a descrição do quadro; os que estão nos dois sítios conferem-se
  const porCod = new Map(inf.map((e) => [e.cod, e]));
  quadro.forEach((q) => {
    const e = porCod.get(q.cod);
    if (!e) {
      const m = q.cod.match(/^\d\.\d{2}\.(\d{3})\.(\d{2})/);
      const n = { cod: q.cod, art: Number(m[1]) + '.º', n: String(Number(m[2])), desc: q.desc, grav: q.grav, min: q.min, max: q.max, coima: '€ ' + q.min + ' a € ' + q.max, pune: '', sancao: [], outras: [], sec: q.sec, quadro: 'só no quadro' };
      inf.push(n); porCod.set(q.cod, n);
    } else if (e.grav !== q.grav || e.min !== q.min || e.max !== q.max) e.quadro = `o quadro diz ${q.grav} €${q.min}–€${q.max}`;
  });
  // O 1.º algarismo do código é a gravidade (1 leve, 2 grave, 3 muito grave): o que não bater certo fica assinalado
  inf.forEach((e) => { const g = { 1: 'leve', 2: 'grave', 3: 'mg' }[e.cod[0]]; if (g !== e.grav) e.digito = `o código indica ${g}`; });
  // Todos os códigos que aparecem no texto têm de ter sido lidos
  const lidos = new Set(inf.map((e) => e.cod));
  const noTexto = new Set((txt.replace(/(\d\.)\s+(\d)/g, '$1$2').match(RX_CODG) || []));
  noTexto.forEach((c) => { if (!lidos.has(c)) erros.push(c + ': está no texto mas não foi lido'); });
  return { inf, erros, versoes: versoes(txt) };
}

// ---------- Conferência com a lei em vigor ----------
function lei() {
  const ctx = { window: {} }; ctx.window = ctx;
  new Function('window', fs.readFileSync(path.join(RAIZ, 'transito_lei.js'), 'utf8'))(ctx);
  const A = {}; ctx.TR_LEI.arts.forEach((a) => { if (a[0] === 'CE') A[a[1]] = a[3]; });
  return A;
}
function ce() {
  const ctx = {}; new Function('window', fs.readFileSync(path.join(RAIZ, 'codigo_estrada.js'), 'utf8'))(ctx);
  return ctx.TR_CE;
}
// Artigos alterados por diplomas que o documento não conhece (publicados depois dele)
function artigosMudados(vers) {
  const CE = ce(), conhecidos = new Set(vers), mud = {}; let art = '';
  CE.b.forEach((x) => {
    if (x[0] === 'a') art = x[1];
    if (x[0] === 'x' && art) x[1].forEach((d) => { const m = d.match(/n\.?\s*º\s*([\d\-A-Z]+\/\d{2,4})/i); if (m && !conhecidos.has(m[1].toUpperCase())) (mud[art] = mud[art] || []).push(d); });
  });
  return mud;
}
function coimasDaLei(A, pune) {
  const m = pune.match(/art\.?\s*º?\s*(\d+)\s*\.?\s*º?\s*(?:-?\s*([A-Z]))?\s*n\.?\s*º\s*(\d+)(?:\s*([a-z])\))?/i);
  if (!m) return null;
  const k = m[1] + '.º' + (m[2] ? '-' + m[2] : ''), t = A[k]; if (!t) return null;
  const L = t.split('\n'), i0 = L.findIndex((l) => l.startsWith(m[3] + ' - ')); if (i0 < 0) return null;
  let lin = L[i0];
  // coima numa alínea do número (ex.: art.º 71.º n.º 2 b): lê-se a linha dessa alínea, se a linha do número não tiver valores
  if (m[4] && !/\d\s*a\s*(?:\(euro\)|€)?\s*\d/.test(lin)) { for (let i = i0 + 1; i < L.length && !/^\d+ - /.test(L[i]); i++) if (L[i].startsWith(m[4] + ') ')) { lin = L[i]; break; } }
  const nume = (s) => Number(String(s).replace(/[.\s]/g, ''));
  const cs = [...lin.matchAll(/(?:\(euro\)|€)?\s*([\d.]+)\s*(?:€|\(euro\))?\s*a\s*(?:\(euro\))?\s*([\d.]+)\s*(?:€|\(euro\))?/g)].map((z) => [nume(z[1]), nume(z[2])]).filter((z) => z[0] && z[1] > z[0]);
  return { art: k, n: m[3], cs };
}
function conferir(inf, mud) {
  const A = lei();
  inf.forEach((e) => {
    e.conf = '';
    if (mud[e.art]) { e.conf = 'mudou'; return; }
    const r = coimasDaLei(A, e.pune); if (!r || !r.cs.length || e.min == null) return;
    const ok = r.cs.some(([a, b]) => (a === e.min && b === e.max) || (a === e.min * 2 && b === e.max * 2) || (a === e.min / 2 && b === e.max / 2));
    if (!ok) { e.conf = 'dif'; e.lei = r.cs.map((z) => '€' + z[0] + ' a €' + z[1]).join(' / '); }
  });
}

// ---------- Correções pela lei em vigor («lei é lei») ----------
// Artigos alterados depois do documento e já conferidos com o texto atual: o que mudou no artigo que pune.
// Só se aplica quando o artigo está na lista dos alterados depois do documento; a coima é sempre conferida de novo com a lei.
const REVISTO = {
  '70.º': { pune: [/n\.?\s*º\s*4\b/, 'n.º 5'], nota: 'o artigo que pune passou a ser o n.º 5' },
  '71.º': {}, '117.º': {}, '119.º': {},
  '77.º': { nota: 'os motociclos e os triciclos motorizados podem circular nestas vias (n.º 3)' }
};
const GRAV_T = { leve: 'leve', grave: 'grave', mg: 'muito grave' };
// Gravidade e coima da velocidade pela lei: art.º 27.º n.º 2 (coima), 145.º n.º 1 b), c) e d) e 146.º i) (gravidade)
function velPelaLei(v) {
  const [, , tipo, zona, veic, de, ate] = v, dentro = zona !== 'fora', lm = veic === 'lm';
  const t = dentro ? (lm ? [20, 40, 60] : [10, 20, 40]) : (lm ? [30, 60, 80] : [20, 40, 60]);
  const ex = ate == null ? de + 1 : (de + ate) / 2, e = ex <= t[0] ? 1 : ex <= t[1] ? 2 : ex <= t[2] ? 3 : 4;
  let g = e === 1 ? 0 : e === 2 ? 1 : 2, ref = g === 1 ? `art.º 145.º n.º 1 ${dentro ? 'c)' : 'b)'}` : g === 2 ? 'art.º 146.º i)' : '';
  if (tipo === 'especial') { const gd = ex > 40 ? 2 : ex > 20 ? 1 : 0; if (gd > g) { g = gd; ref = gd === 1 ? 'art.º 145.º n.º 1 d)' : 'art.º 146.º i)'; } }
  const C = [[60, 300], [120, 600], [300, 1500], [500, 2500]][e - 1];
  return { grav: ['leve', 'grave', 'mg'][g], min: C[0], max: C[1], ref };
}
function corrigirPelaLei(inf, mud, op) {
  const A = lei(), R = [], porCod = {}; inf.forEach((e) => { porCod[e.cod] = e; });
  // 1) coima diferente da lei: vale a da lei (metade nos velocípedes, art.º 96.º)
  inf.filter((e) => e.conf === 'dif').forEach((e) => {
    const r = coimasDaLei(A, e.pune); if (!r || r.cs.length !== 1) return;
    const k = /96\.?\s*º/.test(e.pune) ? 0.5 : 1, [mi, ma] = [r.cs[0][0] * k, r.cs[0][1] * k];
    if (mi === e.min && ma === e.max) return;
    e.lei = `coima corrigida pela lei; a codificação diz €${e.min} a €${e.max}`; R.push(`${e.cod}: coima €${e.min}–€${e.max} → €${mi}–€${ma} (lei)`); e.min = mi; e.max = ma;
  });
  // 2) artigos alterados depois do documento, já revistos: confere de novo a coima com o texto atual
  inf.filter((e) => e.conf === 'mudou' && REVISTO[e.art] && mud[e.art]).forEach((e) => {
    const rv = REVISTO[e.art], pune = rv.pune ? e.pune.replace(rv.pune[0], rv.pune[1]) : e.pune;
    const r = coimasDaLei(A, pune); if (!r || !r.cs.length) return;
    if (!r.cs.some(([a, b]) => (a === e.min && b === e.max) || (a === e.min * 2 && b === e.max * 2))) return;
    if (pune !== e.pune) { e.coima = String(e.coima || '').replace(rv.pune[0], rv.pune[1]); e.pune = pune; }
    e.conf = 'lei'; e.lei = 'conferido com a lei atual' + (rv.nota ? ': ' + rv.nota : ''); R.push(`${e.cod}: art.º ${e.art} conferido com a lei atual${rv.nota ? ' (' + rv.nota + ')' : ''}`);
  });
  if (op && op.soArtigos) return R;   // --conferir: a tabela gravada já traz as correções 3) e 4)
  // 3) velocidade: gravidade e coima pela lei; se o quadro da codificação tiver o código com o algarismo da gravidade certa, usa-se esse
  indiceVelocidade(inf).vel.forEach((v) => {
    const e = porCod[v[0]], L = velPelaLei(v);
    if (e.grav === L.grav && e.min === L.min && e.max === L.max) { if (e.quadro && e.quadro !== 'só no quadro') { R.push(`${e.cod}: a lei confirma a lista (${e.quadro} — erro do quadro)`); e.corr = ''; } return; }
    const dig = { leve: '1', grave: '2', mg: '3' }[L.grav], alt = porCod[dig + e.cod.slice(1)];
    const antes = `${GRAV_T[e.grav]} €${e.min}–€${e.max}`;
    if (alt && alt !== e) {
      Object.assign(alt, { doQuadro: true, grav: L.grav, min: L.min, max: L.max, desc: e.desc, quadro: '', digito: '', corr: `pela lei é ${GRAV_T[L.grav]} (${L.ref}); a lista da codificação diz ${GRAV_T[e.grav]}, com o código ${e.cod}; este é o código do quadro` });
      e.velPor = alt.cod; e.corr = `pela lei é ${GRAV_T[L.grav]} (${L.ref}): o código deve ser o ${alt.cod} (o do quadro da codificação)`;
      R.push(`${e.cod} (${antes}) → ${alt.cod} ${GRAV_T[L.grav]} €${L.min}–€${L.max} (${L.ref})`);
    } else {
      e.corr = `pela lei é ${GRAV_T[L.grav]} (${L.ref}); a codificação diz ${GRAV_T[e.grav]} e o código começa por ${e.cod[0]}: confirmar o código`;
      R.push(`${e.cod} (${antes}) → ${GRAV_T[L.grav]} €${L.min}–€${L.max} (${L.ref}); código a confirmar`);
    }
    Object.assign(e, { grav: L.grav, min: L.min, max: L.max });
  });
  // 4) art.º 49.º n.º 2, fora das localidades, na faixa, a menos de 50 m de curvas ou lombas: muito grave pela lei (art.º 146.º a)
  inf.filter((e) => e.digito && e.art === '49.º' && String(e.n) === '2' && e.grav === 'mg' && /fora de localidade, na faixa de rodagem,? a menos de 50 m/i.test(e.desc)).forEach((e) => {
    e.corr = 'pela lei é muito grave (art.º 146.º a)); o código começa por 1, o algarismo das leves: confirmar o código'; R.push(`${e.cod}: muito grave confirmado pela lei (146.º a); código a confirmar`);
  });
  // 5) cedência de passagem: quem tem prioridade sem as cautelas (art.º 29.º n.º 2) e colunas, escoltas e veículos sobre carris sem as
  //    precauções (art.º 32.º n.º 4) são regras da secção «Cedência de passagem»: graves pelo art.º 145.º n.º 1 f) (v422)
  inf.filter((e) => e.grav === 'leve' && ((e.art === '29.º' && String(e.n) === '2') || (e.art === '32.º' && String(e.n) === '4'))).forEach((e) => {
    e.corr = 'pela lei é grave (art.º 145.º n.º 1 f), regras da cedência de passagem); a codificação diz leve e o código começa por 1: confirmar o código';
    R.push(`${e.cod}: leve → grave (145.º n.º 1 f), cedência de passagem); código a confirmar`); e.grav = 'grave';
  });
  return R;
}

// ---------- Velocidade: índice para a calculadora ----------
// [código, medição (inst | media), limite (regra | sinal | especial), zona (coex | dentro | fora), veículo (lm | outros), excesso de, até]
function indiceVelocidade(inf, secs) {
  const vel = [], avisos = [];
  inf.forEach((e) => {
    if (!/^\d\.86\.02[78]\./.test(e.cod) || e.quadro === 'só no quadro' || e.doQuadro) return;
    const sec = e.sec || '', d = e.desc;
    if (!/exced|excede/i.test(d)) return;                                   // velocidade mínima: fora do índice
    const med = /velocidade média/i.test(d) ? 'media' : 'inst';
    const tipo = /imposto por sinaliza|imposta por sinaliza/i.test(d) ? 'sinal' : (/condutor|especialmente fixad|p\/\s*ve[íi]culo/i.test(sec + ' ' + d.replace(/^Condução/, '')) && e.cod.slice(5, 11) !== '027.01' && !/^\d\.86\.028/.test(e.cod)) ? 'especial' : 'regra';
    const zona = /coexist/i.test(sec + d) ? 'coex' : /dentro/i.test(sec) ? 'dentro' : /fora/i.test(sec) ? 'fora' : '';
    const veic = /autom[óo]vel ligeiro/i.test(d) ? 'lm' : /ciclomotor|pesado/i.test(d) ? 'outros' : '';
    const m = d.match(/(?:em mais (?:de\s*)?(\d+)\s*(?:km\/h)?\s*e\s*)?até\s*(\d+)\s*km\/h/i) || d.match(/em mais (?:de\s*)?(\d+)\s*km\/h/i);
    let de = 0, ate = null;
    if (m && /até/i.test(m[0])) { de = m[1] ? Number(m[1]) : 0; ate = Number(m[2]); } else if (m) { de = Number(m[1]); ate = null; }
    if (!zona || !veic || !m) { avisos.push(e.cod + ': não consegui ler a zona, o veículo ou o escalão'); return; }
    vel.push([e.velPor || e.cod, med, tipo, zona, veic, de, ate]);
  });
  // cada grupo tem de cobrir os escalões sem buracos nem sobreposições
  const g = {}; vel.forEach((v) => { const k = v.slice(1, 5).join('/'); (g[k] = g[k] || []).push(v); });
  Object.entries(g).forEach(([k, L]) => {
    L.sort((a, b) => a[5] - b[5]);
    L.forEach((v, i) => { const ant = L[i - 1]; if (i === 0 && v[5] !== 0) avisos.push(k + ': não começa em 0'); if (ant && ant[6] !== v[5]) avisos.push(`${k}: escalões não seguidos (${ant[0]} até ${ant[6]} · ${v[0]} de ${v[5]})`); });
    if (L[L.length - 1][6] !== null) avisos.push(k + ': falta o último escalão');
  });
  return { vel, avisos, grupos: Object.keys(g).length };
}

// ---------- Tabela atual e códigos usados pela calculadora ----------
function atual() {
  if (!fs.existsSync(SAIDA)) return null;
  const ctx = {}; new Function('window', fs.readFileSync(SAIDA, 'utf8'))(ctx); const T = ctx.TR_COD;
  T.inf = T.inf.map((x) => ({ cod: x[0], art: x[1], n: x[2], desc: x[3], grav: x[4], min: x[5], max: x[6], coima: x[7], pune: x[8], sancao: x[9], outras: x[10], sec: T.secs[x[11]], conf: x[12], lei: x[13], quadro: x[14] }));
  return T;
}
function usadosNaCalculadora() { return [...new Set(fs.readFileSync(path.join(RAIZ, 'transito.js'), 'utf8').match(RX_CODG) || [])]; }
const palavras = (s) => new Set(String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z]{4,}/g) || []);
function parecido(a, b) { const A = palavras(a), B = palavras(b); let c = 0; A.forEach((w) => { if (B.has(w)) c++; }); return c / Math.max(1, Math.max(A.size, B.size)); }

function relatorio(novo, velho) {
  const R = []; const porCod = (t) => { const m = {}; t.inf.forEach((e) => { m[e.cod] = e; }); return m; };
  const N = porCod(novo);
  if (velho) {
    const V = porCod(velho);
    const novos = Object.keys(N).filter((c) => !V[c]), tirados = Object.keys(V).filter((c) => !N[c]);
    const dif = Object.keys(N).filter((c) => V[c] && (N[c].grav !== V[c].grav || N[c].min !== V[c].min || N[c].max !== V[c].max || N[c].desc !== V[c].desc));
    R.push(`Comparação com a tabela atual (${velho.versao}): ${novos.length} novos · ${tirados.length} retirados · ${dif.length} alterados`);
    novos.forEach((c) => R.push(`  + ${c} ${N[c].grav} €${N[c].min}–€${N[c].max} · art.º ${N[c].art} n.º ${N[c].n} · ${N[c].desc.slice(0, 90)}`));
    tirados.forEach((c) => R.push(`  − ${c} ${V[c].grav} · art.º ${V[c].art} · ${V[c].desc.slice(0, 90)}`));
    dif.forEach((c) => R.push(`  ~ ${c}: ${V[c].grav} €${V[c].min}–€${V[c].max} → ${N[c].grav} €${N[c].min}–€${N[c].max}${N[c].desc !== V[c].desc ? ' (descrição mudou)' : ''}`));
  }
  // Códigos da calculadora que deixam de existir: sugestão pelo mesmo artigo e número e descrição mais parecida
  const troca = {}, velhoIdx = velho ? porCod(velho) : {};
  const falta = usadosNaCalculadora().filter((c) => !N[c] && !(novo.troca && novo.troca[c]));
  if (falta.length) R.push(`Códigos usados pela calculadora que não estão na tabela nova: ${falta.length}`);
  falta.forEach((c) => {
    const ref = velhoIdx[c];
    const cand = ref ? novo.inf.filter((e) => e.art === ref.art && e.n === ref.n).map((e) => ({ e, s: parecido(e.desc, ref.desc) })).sort((a, b) => b.s - a.s) : [];
    if (cand.length && cand[0].s >= 0.8 && (cand.length === 1 || cand[1].s < cand[0].s)) troca[c] = cand[0].e.cod;
    const familia = c.slice(2, 4), doCE = novo.inf.some((e) => e.cod.slice(2, 4) === familia);
    if (!ref && !doCE) { R.push(`  · ${c}: não é do Código da Estrada (a tabela só tem o Código da Estrada); fica como está`); return; }
    R.push(`  ? ${c}${ref ? ' (art.º ' + ref.art + ' n.º ' + ref.n + ')' : ' (não está na tabela; fica «a confirmar» na app)'} → ${cand.length ? cand.slice(0, 2).map((x) => x.e.cod + ' (' + Math.round(x.s * 100) + '%)').join(' ou ') : 'sem sugestão'}`);
  });
  const mud = novo.inf.filter((e) => e.conf === 'mudou'), dif = novo.inf.filter((e) => e.conf === 'dif');
  R.push(`Conferência com a lei em vigor: ${dif.length} coima(s) diferentes · ${mud.length} infração(ões) de artigos alterados depois do documento (${novo.mudados.join(', ') || 'nenhum'})`);
  dif.forEach((e) => R.push(`  ≠ ${e.cod} art.º ${e.art} n.º ${e.n}: tabela €${e.min}–€${e.max}, lei ${e.lei}`));
  const av = (e) => (e.corr != null ? e.corr : [e.quadro, e.digito].filter(Boolean).join('; '));
  const inc = novo.inf.filter((e) => av(e));
  R.push(`Diferenças dentro do próprio documento (e correções pela lei): ${inc.length}`);
  inc.forEach((e) => R.push(`  ! ${e.cod} (${e.grav} €${e.min}–€${e.max}, art.º ${e.art} n.º ${e.n}): ${av(e)}`));
  return { texto: R.join('\n'), troca };
}

function gravar(t) {
  const cab = `/* SIP — 🚦 Trânsito: tabela de codificação das infrações (código, gravidade, coima, sanções).
   Gerada por codificacao/gerar.js em ${t.gerado}; não editar à mão (para trocar: node codificacao/gerar.js documento.pdf --gravar).
   inf: [código, artigo, número, descrição, gravidade (leve | grave | mg), coima mín., coima máx., coima (texto), artigo que pune,
         sanções, outras medidas, secção (índice em secs), conferência com a lei ('' | 'mudou' | 'dif' | 'lei'), nota da conferência,
         diferenças dentro do próprio documento ou correções pela lei (gravidade, coima e código)]
   Gravidade e coima seguem sempre a lei em vigor («lei é lei»): as correções aparecem no relatório e na nota de cada infração.
   troca: código antigo → código novo (para os códigos que a calculadora usa e que mudaram de número). */\n`;
  const secs = [...new Set(t.inf.map((e) => e.sec || ''))];
  const inf = t.inf.map((e) => [e.cod, e.art, e.n, e.desc, e.grav, e.min, e.max, e.coima, e.pune, e.sancao, e.outras, secs.indexOf(e.sec || ''), e.conf || '', e.lei || '', e.corr != null ? e.corr : [e.quadro, e.digito].filter(Boolean).join('; ')]);
  const iv = indiceVelocidade(t.inf);
  const obj = { vel: iv.vel, versao: t.versao, base: t.base, gerado: t.gerado, conhecidos: t.versoes, mudados: t.mudados, troca: t.troca || {}, secs, inf };
  fs.writeFileSync(SAIDA, cab + 'window.TR_COD = ' + JSON.stringify(obj) + ';\n');
}

if (require.main === module) {
  const args = process.argv.slice(2), pdf = args.find((a) => /\.pdf$/i.test(a)), grava = args.includes('--gravar');
  const velho = atual();
  if (!pdf) {
    if (!velho) { console.log('Uso: node codificacao/gerar.js documento.pdf [--gravar]  |  --conferir'); process.exit(1); }
    // Confere a tabela atual com a lei em vigor (ex.: depois de atualizar o Código da Estrada)
    const t = { troca: velho.troca, inf: velho.inf.map((e) => Object.assign({}, e)) };
    const mud = artigosMudados(velho.conhecidos || []); conferir(t.inf.filter((e) => !/^coima corrigida/.test(e.lei || '')), mud); t.mudados = Object.keys(mud);
    const corr = corrigirPelaLei(t.inf, mud, { soArtigos: true });
    console.log(`Conferidos com a lei atual: ${corr.length}`);
    const antes = new Set(velho.mudados), novos = t.mudados.filter((a) => !antes.has(a));
    console.log(relatorio(t, null).texto + (novos.length ? `\n⚠️ Artigos alterados desde a última geração da tabela: ${novos.join(', ')} — gerar de novo com --gravar (ou com o documento novo).` : ''));
    process.exit(0);
  }
  const txt = textoDoPdf(pdf), r = ler(txt);
  if (r.erros.length) { console.log('ERROS ao ler o PDF:\n' + r.erros.join('\n')); process.exitCode = 1; }
  // códigos repetidos: guarda-se a primeira e avisa-se
  const vistos = new Map(), rep = [];
  r.inf = r.inf.filter((e) => { if (vistos.has(e.cod)) { rep.push(e.cod); return false; } vistos.set(e.cod, e); return true; });
  const mud = artigosMudados(r.versoes);
  conferir(r.inf, mud);
  const corr = corrigirPelaLei(r.inf, mud);
  const ult = r.versoes[r.versoes.length - 1] || '';
  const ano = ((txt.match(/Edição\s+\S+\s*[–-]\s*(\d{4})/) || [])[1]) || '';
  const novo = { versoes: r.versoes, versao: 'Codificação ' + ano, base: 'Código da Estrada até ' + (txt.match(new RegExp('((?:Decreto-Lei|Lei)\\s+n\\.?\\s*º\\s*' + ult.replace(/[/-]/g, (c) => '\\' + c) + ')')) || [, ult])[1],
    gerado: new Date().toISOString().slice(0, 10), mudados: Object.keys(mud), inf: r.inf, troca: Object.assign({}, velho && velho.troca) };
  console.log(`Lidas ${r.inf.length} infrações (${rep.length ? 'repetidas e ignoradas: ' + rep.join(', ') : 'sem repetidas'}) · ${novo.versao} · ${novo.base}`);
  const sem = r.inf.filter((e) => e.min == null); if (sem.length) console.log('Sem coima legível: ' + sem.map((e) => e.cod).join(', '));
  const rel = relatorio(novo, velho); console.log(rel.texto);
  console.log(`Correções pela lei em vigor: ${corr.length}` + (corr.length ? '\n' + corr.map((c) => '  ✔ ' + c).join('\n') : ''));
  const iv = indiceVelocidade(novo.inf);
  console.log(`Velocidade: ${iv.vel.length} códigos em ${iv.grupos} grupos (medição / limite / zona / veículo)` + (iv.avisos.length ? '\n' + iv.avisos.map((a) => '  ! ' + a).join('\n') : ' — escalões completos'));
  if (iv.avisos.length) process.exitCode = 1;
  if (grava) { Object.assign(novo.troca, rel.troca); gravar(novo); console.log('Gravado: transito_codigos.js'); }
  else console.log('\n(Nada gravado. Para gravar, depois do «sim» do dono: acrescentar --gravar.)');
}
module.exports = { ler, linhas, conferir, artigosMudados, corrigirPelaLei, velPelaLei };
