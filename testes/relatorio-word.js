// Relatório Carro Patrulha em Word (boletim_word.js): o .docx abre, tem os mesmos textos do PDF e fica em testes/saida/ para se ver.
// Os dados são inventados. Uso: node testes/relatorio-word.js
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path'), sessao = require('./sessao.js'), SAIDA = sessao.SAIDA;
// Lê o ZIP (sem compressão) e confere os tamanhos e o CRC
const TAB = [...Array(256)].map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = 0xFFFFFFFF; for (const v of b) c = TAB[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function abrirZip(b) {
  const f = {}, fim = b.length - 22; if (b.readUInt32LE(fim) !== 0x06054b50) throw new Error('ZIP sem fim');
  let o = b.readUInt32LE(fim + 16);
  for (let i = 0; i < b.readUInt16LE(fim + 10); i++) {
    const n = b.readUInt16LE(o + 28), nome = b.toString('utf8', o + 46, o + 46 + n), tam = b.readUInt32LE(o + 24), p = b.readUInt32LE(o + 42), d = b.subarray(p + 30 + n, p + 30 + n + tam);
    if (b.readUInt32LE(p) !== 0x04034b50 || crc(d) !== b.readUInt32LE(o + 16)) throw new Error('ZIP estragado em ' + nome);
    f[nome] = d; o += 46 + n;
  }
  return f;
}
(async () => {
  const falhas = [], ok = (c, m) => { if (!c) falhas.push(m); };
  const b = await chromium.launch(), p = await (await b.newContext({ ...devices['Pixel 7'], locale: 'pt-PT' })).newPage();
  p.setDefaultTimeout(8000); p.on('pageerror', e => falhas.push('erro: ' + e.message));
  await sessao(p);
  await p.addInitScript(() => { localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); localStorage.setItem('sip_aspeto', 'novo'); localStorage.setItem('sip_dp_ini_adiar', String(Date.now())); });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
  await p.evaluate(() => {
    window.__f = []; window.entregarFicheiroGerado = async (blob, nome) => { const u = new Uint8Array(await blob.arrayBuffer()); let t = ''; for (let i = 0; i < u.length; i += 0x8000) t += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); window.__f.push({ nome, tipo: blob.type, b64: btoa(t) }); };
    const oc = (i, ini, fim, x) => Object.assign({ id: 'o' + i, ini, fim, origem: 'CCCO', local: 'Deslocação à Rua Inventada', livre: true, num: String(i), motivo: 'por haver notícia de ruído', resumo: 'No local nada de anormal foi detetado.', resultado: 'sem' }, x);
    window.__R = { id: 1, data: '2026-12-10', tIni: '08:00', tFim: '16:00', modo: 'auto', comando: 'Metropolitano de Lisboa', divisao: '9.ª Divisão', esquadra: '99.ª Esquadra', matricula: 'ZZ99ZZ', tipoViat: 'LIGEIRO DE PASSAGEIROS', kmIni: '120000', kmFim: '120040', radioPortatil: '7700001', radioFixo: '',
      condutor: { nome: 'Rui Fictício', ag: '100001' }, chefe: { nome: 'Ana Exemplo', ag: '200001' }, check: { oleo: 'B', agua: 'B', pneus: 'R', ilum: 'B', limpeza: 'M', triangulo: 'S', extintor: 'N' }, mat: { shotgun: 'Marca Teste n.º 000001', cartuchos: 'quantidade - 10 (dez).' }, apreensao: 'nao', defic: 'Farol <esquerdo> & pisca fundidos.',
      danos: { marcas: [{ x: 0.2, y: 0.4, t: 'R' }, { x: 0.8, y: 0.5, t: 'A' }], desc: 'Risco na porta da frente do lado direito.' },
      ocorr: [oc(1, '08:30', '08:50', { resultado: 'reg', nuipc: '1234/26.0XXXXX', npp: '45/2026', fregu: 'Bairro Teste' }), oc(2, '09:00', '09:30', { local: 'Deslocação ao Largo Inventado' })],
      visib: [{ id: 'v1', ini: '10:00', fim: '10:30', livre: true, local: 'Policiamento de visibilidade - Praça Inventada' }], outras: [{ id: 'd1', hora: '', fim: '', texto: 'Entrega de expediente.' }],
      npi: [{ id: 'n1', ini: '11:00', fim: '11:20', livre: true, local: 'Deslocação à Rua Inventada', num: '5', den: 'Café Exemplo', acao: 'efetuar Notificação de Preservação de Imagens' }], abast: [{ id: 'a1', hora: '12:00', comb: 'gasoleo', litros: '40,5', km: '120020' }, { id: 'a2', hora: '12:10', comb: 'lavagem' }] };
    window.__longo = JSON.parse(JSON.stringify(window.__R)); window.__longo.ocorr = [...Array(14)].map((_, i) => oc(i + 1, escHm(480 + i * 20), escHm(495 + i * 20), { resumo: 'Texto mais comprido para a linha crescer: no local nada de anormal foi detetado, tendo sido feita a ronda habitual pela zona envolvente, sem mais nada a assinalar.' }));
  });
  const gerar = async (qual, saida) => {
    await p.evaluate(q => relGerarWord(window[q]), qual);
    const x = await p.evaluate(() => window.__f.pop()); if (!x) throw new Error('não gerou o Word');
    const buf = Buffer.from(x.b64, 'base64'); fs.writeFileSync(path.join(SAIDA, saida), buf); await p.evaluate(() => fecharAvisoCentral());
    const f = abrirZip(buf);
    for (const n of Object.keys(f).filter(n => /\.(xml|rels)$/.test(n))) ok(await p.evaluate(t => !new DOMParser().parseFromString(t, 'application/xml').querySelector('parsererror'), f[n].toString('utf8')), 'XML inválido: ' + n);
    const rel = f['word/_rels/document.xml.rels'].toString(), doc = f['word/document.xml'].toString('utf8');
    for (const m of doc.matchAll(/r:(?:embed|id)="([^"]+)"/g)) ok(rel.includes(`Id="${m[1]}"`), 'falta a ligação ' + m[1]);
    for (const m of rel.matchAll(/Target="([^"]+)"/g)) ok(f['word/' + m[1]], 'falta o ficheiro ' + m[1]);
    return { nome: x.nome, tipo: x.tipo, doc, txt: await p.evaluate(t => [...new DOMParser().parseFromString(t, 'application/xml').getElementsByTagName('w:p')].map(q => [...q.getElementsByTagName('w:t')].map(e => e.textContent).join('')).join('\n'), doc) };
  };
  const a = await gerar('__R', 'relatorio_word_1.docx');
  ok(a.nome === '100816DEZ26.docx' && /wordprocessingml\.document$/.test(a.tipo), 'nome / tipo: ' + a.nome + ' ' + a.tipo);
  for (const t of ['COMANDO Metropolitano de Lisboa - Divisão: 9.ª Divisão Esquadra: 99.ª Esquadra', 'DIA 10-dez-2026 NO TURNO 8H a 16H.', 'ZZ - 99 – ZZ', 'Rui Fictício, Ag.:100001', 'Patrulhamento Auto na área da 99.ª Esquadra.', 'CCCO: Deslocação à Rua Inventada n.º 1 por haver notícia de ruído.', 'Registado - NUIPC 1234/26.0XXXXX - NPP 45/2026', 'Deslocação ao Largo Inventado n.º 2', '40 KM', '40,5', '11H00 às 11H20 - Deslocação à Rua Inventada n.º 5, Café Exemplo, efetuar Notificação de Preservação de Imagens.', 'Entrega de expediente.', 'Policiamento de visibilidade - Praça Inventada', 'Marca Teste n.º 000001', 'Farol <esquerdo> & pisca fundidos.', 'Risco na porta da frente do lado direito.', 'ASSINATURAS A 10 de dezembro de 2026', '☐ Continuação']) ok(a.txt.includes(t), 'falta no Word: ' + t);
  ok(a.txt.includes('9.º') && !a.txt.includes('10.º'), 'deviam sair 9 linhas de serviço');
  const l = await gerar('__longo', 'relatorio_word_2.docx');
  ok(l.txt.includes('15.º') && l.txt.includes('☒ Continuação para a 2.ª Página'), 'relatório comprido: linhas / continuação');
  // Botões: no fim do turno guarda e gera sem terminar; com os km finais sai de «em curso»
  await p.evaluate(async () => { await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); fecharAvisoCentral(); rel = relPadrao(JSON.parse(JSON.stringify(window.__R))); rel.kmFim = ''; relGuardar(); abrirRelatorio(); });
  await p.waitForTimeout(300);
  ok(await p.locator('#relCorpo button', { hasText: 'Gerar em Word' }).count() === 1, 'falta o botão do Word no relatório em curso');
  await p.evaluate(() => relAbrirFecho()); await p.locator('#relCorpo button', { hasText: 'Gerar em Word' }).click(); await p.waitForFunction(() => window.__f.length === 1, null, { timeout: 15000 });
  ok(await p.evaluate(() => !!rel && relVista === 'curso'), 'sem km finais, gerar em Word devia deixar o relatório em curso');
  await p.evaluate(() => { fecharAvisoCentral(); relAbrirFecho(); }); await p.fill('#relKmFim', '120040'); await p.locator('#relCorpo button', { hasText: 'Gerar em Word' }).click(); await p.waitForFunction(() => window.__f.length === 2, null, { timeout: 15000 });
  ok(await p.evaluate(() => !rel && relArq.some(r => r.estado === 'aberto' && r.kmFim === '120040') && relVista === 'ver'), 'com km finais, gerar em Word devia deixar o relatório na lista, por terminar');
  await p.evaluate(() => fecharAvisoCentral()); await p.screenshot({ path: path.join(SAIDA, 'relatorio_word_botoes.png') });
  await b.close();
  console.log(falhas.length ? 'FALHAS:\n - ' + falhas.join('\n - ') : 'WORD: sem erros'); process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
