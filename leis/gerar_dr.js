#!/usr/bin/env node
/* SIP — 📚 Legislação: gera o ficheiro de um diploma a partir do PDF OFICIAL do Diário da República,
   para os documentos que não têm versão consolidada na PGD Lisboa (ex.: despachos e regulamentos internos).
   O texto é tirado do PDF por este programa (pdftotext), nunca escrito à mão.

   Uso (na pasta do projeto):
     node leis/gerar_dr.js psp_ferias            → vai buscar o PDF indicado em leis/carreira/lista.js (campo dr)
     node leis/gerar_dr.js psp_ferias numero.pdf → usa um PDF já descarregado
     node leis/gerar_dr.js carreira              → todos os documentos da lista com o campo dr
   Precisa do programa pdftotext (poppler-utils).

   Campo dr na lista: { pdf: endereço do PDF do Diário da República (número completo do dia),
                        inicio: título do diploma tal como aparece no PDF (ex.: 'Despacho (extrato) n.º 6231/2025'),
                        diploma: como aparece na app, publicacao: série, número e data }
   O diploma vai do seu título até ao número de 9 algarismos que o Diário da República põe no fim de cada diploma.
   Depois de gerar: ler o resultado (o programa mostra as palavras que juntou na mudança de linha) e
   confirmar no Diário da República se o diploma teve alterações. */
const fs = require('fs'), path = require('path'), https = require('https'), os = require('os');
const { execFileSync } = require('child_process');
const LISTA = require('./carreira/lista.js').LISTA;

function baixar(url, tent = 4) {
  return new Promise((res, rej) => {
    const ir = (n) => https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (SIP gerador)' }, timeout: 120000 }, (r) => {
      if (r.statusCode !== 200) { r.resume(); return n > 1 ? setTimeout(() => ir(n - 1), 5000) : rej(new Error('HTTP ' + r.statusCode)); }
      const p = []; r.on('data', (d) => p.push(d)); r.on('end', () => res(Buffer.concat(p)));
    }).on('error', (e) => (n > 1 ? setTimeout(() => ir(n - 1), 5000) : rej(e)));
    ir(tent);
  });
}

const CLITICOS = new Set('se lhe lhes o a os as me te nos vos lo la los las no na nas'.split(' '));
const juntados = [];
// Junta as linhas de um parágrafo; na mudança de linha, «adqui-» + «re-se» = «adquire-se», mas «dá-» + «se» = «dá-se»
function juntar(linhas) {
  let t = '';
  linhas.forEach((l) => {
    l = l.trim(); if (!t) { t = l; return; }
    const m = t.match(/([A-Za-zÀ-ÿ]+)[-\u2011]$/);
    if (m) {
      const prox = (l.match(/^[A-Za-zÀ-ÿ]+/) || [''])[0];
      if (/^[a-zà-ÿ]/.test(l) && !CLITICOS.has(prox.toLowerCase())) { juntados.push(m[1] + '-|' + prox); t = t.slice(0, -1) + l; }
      else t += l;
    } else t += ' ' + l;
  });
  return t.replace(/\s+/g, ' ').trim();
}

