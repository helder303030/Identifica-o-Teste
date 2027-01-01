/* SIP — Trânsito: lê o PDF do Código da Estrada (versão consolidada: lista das alterações no início e, depois de cada artigo, o quadro «Contém as alterações…»)
   e transforma-o em texto organizado (títulos, capítulos, artigos e alterações) para o leitor 📖.
   Usado no Painel de Administração (ao carregar um PDF novo) e para gerar o texto incluído na app
   (codigo_estrada.js). Funciona no browser e em Node: cePdfLer(pdfjsLib, bytes) → Promise(doc). */
(function (raiz) {
  'use strict';
  const RX_ART = /^(?:Artigo|Art\.)\s+(\d+\.º(?:-[A-Z])?)$/;
  const RX_CAB = /^(CÓDIGO DA ESTRADA|(?:TÍTULO|CAPÍTULO|SECÇÃO|SUBSECÇÃO|SECÇÃO ÚNICA)(?:\s+[IVXLC]+|\s+ÚNICA)?)$/;
  const RX_HIST = /^(Contém as alterações introduzidas|Versões anteriores deste artigo|Aditado pelo seguinte diploma|Aditado pelos seguintes diplomas)/;
  const RX_NUM = /^(\d+\.º\s|\d+(?:\.\d+)*(?:-[A-Z])?\s+-\s|[a-z]{1,2}(?:-[A-Z])?\)\s|[ivxl]+\)\s|-\s|«)/;
  // «/prct.» é a forma como o PDF escreve «%».
  const limpa = (s) => s.replace(/\u00a0/g, " ").replace(/\s+/g, " ").replace(/\s?\/prct\./g, " %").trim();

  // 1) Linhas de cada página: junta os pedaços de texto com a mesma altura e separa colunas.
  async function linhasDoPdf(pdfjsLib, bytes, progresso) {
    const pdf = await pdfjsLib.getDocument({ data: bytes, isEvalSupported: false, verbosity: 0 }).promise;
    const L = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const tc = await (await pdf.getPage(n)).getTextContent();
      const filas = [];
      for (const it of tc.items) {
        if (!it.str) continue;
        const y = it.transform[5];
        let f = filas.find(r => Math.abs(r.y - y) <= 2.5);
        if (!f) { f = { y, its: [] }; filas.push(f); }
        f.its.push({ x: it.transform[4], s: it.str, w: it.width || 0 });
      }
      filas.sort((a, b) => b.y - a.y);
      for (const f of filas) {
        f.its.sort((a, b) => a.x - b.x);
        const seg = []; let c = null;
        for (const it of f.its) {
          if (c && it.x - c.fim > 25) { seg.push(c); c = null; }
          if (!c) c = { x: it.x, s: '', fim: it.x, its: [] };
          c.s += it.s; c.fim = Math.max(c.fim, it.x + it.w); c.its.push(it);
        }
        if (c) seg.push(c);
        const ok = seg.filter(s => s.s.trim());
        if (!ok.length) continue;
        ok.forEach(s => { s.t = limpa(s.s); });
        // largura da primeira palavra (para saber se a linha anterior partiu por falta de espaço)
        const p = ok[0]; let w = 0, x0 = null;
        for (const it of p.its) {
          if (x0 === null) { if (!it.s.trim()) continue; x0 = it.x; }
          const k = it.s.replace(/^\s+/, '').search(/\s/);
          if (k >= 0) { w = it.x - x0 + (it.s.length ? it.w * ((it.s.length - it.s.replace(/^\s+/, '').length + k) / it.s.length) : 0); break; }
          w = it.x + it.w - x0;
        }
        p.w1 = w;
        L.push({ pag: n, y: f.y, seg: ok });
      }
      if (progresso) progresso(n, pdf.numPages);
    }
    return L;
  }

  // 2) Organiza as linhas em blocos.
  //    ['c', [linhas]]            cabeçalho (ex.: «TÍTULO I», «Disposições gerais»)
  //    ['a', num, título, [par.]] artigo
  //    ['x', [alterações], [versões anteriores]]  quadro de alterações do artigo
  //    ['p', [parágrafos]]        texto solto (início do diploma)
  function organizar(L) {
    let dir = 0;
    L.forEach(l => { l.seg.forEach(s => { if (s.x < 200 && s.fim > dir) dir = s.fim; }); });
    const B = [];
    let zona = 'inicio', cur = null, codigo = false, ic = -1;
    const alteracoes = [];
    const fecha = () => { if (cur) { B.push(cur.b); cur = null; } };
    const juntar = (pars, l, ant) => {
      const t = l.seg.map(s => s.t).join(' ');
      const s0 = l.seg[0];
      // Junta à linha anterior se o parágrafo continua: a linha não começa por número/alínea e
      // a anterior não acabou a frase (ou acabou mas a palavra seguinte não lhe cabia).
      const tAnt = ant ? ant.seg.map(x => x.t).join(' ') : '';
      const cheia = ant && ant.seg[ant.seg.length - 1].fim + 2.5 + (s0.w1 || 0) > dir - 3;
      const parte = ant && !RX_NUM.test(t) && ant.seg.length === 1 && s0.x < ant.seg[0].x + 6 &&
        (!/[.:;!?»)\]]$/.test(tAnt) || cheia);
      if (parte && pars.length) pars[pars.length - 1] += (/[A-Za-zÀ-ÿ]-$/.test(tAnt) ? '' : ' ') + t; else pars.push(t);
    };
    for (let i = 0; i < L.length; i++) {
      const l = L[i], t = l.seg.map(s => s.t).join(' '), s0 = l.seg[0];
      const m = l.seg.length === 1 && t.match(RX_ART);
      const cab = l.seg.length === 1 && RX_CAB.test(t);
      if (cab) {
        fecha();
        if (t === 'CÓDIGO DA ESTRADA' && zona !== 'inicio') { codigo = true; ic = B.length; }
        const linhas = [t];
        const nx = L[i + 1], tn = nx && nx.seg.map(s => s.t).join(' ');
        if (t !== 'CÓDIGO DA ESTRADA' && nx && nx.seg.length === 1 && !RX_ART.test(tn) && !RX_CAB.test(tn)) { linhas.push(tn); i++; }
        if (zona === 'inicio' && t === 'CÓDIGO DA ESTRADA') { B.push(['c', linhas]); zona = 'topo'; continue; }
        B.push(['c', linhas]); zona = 'corpo'; continue;
      }
      if (m) {
        fecha();
        zona = 'corpo';
        let tit = '';
        const nx = L[i + 1], tn = nx && nx.seg.map(s => s.t).join(' ');
        if (codigo && nx && nx.seg.length === 1 && !RX_NUM.test(tn) && !/^\(Revogad/.test(tn) && !RX_ART.test(tn) && !RX_CAB.test(tn)) { tit = tn; i++; }
        cur = { b: ['a', m[1], tit, []], ant: null, cod: codigo };
        continue;
      }
      if (RX_HIST.test(t)) {
        fecha();
        cur = { b: /^Aditado/.test(t) ? ['x', [], [], t] : ['x', [], []], hist: true };
        continue;
      }
      if (cur && cur.hist) {
        l.seg.forEach(s => { (s.x > 250 ? cur.b[2] : cur.b[1]).push(s.t.replace(/^-\s*/, '')); });
        continue;
      }
      if (cur && cur.b[0] === 'a') { juntar(cur.b[3], l, cur.ant); cur.ant = l; continue; }
      // texto solto: lista de alterações do início, sumário, preâmbulo
      if (zona === 'topo' && /^- /.test(t)) { alteracoes.push(t.replace(/^-\s*/, '')); }
      if (!cur || cur.b[0] !== 'p') { fecha(); cur = { b: ['p', []], ant: null }; }
      juntar(cur.b[1], l, cur.ant); cur.ant = l;
      if (/^\[ ?Nº de artigos/.test(t)) cur.ant = null;
    }
    fecha();
    return { B, alteracoes, ic };
  }

  // Artigos do Código propriamente dito (depois do preâmbulo do decreto-lei).
  const artigosDoCodigo = (d) => (d && d.ic >= 0 ? d.b.slice(d.ic + 1).filter(b => b[0] === 'a') : []);
  function resumo(B, alteracoes, ic, extra) {
    const doCodigo = artigosDoCodigo({ b: B, ic });
    const topo = B.find(b => b[0] === 'p');
    let declarados = null;
    if (topo) { const mm = topo[1].join(' ').match(/Nº de artigos:\s*(\d+)/); if (mm) declarados = +mm[1]; }
    return Object.assign({
      formato: 1,
      ic,
      ultima: alteracoes.length ? alteracoes[alteracoes.length - 1] : '',
      nAlteracoes: alteracoes.length,
      nArtigos: doCodigo.length,
      artigosDeclarados: declarados
    }, extra || {});
  }

  // Avisos para o administrador antes de publicar (o texto só se publica se não houver erros).
  function verificar(doc) {
    const erros = [], avisos = [];
    if (!(doc.ic >= 0)) erros.push('Não encontrei o início do Código da Estrada («CÓDIGO DA ESTRADA» seguido de «TÍTULO I»). Este PDF parece não ser o Código da Estrada no formato habitual.');
    const cod = artigosDoCodigo(doc);
    if (cod.length < 150) erros.push('Só encontrei ' + cod.length + ' artigos do Código (esperados mais de 180).');
    if (doc.artigosDeclarados && doc.artigosDeclarados !== cod.length) avisos.push('O PDF diz ter ' + doc.artigosDeclarados + ' artigos e encontrei ' + cod.length + '.');
    const val = (n) => { const m = n.match(/^(\d+)\.º(?:-([A-Z]))?$/); return m ? +m[1] * 30 + (m[2] ? m[2].charCodeAt(0) - 64 : 0) : -1; };
    for (let i = 1; i < cod.length; i++) if (val(cod[i][1]) <= val(cod[i - 1][1])) avisos.push('Ordem estranha: art.º ' + cod[i - 1][1] + ' seguido de ' + cod[i][1] + '.');
    if (cod.length && cod[0][1] !== '1.º') erros.push('O primeiro artigo do Código não é o 1.º (é o ' + cod[0][1] + ').');
    cod.forEach(a => { if (!a[3].length) avisos.push('O art.º ' + a[1] + ' ficou sem texto.'); if (!a[2] && !/Revogad/.test(a[3].join(' '))) avisos.push('O art.º ' + a[1] + ' ficou sem título.'); });
    if (!doc.ultima) avisos.push('Não encontrei a lista de alterações no início do PDF.');
    return { erros, avisos, artigos: cod.length };
  }

  // Artigos diferentes entre dois textos (para mostrar ao administrador o que mudou).
  function diferencas(velho, novo) {
    const mapa = (d) => { const m = {}; artigosDoCodigo(d).forEach(b => { m[b[1]] = b[2] + '\n' + b[3].join('\n'); }); return m; };
    const A = mapa(velho), N = mapa(novo);
    const mud = [], novos = [], saiu = [];
    Object.keys(N).forEach(k => { if (!(k in A)) novos.push(k); else if (A[k] !== N[k]) mud.push(k); });
    Object.keys(A).forEach(k => { if (!(k in N)) saiu.push(k); });
    return { mudados: mud, novos, retirados: saiu };
  }

  // Artigos do Código da Estrada citados num texto (ex.: o código da calculadora, transito.js, ou as perguntas e
  // respostas, transito_qa.js). Serve para avisar o administrador quando muda um artigo que a calculadora usa.
  // Tira os comentários e as referências a outras leis («do RST», «do RHLC», «Código Penal, art.º…»). Na dúvida
  // conta o artigo: é melhor avisar a mais do que deixar passar uma regra desatualizada.
  function artigosCitados(txt) {
    const out = new Set();
    txt = String(txt || '').replace(/\/\* FORA-DO-CE \*\/[\s\S]*?\/\* FIM FORA-DO-CE \*\//g, ' ')   // partes só com outras leis (tacógrafo, táxi, TVDE)
      .replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:\\])\/\/[^\n]*/gm, '$1');
    const N = String.raw`\d+\.º(?:-[A-Z])?`;
    const re = new RegExp(String.raw`(?:\b[Aa]rt\.?\s?º|\b[Aa]rt\.os|\b[Aa]rtigos?|\bCE)\s+(${N}(?:\s*(?:,|\be\b|\ba\b|\bou\b)\s*${N})*)`, 'g');
    const OUTRA = /\b(?:do|da|no|na|dos|das)\s+(?:RST|RHLC|RGCO|CP\b|Código Penal|Regulamento|DL\b|Decreto|Lei\b|Portaria|Diretiva|Convenção|Constituição|Código d[eo] Processo|Código Civil|Acordo)/;
    let m;
    while ((m = re.exec(txt))) {
      if (/\b(?:RST|RHLC|RGCO|CP|Código Penal)[\s,(]*$/.test(txt.slice(Math.max(0, m.index - 30), m.index))) continue;
      const d = txt.slice(re.lastIndex, re.lastIndex + 80).split(/[\n`'"]/)[0].replace(/\b[a-z]{1,2}\)|\b[ivx]+\)/g, '').split(/[;()]/)[0];
      if (OUTRA.test(d)) continue;
      const nums = m[1].match(new RegExp(N, 'g')), seps = m[1].split(new RegExp(N)).slice(1, -1).map(x => x.trim());
      nums.forEach((n, i) => {
        out.add(n);
        if (i > 0 && seps[i - 1] === 'a') { const a = parseInt(nums[i - 1]), b = parseInt(n); for (let k = a + 1; k < b && b - a < 40; k++) out.add(k + '.º'); }
      });
    }
    const val = (n) => parseInt(n, 10) * 30 + (/-[A-Z]$/.test(n) ? n.charCodeAt(n.length - 1) - 64 : 0);
    return [...out].sort((a, b) => val(a) - val(b));
  }

  async function cePdfLer(pdfjsLib, bytes, progresso) {
    const L = await linhasDoPdf(pdfjsLib, bytes, progresso);
    const { B, alteracoes, ic } = organizar(L);
    return resumo(B, alteracoes, ic, { b: B });
  }

  const api = { ler: cePdfLer, verificar, diferencas, artigosDoCodigo, artigosCitados };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    // Gerar o texto incluído na app (precisa do pdfjs-dist 3.11.174 instalado):
    //   node codigo_estrada_pdf.js Codigo.pdf AAAA-MM-DD > codigo_estrada.js
    if (require.main === module) {
      const fs = require('fs');
      const log = console.log; console.log = () => {};   // o pdf.js escreve avisos que não interessam
      const pdfjs = require('pdfjs-dist/legacy/build/pdf.js');
      (async () => {
        const doc = await cePdfLer(pdfjs, new Uint8Array(fs.readFileSync(process.argv[2])));
        const ver = verificar(doc);
        if (ver.erros.length) { console.error(ver.erros.join('\n')); process.exit(1); }
        if (ver.avisos.length) console.error(ver.avisos.join('\n'));
        doc.data = process.argv[3] || new Date().toISOString().slice(0, 10);
        console.log = log;
        process.stdout.write('/* SIP — Trânsito: texto do Código da Estrada incluído na app (lido do PDF da versão consolidada).\n' +
          '   Gerado por codigo_estrada_pdf.js; não editar à mão. O administrador pode carregar um PDF novo no Painel. */\n' +
          'window.TR_CE = ' + JSON.stringify(doc) + ';\n');
      })();
    }
  } else raiz.CE_PDF = api;
})(typeof window !== 'undefined' ? window : globalThis);
