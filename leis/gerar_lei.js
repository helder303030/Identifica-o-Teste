#!/usr/bin/env node
/* SIP — 📚 Legislação: gera o ficheiro de uma lei (leis/<id>.js) a partir da versão consolidada da PGD Lisboa
   (página «imprimir» do articulado: um só pedido, com todos os artigos, alterações e versões anteriores).

   Uso (na pasta do projeto):
     node leis/gerar_lei.js cp                 → vai buscar a versão atual ao site e escreve leis/cp.js
     node leis/gerar_lei.js cp pagina.html     → usa uma página já guardada (latin1 ou utf8)
     node leis/gerar_lei.js todas              → todas as leis da lista (menos o Código da Estrada)
     node leis/gerar_lei.js carreira           → todos os documentos de «👮 Carreira e disciplina» (leis/carreira/)

   Cada lei fica num ficheiro só seu: gerar uma lei não mexe nas outras.
   Depois de gerar: conferir com o Diário da República (última alteração) e correr node testes/legislacao.js. */
const fs = require('fs'), path = require('path'), https = require('https');
const LISTA = require('./lista.js');
// 👮 Carreira e disciplina: documentos à parte, em leis/carreira/
const CARREIRA = require('./carreira/lista.js').LISTA.map((l) => Object.assign({ pasta: 'carreira' }, l));
const TODAS = LISTA.concat(CARREIRA);

function baixar(url) {
  return new Promise((res, rej) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (SIP gerador)' } }, (r) => {
      if (r.statusCode !== 200) { rej(new Error('HTTP ' + r.statusCode)); r.resume(); return; }
      const partes = []; r.on('data', (d) => partes.push(d)); r.on('end', () => res(Buffer.concat(partes)));
    }).on('error', rej);
  });
}
function paraTexto(buf) {
  const u = buf.toString('utf8');
  return u.includes('\uFFFD') ? buf.toString('latin1') : u;
}
const ENT = { nbsp: ' ', amp: '&', quot: '"', lt: '<', gt: '>', ordm: 'º', ordf: 'ª', laquo: '«', raquo: '»', hellip: '…', ndash: '–', mdash: '—', euro: '€', deg: '°', sect: '§', apos: "'" };
function limpar(s) {
  return String(s)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
      if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
      return ENT[e.toLowerCase()] != null ? ENT[e.toLowerCase()] : m;
    })
    .replace(/\s*\/prct\.?/g, ' %')                      // o site escreve «5 /prct.» em vez de «5 %»
    .replace(/[ \t\r\n\u00a0]+/g, ' ').trim();
}
const linhas = (html) => html.split(/<br\s*\/?>/i).map(limpar).filter(Boolean);
const RX_ESTRUTURA = /^(LIVRO|PARTE|[IVXL]+ PARTE|TÍTULO|CAPÍTULO|SECÇÃO|SUBSECÇÃO|DIVISÃO|SUBDIVISÃO|ANEXO|Princípios fundamentais|Disposições)/i;

