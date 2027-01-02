/* SIP — 📚 Legislação (os dois aspetos): leis em vigor com pesquisa, sem Internet.
   Tudo o que é da Legislação está aqui e na pasta leis/ (um ficheiro por lei, mais leis/lista.js).
   O index.html só tem o botão no «Mais», o separador vazio (#lgRaiz) e a ligação ao Painel.
   - MOTOR (sem ecrã; também corre no node para os testes): artigos, remissões (para onde remete e onde é
     referido), cadeia de remissões, normas sobre a natureza do procedimento (queixa / acusação particular) e pesquisa.
   - ECRÃ: lista das leis, pesquisa em todas, leitor de cada lei (pesquisa, ▲▼, ir ao artigo, índice), remissões
     com botões e «🧭 Seguir as remissões».
   O Código da Estrada não tem ficheiro aqui: usa o texto do Trânsito (o publicado pelo administrador ou codigo_estrada.js). */
(function (raiz) {
  'use strict';

  // =====================================================================================
  // MOTOR
  // =====================================================================================
  const M = {};
  // Sem acentos nem maiúsculas, com cada letra na mesma posição do texto original
  const dobrar = (s) => { let r = ''; for (const c of String(s)) { const d = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); r += d.length === c.length ? d : c.toLowerCase().length === c.length ? c.toLowerCase() : c; } return r; };
  M.dobrar = dobrar;
  // «203.º» → «203»; «152.º-A» → «152-A»; «TABELA I-A» fica igual
  const chave = (num) => { const m = String(num).match(/^\s*(\d+)\s*\.?\s*º?\s*(?:-\s*([A-Z]{1,2}))?\s*$/); return m ? m[1] + (m[2] ? '-' + m[2] : '') : String(num).trim().toUpperCase(); };
  M.chave = chave;
  const ordem = (k) => { const m = String(k).match(/^(\d+)(?:-([A-Z]{1,2}))?$/); return m ? Number(m[1]) * 1000 + (m[2] ? (m[2].charCodeAt(0) - 64) * 27 + (m[2][1] ? m[2].charCodeAt(1) - 64 : 0) : 0) : 1e12; };
  M.ordem = ordem;
  const numTexto = (k) => /^\d/.test(k) ? k.replace(/^(\d+)/, '$1.º') : k;   // «152-A» → «152.º-A»
  M.numTexto = numTexto;

  // Prepara uma lei: artigos pela ordem, com a estrutura (livro/título/capítulo/secção) e as notas
  const NIVEIS = [['livro', /^(LIVRO|PARTE\b|[IVXL]+ PARTE)/i], ['titulo', /^TÍTULO/i], ['capitulo', /^CAPÍTULO/i], ['seccao', /^SECÇÃO/i], ['subseccao', /^SUBSECÇÃO/i], ['divisao', /^(DIVISÃO|SUBDIVISÃO)/i]];
  function preparar(lei, info) {
    const L = { id: lei.id, nome: info.nome, curto: info.curto, ic: info.ic, penal: !!info.penal, meta: lei, arts: [], porChave: {} };
    const est = {}; let cont = 0; const caminho = {};
    const inicio = lei.ic != null && lei.id === 'ce' ? lei.ic + 1 : 0;
    for (let i = inicio; i < lei.b.length; i++) {
      const b = lei.b[i];
      if (b[0] === 'c') {
        const ls = b[1];
        for (let j = 0; j < ls.length; j++) {
          const nv = NIVEIS.findIndex(([, rx]) => rx.test(ls[j]));
          if (nv < 0) continue;
          est[NIVEIS[nv][0]] = ++cont; caminho[NIVEIS[nv][0]] = ls[j] + (ls[j + 1] && NIVEIS.every(([, rx]) => !rx.test(ls[j + 1])) ? ' — ' + ls[j + 1] : '');
          for (let k = nv + 1; k < NIVEIS.length; k++) { est[NIVEIS[k][0]] = 0; caminho[NIVEIS[k][0]] = ''; }
        }
      } else if (b[0] === 'a') {
        const k = chave(b[1]);
        if (L.porChave[k]) continue;                      // (repetido: fica o primeiro)
        const a = { lei: L.id, k, num: b[1], tit: b[2] || '', txt: b[3] || [], est: Object.assign({}, est), cam: NIVEIS.map(([n]) => caminho[n]).filter(Boolean), notas: null, pos: L.arts.length };
        const seg = lei.b[i + 1]; if (seg && seg[0] === 'x') a.notas = seg;
        L.porChave[k] = a; L.arts.push(a);
      }
    }
    return L;
  }
  M.preparar = preparar;

  // Grupos do texto de um artigo: cada número («1 - …») com as suas alíneas; o texto sem número é o grupo ''
  function grupos(a) {
    const G = []; let g = null;
    a.txt.forEach((l, i) => {
      const m = l.match(/^(\d+)\s*[-–—]\s/);
      if (m || !g) { g = { n: m ? m[1] : '', ini: i, fim: i }; G.push(g); } else g.fim = i;
    });
    return G;
  }
  M.grupos = grupos;
  const grupoDe = (a, linha) => grupos(a).find((g) => linha >= g.ini && linha <= g.fim) || { n: '', ini: linha, fim: linha };

  // ---------- Remissões ----------
  const RX_REF = /\b(?:[Aa]rtigos?|[Aa]rts?\.(?:º|os)?)\s+(\d+\s*\.?\s*º?(?:\s*-\s*[A-Z]{1,2}\b)?(?:\s*(?:,|\be\b|\ba\b|\bou\b)\s*(?:\d+\s*\.?\s*º?(?:\s*-\s*[A-Z]{1,2}\b)?))*)/g;
  const RX_ANT = /\b[Aa]rtigo (anterior|seguinte)\b/g;
  const RX_N = /n\.?\s*(?:º|os)\s*(\d+(?:\s*(?:,|e|a|ou)\s*\d+)*)\s+d[oa]s?\s*$/;
  const RX_AL = /al[ií]neas?\s+([a-z]{1,2}\)(?:\s*(?:,|e|a|ou)\s*[a-z]{1,2}\))*)(?:(?!artigo)[^;:])*$/;
  const RX_MESMA = /^\s*,?\s*(?:d[oa]s?|n[oa]s?|a[os]?|à)\s+(?:presente|própri[oa])\s+(?:código|lei|diploma|decreto-lei|regime|constituição)/i;
  const RX_MESMO = /^\s*,?\s*(?:d[oa]s?|n[oa]s?)\s+mesm[oa]s?\s+(?:código|lei|diploma|decreto-lei|regime)/i;
  const RX_EXT = /^\s*,?\s*(?:d[oa]s?|n[oa]s?)\s+((?:Lei Orgânica|Decreto-Lei|Decreto Regulamentar|Lei|Decreto|Portaria|Regulamento \(\w+\)|Diretiva \(\w+\)|Directiva \(\w+\))\s+n\.\s*º\s*[\w\-/]+|(?:Código|Estatuto|Regime|Constituição|Convenção|Diretiva|Directiva|Tratado|Carta|Regulamento)\b[^,;.()«»\d]{0,60})/;

  // Lista de números «203.º, 204.º e 206.º» / «203.º a 206.º» → chaves (os intervalos usam os artigos que existem)
  function chavesDaLista(txt, alvo) {
    const toks = []; const rx = /(\d+)\s*\.?\s*º?(?:\s*-\s*([A-Z]{1,2})\b)?|\b(a)\b/g; let m;
    while ((m = rx.exec(txt))) toks.push(m[3] ? 'a' : m[1] + (m[2] ? '-' + m[2] : ''));
    const r = [];
    for (let i = 0; i < toks.length; i++) {
      if (toks[i] === 'a') continue;
      if (toks[i + 1] === 'a' && toks[i + 2] && toks[i + 2] !== 'a' && alvo) {
        const de = ordem(toks[i]), ate = ordem(toks[i + 2]);
        alvo.arts.forEach((x) => { const o = ordem(x.k); if (o >= de && o <= ate) r.push(x.k); });
        i += 2; continue;
      }
      r.push(toks[i]);
    }
    return [...new Set(r)];
  }

  // Remissões de um artigo: [{ lei, k, n, al, linha, ext }] — ext: diploma que não está na app (só texto)
  function remissoesDe(B, L, a) {
    const R = []; const vistos = new Set();
    const nomes = [];
    Object.values(B.leis).forEach((x) => (x.info.nomes || []).forEach((n) => nomes.push([dobrar(n), x.id])));
    nomes.sort((p, q) => q[0].length - p[0].length);
    a.txt.forEach((linha, li) => {
      if (/^Artigo \d+\.º(-[A-Z])?$/.test(linha.trim())) return;   // linha que é só o título de um artigo (ex.: artigos de um despacho): não é remissão
      let ultExt = null, m;
      RX_REF.lastIndex = 0;
      while ((m = RX_REF.exec(linha))) {
        const antes = linha.slice(Math.max(0, m.index - 90), m.index), depois = linha.slice(m.index + m[0].length, m.index + m[0].length + 140);
        let alvo = L.id, ext = '';
        if (RX_MESMA.test(depois)) alvo = L.id;
        else if (RX_MESMO.test(depois)) alvo = ultExt || L.id;
        else {
          const d = dobrar(depois).replace(/^\s*,?\s*(?:d[oa]s?|n[oa]s?|a[os]?|à)\s+/, '');
          const conh = /^\s*,?\s*(?:d[oa]s?|n[oa]s?|a[os]?|à)\s+/i.test(depois) ? nomes.find(([n]) => d.startsWith(n)) : null;
          if (conh) { alvo = conh[1]; ultExt = alvo; }
          else { const e = depois.match(RX_EXT); if (e) { alvo = null; ext = e[1].trim(); } }
        }
        const nm = antes.match(RX_N), am = antes.match(RX_AL);
        const T = alvo ? B.leis[alvo] : null;
        chavesDaLista(m[1], T).forEach((k) => {
          if (T && !T.porChave[k]) return;
          if (alvo === L.id && k === a.k) return;           // o próprio artigo
          const id = (alvo || ext) + ':' + k + ':' + li;
          if (vistos.has(id)) return; vistos.add(id);
          R.push({ lei: alvo, k, n: nm ? nm[1].replace(/\s+/g, ' ') : '', al: am ? am[1] : '', linha: li, ext });
        });
      }
      RX_ANT.lastIndex = 0;
      while ((m = RX_ANT.exec(linha))) {
        const viz = L.arts[a.pos + (m[1] === 'anterior' ? -1 : 1)];
        if (viz && !vistos.has(L.id + ':' + viz.k + ':' + li)) { vistos.add(L.id + ':' + viz.k + ':' + li); R.push({ lei: L.id, k: viz.k, n: '', al: '', linha: li, ext: '' }); }
      }
    });
    return R;
  }

  // Junta as leis e liga os artigos (remissões e o contrário: «referido em»)
  // leis: { id: objeto da lei (SIP_LEIS[id] ou o texto do Código da Estrada) }; lista: SIP_LEIS_LISTA
  M.indexar = function (leis, lista) {
    const B = { leis: {}, ordem: [] };
    (lista || []).forEach((info) => {
      const lei = leis[info.id]; if (!lei || !Array.isArray(lei.b)) return;
      const L = preparar(lei, info); L.info = info; B.leis[info.id] = L; B.ordem.push(info.id);
    });
    B.ordem.forEach((id) => { const L = B.leis[id]; L.arts.forEach((a) => { a.refs = remissoesDe(B, L, a); a.inv = []; }); });
    B.ordem.forEach((id) => B.leis[id].arts.forEach((a) => a.refs.forEach((r) => {
      if (!r.lei) return; const t = B.leis[r.lei].porChave[r.k]; if (t) t.inv.push({ lei: a.lei, k: a.k, linha: r.linha, n: r.n, al: r.al });
    })));
    return B;
  };
  M.artigo = (B, lei, k) => (B.leis[lei] && B.leis[lei].porChave[chave(k)]) || null;

  // Cadeia de remissões a partir de um artigo: segue para onde remete (até «prof» saltos) e junta os artigos
  // que o referem (1 salto), de onde costumam vir a natureza, as agravantes e as penas acessórias.
  M.cadeia = function (B, lei, k, prof) {
    const a0 = M.artigo(B, lei, k); if (!a0) return [];
    prof = prof == null ? 3 : prof;
    const res = [{ a: a0, nivel: 0, via: null, tipo: 'inicio' }], vistos = new Set([a0.lei + ':' + a0.k]);
    let fila = [a0];
    for (let p = 1; p <= prof && fila.length; p++) {
      const prox = [];
      fila.forEach((a) => a.refs.forEach((r) => {
        if (!r.lei) return; const t = B.leis[r.lei].porChave[r.k]; const id = r.lei + ':' + r.k;
        if (!t || vistos.has(id)) return; vistos.add(id); res.push({ a: t, nivel: p, via: a, tipo: 'remete' }); prox.push(t);
      }));
      fila = prox;
    }
    a0.inv.forEach((r) => { const t = B.leis[r.lei].porChave[r.k]; const id = r.lei + ':' + r.k; if (!t || vistos.has(id)) return; vistos.add(id); res.push({ a: t, nivel: 1, via: a0, tipo: 'referido' }); });
    return res;
  };

  // ---------- Natureza do procedimento: normas que pedem queixa, acusação particular ou participação ----------
  const RX_NAT = /(?:depende|dependem|depender|dependerá)\b[^.;]{0,120}?\b(?:queixa|acusação particular|participação)|não depende de (?:queixa|acusação)/i;
  const RX_UNID = /(?:presente|neste|deste|nesta|desta)\s+(capítulo|secção|subsecção|título|divisão)/i;
  const UNID = { 'capítulo': 'capitulo', 'secção': 'seccao', 'subsecção': 'subseccao', 'título': 'titulo', 'divisão': 'divisao' };
  // É um crime? (artigo com pena de prisão ou de multa, numa lei com crimes)
  // (também quando a pena vem nas alíneas: «é punido: a) Com pena de prisão até 4 anos…», ex.: CP 145.º)
  M.eCrime = (B, a) => !!(B.leis[a.lei] && B.leis[a.lei].penal) && (a.txt.some((l) => /\bpunid[oa]s?\b[^.;]{0,80}\b(?:pena de prisão|pena de multa|prisão até|prisão de)/i.test(l))
    || /\bpunid[oa]s?\s*:\s*a\)\s*com pena de (?:prisão|multa)/i.test(a.txt.join(' ')));
  M.natureza = function (B, lei, k, filtro) {   // filtro (opcional): função (id da lei) → true para as leis a considerar
    const a = M.artigo(B, lei, k); if (!a) return null;
    const itens = [], vistos = new Set();
    const juntar = (src, g, via) => {
      if (filtro && !filtro(src.lei)) return;
      const id = src.lei + ':' + src.k + ':' + g.ini; if (vistos.has(id)) return; vistos.add(id);
      itens.push({ lei: src.lei, k: src.k, n: g.n, linhas: src.txt.slice(g.ini, g.fim + 1), via });
    };
    // 1) no próprio artigo
    grupos(a).forEach((g) => { if (RX_NAT.test(a.txt.slice(g.ini, g.fim + 1).join(' '))) juntar(a, g, 'proprio'); });
    // 2) artigos que referem este, numa norma sobre queixa / acusação particular
    a.inv.forEach((r) => {
      const src = B.leis[r.lei].porChave[r.k]; if (!src) return;
      const g = grupoDe(src, r.linha);
      if (RX_NAT.test(src.txt.slice(g.ini, g.fim + 1).join(' '))) juntar(src, g, 'referido');
    });
    // 3) normas para o capítulo / secção / título inteiro («crimes previstos no presente capítulo»)
    const L = B.leis[lei];
    L.arts.forEach((src) => grupos(src).forEach((g) => {
      const t = src.txt.slice(g.ini, g.fim + 1).join(' ');
      if (!RX_NAT.test(t)) return; const u = t.match(RX_UNID); if (!u) return;
      const nv = UNID[u[1].toLowerCase()]; if (nv && src.est[nv] && src.est[nv] === a.est[nv]) juntar(src, g, 'unidade');
    }));
    const tudo = itens.map((i) => i.linhas.join(' ')).join(' ');
    const tipos = ['queixa', 'acusação particular', 'participação'].filter((t) => new RegExp(t, 'i').test(tudo));
    const tipo = !itens.length ? 'nenhuma' : tipos.includes('acusação particular') ? 'acusacao' : tipos.includes('queixa') ? 'queixa' : 'participacao';
    return { tipo, tipos, itens };
  };

  // ---------- Pesquisa em todas as leis ----------
  const VAZIAS = new Set('a o e de do da dos das em no na nos nas um uma uns umas para por com que se ao aos as os ou é ser qual quais como quando onde há crime crimes lei artigo art'.split(' '));
  const raizP = (p) => p.length <= 4 ? p : p.slice(0, Math.max(4, p.length - (p.length > 6 ? 2 : 1)));
  M.palavras = (q) => dobrar(q).replace(/[^a-z0-9ºª\- ]/g, ' ').split(/\s+/).filter((p) => p.length > 1 && !VAZIAS.has(p));
  // «203 cp», «art. 143.º», «cpp 250», «artigo 152-A do código penal»
  // filtro (opcional): função (id da lei) → true para as leis onde procurar
  M.irArtigo = function (B, q, filtro) {
    const d = dobrar(q).replace(/\bart(?:igo)?s?\b\.?\s*/g, ' ').replace(/\s+/g, ' ').trim();
    const m = d.match(/^(?:(.*?)\s+)?(?:art(?:igo|\.)?\.?\s*)?(\d{1,4})\s*\.?\s*º?\s*(?:-\s*([a-z]{1,2}))?(?:\s+(?:do|da|no|na)?\s*(.*))?$/);
    if (!m) return [];
    const k = m[2] + (m[3] ? '-' + m[3].toUpperCase() : '');
    const nomeLei = (m[1] || m[4] || '').trim();
    const ordem = filtro ? B.ordem.filter(filtro) : B.ordem;
    const ids = nomeLei ? ordem.filter((id) => { const i = B.leis[id].info; return [i.curto, i.nome, ...(i.nomes || [])].some((n) => { const x = dobrar(n); return x === nomeLei || (nomeLei.length >= 4 && x.length >= 4 && (x.startsWith(nomeLei) || nomeLei.startsWith(x))); }); }) : ordem;
    if (nomeLei && !ids.length) return [];
    return ids.map((id) => B.leis[id].porChave[k]).filter(Boolean);
  };
  M.pesquisar = function (B, q, max, filtro) {
    max = max || 40;
    const frase = dobrar(q).replace(/\s+/g, ' ').trim(); if (frase.length < 2) return [];
    const ps = M.palavras(q); const rz = ps.map(raizP);
    const diretos = M.irArtigo(B, q, filtro);
    const res = [];
    (filtro ? B.ordem.filter(filtro) : B.ordem).forEach((id) => B.leis[id].arts.forEach((a) => {
      if (!a._d) { a._dt = dobrar(a.tit); a._d = dobrar(a.txt.join(' \n ')); }
      let s = 0, tem = 0;
      if (frase.length >= 3 && a._dt.includes(frase)) s += 60 + (a._dt.replace(/[^a-z0-9 ]/g, '').trim() === frase.replace(/[^a-z0-9 ]/g, '').trim() ? 40 : 0);
      if (frase.length >= 3 && a._d.includes(frase)) s += 25;
      rz.forEach((r) => {
        const t = a._dt.includes(r), x = a._d.includes(r);
        if (t || x) tem++;
        if (t) s += 12;
        if (x) { let c = 0, i = a._d.indexOf(r); while (i >= 0 && c < 6) { c++; i = a._d.indexOf(r, i + r.length); } s += 2 + c; }
      });
      if (!rz.length && s === 0) return;
      if (rz.length && tem < rz.length) { if (rz.length < 3 || tem < Math.ceil(rz.length * 0.66)) return; s = s * 0.5; }
      if (/^\(?revogado/i.test(a.txt[0] || '')) s *= 0.2;
      if (s > 0) res.push({ a, s });
    }));
    res.sort((x, y) => y.s - x.s);
    const fora = new Set(diretos.map((a) => a.lei + ':' + a.k));
    return diretos.map((a) => ({ a, s: 1e6, direto: true })).concat(res.filter((r) => !fora.has(r.a.lei + ':' + r.a.k))).slice(0, max);
  };
  // Pedaço do texto à volta da primeira palavra encontrada
  M.trecho = function (a, q, tam) {
    tam = tam || 160;
    const t = a.txt.join(' '), d = dobrar(t), ps = M.palavras(q).map(raizP);
    const frase = dobrar(q).trim();
    let i = frase.length >= 3 ? d.indexOf(frase) : -1;
    if (i < 0) for (const p of ps) { i = d.indexOf(p); if (i >= 0) break; }
    if (i < 0) i = 0;
    const ini = Math.max(0, i - 50);
    return (ini > 0 ? '…' : '') + t.slice(ini, ini + tam) + (ini + tam < t.length ? '…' : '');
  };

  M.dobrar = dobrar;
  raiz.LEG = M;
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  if (typeof document === 'undefined') return;

  // =====================================================================================
  // ECRÃ
  // =====================================================================================
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = document.createElement('style');
  css.textContent = `
  #panelLegislacao .lg-sub { font-size: .84rem; color: #475569; margin: 2px 0 8px; }
  #panelLegislacao .lg-leis { display: grid; gap: 8px; margin: 10px 0; }
  #panelLegislacao .lg-carr { border-color: #93c5fd; background: #eff6ff; }
  #panelLegislacao .lg-falta { padding: 9px 12px; border-radius: 12px; border: 1px dashed #cbd5e1; color: #475569; font-size: .9rem; }
  #panelLegislacao .lg-falta small { display: block; color: #64748b; font-size: .8rem; }
  #panelLegislacao .lg-grupo { font-weight: 800; font-size: .82rem; color: #475569; text-transform: uppercase; letter-spacing: .04em; margin: 8px 2px 0; }
  #panelLegislacao .lg-lei { display: flex; gap: 10px; align-items: center; width: 100%; text-align: left; font: inherit; padding: 11px 12px; border-radius: 12px; border: 1px solid #cbd5e1; background: #fff; cursor: pointer; }
  #panelLegislacao .lg-lei b { display: block; color: #0f172a; font-size: .98rem; }
  #panelLegislacao .lg-lei small { display: block; color: #64748b; font-size: .78rem; margin-top: 2px; }
  #panelLegislacao .lg-lei .lg-ic { font-size: 1.5rem; }
  #panelLegislacao .lg-q { display: block; width: 100%; box-sizing: border-box; font: inherit; font-size: 1rem; padding: 10px 12px; border: 1px solid #94a3b8; border-radius: 12px; }
  #panelLegislacao .lg-res { display: grid; gap: 6px; margin: 8px 0; }
  #panelLegislacao .lg-r { text-align: left; font: inherit; padding: 8px 10px; border-radius: 10px; border: 1px solid #e2e8f0; background: #f8fafc; cursor: pointer; }
  #panelLegislacao .lg-r b { color: #1e3a8a; }
  #panelLegislacao .lg-r small { display: block; color: #334155; font-size: .82rem; margin-top: 3px; line-height: 1.4; }
  #panelLegislacao .lg-r mark, #panelLegislacao .lg-texto mark { background: #fef08a; color: inherit; border-radius: 3px; padding: 0 1px; }
  #panelLegislacao .lg-texto mark.lg-cur { background: #fb923c; color: #000; box-shadow: 0 0 0 2px #ea580c; }
  #panelLegislacao .lg-aviso { font-size: .8rem; color: #7c2d12; background: #fff7ed; border: 1px solid #fed7aa; border-radius: 10px; padding: 8px 10px; margin: 10px 0; }
  #panelLegislacao .lg-nota { font-size: .8rem; color: #1e3a8a; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; padding: 8px 10px; margin: 8px 0; }
  #panelLegislacao .lg-texto { font-size: .92rem; line-height: 1.55; color: #0f172a; }
  #panelLegislacao .lg-texto p { margin: 0 0 6px; }
  #panelLegislacao .lg-cab { text-align: center; margin: 18px 0 8px; font-weight: 700; color: #1e3a8a; }
  #panelLegislacao .lg-cab div:first-child { font-weight: 800; font-size: .9rem; }
  #panelLegislacao .lg-art { margin: 14px 0 4px; scroll-margin-top: 80px; border-radius: 10px; transition: background .6s; }
  #panelLegislacao .lg-art.lg-alvo { background: #fef9c3; box-shadow: 0 0 0 6px #fef9c3; }
  #panelLegislacao .lg-an { font-weight: 800; }
  #panelLegislacao .lg-at { font-weight: 700; font-style: italic; margin-bottom: 4px; }
  #panelLegislacao .lg-liga { font-size: .8rem; margin: 4px 0 6px; color: #334155; }
  #panelLegislacao .lg-liga button, #panelLegislacao .lg-chip { font: inherit; font-size: .78rem; padding: 3px 8px; margin: 2px 3px 2px 0; border-radius: 999px; border: 1px solid #c7d2fe; background: #eef2ff; color: #1e3a8a; cursor: pointer; }
  #panelLegislacao .lg-liga .lg-ext { border-color: #e2e8f0; background: #f8fafc; color: #64748b; cursor: default; }
  #panelLegislacao .lg-liga .lg-seguir { border-color: #a7f3d0; background: #ecfdf5; color: #065f46; font-weight: 700; }
  #panelLegislacao details.lg-det { font-size: .8rem; color: #475569; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 5px 9px; margin: 4px 0 8px; }
  #panelLegislacao details.lg-det summary { cursor: pointer; }
  #panelLegislacao details.lg-det ul { margin: 2px 0 6px; padding-left: 18px; }
  #panelLegislacao details.lg-nat { background: #fefce8; border-color: #fde68a; color: #422006; }
  #panelLegislacao .lg-natit { border-left: 3px solid #f59e0b; padding: 2px 0 2px 8px; margin: 6px 0; }
  #panelLegislacao .lg-barra { position: sticky; bottom: 8px; z-index: 3; background: #fff; border: 1px solid #94a3b8; border-radius: 14px; padding: 6px; box-shadow: 0 4px 16px rgba(15,23,42,.18); margin-top: 10px; }
  html.barra-baixo #panelLegislacao .lg-barra { bottom: calc(84px + env(safe-area-inset-bottom)); }
  #panelLegislacao .lg-nav { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
  #panelLegislacao .lg-nav .lg-n { flex: 1; font-size: .86rem; color: #334155; font-weight: 700; }
  #panelLegislacao .lg-nav button { font: inherit; font-size: 1rem; min-width: 44px; padding: 7px 10px; border-radius: 10px; border: 1px solid #94a3b8; background: #f1f5f9; cursor: pointer; }
  #panelLegislacao .lg-nav button:disabled { opacity: .4; cursor: default; }
  #panelLegislacao .lg-nav .lg-irart { min-width: 0; font-size: .84rem; background: #eef2ff; border-color: #c7d2fe; color: #1e3a8a; }
  #panelLegislacao .lg-ind button { display: block; width: 100%; text-align: left; font: inherit; font-size: .8rem; padding: 4px 6px; border: 0; background: none; color: #1e3a8a; cursor: pointer; }
  #panelLegislacao .lg-cad { border: 1px solid #e2e8f0; border-radius: 12px; padding: 8px 10px; margin: 8px 0; background: #fff; }
  #panelLegislacao .lg-cad .lg-via { font-size: .76rem; color: #64748b; }
  #panelLegislacao .lg-topo { display: flex; gap: 6px; flex-wrap: wrap; margin: 8px 0; }
  #panelLegislacao .lg-chat { display: flex; align-items: center; gap: 10px; width: 100%; text-align: left; font: inherit; padding: 10px 12px; margin: 0 0 8px; border-radius: 12px; border: 1px solid #a5b4fc; background: #eef2ff; color: #1e1b4b; cursor: pointer; }
  #panelLegislacao .lg-chat small { display: block; font-size: .78rem; color: #475569; }
  #panelLegislacao .lgc-conv { margin: 8px 0; }
  #panelLegislacao .lgc-u { margin: 8px 0 8px 18%; padding: 8px 10px; border-radius: 12px 12px 2px 12px; background: #e0e7ff; color: #1e1b4b; font-size: .9rem; white-space: pre-wrap; }
  #panelLegislacao .lgc-u small { display: block; margin-top: 4px; font-size: .74rem; color: #475569; white-space: normal; }
  #panelLegislacao .lgc-ia { margin: 8px 12% 8px 0; padding: 8px 10px; border-radius: 12px 12px 12px 2px; background: #fff; border: 1px solid #e2e8f0; font-size: .9rem; }
  #panelLegislacao .lgc-t { white-space: pre-wrap; margin-bottom: 6px; }
  #panelLegislacao .lgc-h { font-weight: 700; font-size: .84rem; margin: 8px 0 2px; color: #334155; }
  #panelLegislacao .lgc-l { margin: 2px 0 6px; padding-left: 20px; }
  #panelLegislacao .lgc-e { border-left: 3px solid #6366f1; padding: 4px 0 4px 8px; margin: 6px 0; }
  #panelLegislacao .lgc-nat { background: #fefce8; border: 1px solid #fde68a; border-radius: 8px; padding: 3px 7px; margin: 4px 0; color: #422006; }
  #panelLegislacao .lgc-n { font-size: .82rem; color: #475569; }
  #panelLegislacao .lgc-nf { font-weight: 700; color: #7c2d12; margin-bottom: 4px; }
  #panelLegislacao .lgc-m { background: #fde68a; border-radius: 4px; padding: 0 3px; font-weight: 700; color: #422006; }
  #panelLegislacao .lgc-esp { font-size: .86rem; color: #3730a3; margin: 8px 0; }
  #panelLegislacao .lgc-q { min-height: 72px; resize: vertical; }
  #panelLegislacao .lgc-cad { display: flex; align-items: center; gap: 6px; font-size: .8rem; color: #334155; margin: 4px 0 2px; }
  #panelLegislacao .lgc-cad input { width: auto; margin: 0; }
  #panelLegislacao .lgc-prev { font-size: .76rem; color: #475569; margin: 2px 0 4px; }
  #panelLegislacao .lgc-topo { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 2px 0 8px; }
  #panelLegislacao .lgc-gd { font-size: .8rem; color: #166534; }
  #panelLegislacao .lgc-av { margin: 4px 0; padding: 4px 7px; border-radius: 8px; font-size: .84rem; background: #fef2f2; border: 1px solid #fecaca; color: #7f1d1d; }
  #panelLegislacao .lgc-av-tent { background: #eff6ff; border-color: #bfdbfe; color: #1e3a8a; }
  #panelLegislacao .lgc-av-formas { background: #f0fdf4; border-color: #bbf7d0; color: #14532d; }
  #panelLegislacao .lgc-av-formas .lg-chip { margin: 2px 2px 2px 0; }
  #panelLegislacao .lgc-cam ol { margin: 6px 0 2px; }
  #panelLegislacao .lgc-cam li { margin: 4px 0; }
  #panelLegislacao .lgc-av-conc { background: #f8fafc; border-color: #e2e8f0; color: #334155; }
  #panelLegislacao .lgc-res { margin-top: 6px; font-size: .78rem; color: #92400e; background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 4px 7px; }
  #panelLegislacao .lgc-menu { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 6px 0; padding: 8px; border-radius: 10px; background: #f1f5f9; font-size: .86rem; }
  #panelLegislacao .lgc-g { border: 1px solid #e2e8f0; border-radius: 12px; padding: 8px 10px; margin: 8px 0; background: #fff; }
  #panelLegislacao .lgc-gt { display: block; width: 100%; text-align: left; font: inherit; background: none; border: 0; padding: 0; color: inherit; cursor: pointer; }
  #panelLegislacao .lgc-gt small { display: block; font-size: .76rem; color: #475569; margin-top: 2px; }`;
  document.head.appendChild(css);

  // 👮 Carreira e disciplina: só os documentos da instituição escolhida nos Dados profissionais
  const instAtual = () => { try { return (typeof cfg !== 'undefined' && cfg && cfg.dadosProf && cfg.dadosProf.instituicao) || ''; } catch (_) { return ''; } };
  const NOME_INST = { 'Polícia': 'PSP', 'GNR': 'GNR', 'Polícia Judiciária': 'Polícia Judiciária', 'Polícia Marítima': 'Polícia Marítima', 'Guarda Prisional': 'Guarda Prisional', 'Polícia Municipal': 'Polícia Municipal', 'Polícia Municipal (Lisboa / Porto)': 'Polícia Municipal de Lisboa / Porto', 'Polícia Florestal': 'Guarda Florestal', 'ASAE': 'ASAE' };
  let INST = null, CFALTA = [];
  const eCarr = (id) => !!(B && B.leis[id] && B.leis[id].info.carreira);
  const naoCarr = (id) => !eCarr(id);
  let LISTA = null, B = null, estado = 'parado';     // estado: parado | a carregar | ok | erro
  let erroTxt = '';
  const ecra = { tipo: 'inicio', lei: null, alvo: null, q: '', qc: '', pilha: [], chatModo: 'geral' };   // tipo: inicio | lei | cadeia | carreira | chat
  const pesq = { q: '', i: 0, todas: [], el: null, txt: null, dobra: null, marcas: [] };
  const raizEl = () => document.getElementById('lgRaiz');

  function script(src, pronto) {
    return new Promise((res, rej) => {
      if (pronto()) { res(); return; }
      const el = document.createElement('script'); el.src = src; el.async = true;
      el.onload = () => (pronto() ? res() : rej(new Error(src))); el.onerror = () => rej(new Error(src));
      document.head.appendChild(el);
    });
  }
  async function textoCE() {
    try { if (typeof window.sipCodigoEstradaPublicado === 'function') { const d = await window.sipCodigoEstradaPublicado(); if (d && Array.isArray(d.b)) return d; } } catch (_) {}
    try { await script('codigo_estrada.js', () => !!window.TR_CE); return window.TR_CE; } catch (_) { return null; }
  }
  function carregar() {
    if (estado === 'ok' || estado === 'a carregar') return;
    estado = 'a carregar';
    (async () => {
      await script('leis/lista.js', () => !!window.SIP_LEIS_LISTA);
      LISTA = window.SIP_LEIS_LISTA;
      // Carreira e disciplina: lista à parte; descarregam-se só os documentos da instituição do utilizador
      const inst = instAtual(); let carr = [];
      try {
        await script('leis/carreira/lista.js', () => !!window.SIP_CARREIRA_LISTA);
        carr = window.SIP_CARREIRA_LISTA.filter((l) => inst && l.inst.includes(inst)).map((l) => Object.assign({ carreira: true, pasta: 'carreira/' }, l));
        CFALTA = (window.SIP_CARREIRA_FALTA || []).filter((l) => inst && l.inst.includes(inst));
      } catch (_) { carr = []; CFALTA = []; }
      INST = inst;
      const todas = LISTA.concat(carr);
      const leis = {}; const falhou = [];
      await Promise.all(todas.map(async (info) => {
        try {
          if (info.ce) { const ce = await textoCE(); if (ce) leis.ce = Object.assign({}, ce, { id: 'ce' }); else falhou.push(info.nome); return; }
          await script('leis/' + (info.pasta || '') + info.id + '.js', () => !!(window.SIP_LEIS && window.SIP_LEIS[info.id]));
          leis[info.id] = window.SIP_LEIS[info.id];
        } catch (_) { falhou.push(info.nome); }
      }));
      B = M.indexar(leis, todas);
      estado = B.ordem.length ? 'ok' : 'erro';
      erroTxt = falhou.length ? 'Não foi possível abrir: ' + falhou.join(', ') + '. Abra a app uma vez com Internet e tente de novo.' : '';
      desenhar();
    })().catch(() => { estado = 'erro'; erroTxt = 'Não foi possível abrir a legislação. Abra a app uma vez com Internet e tente de novo.'; desenhar(); });
  }
  // O Trânsito avisa quando o administrador publica um Código da Estrada novo
  window.addEventListener('sip-codigo-estrada', () => { if (estado === 'ok') { estado = 'parado'; B = null; } });

  const info = (id) => (B && B.leis[id] && B.leis[id].info) || (LISTA || []).find((x) => x.id === id) || { nome: id, curto: id };
  const rotulo = (lei, k) => `${info(lei).curto} · art.º ${numTexto(k)}`;
  const idArt = (lei, k) => 'lgA-' + lei + '-' + String(k).replace(/[^0-9A-Za-z]/g, '_');
  function marcar(texto, q) {
    const ps = M.palavras(q).map((p) => p.length <= 4 ? p : p.slice(0, Math.max(4, p.length - (p.length > 6 ? 2 : 1))));
    const d = dobrar(texto); const zonas = [];
    ps.forEach((p) => { let i = d.indexOf(p); while (i >= 0) { zonas.push([i, i + p.length]); i = d.indexOf(p, i + p.length); } });
    zonas.sort((x, y) => x[0] - y[0]);
    let h = '', ult = 0;
    zonas.forEach(([a, b]) => { if (a < ult) return; h += esc(texto.slice(ult, a)) + '<mark>' + esc(texto.slice(a, b)) + '</mark>'; ult = b; });
    return h + esc(texto.slice(ult));
  }

  // ---------- Início: pesquisa em todas as leis e lista ----------
  function htmlInicio() {
    const botao = (id) => {
      const L = B.leis[id], m = L.meta;
      const ult = m.ultima ? 'última alteração: ' + m.ultima : '';
      return `<button type="button" class="lg-lei" onclick="lgAbrirLei('${id}')"><span class="lg-ic">${esc(L.info.ic || '📄')}</span><span><b>${esc(L.info.nome)}</b><small>${esc([L.info.curto !== L.info.nome ? L.info.curto : '', L.arts.length + ' artigos', ult].filter(Boolean).join(' · '))}</small></span></button>`;
    };
    // As leis aparecem por grupos (campo «grupo» de leis/lista.js)
    const GRUPOS = [['', 'Códigos e leis principais'], ['complementar', 'Leis complementares'], ['patrulha', 'Dia a dia (patrulha)'], ['veiculos', 'Veículos (matrícula, seguro e inspeção)']];
    const leis = GRUPOS.map(([g, nome]) => {
      const ids = B.ordem.filter((id) => naoCarr(id) && (B.leis[id].info.grupo || '') === g);
      return ids.length ? `<div class="lg-grupo">${esc(nome)}</div>` + ids.map(botao).join('') : '';
    }).join('') + B.ordem.filter((id) => naoCarr(id) && !GRUPOS.some(([g]) => (B.leis[id].info.grupo || '') === g)).map(botao).join('');
    return `<div class="card-title" style="margin:0 0 4px 0;">📚 Legislação</div>
      <div class="lg-sub">Texto das leis em vigor (versão consolidada), com pesquisa e remissões entre artigos. Funciona sem Internet.</div>
      <input id="lgQ" class="lg-q" type="search" placeholder="🔎 Pesquisar em todas as leis (ex.: furto, flagrante delito, 203 CP)" value="${esc(ecra.q)}" oninput="lgPesquisarTudo(this.value)" autocomplete="off" enterkeyhint="search">
      <div id="lgRes" class="lg-res">${htmlResultados()}</div>
      ${chatOk() ? `<button type="button" class="lg-chat" onclick="lgChat('geral')"><span class="lg-ic">💬</span><span><b>Perguntar à Legislação</b><small>Descreva o caso: a resposta junta o crime, o artigo, a natureza e o procedimento, só com base nas leis da app (precisa de Internet).</small></span></button>` : ''}
      ${erroTxt ? `<div class="lg-aviso">${esc(erroTxt)}</div>` : ''}
      <div class="lg-leis"><button type="button" class="lg-lei lg-carr" onclick="lgCarreira()"><span class="lg-ic">👮</span><span><b>Carreira e disciplina</b><small>${esc(INST ? NOME_INST[INST] + ' · ' : '')}lei orgânica, estatuto e disciplina (conforme os Dados profissionais)</small></span></button>${leis}</div>
      <div class="lg-aviso">⚖️ Textos da versão consolidada, conferidos com o Diário da República. Quadros e imagens podem não aparecer. As remissões e as normas sobre a natureza são encontradas automaticamente: confirme sempre no texto da lei.</div>`;
  }
  function htmlResultados(carreira) {
    const q = (carreira ? ecra.qc : ecra.q).trim(); if (dobrar(q).length < 2) return '';
    const R = M.pesquisar(B, q, 40, carreira ? eCarr : naoCarr);
    if (!R.length) return '<div class="lg-sub">Sem resultados. Experimente outras palavras ou menos palavras.</div>';
    return `<div class="lg-sub">${R.length === 40 ? 'Os 40 artigos mais próximos' : R.length + ' artigo' + (R.length > 1 ? 's' : '')}:</div>` + R.map((r) =>
      `<button type="button" class="lg-r" onclick="lgIr('${r.a.lei}','${esc(r.a.k)}')"><b>${esc(info(r.a.lei).curto)} · Art.º ${esc(r.a.num)}</b> ${marcar(r.a.tit, q)}<small>${marcar(M.trecho(r.a, q), q)}</small></button>`).join('');
  }
  let tempoQ = null;
  window.lgPesquisarCarreira = function (v) {
    ecra.qc = v; clearTimeout(tempoQ);
    tempoQ = setTimeout(() => { const el = document.getElementById('lgResC'); if (el && B) el.innerHTML = htmlResultados(true); }, 250);
  };
  // ---------- 👮 Carreira e disciplina ----------
  function htmlCarreira() {
    const ids = B.ordem.filter(eCarr);
    const cab = `<div class="card-title" style="margin:0 0 4px 0;">👮 Carreira e disciplina</div>`;
    const voltar = `<div class="lg-topo"><button type="button" class="btn btn-neutral" onclick="lgVoltar()">↩️ Voltar</button></div>`;
    if (!INST) return cab + `<div class="lg-aviso">Para ver a lei orgânica, o estatuto e o regime disciplinar, escolha a instituição em <b>Definições → Dados profissionais</b>. Só aparecem os documentos da instituição escolhida.</div>` + voltar;
    const TIPOS = ['Lei orgânica', 'Estatuto', 'Disciplina', 'Regulamentos', 'Regime geral', 'Outros'];
    const botao = (id) => { const L = B.leis[id], m = L.meta; return `<button type="button" class="lg-lei" onclick="lgAbrirLei('${id}')"><span class="lg-ic">${esc(L.info.ic || '📄')}</span><span><b>${esc(L.info.nome)}</b><small>${esc([L.info.curto, L.arts.length + ' artigos', m.ultima ? 'última alteração: ' + m.ultima : 'sem alterações'].join(' · '))}</small></span></button>`; };
    const lista = TIPOS.concat(ids.map((id) => B.leis[id].info.tipo).filter((t) => !TIPOS.includes(t))).filter((t, i, a) => a.indexOf(t) === i).map((t) => {
      const d = ids.filter((id) => (B.leis[id].info.tipo || 'Outros') === t); return d.length ? `<div class="lg-grupo">${esc(t)}</div>` + d.map(botao).join('') : '';
    }).join('');
    const falta = CFALTA.length ? `<div class="lg-grupo">Em preparação</div>` + CFALTA.map((f) => `<div class="lg-falta">⏳ <b>${esc(f.nome)}</b>${f.curto ? ' (' + esc(f.curto) + ')' : ''}<small>Ainda sem texto na app: consulte o Diário da República.</small></div>`).join('') : '';
    return cab + `<div class="lg-sub">Documentos de: <b>${esc(NOME_INST[INST] || INST)}</b> (escolhida em Definições → Dados profissionais). Texto da versão consolidada, com pesquisa e remissões.</div>
      ${ids.length ? `<input id="lgQc" class="lg-q" type="search" placeholder="🔎 Pesquisar nestes documentos (ex.: férias, pena de suspensão)" value="${esc(ecra.qc)}" oninput="lgPesquisarCarreira(this.value)" autocomplete="off" enterkeyhint="search"><div id="lgResC" class="lg-res">${htmlResultados(true)}</div>
      ${chatOk() ? `<button type="button" class="lg-chat" onclick="lgChat('carreira')"><span class="lg-ic">💬</span><span><b>Perguntar sobre estes documentos</b><small>Resposta só com base nos documentos desta lista (precisa de Internet).</small></span></button>` : ''}` : ''}
      ${erroTxt ? `<div class="lg-aviso">${esc(erroTxt)}</div>` : ''}
      <div class="lg-leis">${lista}${falta}</div>
      <div class="lg-aviso">⚖️ Textos da versão consolidada, conferidos com o Diário da República. Quadros e imagens podem não aparecer: confirme sempre no texto oficial.</div>${voltar}`;
  }
  window.lgCarreira = function () { guardar(); ecra.tipo = 'carreira'; desenhar(); window.scrollTo(0, 0); };
  window.lgPesquisarTudo = function (v) {
    ecra.q = v; clearTimeout(tempoQ);
    tempoQ = setTimeout(() => { const el = document.getElementById('lgRes'); if (el && B) el.innerHTML = htmlResultados(); }, 250);
  };

  // ---------- Leitor de uma lei ----------
  function chipsRefs(a) {
    const fora = [], dentro = [], vistos = new Set();
    a.refs.forEach((r) => {
      if (!r.lei) { const id = 'x:' + r.ext + r.k; if (vistos.has(id)) return; vistos.add(id); fora.push(`<span class="lg-chip lg-ext" title="Diploma que não está na app">${esc(r.ext)}, art.º ${esc(numTexto(r.k))}</span>`); return; }
      const id = r.lei + ':' + r.k; if (vistos.has(id)) return; vistos.add(id);
      const txt = (r.lei !== a.lei ? info(r.lei).curto + ' ' : '') + 'art.º ' + numTexto(r.k);
      dentro.push(`<button type="button" onclick="lgIr('${r.lei}','${esc(r.k)}')">${esc(txt)}</button>`);
    });
    return dentro.concat(fora);
  }
  function chipsInv(a) {
    const vistos = new Set(), L = [];
    a.inv.forEach((r) => { const id = r.lei + ':' + r.k; if (vistos.has(id) || (eCarr(r.lei) && !eCarr(a.lei))) return; vistos.add(id); L.push(`<button type="button" onclick="lgIr('${r.lei}','${esc(r.k)}')">${esc((r.lei !== a.lei ? info(r.lei).curto + ' ' : '') + 'art.º ' + numTexto(r.k))}</button>`); });
    return L;
  }
  function htmlNatureza(a) {
    if (!M.eCrime(B, a)) return '';
    const N = M.natureza(B, a.lei, a.k, naoCarr(a.lei) ? naoCarr : null); if (!N) return '';
    const tit = N.tipo === 'nenhuma' ? 'não se encontrou norma que exija queixa ou acusação particular' : 'há normas sobre ' + N.tipos.join(' e ');
    const corpo = N.itens.length
      ? N.itens.map((i) => `<div class="lg-natit"><button type="button" class="lg-chip" onclick="lgIr('${i.lei}','${esc(i.k)}')">${esc(rotulo(i.lei, i.k))}${i.n ? ', n.º ' + esc(i.n) : ''}</button>${i.via === 'unidade' ? ' <i>(norma para todo o capítulo ou secção)</i>' : ''}${i.linhas.map((l) => `<div>${esc(l)}</div>`).join('')}</div>`).join('')
      : '<div>Nem no próprio artigo, nem nas normas que o referem, nem nas normas do mesmo capítulo se encontrou exigência de queixa ou de acusação particular. Quando a lei não a exige, o Ministério Público promove o processo oficiosamente (CPP, art.º 48.º): crime público.</div>';
    return `<details class="lg-det lg-nat"><summary>⚖️ Natureza do procedimento: ${esc(tit)}</summary>${corpo}<div style="margin-top:6px;">Regras gerais da queixa: <button type="button" class="lg-chip" onclick="lgIr('cp','113')">CP art.º 113.º a 117.º</button><button type="button" class="lg-chip" onclick="lgIr('cpp','49')">CPP art.º 49.º a 52.º</button></div><div><i>Indicação automática: leia sempre as normas e as exceções («salvo…»).</i></div></details>`;
  }
  function htmlArtigo(a, comLigacoes) {
    let h = `<div class="lg-art" id="${idArt(a.lei, a.k)}"><div class="lg-t lg-an">Artigo ${esc(a.num)}</div>${a.tit ? `<div class="lg-t lg-at">${esc(a.tit)}</div>` : ''}${a.txt.map((x) => `<p class="lg-t">${esc(x)}</p>`).join('')}`;
    if (comLigacoes) {
      const R = chipsRefs(a), I = chipsInv(a);
      if (R.length) h += `<div class="lg-liga">🔗 Remete para: ${R.join('')}</div>`;
      if (I.length) h += `<div class="lg-liga">↩️ Referido em: ${I.length > 10 ? I.slice(0, 10).join('') + `<details style="display:inline"><summary class="lg-chip" style="display:inline">+ ${I.length - 10}</summary>${I.slice(10).join('')}</details>` : I.join('')}</div>`;
      h += htmlNatureza(a);
      if (R.length || I.length) h += `<div class="lg-liga"><button type="button" class="lg-seguir" onclick="lgSeguir('${a.lei}','${esc(a.k)}')">🧭 Seguir as remissões</button></div>`;
      if (a.notas) {
        const n = a.notas, li = (L) => `<ul>${L.map((x) => `<li class="lg-t">${esc(x)}</li>`).join('')}</ul>`;
        h += `<details class="lg-det"><summary>Alterações e versões anteriores deste artigo</summary>${n[3] ? `<div class="lg-t">${esc(n[3])}</div>` : ''}${n[1].length ? li(n[1]) : ''}${n[2].length ? '<div>Versões anteriores:</div>' + li(n[2]) : ''}</details>`;
      }
    }
    return h + '</div>';
  }
  const htmlLeiCache = {};
  function htmlLei(L) {
    if (htmlLeiCache[L.id]) return htmlLeiCache[L.id];
    const meta = L.meta, h = [];
    let ultCab = '';
    const ind = [];
    const inicio = L.id === 'ce' && meta.ic != null ? meta.ic + 1 : 0;
    for (let i = inicio; i < meta.b.length; i++) {
      const b = meta.b[i];
      if (b[0] === 'c') { ultCab = b[1].join(' — '); h.push(`<div class="lg-cab">${b[1].map((x) => `<div class="lg-t">${esc(x)}</div>`).join('')}</div>`); continue; }
      if (b[0] !== 'a') continue;
      const a = L.porChave[chave(b[1])]; if (!a || a.num !== b[1]) continue;
      if (ultCab) { ind.push([ultCab, a.k]); ultCab = ''; }
      h.push(htmlArtigo(a, true));
    }
    const r = { texto: h.join(''), indice: ind };
    htmlLeiCache[L.id] = r;
    return r;
  }
  function htmlLeitor() {
    const L = B.leis[ecra.lei]; if (!L) return htmlInicio();
    const meta = L.meta, H = htmlLei(L);
    const quando = meta.obtido || meta.data || '';
    const linhaMeta = [meta.diploma || '', meta.publicacao ? 'Diário da República, ' + meta.publicacao : '', L.arts.length + ' artigos', meta.ultima ? 'última alteração: ' + meta.ultima : '', quando ? 'texto de ' + quando.split('-').reverse().join('/') : '', meta.publicado ? 'carregado pelo administrador' : ''].filter(Boolean).join(' · ');
    const notas = (meta.notas || []).map((n) => `<div class="lg-nota">${esc(n.replace(/^\[|\]$/g, '').trim())}</div>`).join('');
    const indice = H.indice.length ? `<details class="lg-det lg-ind"><summary>📑 Índice (${H.indice.length})</summary>${H.indice.map(([t, k]) => `<button type="button" onclick="lgIrAqui('${esc(k)}')">${esc(t)} <i>(art.º ${esc(numTexto(k))})</i></button>`).join('')}</details>` : '';
    return `<div class="card-title" style="margin:0 0 4px 0;">${esc(L.info.ic || '📄')} ${esc(L.info.nome)}</div>
      <div class="lg-sub">${esc(linhaMeta)}</div>${notas}
      <div class="lg-topo"><button type="button" class="btn btn-neutral" onclick="lgVoltar()">↩️ Voltar</button></div>
      ${indice}
      <div id="lgTexto" class="lg-texto">${H.texto}</div>
      <div class="lg-aviso">⚖️ ${/texto original/.test(meta.fonte || '') ? 'Texto original do Diário da República (sem alterações até à data do texto).' : /^Diário da República \(versão consolidada/.test(meta.fonte || '') ? 'Texto da versão consolidada do Diário da República.' : meta.publicacao ? 'Texto do PDF oficial do Diário da República (sem versão consolidada): confirme se teve alterações.' : 'Texto da versão consolidada.'} Quadros e imagens podem não aparecer. Confirme sempre com a lei em vigor.</div>
      <div class="lg-barra">
        <input id="lgLq" class="lg-q" type="search" placeholder="🔎 Pesquisar em: ${esc(L.info.curto)}…" value="${esc(pesq.q)}" oninput="lgPesquisarLei(this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault();lgMarca(event.shiftKey?-1:1);}" autocomplete="off" enterkeyhint="search">
        <div class="lg-nav"><span class="lg-n" id="lgN"></span><span id="lgIrArt"></span>
          <button type="button" id="lgAnt" onclick="lgMarca(-1)" aria-label="Anterior">▲</button><button type="button" id="lgSeg" onclick="lgMarca(1)" aria-label="Seguinte">▼</button></div>
      </div>
      <div class="lg-topo"><button type="button" class="btn btn-neutral" onclick="lgVoltar()">↩️ Voltar</button></div>`;
  }
  // Pesquisa dentro da lei aberta: sombreado, contador, ▲▼ e ir ao artigo
  function depoisLeitor() {
    const box = document.getElementById('lgTexto'); if (!box) return;
    pesq.el = [...box.querySelectorAll('.lg-t')]; pesq.txt = pesq.el.map((e) => e.textContent); pesq.dobra = pesq.txt.map(dobrar); pesq.marcas = [];
    if (pesq.q) aplicarPesq(false); else navLei();
    if (ecra.alvo) { const k = ecra.alvo; ecra.alvo = null; setTimeout(() => irAqui(k), 30); }
  }
  function aplicarPesq(saltar) {
    if (!pesq.el) return;
    pesq.marcas.forEach((e) => { e.textContent = pesq.txt[e._lg]; });
    const usados = [], q = dobrar(pesq.q.replace(/\s+/g, ' ').trim());
    if (q.length >= 2) pesq.el.forEach((e, k) => {
      const d = pesq.dobra[k]; let i = d.indexOf(q); if (i < 0) return;
      const o = pesq.txt[k]; let h = '', ult = 0;
      while (i >= 0) { h += esc(o.slice(ult, i)) + '<mark>' + esc(o.slice(i, i + q.length)) + '</mark>'; ult = i + q.length; i = d.indexOf(q, ult); }
      e.innerHTML = h + esc(o.slice(ult)); e._lg = k; usados.push(e);
    });
    pesq.marcas = usados; pesq.todas = [...document.querySelectorAll('#lgTexto mark')];
    if (pesq.i >= pesq.todas.length) pesq.i = 0;
    navLei();
    if (saltar && pesq.todas.length) irMarca(pesq.i);
  }
  function navLei() {
    const n = pesq.todas.length, el = document.getElementById('lgN'), q = pesq.q.trim();
    if (el) el.textContent = !q ? 'Escreva para pesquisar' : dobrar(q).length < 2 ? 'Escreva pelo menos 2 letras' : n ? `${pesq.i + 1} de ${n}` : 'Sem resultados';
    ['lgAnt', 'lgSeg'].forEach((id) => { const b = document.getElementById(id); if (b) b.disabled = n < 1; });
    const m = q.match(/^(?:art(?:igo|\.)?\.?\s*)?(\d{1,4})\s*(?:\.?\s*º)?\s*(?:-?\s*([a-z]{1,2}))?$/i), ir = document.getElementById('lgIrArt');
    if (ir) {
      const k = m ? m[1] + (m[2] ? '-' + m[2].toUpperCase() : '') : '';
      const L = B && B.leis[ecra.lei];
      ir.innerHTML = k && L && L.porChave[k] ? `<button type="button" class="lg-irart" onclick="lgIrAqui('${k}')">➜ Art.º ${esc(numTexto(k))}</button>` : '';
      if (el && ir.innerHTML && !n) el.textContent = 'Ir ao artigo:';
    }
  }
  function irMarca(i) {
    const T = pesq.todas; if (!T.length) return;
    T.forEach((m) => m.classList.remove('lg-cur'));
    const m = T[i]; m.classList.add('lg-cur');
    const det = m.closest('details'); if (det) det.open = true;
    m.scrollIntoView({ block: 'center' }); navLei();
  }
  function irAqui(k) {
    const a = document.getElementById(idArt(ecra.lei, k)); if (!a) return;
    a.scrollIntoView({ block: 'start' });
    a.classList.add('lg-alvo'); setTimeout(() => a.classList.remove('lg-alvo'), 1800);
  }
  let tempoL = null;
  window.lgPesquisarLei = function (v) { pesq.q = v; pesq.i = 0; clearTimeout(tempoL); tempoL = setTimeout(() => { tempoL = null; aplicarPesq(true); }, 250); };
  window.lgMarca = function (d) {
    if (tempoL) { clearTimeout(tempoL); tempoL = null; const inp = document.getElementById('lgLq'); if (inp && inp.value !== pesq.q) { pesq.q = inp.value; pesq.i = 0; } aplicarPesq(false); }
    const n = pesq.todas.length; if (!n) return;
    const cur = pesq.todas.some((m) => m.classList.contains('lg-cur'));
    pesq.i = cur ? (pesq.i + d + n) % n : (d > 0 ? pesq.i : n - 1);
    irMarca(pesq.i);
  };
  window.lgIrAqui = irAqui;

  // ---------- 🧭 Seguir as remissões: o artigo e todos os artigos a que a cadeia de remissões leva ----------
  function htmlCadeia() {
    // Nas outras leis não aparecem os documentos da Carreira e disciplina (secção à parte)
    const C = M.cadeia(B, ecra.lei, ecra.alvo, 3).filter((c) => eCarr(ecra.lei) || naoCarr(c.a.lei));
    if (!C.length) return htmlInicio();
    const a0 = C[0].a;
    const nat = M.eCrime(B, a0) ? htmlNatureza(a0).replace('<details class="lg-det lg-nat">', '<details class="lg-det lg-nat" open>') : '';
    const partes = C.map((c) => {
      const via = c.tipo === 'inicio' ? 'Artigo de partida' : c.tipo === 'remete' ? `${'↳ '.repeat(c.nivel)}remissão do ${rotulo(c.via.lei, c.via.k)}` : `refere o ${rotulo(c.via.lei, c.via.k)}`;
      return `<div class="lg-cad"><div class="lg-via">${esc(via)}</div><b>${esc(info(c.a.lei).nome)}</b>${htmlArtigo(c.a, false)}<button type="button" class="lg-chip" onclick="lgIr('${c.a.lei}','${esc(c.a.k)}')">📖 Abrir na lei</button></div>`;
    }).join('');
    return `<div class="card-title" style="margin:0 0 4px 0;">🧭 Remissões do ${esc(rotulo(a0.lei, a0.k))}</div>
      <div class="lg-sub">O artigo, os artigos para onde remete (e para onde estes remetem, até 3 passos) e os artigos que o referem. ${C.length} artigos.</div>
      <div class="lg-topo"><button type="button" class="btn btn-neutral" onclick="lgVoltar()">↩️ Voltar</button></div>
      ${nat}<div class="lg-texto">${partes}</div>
      <div class="lg-aviso">⚖️ As remissões são encontradas automaticamente no texto. Confirme sempre no texto da lei.</div>
      <div class="lg-topo"><button type="button" class="btn btn-neutral" onclick="lgVoltar()">↩️ Voltar</button></div>`;
  }

  // ---------- Desenhar e navegar ----------
  function desenhar() {
    const r = raizEl(); if (!r) return;
    // Mudou a instituição nos Dados profissionais: abre de novo, com os documentos da nova instituição
    if (estado === 'ok' && INST !== instAtual()) {
      estado = 'parado'; B = null; Object.keys(htmlLeiCache).forEach((k) => delete htmlLeiCache[k]);
      ecra.pilha = []; ecra.qc = ''; if (ecra.tipo !== 'carreira') ecra.tipo = 'inicio';
    }
    if (estado !== 'ok') {
      r.innerHTML = `<div class="card-title" style="margin:0 0 4px 0;">📚 Legislação</div><div class="lg-sub">${estado === 'erro' ? esc(erroTxt || 'Não foi possível abrir a legislação.') : 'A abrir as leis…'}</div>`;
      if (estado === 'parado') carregar();
      return;
    }
    r.innerHTML = ecra.tipo === 'lei' ? htmlLeitor() : ecra.tipo === 'cadeia' ? htmlCadeia() : ecra.tipo === 'carreira' ? htmlCarreira() : ecra.tipo === 'chat' ? htmlChat() : htmlInicio();
    if (ecra.tipo === 'lei') depoisLeitor();
  }
  // ---------- 💬 Perguntar à Legislação (ficheiro à parte: leg_chat.js, carregado só quando se abre) ----------
  let chatErro = '';
  // O chat só aparece às contas com acesso (regra do administrador: todos ou só as contas escolhidas)
  const chatOk = () => { try { return typeof chatPermitido !== 'function' || chatPermitido(); } catch (_) { return false; } };
  function htmlChat() {
    if (window.LegChat) { if (window.LegChat.estado().modo !== ecra.chatModo) window.LegChat.limpar(ecra.chatModo); return window.LegChat.html(); }
    script('leg_chat.js', () => !!window.LegChat).then(() => desenhar()).catch(() => { chatErro = 'Não foi possível abrir o chat. Abra a app com Internet e tente de novo.'; desenhar(); });
    return `<div class="card-title" style="margin:0 0 4px 0;">💬 Perguntar à Legislação</div><div class="lg-sub">${esc(chatErro || 'A abrir…')}</div><div class="lg-topo"><button type="button" class="btn btn-neutral" onclick="lgVoltar()">↩️ Voltar</button></div>`;
  }
  // Ao abrir uma conversa guardada de outro tipo (Legislação / Carreira), o ecrã passa a esse tipo
  window.lgChatModo = function (modo) { ecra.chatModo = modo === 'carreira' ? 'carreira' : 'geral'; };
  window.lgChat = function (modo) { guardar(); ecra.tipo = 'chat'; ecra.chatModo = modo === 'carreira' ? 'carreira' : 'geral'; chatErro = ''; desenhar(); window.scrollTo(0, 0); };
  // O que o chat precisa do motor das leis
  window.lgChatCtx = () => ({ B, M, eCarr, naoCarr, inst: INST, nomeInst: INST ? NOME_INST[INST] || INST : '' });
  const guardar = () => ecra.pilha.push({ tipo: ecra.tipo, lei: ecra.lei, alvo: ecra.alvo, y: window.scrollY });
  window.lgRenderizar = function () { desenhar(); };
  window.lgAbrirLei = function (id) { guardar(); ecra.tipo = 'lei'; ecra.lei = id; ecra.alvo = null; pesq.q = ''; pesq.i = 0; desenhar(); window.scrollTo(0, 0); };
  window.lgIr = function (id, k) {
    if (!B || !M.artigo(B, id, k)) return;
    if (ecra.tipo === 'lei' && ecra.lei === id) { ecra.pilha.push({ tipo: 'lei', lei: id, alvo: null, y: window.scrollY }); irAqui(chave(k)); return; }
    guardar(); ecra.tipo = 'lei'; if (ecra.lei !== id) { pesq.q = ''; pesq.i = 0; } ecra.lei = id; ecra.alvo = chave(k); desenhar();
  };
  window.lgSeguir = function (id, k) { guardar(); ecra.tipo = 'cadeia'; ecra.lei = id; ecra.alvo = chave(k); desenhar(); window.scrollTo(0, 0); };
  // Voltar (botão do ecrã e voltar do telemóvel): devolve true se voltou dentro da Legislação
  window.lgVoltar = function () {
    const p = ecra.pilha.pop(); if (!p) { if (ecra.tipo !== 'inicio') { ecra.tipo = 'inicio'; desenhar(); window.scrollTo(0, 0); return true; } return false; }
    const mesma = ecra.tipo === 'lei' && p.tipo === 'lei' && p.lei === ecra.lei;
    Object.assign(ecra, { tipo: p.tipo, lei: p.lei, alvo: null });
    if (!mesma) desenhar();
    window.scrollTo(0, p.y || 0); requestAnimationFrame(() => window.scrollTo(0, p.y || 0));
    return true;
  };
  window.lgEstado = function () { return { estado, ecra: Object.assign({}, ecra, { pilha: ecra.pilha.length }), B }; };   // para os testes
})(typeof window !== 'undefined' ? window : globalThis);
