// 📚 Legislação: (1) motor sem browser — as 8 leis e o Código da Estrada, artigos, remissões (para onde remete e onde é
// referido), cadeia de remissões, natureza do procedimento (queixa / acusação particular / sem norma) e pesquisa;
// (2) ecrã nos dois aspetos — menu Mais, lista, pesquisa em todas as leis, «203 CP», abrir lei, pesquisa na lei com ▲▼,
// remissões entre leis, voltar (botão e voltar do telemóvel), natureza, «🧭 Seguir as remissões», Ajuda e conta sem acesso.
// Tem de acabar em «LEGISLACAO: sem erros». Uso: node testes/legislacao.js
const path = require('path');
const RAIZ = path.join(__dirname, '..');
const falhas = [];
const ok = (c, m) => { if (!c) falhas.push(m); };

// ---------------- 1) Motor ----------------
global.window = global;
const LISTA = require(path.join(RAIZ, 'leis/lista.js'));
require(path.join(RAIZ, 'codigo_estrada.js'));
LISTA.filter((l) => !l.ce).forEach((l) => require(path.join(RAIZ, 'leis', l.id + '.js')));
const M = require(path.join(RAIZ, 'legislacao.js'));
const leis = Object.assign({}, global.SIP_LEIS, { ce: Object.assign({}, global.TR_CE, { id: 'ce' }) });
const B = M.indexar(leis, LISTA);

// Cada lei: ficheiro próprio, todos os artigos que a página oficial diz ter, sem repetidos, com texto
const MIN = { crp: 290, cp: 430, cpp: 570, rgco: 100, droga: 80, consumo: 25, armas: 140, vd: 95, ce: 190, dl2: 22,
  lsi: 40, loic: 20, ident: 5, lpcjp: 130, lte: 230, vitima: 28, vigilancia: 40, estrangeiros: 300, mde: 40,
  ruido: 35, alcool: 15, desporto: 65, jogo: 160, segpriv: 80, ciber: 40, testemunhas: 30,
  cisv: 69, matriculas: 28, seguro: 112, inspecoes: 32 };