// Lê o texto (pdftotext -layout) e devolve os blocos no formato das outras leis
function ler(txt, dr) {
  const L = txt.split(/\r?\n/).map((l) => l.replace(/\f/g, ''));
  let ini = -1;
  for (let i = 0; i < L.length; i++) {
    if (L[i].trim() === dr.inicio && !/^\s/.test(L[i]) && L.slice(i + 1, i + 4).some((x) => /^Sumário:/.test(x.trim()))) { ini = i; break; }
  }
  if (ini < 0) throw new Error('Não encontrei «' + dr.inicio + '» (seguido de «Sumário:») no PDF');
  let fim = L.findIndex((l, i) => i > ini && /^\s+\d{9}\s*$/.test(l));
  if (fim < 0) throw new Error('Não encontrei o fim do diploma (número de 9 algarismos)');
  // Tira os cabeçalhos e rodapés das páginas
  const lixo = (l) => { const t = l.trim(); return t === '2.ª série' || /^N\.º \d+$/.test(t) || /^\d{2}-\d{2}-\d{4}$/.test(t) || /^\d+\/\d+$/.test(t) || (t === dr.inicio && /^\s{20,}/.test(l)) || /^pág\. \d+$/.test(t); };
  const linhas = L.slice(ini, fim).filter((l) => !lixo(l));
  // Parágrafos: linhas seguidas, separadas por linhas em branco. Indentação da primeira linha:
  // ≥ 10 espaços = linha centrada (títulos); 0 = continuação do parágrafo anterior (mudança de página)
  const pars = []; let cur = null;
  // Nem sempre há linha em branco entre parágrafos: começa também um parágrafo novo quando, depois de um título
  // centrado, vem texto normal, ou quando uma linha com margem (3 a 9 espaços) vem a seguir a texto normal
  // (o «Sumário:» pode continuar na linha seguinte com margem)
  let antInd = 0;
  linhas.forEach((l) => {
    if (!l.trim()) { cur = null; return; }
    const ind = l.match(/^\s*/)[0].length;
    if (cur && ind >= 3 && ind < 10 && !/^Sumário:/.test(cur.l[0].trim())) cur = null;
    if (!cur) { cur = { ind, l: [] }; pars.push(cur); }
    cur.l.push(l); antInd = ind;
  });
  const P = [];
  pars.forEach((p, i) => {
    const ant = P[P.length - 1];
    if (i > 1 && p.ind < 3 && ant && ant.ind < 10 && !/[.;:]$/.test(ant.l[ant.l.length - 1].trim())) { ant.l.push(...p.l); return; }
    P.push(p);
  });
  const centrado = (p) => p.ind >= 10;
  const texto = (p) => {
    if (centrado(p) && p.l.length === 2 && /^\d+$/.test(p.l[1].trim())) return p.l[0].trim() + ' / ' + p.l[1].trim();   // fração (ex.: fórmula)
    return centrado(p) ? p.l.map((x) => x.trim()).join(' ') : juntar(p.l);
  };
  const meta = { diploma: dr.diploma || dr.inicio, titulo: '', sumario: '', publicacao: dr.publicacao || '', alteracoes: [], ultima: '', notas: [], artigosDeclarados: 0 };
  const b = []; const desp = []; let art = null, emAnexo = false, esperaTitulo = false, esperaTitAnexo = false;
  P.forEach((p, i) => {
    const t = texto(p);
    if (i === 0) return;                                                     // título do diploma
    if (/^Sumário:/.test(t)) { meta.sumario = t.replace(/^Sumário:\s*/, ''); meta.titulo = meta.sumario.replace(/\.$/, ''); return; }
    if (centrado(p) && /^ANEXO\b/.test(t)) { emAnexo = true; art = null; esperaTitAnexo = true; b.push(['c', [t]]); return; }
    if (emAnexo && centrado(p) && /^Artigo \d+\.º(-[A-Z])?$/.test(t)) { esperaTitAnexo = false; art = ['a', t.replace(/^Artigo\s+/, ''), '', []]; b.push(art); meta.artigosDeclarados++; esperaTitulo = true; return; }
    // título do anexo: o parágrafo logo a seguir a «ANEXO» (pode ocupar várias linhas e não estar bem centrado)
    if (emAnexo && esperaTitAnexo) { b[b.length - 1][1].push(p.l.map((x) => x.trim()).join(' ')); esperaTitAnexo = false; return; }
    if (art && esperaTitulo && centrado(p) && !/^\d/.test(t)) { art[2] = t; esperaTitulo = false; return; }
    esperaTitulo = false;
    if (art) art[3].push(t); else desp.push(t);
  });
  if (desp.length) b.unshift(['a', 'Despacho', 'Texto do despacho (antes do anexo)', desp]);
  return { meta, b };
}

function escrever(info, dados, data) {
  const arts = dados.b.filter((x) => x[0] === 'a');
  const obj = Object.assign({ formato: 1, id: info.id, nome: info.nome, fonte: 'PDF oficial do Diário da República' + (info.dr.publicacao ? ' (' + info.dr.publicacao + ')' : ''), obtido: data,
    nArtigos: arts.length, nAlteracoes: 0 }, dados.meta, { b: dados.b });
  const cab = `/* SIP — 📚 Legislação: ${info.nome} (${dados.meta.diploma}), texto do PDF oficial do Diário da República.\n   Gerado por leis/gerar_dr.js em ${data}; não editar à mão (para atualizar: node leis/gerar_dr.js ${info.id}). */\n`;
  const js = cab + `(window.SIP_LEIS = window.SIP_LEIS || {})[${JSON.stringify(info.id)}] = ${JSON.stringify(obj)};\n`;
  fs.writeFileSync(path.join(__dirname, 'carreira', info.id + '.js'), js);
  return { artigos: arts.length, kb: Math.round(js.length / 1024) };
}

function pdfParaTexto(buf) {
  const tmp = path.join(os.tmpdir(), 'sip_dr_' + process.pid + '.pdf');
  fs.writeFileSync(tmp, buf);
  try { return execFileSync('pdftotext', ['-layout', tmp, '-'], { maxBuffer: 1 << 28 }).toString('utf8'); } finally { fs.unlinkSync(tmp); }
}

async function gerar(id, ficheiro) {
  const info = LISTA.find((l) => l.id === id);
  if (!info || !info.dr) throw new Error('Documento desconhecido (ou sem o campo dr): ' + id);
  const buf = ficheiro ? fs.readFileSync(ficheiro) : await baixar(info.dr.pdf);
  juntados.length = 0;
  const dados = ler(pdfParaTexto(buf), info.dr);
  if (!dados.b.some((x) => x[0] === 'a')) throw new Error('Não encontrei artigos em ' + id);
  const r = escrever(info, dados, new Date().toISOString().slice(0, 10));
  console.log(`${id}: ${dados.meta.diploma} · ${r.artigos} blocos (${dados.meta.artigosDeclarados} artigos no anexo) · ${r.kb} KB`);
  if (juntados.length) console.log('   palavras juntadas na mudança de linha (confirmar): ' + juntados.join(', '));
}

if (require.main === module) {
  (async () => {
    const [id, fich] = process.argv.slice(2);
    if (!id) { console.log('Uso: node leis/gerar_dr.js <id|carreira> [ficheiro.pdf]'); process.exit(1); }
    const ids = id === 'carreira' ? LISTA.filter((l) => l.dr).map((l) => l.id) : [id];
    for (const i of ids) { try { await gerar(i, id === 'carreira' ? null : fich); } catch (e) { console.error(i + ': ERRO — ' + e.message); process.exitCode = 1; } }
  })();
}
module.exports = { ler, pdfParaTexto, baixar };
