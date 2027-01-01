// 📝 Relatório Carro Patrulha em Word (.docx) — v435
// Faz um documento do Word verdadeiro (texto e tabelas que se editam), parecido com o modelo do boletim, com os mesmos dados do PDF.
// Serve para enviar a quem não tem a app: abre no Word, altera e guarda em PDF. É feito no telemóvel, sem bibliotecas nem servidor.
// Um .docx é um ZIP com ficheiros XML: aqui escreve-se o XML (WordprocessingML) e o ZIP (sem compressão).
// As funções dos dados (relFrase1, relLinhasServico, relObservacoes…) estão no index.html e são as mesmas do PDF.
(function () {
  const x = t => String(t == null ? '' : t).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const tw = pt => Math.round(pt * 20), emu = pt => Math.round(pt * 12700);
  const CINZA = 'D9D9D9';

  // ----- ZIP (sem compressão) -----
  const TAB = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = TAB[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(fich) {
    const enc = new TextEncoder(), partes = [], central = []; let pos = 0;
    const d = new Date(), hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dia = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const cab = (tam, campos) => { const u = new Uint8Array(tam), v = new DataView(u.buffer); let o = 0; campos.forEach(([n, val]) => { if (n === 2) v.setUint16(o, val, true); else v.setUint32(o, val, true); o += n; }); return u; };
    Object.keys(fich).forEach(nome => {
      const b = typeof fich[nome] === 'string' ? enc.encode(fich[nome]) : fich[nome], n = enc.encode(nome), c = crc(b);
      partes.push(cab(30, [[4, 0x04034b50], [2, 20], [2, 0], [2, 0], [2, hora], [2, dia], [4, c], [4, b.length], [4, b.length], [2, n.length], [2, 0]]), n, b);
      central.push(cab(46, [[4, 0x02014b50], [2, 20], [2, 20], [2, 0], [2, 0], [2, hora], [2, dia], [4, c], [4, b.length], [4, b.length], [2, n.length], [2, 0], [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]]), n);
      pos += 30 + n.length + b.length;
    });
    const tamC = central.reduce((s, p) => s + p.length, 0), q = central.length / 2;
    return partes.concat(central, [cab(22, [[4, 0x06054b50], [2, 0], [2, 0], [2, q], [2, q], [4, tamC], [4, pos], [2, 0]])]);
  }

  // ----- Pedaços do Word -----
  // Texto: r('abc', { b, i, u, t: tamanho em pt, f: tipo de letra }); o «\n» passa a mudança de linha
  function r(t, o) {
    o = o || {}; const f = o.f || 'Times New Roman';
    const pr = `<w:rPr><w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:cs="${f}" w:eastAsia="${f}"/>${o.b ? '<w:b/>' : ''}${o.i ? '<w:i/>' : ''}<w:sz w:val="${Math.round((o.t || 10) * 2)}"/>${o.u ? '<w:u w:val="single"/>' : ''}</w:rPr>`;
    if (o.xml) return `<w:r>${pr}${o.xml}</w:r>`;
    return String(t == null ? '' : t).split('\n').map((l, k) => `<w:r>${pr}${k ? '<w:br/>' : ''}<w:t xml:space="preserve">${x(l)}</w:t></w:r>`).join('');
  }
  const caixa = (sim, t) => r(sim ? '\u2612' : '\u2610', { f: 'MS Gothic', t: t || 9 });
  const campo = (nome, o) => r('', Object.assign({}, o, { xml: '<w:fldChar w:fldCharType="begin"/>' })) + r('', Object.assign({}, o, { xml: `<w:instrText xml:space="preserve"> ${nome} </w:instrText>` })) + r('', Object.assign({}, o, { xml: '<w:fldChar w:fldCharType="separate"/>' })) + r('1', o) + r('', Object.assign({}, o, { xml: '<w:fldChar w:fldCharType="end"/>' }));
  // Parágrafo: p(conteúdo, { al: 'center', lin: altura certa em pt, esq, dir, antes, junto })
  function p(c, o) {
    o = o || {};
    return `<w:p><w:pPr>${o.junto ? '<w:keepNext/>' : ''}<w:spacing w:before="${tw(o.antes || 0)}" w:after="0"${o.lin ? ` w:line="${tw(o.lin)}" w:lineRule="exact"` : ' w:line="240" w:lineRule="auto"'}/>${o.esq || o.dir ? `<w:ind w:left="${tw(o.esq || 0)}" w:right="${tw(o.dir || 0)}"/>` : ''}${o.al ? `<w:jc w:val="${o.al}"/>` : ''}${o.sect || ''}</w:pPr>${c || ''}</w:p>`;
  }
  const bd = (k, v) => `<w:${k} w:val="${v === 0 ? 'nil' : 'single'}"${v === 0 ? '' : ` w:sz="${v || 8}" w:space="0" w:color="000000"`}/>`;
  // Célula: c(largura em colunas da grelha, conteúdo, { cinza, alt: 'center', vm: 'restart' | 'continue', b: { top, left, bottom, right } (0 = sem risca), mar: margem })
  const cel = (span, cont, o) => ({ span, cont, o: o || {} });
  function linha(grelha, alt, celulas, o) {
    o = o || {}; let k = 0;
    return `<w:tr><w:trPr><w:cantSplit/>${alt ? `<w:trHeight w:val="${tw(alt)}" w:hRule="${o.certa ? 'exact' : 'atLeast'}"/>` : ''}</w:trPr>${celulas.map(({ span, cont, o: q }) => {
      const larg = grelha.slice(k, k + span).reduce((s, v) => s + v, 0); k += span;
      return `<w:tc><w:tcPr><w:tcW w:w="${tw(larg)}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}${q.vm ? `<w:vMerge w:val="${q.vm}"/>` : ''}${q.b ? `<w:tcBorders>${['top', 'left', 'bottom', 'right'].filter(l => q.b[l] != null).map(l => bd(l, q.b[l])).join('')}</w:tcBorders>` : ''}${q.cinza ? `<w:shd w:val="clear" w:color="auto" w:fill="${CINZA}"/>` : ''}${q.mar != null ? `<w:tcMar><w:left w:w="${tw(q.mar)}" w:type="dxa"/><w:right w:w="${tw(q.mar)}" w:type="dxa"/></w:tcMar>` : ''}${q.alt ? `<w:vAlign w:val="${q.alt}"/>` : ''}</w:tcPr>${cont || p('')}</w:tc>`;
    }).join('')}</w:tr>`;
  }
  function tabela(grelha, linhas, o) {
    o = o || {}; const sem = o.sem;
    const ext = k => sem ? `<w:${k} w:val="nil"/>` : `<w:${k} w:val="double" w:sz="6" w:space="0" w:color="000000"/>`;
    const int = k => sem ? `<w:${k} w:val="nil"/>` : bd(k, 8);
    return `<w:tbl><w:tblPr><w:tblW w:w="${tw(grelha.reduce((s, v) => s + v, 0))}" w:type="dxa"/><w:tblInd w:w="${tw(o.esq || 0)}" w:type="dxa"/><w:tblBorders>${ext('top')}${ext('left')}${ext('bottom')}${ext('right')}${int('insideH')}${int('insideV')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="${sem ? 0 : 50}" w:type="dxa"/><w:right w:w="${sem ? 0 : 50}" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${grelha.map(v => `<w:gridCol w:w="${tw(v)}"/>`).join('')}</w:tblGrid>${linhas.join('')}</w:tbl>`;
  }
  let nImg = 0;
  const pic = (rid, w, h) => { const n = ++nImg; return { n, g: `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="Imagem ${n}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>` }; };
  const imagem = (rid, w, h) => { const i = pic(rid, w, h); return r('', { xml: `<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${emu(w)}" cy="${emu(h)}"/><wp:docPr id="${i.n}" name="Imagem ${i.n}"/>${i.g}</wp:inline></w:drawing>` }); };
  // Imagem solta atrás do texto, a contar do canto da folha (rel = 'page') ou da célula e do parágrafo
  const solta = (rid, px, py, w, h, rel) => { const i = pic(rid, w, h); return r('', { xml: `<w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${i.n}" behindDoc="1" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="${rel || 'column'}"><wp:posOffset>${emu(px)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="${rel || 'paragraph'}"><wp:posOffset>${emu(py)}</wp:posOffset></wp:positionV><wp:extent cx="${emu(w)}" cy="${emu(h)}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${i.n}" name="Imagem ${i.n}"/><wp:cNvGraphicFramePr/>${i.g}</wp:anchor></w:drawing>` }); };

  const bytesDe = async url => { const q = await fetch(url); if (!q.ok && !/^data:/.test(url)) throw new Error('imagem ' + url); return new Uint8Array(await q.arrayBuffer()); };
  const abrirImg = url => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = url; });
  // Desenho da viatura com os X e as letras dos danos, como no PDF
  async function desenhoDanos(marcas) {
    const im = await abrirImg('modelos/danos.png'), k = 1, cv = document.createElement('canvas'); cv.width = im.naturalWidth * k; cv.height = im.naturalHeight * k;
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height);
    const e = cv.width / 318, m = 3.4 * e; g.strokeStyle = g.fillStyle = '#000'; g.lineWidth = 1.1 * e; g.font = `bold ${7.5 * e}px "Times New Roman", serif`;
    marcas.forEach(a => { const px = Number(a.x) * cv.width, py = Number(a.y) * cv.height; g.beginPath(); g.moveTo(px - m, py - m); g.lineTo(px + m, py + m); g.moveTo(px - m, py + m); g.lineTo(px + m, py - m); g.stroke(); g.fillText(a.t, px + m + 0.8 * e, py + m + 4 * e); });
    return bytesDe(cv.toDataURL('image/png'));
  }

  // ----- Documento -----
  // continua = o PDF tem páginas de continuação (marca «Continuação para a 2.ª Página»)
  async function montar(R, continua) {
    nImg = 0; relPadrao(R);
    const temViat = R.modo === 'auto' || !!R.entrega, d = escData(R.data), dois = n => String(n).padStart(2, '0');
    const fich = {}, rels = [], tipos = new Set(['png', 'jpeg']);
    const juntar = (b, id) => { const jpg = b[0] === 0xFF, nome = `${id}.${jpg ? 'jpeg' : 'png'}`; fich['word/media/' + nome] = b; return nome; };
    const porImg = (id, b) => { rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${juntar(b, id)}"/>`); return id; };
    const [armas, lado, fundo, assin, danos] = await Promise.all([bytesDe('modelos/boletim-armas.png'), bytesDe('modelos/boletim-lado.jpg'), bytesDe('modelos/boletim-fundo.jpg'), bytesDe('modelos/boletim-assin.png'), desenhoDanos(temViat ? R.danos.marcas : [])]);
    porImg('imgArmas', armas); porImg('imgAssin', assin); porImg('imgDanos', danos);
    let brasao = '';
    try {
      const br = await relBrasaoPara(R.comando);
      if (br && br.url) { const im = await abrirImg(br.url), bw = 93.27, bh = 101.69, s = Math.min(bw / im.naturalWidth, bh / im.naturalHeight), iw = im.naturalWidth * s, ih = im.naturalHeight * s; porImg('imgBrasao', await bytesDe(br.url)); brasao = solta('imgBrasao', 25.15 + (bw - iw) / 2, 16.25 + (bh - ih) / 2, iw, ih, 'page'); }
    } catch (e) { console.warn('Brasão do comando', e); }

    // ===== Frente =====
    const C = { al: 'center', esq: 69 };
    const comando = [r('COMANDO ', { b: 1, t: 11.5 }), r(R.comando || '', { u: 1, t: 11.5 }), r(' - Divisão: ' + (R.divisao || '') + ' Esquadra: ' + (R.esquadra || ''), { t: 12 })].join('');
    let corpo = p(brasao + imagem('imgArmas', 45, 28), C) + p(r('MINISTÉRIO DA ADMINISTRAÇÃO INTERNA', { t: 8 }), C) + p(r('POLÍCIA DE SEGURANÇA PUBLICA', { b: 1, t: 12 }), Object.assign({ antes: 4 }, C))
      + p(comando, Object.assign({ antes: 5 }, C)) + p(r('BOLETIM DE SERVIÇO E MANUTENÇÃO 1.º ESCALÃO', { b: 1, t: 12, f: 'Arial' }), Object.assign({ antes: 6 }, C))
      + p(r(`DIA ${dois(d.getDate())}-${REL_MESES_MIN[d.getMonth()]}-${d.getFullYear()} NO TURNO ${relTurnoTxt(R)}.`, { b: 1, t: 12, f: 'Arial' }), C) + p('', { lin: 3 });
    // Grelha: N.º | (fim da moto) | (fim do «Assinar») | (fim do carro) | rádios | Horas | I/F | hora | Kms
    const G = [35.5, 283, 78, 12, 21, 46, 54], g = n => G.slice(0, n).reduce((s, v) => s + v, 0);   // 35,5 | 318,5 | 396,5 | 408,5 | 429,5 | 475,5 | 529,5
    const pessoa = (rot, q) => p(r(rot + ' ', { b: 1 }) + (q.nome || q.ag ? r(q.nome || '', { b: 1, i: 1 }) + r(', Ag.:' + (q.ag || ''), { b: 1 }) : ''), { antes: 4 });
    const linhas = [];
    linhas.push(linha(G, 16.75, [cel(3, p(r('VIATURA AUTO MATRICULA: ', { b: 1 }) + (temViat ? r(relMatBonita(R.matricula) + '   ', { b: 1 }) + r('TIPO: ' + String(R.tipoViat || '').toUpperCase(), { b: 1 }) : ''), { antes: 4 }) + pessoa('CONDUTOR:', R.condutor) + pessoa('CHEFE VIATURA:', R.chefe), { vm: 'restart' }), cel(4, p(r('NÚMERO DE RADIOS', { b: 1, t: 9 }), { al: 'center' }), { cinza: 1, alt: 'center' })]));
    linhas.push(linha(G, 39, [cel(3, '', { vm: 'continue' }), cel(4, p(r('RÁDIO FIXO: ', { b: 1, t: 9 }) + r(R.radioFixo || '_____', { b: 1, u: R.radioFixo ? 1 : 0 }), { antes: 3 }) + p(r('RÁDIO PORTÁTIL: ', { b: 1, t: 9 }) + r(R.radioPortatil || '_______', { b: 1, u: R.radioPortatil ? 1 : 0 }), { antes: 4 }))]));
    // Verificar / Confirmar / Abastecimento (tabela dentro da célula, sem riscas)
    const V = [44, 50, 62, 32, 48, 26, 48, 32, 46], ck = R.check || {}, t8 = { t: 8.5 };
    const abast = k => { const l = temViat ? R.abast.filter(a => a.comb === k) : []; if (!l.length) return ['___', '______']; const lt = l.reduce((s, a) => s + (Number(String(a.litros).replace(',', '.')) || 0), 0); return [String(Math.round(lt * 100) / 100).replace('.', ','), l.map(a => a.km).filter(Boolean).pop() || '______']; };
    const AB = [['Gasolina-', 'gasolina'], ['Gasóleo--', 'gasoleo'], ['Óleo------', 'oleo'], ['Limpeza-', null], ['', '']];
    const pc = (c, al) => p(c, { lin: 10.4, al });
    const vl = [linha(V, 9.5, [['Verificar'], ['B      R      M', 1], ['Confirmar'], ['S      N', 1], ['Abastecimento \\ Limpeza', 0, 5]].map(([t, ce, n]) => cel(n || 1, p(r(t, { b: 1, t: 7 }), { lin: 8.5, al: ce ? 'center' : undefined }), { cinza: 1 })))];
    REL_CHECK_V.forEach(([k, nome], i) => {
      const [k2, n2] = REL_CHECK_C[i], v = temViat ? ck[k] : '', v2 = temViat ? ck[k2] : '', [an, ac] = AB[i], lav = temViat && R.abast.some(a => a.comb === 'lavagem');
      const ab = ac ? (() => { const [l, km] = abast(ac); return [r(an, t8), r(l, t8), r('Litros aos', t8), r(km, t8), r('Quilómetros', t8)]; })() : ac === null ? [r(an, t8), caixa(lav, 8.5), r('Sim--------', t8), r('-----------', t8), ''] : ['', '', '', '', ''];
      const tr = '-'.repeat([7, 6, 5, 1, 4][i]), tr2 = '-'.repeat([5, 6, 3, 2, 6][i]);
      vl.push(linha(V, 10.4, [cel(1, pc(r(nome + tr, t8))), cel(1, pc(caixa(v === 'B') + r('-', t8) + caixa(v === 'R') + r('-', t8) + caixa(v === 'M'), 'center')), cel(1, pc(r((k2 === 'pneuRes' ? 'Pneu Reser.' : n2) + tr2, t8))), cel(1, pc(caixa(v2 === 'S') + r('-', t8) + caixa(v2 === 'N'), 'center')), ...ab.map((c, j) => cel(1, pc(c, j === 1 || j === 3 ? 'center' : undefined)))]));
    });
    const km = (rot, v) => p(r(rot + ' ', { t: 10 }) + r(v ? v + ' KM' : '__________', { b: 1, u: v ? 1 : 0 }), { al: 'center', antes: 5 });
    linhas.push(linha(G, 19, [cel(3, tabela(V, vl, { sem: 1 }) + p('', { lin: 1 }), { vm: 'restart' }), cel(4, p(r('Registo de Quilómetros', { b: 1 }), { al: 'center' }), { cinza: 1, alt: 'center' })]));
    linhas.push(linha(G, 40, [cel(3, '', { vm: 'continue' }), cel(4, km('Iniciais:', temViat ? String(R.kmIni || '0') : '0') + km('Finais:', temViat ? String(R.kmFim || (R.kmIni ? '' : '0')) : '0'))]));
    linhas.push(linha(G, 86, [cel(2, p(imagem('imgDanos', 313, 85.6)), { mar: 2 }), cel(5, p(r('Breve descrição dos danos', { b: 1, u: 1, t: 9 }), { al: 'center' }) + ['R - Riscado', 'A - Amolgado', 'D - Danificado'].map(t => p(r(t, { b: 1, i: 1, u: 1, t: 9 }))).join('') + (temViat && R.danos.desc ? p(r(R.danos.desc, { t: 9 }), { antes: 2 }) : ''))]));
    linhas.push(linha(G, 22, [cel(4, p(r('SERVIÇO', { b: 1, t: 17 }), { al: 'center' }), { cinza: 1, alt: 'center' }), cel(2, p(r('Horas', { b: 1, t: 15 }), { al: 'center' }) + p(r('I', { b: 1, t: 9 }) + r(' – Inicio', { t: 9 }), { al: 'center' }) + p(r('F', { b: 1, t: 9 }) + r(' - Fim', { t: 9 }), { al: 'center' }), { cinza: 1, vm: 'restart' }), cel(1, p(r('Kms', { b: 1, t: 15 }), { al: 'center' }) + p(r('Percorridos', { t: 8.5 }), { al: 'center' }) + p(r('Total', { t: 9 }), { al: 'center' }), { cinza: 1, vm: 'restart', mar: 0 })]));
    linhas.push(linha(G, 20, [cel(1, p(r('N.º', { b: 1, t: 12 })), { cinza: 1, alt: 'center' }), cel(3, p(r('Designação', { b: 1, t: 15 }), { al: 'center' }), { cinza: 1, alt: 'center' }), cel(2, '', { cinza: 1, vm: 'continue' }), cel(1, '', { cinza: 1, vm: 'continue' })]));
    const kmTot = temViat && R.kmIni && R.kmFim ? Math.max(0, Number(R.kmFim) - Number(R.kmIni)) : (temViat ? null : 0);
    const serv = [{ txt: relFrase1(R), ini: R.tIni, fim: R.entrega ? R.entrega.hora : R.tFim }].concat(relLinhasServico(R));
    serv.forEach((L, i) => {
      const cz = i === 0 ? 1 : 0, h = t => p(r(t ? relHoraPdf(t) : '00H00.', { t: 12 }), { al: 'center' }), letra = t => p(r(t, { b: 1, t: 12 }), { al: 'center', junto: t === 'I' });
      linhas.push(linha(G, 22.2, [cel(1, p(r((i + 1) + '.º', { b: 1, t: 14 }), { junto: 1 }), { cinza: cz, mar: 1.5, b: { bottom: 0 } }), cel(3, p(r(L.txt || '_____', { i: 1, u: L.txt ? 1 : 0, t: 11 }), { junto: 1 }), { vm: 'restart' }), cel(1, letra('I'), { cinza: cz, alt: 'center', mar: 0 }), cel(1, h(L.ini), { alt: 'center', mar: 0 }), cel(1, i === 0 && kmTot != null ? p(r(kmTot + ' KM', { t: 12 }), { al: 'center' }) : p(''), { cinza: cz, vm: 'restart', alt: 'center', mar: 0 })]));
      linhas.push(linha(G, 20.4, [cel(1, p(r('Fregu.', { b: 1, t: 8 }), { al: 'center' }) + (L.fregu ? p(r(L.fregu, { t: 6 }), { al: 'center' }) : ''), { cinza: cz, alt: 'bottom', mar: 0, b: { top: 0 } }), cel(3, '', { vm: 'continue' }), cel(1, letra('F'), { cinza: cz, alt: 'center', mar: 0 }), cel(1, h(L.fim), { alt: 'center', mar: 0 }), cel(1, '', { cinza: cz, vm: 'continue' })]));
    });
    corpo += tabela(G, linhas);
    const pagina = (topo, esq, dir) => `<w:headerReference w:type="default" r:id="cab1"/><w:footerReference w:type="default" r:id="rod1"/><w:type w:val="nextPage"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${tw(topo)}" w:right="${tw(dir)}" w:bottom="${tw(44)}" w:left="${tw(esq)}" w:header="${tw(5)}" w:footer="${tw(12)}" w:gutter="0"/>`;
    corpo += p('', { lin: 1, sect: `<w:sectPr>${pagina(16, 34, 30)}</w:sectPr>` });

    // ===== Verso =====
    const H = [94, 92, 35, 109, 45, 52, 22, 84];   // 94 | 186 | 221 | 330 | 375 | 427 | 449 | 533
    const tit = (t, alt) => linha(H, alt || 19.85, [cel(8, p(r(t, { b: 1, t: 14 }), { al: 'center' }), { cinza: 1, alt: 'center' })]);
    const L2 = [tit('OCORRÊNCIAS OU OBSERVAÇÕES DURANTE O SERVIÇO')];
    L2.push(linha(H, 86, [cel(8, relObservacoes(R).map(t => p(r(t, { t: 11 }))).join('') || p(''))]));
    L2.push(linha(H, 20, [cel(6, p(r('POLICIAMENTO DE VISIBILIDADE / PROXIMIDADE', { b: 1, t: 14 }), { al: 'center' }), { cinza: 1, alt: 'center' }), cel(2, p(r('DURAÇÃO', { b: 1, t: 14 }), { al: 'center' }), { cinza: 1, alt: 'center' })]));
    const vis = R.visib.slice().sort((a, b) => relRelMin(R, a.ini) - relRelMin(R, b.ini));
    for (let k = 0; k < Math.max(7, vis.length); k++) { const v = vis[k]; L2.push(linha(H, 19.85, [cel(6, p(r(v ? relTextoVisib(v) : '_____', { i: v ? 1 : 0, u: v ? 1 : 0, t: 11 })), { alt: 'center' }), cel(2, p(r(v ? `${relHoraPdfV(v.ini)} às ${v.fim ? relHoraPdfV(v.fim) : '00H00'}` : '00H00 às 00H00', { t: 12 }), { al: 'center' }), { alt: 'center', mar: 0 })])); }
    L2.push(tit('REGISTO DE MEIOS MATERIAIS'));
    L2.push(linha(H, 11, [cel(3, p(r('MATERIAL DE GUERRA:', { b: 1, t: 9 })), { b: { right: 0 } }), cel(5, p(r('MATERIA TRANSITO:', { b: 1, t: 9 }), { esq: 14 }), { b: { left: 0 } })]));
    const MT = REL_MAT_T(), M = Object.assign(Object.fromEntries(REL_MAT_G.concat(MT).map(([k, , dd]) => [k, dd])), R.mat || {}), t10 = { t: 10 }, b10 = { b: 1, t: 10 };
    const rotG = ['Shotgun Marca-------', 'Cartuchos------------', 'Lanternas------------', 'Colete reflector-------', 'Colete Anti-', 'Balistico-', 'Pinos--------------------', 'Outros------------------', 'Outros------------------'];
    const rotT = { drager: 'Drager Marca-----------', boquilhas: 'Boquilhas-----------------', aviso: 'Aviso de apresentação-', guias: 'Guias de Substituição--', anco: 'A.N.C.O.------------------', autosInd: 'Autos Indirectos---------', outro: 'Outro-----------------------' };
    const tr = MT.filter(([k]) => k !== 'outro').map(([k]) => [rotT[k], r(M[k], t10)]);
    tr.push(['Autos de Apreensão-----', caixa(R.apreensao === 'sim', 9.5) + r(' Sim - ', t10) + caixa(R.apreensao === 'nao', 9.5) + r(' Não', t10)], [rotT.outro, r(M.outro, t10)]);
    REL_MAT_G.forEach(([k], i) => { const t = tr[i], bt = { top: i ? 0 : 8, bottom: i === 8 ? 8 : 0 }, q = (l, rr) => ({ mar: 1.5, b: Object.assign({ left: l, right: rr }, bt) }); L2.push(linha(H, 11.6, [cel(1, p(r(rotG[i], b10)), { mar: 2, b: Object.assign({ right: 0 }, bt) }), cel(2, p(r(M[k], t10)), q(0, 0)), cel(1, p(t ? r(t[0], b10) : ''), q(0, 0)), cel(4, p(t ? t[1] : ''), { mar: 1.5, b: Object.assign({ left: 0 }, bt) })])); });
    L2.push(tit('DEFICIÊNCIAS VERIFICADAS NA VIATURA DURANTE O SERVIÇO'));
    L2.push(linha(H, 32, [cel(8, p(r(R.defic && temViat ? R.defic : '_____', { i: 1, t: 11 })))]));
    L2.push(linha(H, 19.85, [cel(7, p(r('Verificado em ___/____/______', { b: 1, t: 12 })), { cinza: 1, alt: 'center' }), cel(1, p(r('O CHEFE ', { b: 1, t: 12 }) + r('do', { t: 10 }), { al: 'center', antes: 5 }) + p(r('Serv. Material', { t: 10 }), { al: 'center' }) + p(r('_____________', { t: 10 }), { al: 'center', antes: 16 }) + p(r('__________', { t: 10 }), { al: 'center', antes: 2 }), { vm: 'restart', mar: 0 })]));
    L2.push(linha(H, 82, [cel(7, p(r('DESPACHO:' + '_'.repeat(60), { b: 1, t: 12 })) + [71, 71, 71, 71].map(n => p(r('_'.repeat(n), { b: 1, t: 12 }), { antes: 2 })).join('')), cel(1, '', { vm: 'continue' })]));
    const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    L2.push(linha(H, 19.85, [cel(8, p(r(`ASSINATURAS A ${d.getDate()} de ${MES[d.getMonth()]} de ${d.getFullYear()}`, { b: 1, t: 12 }), { al: 'center' }), { alt: 'center' })]));
    L2.push(linha(H, 19.85, [[2, 'O CONDUTOR'], [3, 'CHEFE VIATURA'], [3, 'CMDT']].map(([n, t]) => cel(n, p(r(t, { b: 1, t: 12 }), { al: 'center' }), { cinza: 1, alt: 'center' }))));
    const ass = (q, px) => p(solta('imgAssin', px, 9, 58, 57) + r('Assinatura', { t: 12 }), { al: 'center', antes: 3 }) + p(r('_'.repeat(28), t10), { al: 'center', antes: 2 }) + p(r('_'.repeat(22), t10), { al: 'center', antes: 2 }) + p(r(q.nome || '', { b: 1, i: 1 }), { al: 'center' }) + p(r(q.ag ? 'Ag. n.º ' + q.ag : '', b10), { al: 'center' });
    L2.push(linha(H, 73.7, [cel(2, ass(R.condutor, 62)), cel(3, ass(R.chefe, 64)), cel(3, p(solta('imgAssin', 48, 9, 58, 57) + r('Visto', t10), { al: 'center' }) + p(r('CMDT', t10), { al: 'center' }) + p(r('_'.repeat(22), t10), { al: 'center' }) + p(r('_'.repeat(16), t10), { al: 'center', antes: 2 }) + p(r('___/___/_____', t10), { al: 'center', antes: 6 }))]));
    corpo += tabela(H, L2);
    corpo += p(caixa(continua, 11) + r(` Continuação para a ${continua ? '2' : '  '}.ª Página`, { b: 1, t: 12 }), { esq: 26, antes: 2 });
    corpo += `<w:sectPr>${pagina(48, 5, 50)}</w:sectPr>`;

    // ----- Ficheiros do .docx -----
    const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
    const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', WML = 'application/vnd.openxmlformats-officedocument.wordprocessingml';
    const ag = new Date(), quando = `${dois(ag.getHours())}:${dois(ag.getMinutes())}:${dois(ag.getSeconds())} de ${dois(ag.getDate())}-${dois(ag.getMonth() + 1)}-${ag.getFullYear()}`, pe = { b: 1, i: 1, t: 10 };
    const nLado = juntar(lado, 'imgLado'), nFundo = juntar(fundo, 'imgFundo');
    const cab = `${XML}<w:hdr ${NS}>${p(solta('imgL', 550, 0, 45.32, 842, 'page') + solta('imgF', 0, 798, 595.32, 44, 'page'), { lin: 1 })}</w:hdr>`;
    // Rodapé encostado à direita, a contar da folha (as duas secções têm margens diferentes)
    const rod = `${XML}<w:ftr ${NS}><w:p><w:pPr><w:framePr w:w="${tw(350)}" w:h="${tw(14)}" w:hRule="exact" w:wrap="around" w:vAnchor="page" w:hAnchor="page" w:x="${tw(215)}" w:y="${tw(812)}"/><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="right"/></w:pPr>${r(`Polícia de Segurança Pública,- Impresso as ${quando} - Pagina - `, pe)}${campo('PAGE', pe)}${r('\\', pe)}${campo('NUMPAGES', pe)}</w:p>${p('', { lin: 1 })}</w:ftr>`;
    const nome = relNomeFicheiro(R).replace('.pdf', '');
    return zip(Object.assign({
      '[Content_Types].xml': `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${[...tipos].map(t => `<Default Extension="${t}" ContentType="image/${t}"/>`).join('')}<Override PartName="/word/document.xml" ContentType="${WML}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${WML}.styles+xml"/><Override PartName="/word/settings.xml" ContentType="${WML}.settings+xml"/><Override PartName="/word/header1.xml" ContentType="${WML}.header+xml"/><Override PartName="/word/footer1.xml" ContentType="${WML}.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`,
      '_rels/.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`,
      'docProps/core.xml': `${XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Boletim de Serviço e Manutenção ${x(nome)}</dc:title><dc:creator>SIP</dc:creator></cp:coreProperties>`,
      'word/document.xml': `${XML}<w:document ${NS}><w:body>${corpo}</w:body></w:document>`,
      'word/_rels/document.xml.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="est" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="def" Type="${REL}/settings" Target="settings.xml"/><Relationship Id="cab1" Type="${REL}/header" Target="header1.xml"/><Relationship Id="rod1" Type="${REL}/footer" Target="footer1.xml"/>${rels.join('')}</Relationships>`,
      'word/header1.xml': cab,
      'word/_rels/header1.xml.rels': `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="imgL" Type="${REL}/image" Target="media/${nLado}"/><Relationship Id="imgF" Type="${REL}/image" Target="media/${nFundo}"/></Relationships>`,
      'word/footer1.xml': rod,
      'word/styles.xml': `${XML}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="pt-PT" w:eastAsia="pt-PT" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`,
      'word/settings.xml': `${XML}<w:settings ${NS}><w:zoom w:percent="100"/><w:defaultTabStop w:val="708"/><w:characterSpacingControl w:val="doNotCompress"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat><w:themeFontLang w:val="pt-PT"/></w:settings>`
    }, fich));
  }

  const TIPO = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  window.boletimWord = async (R, continua) => new Blob(await montar(JSON.parse(JSON.stringify(R)), !!continua), { type: TIPO });
  window.boletimWord.TIPO = TIPO;
})();