LISTA.forEach((l) => {
  const L = B.leis[l.id]; ok(L, 'lei em falta: ' + l.id); if (!L) return;
  ok(MIN[l.id] && L.arts.length >= MIN[l.id], `${l.id}: só ${L.arts.length} artigos (ou sem mínimo no teste)`);
  if (!l.ce) {
    const o = global.SIP_LEIS[l.id];
    // nas páginas do Diário da República só contam os artigos numerados (sem o diploma que aprova nem os anexos)
    ok(o.artigosDeclarados === o.b.filter((x) => x[0] === 'a' && (!l.drweb || /^\d/.test(x[1]))).length, `${l.id}: a página diz ${o.artigosDeclarados} artigos e o ficheiro tem ${o.b.filter((x) => x[0] === 'a').length}`);
    ok(o.ultima && /[\dA-Z-]+\/\d{2,4}/.test(o.ultima), `${l.id}: sem a última alteração`);
    ok(o.b.filter((x) => x[0] === 'a').every((x) => x[3].length), `${l.id}: artigo sem texto`);
  }
});
const art = (l, k) => M.artigo(B, l, k);
const temRef = (a, l, k) => a && a.refs.some((r) => r.lei === l && r.k === k);
const temInv = (a, l, k) => a && a.inv.some((r) => r.lei === l && r.k === k);
// Textos certos (conferidos com a lei)
// Veículos (v445)
ok(art('cisv', '30') && /prazo máximo de seis meses/.test(art('cisv', '30').txt[0]) && art('cisv', '57-A') && art('cisv', '66'), 'CISV: admissão temporária ou artigos em falta');
ok(/dois dias úteis/.test(art('cisv', '22').txt[0]) && art('cisv', '22').tit === 'Circulação', 'CISV 22.º errado');
ok(art('matriculas', '7').tit === 'Instalação de chapa de matrícula' && art('matriculas', '1').tit === 'Âmbito de aplicação', 'DL 54/2005: os artigos têm de ser os do regulamento, não os do diploma que o aprova');
ok(/carta verde/.test(art('seguro', '28').txt.join(' ')) && /outro Estado membro/.test(art('inspecoes', '9').txt.join(' ')), 'Seguro 28.º ou inspeções 9.º errados');
ok(LISTA.filter((l) => !l.ce).every((l) => require('fs').readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8').includes(`'./leis/${l.id}.js'`)), 'lei que não está no sw.js (não abria sem Internet)');
ok(/depende de queixa/.test(art('cp', '203').txt.join(' ')), 'CP 203.º: falta «depende de queixa»');
ok(art('cp', '152').tit === 'Violência doméstica', 'CP 152.º: epígrafe errada');
ok(art('cp', '152-A') && art('cp', '152-A').tit === 'Maus tratos', 'CP 152.º-A em falta');
ok(art('cpp', '255').tit === 'Detenção em flagrante delito', 'CPP 255.º: epígrafe errada');
ok(art('cpp', '85-A') && /dirigir ativamente o processo/.test(art('cpp', '85-A').txt.join(' ')), 'CPP 85.º-A (Lei 34/2026) em falta ou diferente do Diário da República');
ok(art('crp', '27') && /liberdade/i.test(art('crp', '27').tit), 'CRP 27.º em falta');
ok(art('armas', '86') && /arma proibida/i.test(art('armas', '86').tit), 'Lei das Armas 86.º em falta');
ok(art('droga', '21') && /Tráfico/i.test(art('droga', '21').tit), 'DL 15/93 21.º em falta');
ok(art('consumo', '2') && art('vd', '2') && art('rgco', '1'), 'artigos 1.º/2.º em falta');
ok(!art('cp', '69-A').txt.join(' ').includes('Aditado'), 'nota «Aditado» ficou dentro do texto do artigo');
ok(art('cp', '69-A').notas && /Aditado/.test(art('cp', '69-A').notas[1][0]), 'nota «Aditado» em falta no CP 69.º-A');
// Remissões
ok(temRef(art('cp', '207'), 'cp', '203') && temRef(art('cp', '207'), 'cp', '205'), 'CP 207.º não remete para 203.º e 205.º');
ok(temInv(art('cp', '203'), 'cp', '207'), 'CP 203.º: falta «referido em 207.º»');
ok(temRef(art('cp', '178'), 'cp', '163') && temRef(art('cp', '178'), 'cp', '164') && temRef(art('cp', '178'), 'cp', '165') && temRef(art('cp', '178'), 'cp', '170'), 'CP 178.º: intervalo «163.º a 165.º» e lista mal lidos');
ok(temRef(art('vd', '30'), 'cpp', '257'), 'Lei 112/2009 art.º 30.º não remete para o CPP 257.º');
ok(temInv(art('cpp', '257'), 'vd', '30'), 'CPP 257.º: falta «referido em» Lei 112/2009');
ok(temRef(art('cpp', '255'), 'cpp', '259'), 'CPP 255.º não remete para o 259.º');
ok(temRef(art('droga', '21'), 'droga', '40'), 'DL 15/93 21.º não remete para o 40.º');
ok(!art('cp', '203').refs.some((r) => r.lei === 'cp' && r.k === '203'), 'artigo remete para si próprio');
ok(art('cp', '69-A').refs.some((r) => !r.lei && /Código Civil/.test(r.ext)), 'CP 69.º-A: remissão para o Código Civil (fora da app) em falta');
ok(!art('cp', '69-A').refs.some((r) => r.lei === 'cp' && r.k === '2034'), 'CP 69.º-A: artigo do Código Civil lido como do CP');
// Cadeia: do furto chega ao 207.º (acusação particular)
const C = M.cadeia(B, 'cp', '203', 3).map((c) => c.a.lei + ':' + c.a.k);
ok(C[0] === 'cp:203' && C.includes('cp:207'), 'cadeia do CP 203.º sem o 207.º: ' + C.join(' '));
const C2 = M.cadeia(B, 'cp', '207', 3).map((c) => c.a.lei + ':' + c.a.k);
ok(C2.includes('cp:203') && C2.includes('cp:205'), 'cadeia do CP 207.º sem 203.º/205.º');
// Natureza
const nat = (l, k) => M.natureza(B, l, k);
const n203 = nat('cp', '203');
ok(n203.itens.some((i) => i.k === '203' && i.via === 'proprio') && n203.itens.some((i) => i.k === '207' && i.via === 'referido'), 'natureza do furto: falta o n.º 3 do 203.º ou o 207.º');
ok(n203.tipos.includes('queixa') && n203.tipos.includes('acusação particular'), 'natureza do furto: tipos ' + n203.tipos);
ok(nat('cp', '143').tipos.includes('queixa'), 'natureza da ofensa simples (143.º) sem queixa');
ok(nat('cp', '181').itens.some((i) => i.k === '188' && i.via === 'unidade'), 'injúria (181.º): falta o 188.º (todo o capítulo)');
ok(nat('cp', '180').tipos.includes('acusação particular'), 'difamação (180.º) sem acusação particular');
ok(nat('cp', '163').itens.some((i) => i.k === '178'), 'coação sexual (163.º): falta o 178.º');
ok(nat('cp', '190').itens.some((i) => i.k === '198'), 'violação de domicílio (190.º): falta o 198.º (capítulo)');
['152', '131', '210', '292', '256'].forEach((k) => ok(nat('cp', k).tipo === 'nenhuma', `CP ${k}.º devia ser sem norma de queixa (crime público): ` + JSON.stringify(nat('cp', k).itens.map((i) => i.k))));
ok(nat('armas', '86').tipo === 'nenhuma', 'Lei das Armas 86.º devia ser sem norma de queixa');
ok(M.eCrime(B, art('cp', '203')) && !M.eCrime(B, art('cp', '113')) && !M.eCrime(B, art('cpp', '255')), 'eCrime errado');
// 👮 Carreira e disciplina: um ficheiro por documento em leis/carreira/, todos os artigos, com texto
const CARR = require(path.join(RAIZ, 'leis', 'carreira', 'lista.js'));
const INSTS = ['Polícia', 'GNR', 'Polícia Judiciária', 'Polícia Marítima', 'Guarda Prisional', 'Polícia Municipal', 'Polícia Municipal (Lisboa / Porto)', 'Polícia Florestal', 'ASAE'];
CARR.LISTA.concat(CARR.FALTA).forEach((l) => ok(l.inst.length && l.inst.every((i) => INSTS.includes(i)), 'Carreira: instituição desconhecida em ' + (l.id || l.nome)));
CARR.LISTA.forEach((l) => {
  require(path.join(RAIZ, 'leis', 'carreira', l.id + '.js'));
  const o = global.SIP_LEIS[l.id]; ok(o, 'Carreira: ficheiro em falta: ' + l.id); if (!o) return;
  // Sem o texto antes do anexo («Despacho», «Lei n.º…», «Introdução») nem os quadros dos documentos do Diário da República
  const n = o.b.filter((x) => x[0] === 'a' && x[1] !== 'Despacho' && (!l.drweb || /^\d/.test(x[1]))).length;
  ok(o.artigosDeclarados === n && (n >= 15 || l.dr || l.drweb), `Carreira ${l.id}: a página diz ${o.artigosDeclarados} artigos e o ficheiro tem ${n}`);
  ok(o.b.filter((x) => x[0] === 'a').every((x) => x[3].length), `Carreira ${l.id}: artigo sem texto`);
  ok(!LISTA.some((x) => x.id === l.id), 'Carreira: id repetido nas leis: ' + l.id);
});
// GNR (página do Diário da República): Estatuto (texto original, conferido com o PDF), Regulamento de Disciplina
// (versão consolidada, com a Lei 66/2014) e Código Deontológico (PSP e GNR)
{
  const g = (id) => global.SIP_LEIS[id], A = (id, k) => g(id).b.find((x) => x[0] === 'a' && x[1] === k);
  ok(g('gnr_estatuto').nArtigos === 263 && A('gnr_estatuto', '1.º')[2] === 'Objeto' && A('gnr_estatuto', '263.º')[2] === 'Entrada em vigor' && A('gnr_estatuto', '263.º')[3].length === 1, 'Estatuto GNR: 263 artigos, do 1.º ao 263.º (sem as assinaturas)');
  ok(g('gnr_estatuto').alteracoes.length === 0 && g('gnr_estatuto').publicacao === '1.ª série, n.º 58, de 22 de março de 2017', 'Estatuto GNR: publicação');
  ok(g('gnr_disciplina').artigosDeclarados >= 130 && g('gnr_disciplina').ultima === 'Lei n.º 66/2014 (28-08-2014)', 'Disciplina GNR: artigos e última alteração (Lei 66/2014)');
  ok(g('gnr_disciplina').b.some((x) => x[0] === 'x' && /^Alterado pelo art\.º \d+\.º da Lei n\.º 66\/2014, de 28-08-2014/.test(x[1][0])), 'Disciplina GNR: notas «Alterado pelo…»');
  ok(/^QUADRO ANEXO/.test(g('gnr_disciplina').b.filter((x) => x[0] === 'a').slice(-1)[0][1]) && /Quadro em imagem/.test(g('gnr_disciplina').b.filter((x) => x[0] === 'a').slice(-1)[0][3][0]), 'Disciplina GNR: quadros com o aviso de imagem');
  ok(A('gnr_disciplina', 'Lei n.º 145/99') && !A('gnr_disciplina', 'Lei n.º 145/99')[3].some((l) => /^(Aprovada em|Promulgad|O Presidente)/.test(l)), 'Disciplina GNR: texto da lei sem assinaturas');
  ok(g('codigo_deont').artigosDeclarados === 14 && A('codigo_deont', 'Introdução') && /qualidade do serviço policial/.test(A('codigo_deont', 'Introdução')[3][0]) && A('codigo_deont', '14.º')[2] === 'Preparação individual', 'Código Deontológico: introdução e 14 artigos');
  ok(!JSON.stringify(g('codigo_deont').b.slice(-1)).includes('"A"'), 'Código Deontológico: restos da página no fim');
  // Polícia Marítima: Regulamento Disciplinar (DL 97/99, texto original; conferido com o PDF do DR 1.ª série-A n.º 70, 24-03-1999)
  ok(g('pmar_disciplina').artigosDeclarados === 129 && A('pmar_disciplina', '129.º')[2] === 'Punições e recompensas anteriores' && A('pmar_disciplina', 'Decreto-Lei n.º 97/99'), 'Disciplina PM: 129 artigos e o texto do decreto-lei');
  ok(['ANEXO A', 'ANEXO B'].every((k) => A('pmar_disciplina', k) && A('pmar_disciplina', k)[2] === 'Escalões de competência disciplinar' && /Quadro em imagem/.test(A('pmar_disciplina', k)[3].join(' '))), 'Disciplina PM: anexos A e B com o aviso de quadro em imagem');
  ok(!A('pmar_disciplina', 'Decreto-Lei n.º 97/99')[3].some((l) => /^(Visto e aprovado|Promulgad|O Presidente)/.test(l)) && !JSON.stringify(g('pmar_disciplina').b.slice(-1)).includes('"A"'), 'Disciplina PM: sem assinaturas nem restos da página');
  ok(CARR.FALTA.length === 0, 'Carreira: ainda há documentos em preparação');
  const cd = CARR.LISTA.find((l) => l.id === 'codigo_deont'); ok(cd.inst.includes('Polícia') && cd.inst.includes('GNR'), 'Código Deontológico: PSP e GNR');
}
INSTS.forEach((i) => ok(CARR.LISTA.some((l) => l.inst.includes(i)) || CARR.FALTA.some((l) => l.inst.includes(i)), 'Carreira: instituição sem documentos: ' + i));
{
  const carr = CARR.LISTA.filter((l) => l.inst.includes('Polícia')).map((l) => Object.assign({ carreira: true }, l));
  const B2 = M.indexar(Object.assign({}, global.SIP_LEIS, leis), LISTA.concat(carr));
  const eC = (id) => !!B2.leis[id].info.carreira;
  const Pc = M.pesquisar(B2, 'pena de suspensão', 10, eC), Pg = M.pesquisar(B2, 'pena de suspensão', 40, (id) => !eC(id));
  ok(Pc.length && Pc.every((r) => eC(r.a.lei)), 'Carreira: pesquisa própria com resultados de outras leis');
  ok(!Pg.some((r) => eC(r.a.lei)), 'Carreira: a pesquisa geral inclui documentos da Carreira');
  ok(M.artigo(B2, 'psp_disciplinar', '1') && M.artigo(B2, 'ltfp', '1'), 'Carreira: Estatuto Disciplinar da PSP / LTFP sem o art.º 1.º');
  ok(M.natureza(B2, 'cp', '203', (id) => !eC(id)).itens.every((i) => !eC(i.lei)), 'Carreira: natureza do CP com normas da Carreira');
  // Regulamento de férias da PSP (Despacho (extrato) n.º 6231/2025, tirado do PDF do Diário da República)
  const f = global.SIP_LEIS.psp_ferias;
  ok(f && f.artigosDeclarados === 6 && /6231\/2025/.test(f.diploma) && /106/.test(f.publicacao), 'Férias PSP: diploma, publicação ou n.º de artigos');
  ok(/22 dias úteis/.test(M.artigo(B2, 'psp_ferias', 'Despacho').txt.join(' ')) && /27 de maio de 2025/.test(M.artigo(B2, 'psp_ferias', 'Despacho').txt.join(' ')), 'Férias PSP: texto do despacho');
  ok(M.artigo(B2, 'psp_ferias', '2').tit === 'Mapa de férias' && /20 %/.test(M.artigo(B2, 'psp_ferias', '2').txt.join(' ')), 'Férias PSP: art.º 2.º');
  ok(M.artigo(B2, 'psp_ferias', '4').txt.includes('HF = HT x 24 / 36'), 'Férias PSP: fórmula das folgas');
  ok(/adquire-se/.test(M.artigo(B2, 'psp_ferias', 'Despacho').txt.join(' ')) && !/\b(?:adqui-re|Despa-cho)\b/.test(JSON.stringify(f.b)), 'Férias PSP: palavras mal juntadas na mudança de linha');
  ok(M.artigo(B2, 'psp_ferias', '1').refs.some((r) => r.lei === 'psp_estatuto' && r.k === '32'), 'Férias PSP: «artigo 32.º do EPPFPPSP» não abre o Estatuto');
  ok(!M.artigo(B2, 'psp_ferias', 'Despacho').refs.some((r) => r.lei === 'psp_ferias'), 'Férias PSP: «Artigo 1.º» do despacho lido como remissão');
  ok(M.pesquisar(B2, 'passaporte férias', 3, eC)[0].a.k === '4', 'Férias PSP: pesquisa «passaporte férias»');
  // Prémios de desempenho da PSP (Despacho n.º 769/2026, tirado do PDF do Diário da República)
  const pr = global.SIP_LEIS.psp_premios;
  ok(pr && pr.artigosDeclarados === 6 && /769\/2026/.test(pr.diploma) && /n\.º 16/.test(pr.publicacao), 'Prémios PSP: diploma, publicação ou n.º de artigos');
  ok(M.artigo(B2, 'psp_premios', '1').tit === 'Âmbito de aplicação' && /^1 — Este regulamento/.test(M.artigo(B2, 'psp_premios', '1').txt[0]), 'Prémios PSP: título e texto do art.º 1.º colados');
  ok(M.artigo(B2, 'psp_premios', '5').tit === 'Prémios de desempenho' && M.artigo(B2, 'psp_premios', '5').txt.length === 5 && /mapa de férias/.test(M.artigo(B2, 'psp_premios', '5').txt[4]), 'Prémios PSP: art.º 5.º');
  ok(/8 de janeiro de 2026/.test(M.artigo(B2, 'psp_premios', 'Despacho').txt.join(' ')), 'Prémios PSP: texto do despacho');
  ok(M.pesquisar(B2, 'prémios de desempenho', 3, eC).slice(0, 2).some((r) => r.a.lei === 'psp_premios' && r.a.k === '5'), 'Prémios PSP: pesquisa «prémios de desempenho»');   // o Estatuto (art.º 143.º) tem o mesmo título
  ok(M.pesquisar(B2, 'dias de não trabalho', 5, eC).some((r) => r.a.lei === 'psp_premios' && r.a.k === '5'), 'Prémios PSP: pesquisa «dias de não trabalho»');
}
// Pesquisa
const P = (q) => M.pesquisar(B, q, 10).map((r) => r.a.lei + ':' + r.a.k);
ok(P('furto')[0] === 'cp:203', 'pesquisa «furto» não dá o CP 203.º primeiro: ' + P('furto').slice(0, 3));
ok(P('detencao em flagrante delito')[0] === 'cpp:255', 'pesquisa «detenção em flagrante» (sem acentos): ' + P('detencao em flagrante delito').slice(0, 3));
ok(P('violência doméstica')[0] === 'cp:152', 'pesquisa «violência doméstica»: ' + P('violência doméstica').slice(0, 3));
ok(P('identificação de suspeito')[0] === 'cpp:250', 'pesquisa «identificação de suspeito»: ' + P('identificação de suspeito').slice(0, 3));
ok(P('arma branca')[0] === 'armas:86', 'pesquisa «arma branca»: ' + P('arma branca').slice(0, 3));
ok(JSON.stringify(P('203 cp').slice(0, 1)) === '["cp:203"]' && !P('203 cp').includes('cpp:203'), '«203 cp»: ' + P('203 cp').slice(0, 3));
ok(P('cpp 250')[0] === 'cpp:250' && !P('cpp 250').includes('cp:250'), '«cpp 250»: ' + P('cpp 250').slice(0, 3));
ok(P('art. 152.º-A do código penal')[0] === 'cp:152-A', '«art. 152.º-A do código penal»: ' + P('art. 152.º-A do código penal').slice(0, 3));
// Grupos 2 e 3 (leis complementares e do dia a dia)
ok(LISTA.filter((l) => l.grupo === 'complementar').length === 9 && LISTA.filter((l) => l.grupo === 'patrulha').length === 7, 'grupos 2 e 3: número de leis');
ok(P('ruído de vizinhança')[0] === 'ruido:24', 'pesquisa «ruído de vizinhança»: ' + P('ruído de vizinhança').slice(0, 3));
ok(P('auxílio à imigração ilegal')[0] === 'estrangeiros:183', 'pesquisa «auxílio à imigração ilegal»: ' + P('auxílio à imigração ilegal').slice(0, 3));
ok(P('acesso ilegítimo')[0] === 'ciber:6', 'pesquisa «acesso ilegítimo»: ' + P('acesso ilegítimo').slice(0, 3));
ok(P('obrigatoriedade de porte de documento de identificação')[0] === 'ident:2', 'pesquisa do documento de identificação: ' + P('obrigatoriedade de porte de documento de identificação').slice(0, 3));
ok(nat('estrangeiros', '183').tipo === 'nenhuma', 'auxílio à imigração ilegal devia ser sem norma de queixa');
ok(nat('ciber', '6').tipos.includes('queixa'), 'acesso ilegítimo (Lei 109/2009, 6.º) sem queixa');
ok(art('ruido', 'ANEXO II') && /Quadro em imagem/.test(art('ruido', 'ANEXO II').txt.join(' ')), 'Regulamento do Ruído: Anexo II sem o aviso do quadro em imagem');
ok(P('xyzwq').length === 0, 'pesquisa sem sentido devolveu resultados');

// ---------------- 2) Ecrã ----------------
(async () => {
  const { chromium, devices } = require('playwright');
  const sessao = require('./sessao.js');
  const SAIDA = sessao.SAIDA;
  const b = await chromium.launch();
  for (const novo of [true, false]) {
    const tag = novo ? 'NOVO' : 'CLASSICO';
    const p = await (await b.newContext({ ...devices['Pixel 5'], viewport: { width: 393, height: 820 }, serviceWorkers: 'block' })).newPage();
    p.on('pageerror', (e) => falhas.push(tag + ' pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') falhas.push(tag + ' console: ' + m.text().slice(0, 150)); });
    await sessao(p);
    await p.addInitScript((novo) => { localStorage.setItem('sip_legislacao', '1'); localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); if (novo) localStorage.setItem('sip_aspeto', 'novo'); }, novo);
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
    await p.evaluate(async () => { await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach((m) => m.classList.remove('open')); fecharAvisoCentral(); });
    // Menu Mais → 📚 Legislação
    await p.evaluate(() => abrirMenuMais()); await p.waitForTimeout(200);
    ok(await p.locator('#menuMaisLeg').isVisible(), tag + ': falta o botão 📚 Legislação no menu Mais');
    await p.click('#menuMaisLeg'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => abaAtual() === 'legislacao'), tag + ': o menu não abriu a Legislação');
    await p.waitForFunction(() => lgEstado().estado === 'ok', null, { timeout: 15000 }).catch(() => falhas.push(tag + ': as leis não abriram'));
    const nLeis = await p.locator('#lgRaiz .lg-lei:not(.lg-carr)').count();
    ok(await p.locator('#lgRaiz .lg-carr').count() === 1, tag + ': falta o botão «👮 Carreira e disciplina»');
    ok(nLeis === 30, tag + ': lista com ' + nLeis + ' leis (esperadas 30)');
    ok(await p.locator('#lgRaiz .lg-grupo').count() === 4, tag + ': faltam os títulos dos grupos');
    await p.screenshot({ path: path.join(SAIDA, `legislacao_${tag.toLowerCase()}_inicio.png`) });
    // Grupo «Veículos» (v445)
    await p.locator('#lgRaiz .lg-grupo', { hasText: 'Veículos' }).evaluate((e) => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(SAIDA, `legislacao_${tag.toLowerCase()}_veiculos.png`) });
    await p.evaluate(() => lgIr('cisv', '30')); await p.waitForTimeout(400);
    ok(/prazo máximo de seis meses/.test(await p.textContent('#lgRaiz')), tag + ': o CISV 30.º não abriu');
    await p.screenshot({ path: path.join(SAIDA, `legislacao_${tag.toLowerCase()}_cisv.png`) });
    await p.evaluate(() => lgVoltar()); await p.waitForTimeout(300); await p.evaluate(() => window.scrollTo(0, 0));
    // Pesquisa em todas as leis
    await p.fill('#lgQ', 'furto'); await p.waitForTimeout(500);
    const r1 = await p.locator('#lgRes .lg-r').first().textContent();
    ok(/CP · Art\.º 203\.º/.test(r1), tag + ': 1.º resultado de «furto»: ' + r1.slice(0, 60));
    ok(await p.locator('#lgRes mark').count() > 0, tag + ': resultados sem sombreado');
    await p.screenshot({ path: path.join(SAIDA, `legislacao_${tag.toLowerCase()}_pesquisa.png`) });
    // Abrir o CP 203.º a partir do resultado
    await p.locator('#lgRes .lg-r').first().click(); await p.waitForTimeout(600);
    let e = await p.evaluate(() => lgEstado().ecra);
    ok(e.tipo === 'lei' && e.lei === 'cp', tag + ': não abriu o Código Penal');
    ok(await p.locator('#lgA-cp-203').isVisible(), tag + ': artigo 203.º não visível');
    const y203 = await p.evaluate(() => document.getElementById('lgA-cp-203').getBoundingClientRect().top);
    ok(y203 > -10 && y203 < 300, tag + ': não foi ao artigo 203.º (top=' + Math.round(y203) + ')');
    // Natureza no 203.º
    const natTxt = await p.locator('#lgA-cp-203 details.lg-nat summary').textContent().catch(() => '');
    ok(/queixa/.test(natTxt) && /acusação particular/.test(natTxt), tag + ': natureza do 203.º: ' + natTxt);
    await p.locator('#lgA-cp-203 details.lg-nat summary').click(); await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(SAIDA, `legislacao_${tag.toLowerCase()}_furto.png`) });
    // «Referido em» → 207.º (mesma lei) e voltar
    await p.locator('#lgA-cp-203 .lg-liga button:has-text("art.º 207.º")').first().click(); await p.waitForTimeout(400);
    const y207 = await p.evaluate(() => document.getElementById('lgA-cp-207').getBoundingClientRect().top);
    ok(y207 > -10 && y207 < 300, tag + ': não foi ao 207.º');
    await p.evaluate(() => navRecuar()); await p.waitForTimeout(400);
    const y203b = await p.evaluate(() => document.getElementById('lgA-cp-203').getBoundingClientRect().top);
    ok(Math.abs(y203b - y203) < 120, tag + ': o voltar do telemóvel não voltou ao 203.º');
    // 🧭 Seguir as remissões
    await p.locator('#lgA-cp-203 .lg-seguir').click(); await p.waitForTimeout(400);
    e = await p.evaluate(() => lgEstado().ecra);
    ok(e.tipo === 'cadeia', tag + ': «Seguir as remissões» não abriu');
    ok(await p.locator('.lg-cad').count() >= 3, tag + ': cadeia com poucos artigos');
    ok(/207\.º/.test(await p.locator('#lgRaiz').textContent()), tag + ': cadeia sem o 207.º');
    await p.screenshot({ path: path.join(SAIDA, `legislacao_${tag.toLowerCase()}_remissoes.png`) });
    await p.click('#lgRaiz button:has-text("↩️ Voltar")'); await p.waitForTimeout(400);
    ok((await p.evaluate(() => lgEstado().ecra)).tipo === 'lei', tag + ': voltar da cadeia não voltou à lei');
    // Pesquisa dentro da lei: sombreado, contador, ▲▼, ir ao artigo
    await p.fill('#lgLq', 'acusação particular'); await p.waitForTimeout(600);
    const cont = await p.locator('#lgN').textContent();
    ok(/^1 de \d+$/.test(cont), tag + ': contador da pesquisa na lei: ' + cont);
    await p.click('#lgSeg'); await p.waitForTimeout(200);
    ok(/^2 de/.test(await p.locator('#lgN').textContent()), tag + ': ▼ não passou para a seguinte');
    await p.fill('#lgLq', '131'); await p.waitForTimeout(500);
    ok(await p.locator('#lgIrArt button').isVisible(), tag + ': falta «➜ Art.º 131.º»');
    await p.click('#lgIrArt button'); await p.waitForTimeout(300);
    const y131 = await p.evaluate(() => document.getElementById('lgA-cp-131').getBoundingClientRect().top);
    ok(y131 > -10 && y131 < 300, tag + ': «ir ao artigo» não foi ao 131.º');
    // Remissão para outra lei: Lei 112/2009 art.º 30.º → CPP 257.º
    await p.evaluate(() => { lgVoltar(); lgVoltar(); lgVoltar(); lgVoltar(); }); await p.waitForTimeout(300);
    await p.evaluate(() => lgIr('vd', '30')); await p.waitForTimeout(600);
    await p.locator('#lgA-vd-30 .lg-liga button:has-text("CPP art.º 257.º")').first().click(); await p.waitForTimeout(700);
    e = await p.evaluate(() => lgEstado().ecra);
    ok(e.lei === 'cpp', tag + ': remissão para o CPP não abriu o CPP');
    ok(await p.locator('#lgA-cpp-257').isVisible(), tag + ': CPP 257.º não visível');
    await p.click('#lgRaiz .lg-topo button:has-text("↩️ Voltar")'); await p.waitForTimeout(600);
    ok((await p.evaluate(() => lgEstado().ecra)).lei === 'vd', tag + ': voltar não regressou à Lei 112/2009');
    // Código da Estrada (texto do Trânsito)
    await p.evaluate(() => lgAbrirLei('ce')); await p.waitForTimeout(600);
    ok(await p.locator('#lgA-ce-81').isVisible(), tag + ': Código da Estrada sem o art.º 81.º');
    // Voltar até ao início
    for (let i = 0; i < 10; i++) await p.evaluate(() => lgVoltar());
    ok((await p.evaluate(() => lgEstado().ecra)).tipo === 'inicio', tag + ': voltar não chegou ao início');
    // Ajuda: tema da Legislação
    ok(await p.evaluate(() => typeof AJUDA_TEMAS !== 'undefined' && AJUDA_TEMAS.some((t) => t.legislacao && t.itens.length >= 4)), tag + ': falta o tema da Legislação na Ajuda');
    // 👮 Carreira e disciplina: sem instituição → pede para escolher
    await p.evaluate(() => { cfg.dadosProf = Object.assign({}, cfg.dadosProf || {}, { instituicao: '' }); lgCarreira(); });
    await p.waitForTimeout(300);
    ok(/escolha a instituição/i.test(await p.locator('#lgRaiz').textContent()), tag + ': Carreira sem instituição não pede para escolher');
    // PSP: só os documentos da PSP (e o regime geral), com pesquisa própria
    await p.evaluate(() => { cfg.dadosProf.instituicao = 'Polícia'; lgRenderizar(); });
    await p.waitForFunction(() => lgEstado().estado === 'ok', null, { timeout: 15000 }).catch(() => falhas.push(tag + ': a Carreira (PSP) não abriu'));
    await p.waitForTimeout(200);
    let ids = await p.evaluate(() => lgEstado().B.ordem.filter((id) => lgEstado().B.leis[id].info.carreira));
    ok(JSON.stringify(ids.sort()) === JSON.stringify(['codigo_deont', 'ltfp', 'psp_disciplinar', 'psp_estatuto', 'psp_ferias', 'psp_organica', 'psp_premios', 'psp_sindical']), tag + ': documentos da PSP: ' + ids);
    ok((await p.evaluate(() => lgEstado().ecra.tipo)) === 'carreira', tag + ': não ficou na Carreira e disciplina');
    ok(await p.locator('#lgRaiz .lg-lei').count() === 8 && await p.locator('#lgRaiz .lg-falta').count() === 0, tag + ': lista da Carreira (PSP)');
    await p.fill('#lgQc', 'pena de suspensão'); await p.waitForTimeout(500);
    const rc = await p.evaluate(() => [...document.querySelectorAll('#lgResC .lg-r b')].map((x) => x.textContent));
    ok(rc.length > 0 && rc.every((t) => /^(Lei 53\/2007|DL 243\/2015|Lei 37\/2019|Lei 14\/2002|Desp\. 6231\/2025|Desp\. 769\/2026|LTFP|RCM 37\/2002) /.test(t)), tag + ': pesquisa da Carreira fora dos documentos: ' + rc.slice(0, 4));
    await p.screenshot({ path: path.join(SAIDA, `legislacao_${tag.toLowerCase()}_carreira.png`) });
    await p.locator('#lgResC .lg-r').first().click(); await p.waitForTimeout(500);
    ok(/^(psp_|ltfp|codigo_deont)/.test((await p.evaluate(() => lgEstado().ecra.lei)) || ''), tag + ': resultado da Carreira não abriu o documento');
    await p.evaluate(() => lgVoltar()); await p.waitForTimeout(300);
    ok((await p.evaluate(() => lgEstado().ecra.tipo)) === 'carreira', tag + ': voltar do documento não regressou à Carreira');
    // A pesquisa geral não mostra os documentos da Carreira
    await p.evaluate(() => { lgVoltar(); }); await p.waitForTimeout(300);
    await p.fill('#lgQ', 'pena disciplinar de suspensão'); await p.waitForTimeout(500);
    const rg = await p.evaluate(() => [...document.querySelectorAll('#lgRes .lg-r b')].map((x) => x.textContent));
    ok(!rg.some((t) => /Lei 37\/2019|LTFP|DL 243\/2015/.test(t)), tag + ': a pesquisa geral mostra documentos da Carreira: ' + rg.slice(0, 4));
    await p.fill('#lgQ', ''); await p.evaluate(() => lgPesquisarTudo(''));
    // Muda para a GNR: deixa de ter os documentos da PSP; mostra os que estão em preparação
    await p.evaluate(() => { cfg.dadosProf.instituicao = 'GNR'; lgCarreira(); });
    await p.waitForFunction(() => lgEstado().estado === 'ok', null, { timeout: 15000 }).catch(() => falhas.push(tag + ': a Carreira (GNR) não abriu'));
    await p.waitForTimeout(200);
    ids = await p.evaluate(() => lgEstado().B.ordem.filter((id) => lgEstado().B.leis[id].info.carreira));
    ok(JSON.stringify(ids.sort()) === '["codigo_deont","gnr_disciplina","gnr_estatuto","gnr_organica"]' && await p.locator('#lgRaiz .lg-falta').count() === 0, tag + ': Carreira (GNR): ' + ids);
    ok(!/PSP/.test(await p.locator('#lgRaiz').textContent()), tag + ': a GNR vê nomes da PSP');
    for (let i = 0; i < 10; i++) await p.evaluate(() => lgVoltar());
    // Conta sem acesso: não vê o botão nem abre o separador
    const r = await p.evaluate(() => { localStorage.setItem('sip_legislacao', '0'); atualizarMenuLegislacao(); abrirMenuMais(); const vis = getComputedStyle(document.getElementById('menuMaisLeg')).display !== 'none'; fecharMenuMais(); abrirAba('legislacao'); return { vis, aba: abaAtual() }; });
    ok(!r.vis && r.aba !== 'legislacao', tag + ': conta sem acesso vê a Legislação ' + JSON.stringify(r));
    await p.close();
  }
  await b.close();
  if (falhas.length) { console.log('FALHAS:\n - ' + falhas.join('\n - ')); console.log('LEGISLACAO: ' + falhas.length + ' erro(s)'); process.exit(1); }
  console.log('LEGISLACAO: sem erros');
})();