// Lê a página e devolve { meta, b } — b: blocos pela ordem do texto
//   ["c", [linhas]]                    estrutura (Livro, Título, Capítulo, Secção…)
//   ["a", "203.º", "Furto", [textos]]  artigo: número, epígrafe, números e alíneas (uma linha cada)
//   ["x", [alterantes], [versões]]     notas do artigo anterior (diplomas que o alteraram e versões anteriores)
function ler(html) {
  const meta = {};
  const topo = html.slice(0, html.search(/class=txt_9_b_l>&nbsp;&nbsp;/) > 0 ? html.search(/class=txt_9_b_l>&nbsp;&nbsp;/) : 20000);
  const tit = topo.match(/<title>\s*:*\s*([^<]*)<\/title>/i); if (tit) meta.diploma = limpar(tit[1]);
  const nArt = topo.match(/Nº de artigos:\s*(?:<b>)?\s*(\d+)/i); if (nArt) meta.artigosDeclarados = Number(nArt[1]);
  const tTopo = limpar(topo.replace(/<br\s*\/?>/gi, '\n'));
  const iAlt = topo.indexOf('Contém as seguintes alterações');
  const blocoAlt = iAlt >= 0 ? topo.slice(iAlt, topo.indexOf('</td>', iAlt) > 0 ? topo.indexOf('</td>', iAlt) : undefined) : '';
  const alt = [...blocoAlt.matchAll(/-\s*((?:DL|Lei|Lei Orgânica|Lei Constitucional|Rect\.|Rectif\.|Declaração|Decl\.|Acórdão|Ac\.|Portaria|Decreto)[^<]*?de \d{1,2} de [A-Za-zçÇ]+)/g)].map((m) => limpar(m[1]));
  meta.alteracoes = [...new Set(alt)];
  meta.ultima = meta.alteracoes[meta.alteracoes.length - 1] || '';
  const tituloLei = tTopo.match(/\(versão actualizada\)\s*([^\n\[]{3,160})/); if (tituloLei) meta.titulo = tituloLei[1].trim().replace(/\s+\[.*$/, '');
  const sum = topo.match(/SUMÁRIO\s*<div[^>]*>([\s\S]*?)<\/div>/i); if (sum) meta.sumario = limpar(sum[1]).replace(/\s*\[NOTA de edição[\s\S]*$/, '').replace(/\s*\[\s*$/, '');
  meta.notas = [...topo.matchAll(/\[NOTA de edição[\s\S]*?\]/g)].map((m) => limpar(m[0]));

  const b = [];
  // Percorre as células pela ordem: estrutura (colspan=3), cabeçalho do artigo (txt_9_b_l), texto (colspan=4) e notas (#387070)
  const RX = /<td class=txt_9_n_l colspan=3>([\s\S]*?)<\/td>|<td class=txt_9_b_l>&nbsp;&nbsp;([\s\S]*?)<\/td>|<td valign=top colspan=4 bgcolor=#ffffff class=txt_9_n_l>([\s\S]*?)<\/td>|<td\s+valign=top\s+bgcolor=#ffffff class=txt_9_n_l><font color=#387070>([\s\S]*?)<\/td>/g;
  let m, ultimoArt = null, notaPend = null;
  while ((m = RX.exec(html))) {
    if (m[1] != null) {
      // Estrutura; a primeira célula pode trazer o preâmbulo (fica de fora) e só no fim a estrutura
      // (as linhas longas são texto do preâmbulo: a estrutura começa depois da última)
      const ls = linhas(m[1]);
      let ultLonga = -1; ls.forEach((l, k) => { if (l.length >= 160) ultLonga = k; });
      const est = ls.slice(ultLonga + 1).filter((l) => l.length < 160);
      if (est.length) b.push(['c', est]);
    } else if (m[2] != null) {
      const ls = linhas(m[2]);
      const cab = ls[0] || ''; const tituloArt = ls.slice(1).join(' ');
      const mm = cab.match(/^Artigo\s+(.+)$/i);
      const num = mm ? mm[1].replace(/\s+/g, '').replace(/^(\d+)\.?º?/, '$1.º').replace(/\.º\.º/, '.º') : cab;
      ultimoArt = ['a', num, tituloArt, []]; b.push(ultimoArt); notaPend = null;
    } else if (m[3] != null) {
      if (!ultimoArt || ultimoArt[3].length) continue;
      // «Aditado pelo seguinte diploma: …» vem dentro do texto: passa para as notas do artigo
      let corpo = m[3]; const adit = corpo.match(/<div[^>]*>\s*<i>\s*(Aditad[\s\S]*?)<\/div>/i);
      if (adit) { corpo = corpo.replace(adit[0], ''); notaPend = ['x', [limpar(adit[1]).replace(/:\s*/, ': ')], []]; b.push(notaPend); }
      ultimoArt[3] = linhas(corpo);
      // Quadros que o site só tem em imagem: fica um aviso no lugar do texto
      if (/<img/i.test(corpo)) {
        meta.imagens = (meta.imagens || 0) + 1;
        ultimoArt[3].push(ultimoArt[3].length ? '(Este artigo tem também um quadro ou imagem que a app não consegue mostrar: consulte o texto oficial no Diário da República.)' : '(Quadro em imagem, que a app não consegue mostrar: consulte o texto oficial no Diário da República.)');
      }
    } else if (m[4] != null) {
      const ls = linhas(m[4]).map((l) => l.replace(/^-\s*/, ''));
      if (!ls.length) continue;
      if (!notaPend) { notaPend = ['x', [], []]; b.push(notaPend); }
      if (/^Contém as alterações|^Aditado|^Alterado/i.test(ls[0])) notaPend[1] = ls[0].match(/^Aditado|^Alterado/i) ? ls : ls.slice(1);
      else if (/^Versões anteriores/i.test(ls[0])) notaPend[2] = ls.slice(1);
      else notaPend[1] = notaPend[1].concat(ls);
    }
  }
  // Notas vazias saem
  return { meta, b: b.filter((x) => x[0] !== 'x' || x[1].length || x[2].length) };
}

// soAnexo (na lista): o diploma só aprova um código, que o site põe todo num «artigo» chamado ANEXO (ex.: Código do ISV).
// Separa o texto do anexo nos seus artigos, capítulos e secções; os artigos do diploma que aprova ficam de fora
const QUADRO = '(Quadro em imagem, que a app não consegue mostrar: consulte o texto oficial no Diário da República.)';
function soAnexo(lei, dados) {
  const an = dados.b.find((x) => x[0] === 'a' && x[1].toUpperCase() === lei.soAnexo);
  if (!an) throw new Error('não encontrei o ' + lei.soAnexo);
  const RA = /^Artigo (\d+\.º(?:-[A-Z]{1,2})?)$/, RE = /^(T[íi]tulo|Cap[íi]tulo|Sec[çc][ãa]o|Subsec[çc][ãa]o) [IVXL]+(-[A-Z])?$/i, b = [], T = an[3];
  let art = null;
  for (let i = 0; i < T.length; i++) {
    const m = T[i].match(RA);
    if (m) { art = ['a', m[1], '', []]; b.push(art); if (T[i + 1] && !/^(\d+ - |[a-z]\) |\()/.test(T[i + 1]) && !/[.;:]$/.test(T[i + 1])) art[2] = T[++i]; continue; }
    if (RE.test(T[i])) { art = null; b.push(['c', [T[i], T[++i]]]); continue; }
    if (art && !/^\(Este artigo tem também um quadro/.test(T[i])) art[3].push(/^\(ver documento original\)$/i.test(T[i]) ? QUADRO : T[i]);
    if (art && /^TABELA [A-Z]$/.test(T[i]) && !/^\(ver documento original\)$/i.test(T[i + 1] || '')) art[3].push(QUADRO);
  }
  return { b, meta: Object.assign({}, dados.meta, { artigosDeclarados: b.filter((x) => x[0] === 'a').length, titulo: dados.meta.titulo ? dados.meta.titulo : an[2], sumario: an[2] + ', aprovado em anexo à ' + dados.meta.diploma }) };
}
// semAnexo (na lista): o anexo do diploma é um texto antigo que já não está em vigor (ex.: o Código da Estrada republicado
// pelo DL 2/98): fica só uma nota no lugar dele, para não aparecer na pesquisa nem no chat como se fosse lei atual
function aparar(lei, dados) {
  if (lei && lei.soAnexo) return soAnexo(lei, dados);
  if (!lei || !lei.semAnexo) return dados;
  const b = [];
  for (const x of dados.b) {
    if (x[0] === 'a' && /^ANEXO/i.test(x[1])) { b.push(['a', x[1], x[2], [lei.semAnexo]]); break; }
    b.push(x);
  }
  return Object.assign({}, dados, { b });
}

function escrever(lei, dados, data) {
  dados = aparar(lei, dados);
  const arts = dados.b.filter((x) => x[0] === 'a');
  const obj = Object.assign({ formato: 1, id: lei.id, nome: lei.nome, fonte: 'Versão consolidada (PGD Lisboa), conferida com o Diário da República', obtido: data,
    nArtigos: arts.length, nAlteracoes: dados.meta.alteracoes.length }, dados.meta, { b: dados.b });
  const cab = `/* SIP — 📚 Legislação: ${lei.nome} (${dados.meta.diploma || ''}), texto da versão consolidada.\n   Gerado por leis/gerar_lei.js em ${data}; não editar à mão (para atualizar: node leis/gerar_lei.js ${lei.id}). */\n`;
  const js = cab + `(window.SIP_LEIS = window.SIP_LEIS || {})[${JSON.stringify(lei.id)}] = ${JSON.stringify(obj)};\n`;
  fs.writeFileSync(path.join(__dirname, lei.pasta || '', lei.id + '.js'), js);
  return { artigos: arts.length, declarados: dados.meta.artigosDeclarados, ultima: dados.meta.ultima, kb: Math.round(js.length / 1024) };
}

async function gerar(id, ficheiro) {
  const lei = TODAS.find((l) => l.id === id);
  if (!lei || lei.ce) throw new Error('Lei desconhecida (ou sem ficheiro próprio): ' + id);
  if (lei.drweb) throw new Error('este documento vem da página do Diário da República: use node leis/gerar_dr_web.js ' + id);
  if (lei.dr) throw new Error('este documento vem do PDF do Diário da República: use node leis/gerar_dr.js ' + id);
  const buf = ficheiro ? fs.readFileSync(ficheiro)
    : await baixar(`https://www.pgdlisboa.pt/leis/lei_print_articulado.php?tabela=leis&artigo_id=&nid=${lei.pgd}&nversao=&tabela=leis`);
  const dados = ler(paraTexto(buf));
  if (!dados.b.some((x) => x[0] === 'a')) throw new Error('Não encontrei artigos na página de ' + id);
  const r = escrever(lei, dados, new Date().toISOString().slice(0, 10));
  const aviso = (r.declarados && r.declarados !== r.artigos ? `  ⚠️ a página diz ${r.declarados}` : '') + (dados.meta.imagens ? `  · ${dados.meta.imagens} artigo(s) com quadro em imagem` : '');
  console.log(`${id}: ${r.artigos} artigos${aviso} · última alteração: ${r.ultima} · ${r.kb} KB`);
}

if (require.main === module) {
  (async () => {
    const [id, fich] = process.argv.slice(2);
    if (!id) { console.log('Uso: node leis/gerar_lei.js <id|todas|carreira> [pagina.html]'); process.exit(1); }
    const ids = id === 'todas' ? LISTA.filter((l) => !l.ce).map((l) => l.id) : id === 'carreira' ? CARREIRA.filter((l) => l.pgd).map((l) => l.id) : [id];
    const varias = id === 'todas' || id === 'carreira';
    for (const i of ids) { try { await gerar(i, varias ? null : fich); } catch (e) { console.error(i + ': ERRO — ' + e.message); process.exitCode = 1; } }
  })();
}
module.exports = { ler, aparar, TODAS };
