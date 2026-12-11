// Lista telefónica do COMETLIS: leitura do Excel no Painel (ficheiro inventado), comparação com a lista
// anterior, gravação (Firebase simulado) e pesquisa nos Contactos úteis, nos dois aspetos.
// Tem de acabar em «LISTA TEL: sem erros». Uso: node testes/listatel.js
const { chromium, devices } = require('playwright');
const zlib = require('zlib'), fs = require('fs'), path = require('path');
const sessao = require('./sessao.js');

// ---- Excel inventado (.xlsx = ZIP com XML) ----
function crc32(b) { let c, t = crc32.t || (crc32.t = Array.from({ length: 256 }, (_, n) => { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; })); c = ~0; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (~c) >>> 0; }
function zip(ficheiros) {
  const partes = [], central = []; let off = 0;
  for (const [nome, txt] of Object.entries(ficheiros)) {
    const dados = Buffer.from(txt), comp = zlib.deflateRawSync(dados), n = Buffer.from(nome), crc = crc32(dados);
    const loc = Buffer.alloc(30); loc.writeUInt32LE(0x04034b50, 0); loc.writeUInt16LE(20, 4); loc.writeUInt16LE(8, 8); loc.writeUInt32LE(crc, 14); loc.writeUInt32LE(comp.length, 18); loc.writeUInt32LE(dados.length, 22); loc.writeUInt16LE(n.length, 26);
    const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(8, 10); cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(dados.length, 24); cen.writeUInt16LE(n.length, 28); cen.writeUInt32LE(off, 42);
    partes.push(loc, n, comp); central.push(cen, n); off += 30 + n.length + comp.length;
  }
  const c = Buffer.concat(central), fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(central.length / 2, 8); fim.writeUInt16LE(central.length / 2, 10); fim.writeUInt32LE(c.length, 12); fim.writeUInt32LE(off, 16);
  return Buffer.concat([...partes, c, fim]);
}
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
function folha(linhas) {
  return '<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + linhas.map((l, i) => l ? `<row r="${i + 1}">` + l.map((v, j) => v == null ? '' : typeof v === 'number'
    ? `<c r="${'ABCDE'[j]}${i + 1}"><v>${v}</v></c>` : `<c r="${'ABCDE'[j]}${i + 1}" t="inlineStr"><is><t>${esc(v)}</t></is></c>`).join('') + '</row>' : '').join('') + '</sheetData></worksheet>';
}
function xlsx(folhas) {
  const f = {
    '[Content_Types].xml': '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
    'xl/workbook.xml': '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + folhas.map((x, i) => `<sheet name="${esc(x[0])}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + folhas.map((x, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`).join('') + '</Relationships>'
  };
  folhas.forEach((x, i) => { f[`xl/worksheets/sheet${i + 1}.xml`] = folha(x[1]); });
  return zip(f);
}
const CAB = [null, 'Área/Posto trabalho', 'Extensão', 'Numero Externo', 'Numero identificação externo'];
const div1 = (extra) => [['Lista inventada'], null, null, ['Divisão Exemplo A - Rua Inventada, 1 1000-000 Lisboa'], CAB,
  ['Sede Divisão', 'Geral', 300000, 210000000, 210000000], [null, 'Comandante', 300001, 210000001, 210000000], [null, 'Oficial de Serviço', 300006, 0, 0],
  [null, null, 300007, null, null], [null, 'Sem número', null, null, null],
  ['99ª Esqª Exemplo - Rua Falsa, 2 1000-001 Lisboa'], ['99ª Esquadra', 'Geral / Graduado Serviço', 300060, 210000060, 210000060], [null, 'Piquete', 300061, 210000061, 210000060],
  ...(extra || []), ['POSTOS POLICIAIS'], [null, 'Hosp. Inventado', null, 960000000, null]];
const div2 = [['Lista inventada'], null, ['Divisão Exemplo B - Avenida Imaginária 2000-000 Sintra'], CAB, ['Sede Divisão', 'Geral', 310000, 220000000, 220000000],
  ['EIC - Rua Tal'], ['EIC', 'Secretaria', 310050, 220000050, 220000050]];
const FICH1 = xlsx([['Div A', div1()], ['Div B', div2], ['Notas', [['Sem tabela']]]]);
const FICH2 = xlsx([['Div A', div1([[null, 'Piquete Noturno', 300062, 210000062, 210000060]]).map(l => l && l[2] === 300001 ? [null, 'Comandante', 300001, 210000099, 210000000] : l)], ['Div B', div2.slice(0, 5)]]);
const SAIDA = path.join(sessao.SAIDA, 'listatel'); fs.mkdirSync(SAIDA, { recursive: true });
const F1 = path.join(SAIDA, 'lista1.xlsx'), F2 = path.join(SAIDA, 'lista2.xlsx');
fs.writeFileSync(F1, FICH1); fs.writeFileSync(F2, FICH2);

(async () => {
  const b = await chromium.launch(); const falhas = [];
  const ok = (c, m) => { if (!c) falhas.push(m); };
  for (const novo of [false, true]) {
    const tag = novo ? 'NOVO' : 'CLASSICO';
    const p = await (await b.newContext({ ...devices['Pixel 5'], viewport: { width: 393, height: 820 }, serviceWorkers: 'block' })).newPage();
    p.on('pageerror', e => falhas.push(tag + ' pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') falhas.push(tag + ' console: ' + m.text().slice(0, 150)); });
    await sessao(p);
    await p.addInitScript((novo) => { localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); if (novo) localStorage.setItem('sip_aspeto', 'novo'); }, novo);
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
    await p.evaluate(async () => {
      await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); fecharAvisoCentral();
      // Firebase simulado (só o que a lista telefónica usa)
      window.__docs = {};
      const doc = k => ({ k, get: async () => ({ exists: k in __docs, data: () => JSON.parse(JSON.stringify(__docs[k])) }) });
      fbDb = { doc, batch: () => { const ops = []; return { set: (d, v) => ops.push(() => { __docs[d.k] = JSON.parse(JSON.stringify(v)); }), update: (d, v) => ops.push(() => { __docs[d.k] = { ...(__docs[d.k] || {}), ...v }; }), delete: d => ops.push(() => { delete __docs[d.k]; }), commit: async () => ops.forEach(f => f()) }; } };
      acessoAtual = { ...(acessoAtual || {}), admin: true, nome: 'Admin Teste' };
    });
    // Contactos úteis sem lista: aviso (COMETLIS abre por defeito)
    await p.evaluate(() => { abrirAba('ferramentas'); });
    ok(await p.evaluate(() => document.querySelector('.ct-aba.ativo').dataset.ct === 'psp' && getComputedStyle(document.getElementById('ctPainel_psp')).display !== 'none' && getComputedStyle(document.getElementById('ctPainel_cpcj')).display === 'none'), tag + ': COMETLIS não abre por defeito');
    ok(/ainda não está neste telemóvel/.test(await p.textContent('#ctPspRes')), tag + ': falta o aviso sem lista');
    // Painel: carregar o primeiro Excel
    await p.evaluate(() => { document.getElementById('modalAdmin').classList.add('open'); mudarAbaAdmin('listatel'); });
    await p.waitForSelector('#ltFicheiro', { state: 'attached' });
    await p.setInputFiles('#ltFicheiro', F1); await p.waitForTimeout(500);
    const prev1 = await p.textContent('#ltPrevia');
    ok(/9 contactos em 2 divisões/.test(prev1), tag + ': leitura do 1.º Excel: ' + prev1.slice(0, 200));
    ok(/Notas/.test(prev1), tag + ': folha sem tabela não assinalada');
    await p.screenshot({ path: path.join(SAIDA, tag.toLowerCase() + '-admin1.png') });
    await p.click('text=Guardar e enviar a todos'); await p.waitForTimeout(500);
    const d1 = await p.evaluate(() => ({ v: __docs['config/geral'] && __docs['config/geral'].listaTelV, a: __docs['listaTelefonica/atual'], loc: listaTelLocal() }));
    ok(d1.v && d1.a && d1.a.v === d1.v && d1.a.total === 9 && d1.loc && d1.loc.total === 9, tag + ': gravação da 1.ª lista');
    const sede = d1.a.divs[0].g[0].c;
    ok(sede.length === 4 && !sede[2].n && sede[3].p === 'Oficial de Serviço' && sede[3].e === '300007', tag + ': secção, número 0 e posto repetido: ' + JSON.stringify(sede));
    // Segundo Excel: comparação
    await p.setInputFiles('#ltFicheiro', F2); await p.waitForTimeout(500);
    const prev2 = await p.textContent('#ltPrevia');
    ok(/1\s*novos/.test(prev2) && /1\s*alterados/.test(prev2) && /1\s*retirados/.test(prev2), tag + ': comparação: ' + prev2.replace(/\s+/g, ' ').slice(0, 300));
    await p.screenshot({ path: path.join(SAIDA, tag.toLowerCase() + '-admin2.png') });
    await p.click('text=Guardar e enviar a todos'); await p.waitForTimeout(500);
    ok(await p.evaluate(() => __docs['listaTelefonica/anterior'] && __docs['listaTelefonica/anterior'].total === 9 && __docs['listaTelefonica/atual'].total === 9), tag + ': anterior guardada');
    await p.evaluate(() => { window.confirm = () => true; adminReporListaTelAnterior(); }); await p.waitForTimeout(500);
    ok(await p.evaluate(() => __docs['listaTelefonica/atual'].divs[0].g[0].c[1].n === '210000001'), tag + ': voltar à lista anterior');
    // Telemóvel de um utilizador: sincronizar pela versão
    await p.evaluate(async () => { localStorage.removeItem('sip_lista_tel'); listaTelCache = null; listaTelIndice = null; await listaTelSincronizar(__docs['config/geral'].listaTelV); document.getElementById('modalAdmin').classList.remove('open'); });
    ok(await p.evaluate(() => listaTelTodos().length === 9), tag + ': sincronização');
    await p.evaluate(() => { abrirAba('ferramentas'); abaContactos('psp'); });
    await p.fill('#ctPspProcura', 'piquete 99'); await p.waitForTimeout(200);
    const r1 = await p.textContent('#ctPspRes');
    ok(/1 resultado/.test(r1) && /300061/.test(r1), tag + ': pesquisa «piquete 99»: ' + r1.slice(0, 200));
    await p.fill('#ctPspProcura', '310050'); await p.waitForTimeout(200);
    ok(/Secretaria/.test(await p.textContent('#ctPspRes')), tag + ': pesquisa por extensão');
    await p.screenshot({ path: path.join(SAIDA, tag.toLowerCase() + '-pesquisa.png') });
    await p.fill('#ctPspProcura', ''); await p.selectOption('#ctPspDivisao', '0'); await p.waitForTimeout(200);
    await p.evaluate(() => document.querySelectorAll('#ctPspRes details').forEach(d => d.open = true));
    ok(/99ª Esqª Exemplo/.test(await p.textContent('#ctPspRes')), tag + ': ver por divisão');
    await p.screenshot({ path: path.join(SAIDA, tag.toLowerCase() + '-divisao.png'), fullPage: false });
    // Excel que falha: mensagem com o que fazer, sem mexer na lista
    await p.evaluate(() => { document.getElementById('modalAdmin').classList.add('open'); mudarAbaAdmin('listatel'); });
    await p.waitForSelector('#ltFicheiro', { state: 'attached' });
    await p.setInputFiles('#ltFicheiro', { name: 'estragado.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from('isto nao e um excel') }); await p.waitForTimeout(400);
    ok(/Não foi possível usar este ficheiro/.test(await p.textContent('#ltPrevia')) && /O que fazer/.test(await p.textContent('#ltPrevia')), tag + ': mensagem de ficheiro estragado');
    await p.setInputFiles('#ltFicheiro', { name: 'outro.xlsx', mimeType: 'application/octet-stream', buffer: xlsx([['Folha', [['sem', 'tabela']]]]) }); await p.waitForTimeout(400);
    ok(/Não foram encontrados contactos/.test(await p.textContent('#ltPrevia')) && /anexe o ficheiro Excel/.test(await p.textContent('#ltPrevia')), tag + ': mensagem de formato mudado');
    await p.setInputFiles('#ltFicheiro', { name: 'pequeno.xlsx', mimeType: 'application/octet-stream', buffer: xlsx([['Div A', div2]]) }); await p.waitForTimeout(400);
    ok(/Usar mesmo assim/.test(await p.textContent('#ltPrevia')), tag + ': aviso de lista muito mais pequena');
    await p.screenshot({ path: path.join(SAIDA, tag.toLowerCase() + '-falha.png') });
    ok(await p.evaluate(() => __docs['listaTelefonica/atual'].total === 9), tag + ': a lista atual não mudou com ficheiros maus');
    await p.evaluate(() => document.getElementById('modalAdmin').classList.remove('open'));
    // Retirar a lista (com e sem apagar a anterior)
    await p.evaluate(() => { window.firebase = { firestore: { FieldValue: { delete: () => null } } }; window.confirm = () => true; abrirAba('ferramentas'); document.getElementById('modalAdmin').classList.add('open'); mudarAbaAdmin('listatel'); });
    await p.waitForSelector('text=Retirar e apagar também a anterior'); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(SAIDA, tag.toLowerCase() + '-retirar.png') });
    await p.evaluate(() => adminApagarListaTel(false)); await p.waitForTimeout(400);
    ok(await p.evaluate(() => !__docs['listaTelefonica/atual'] && !!__docs['listaTelefonica/anterior'] && !listaTelLocal()), tag + ': retirar mantém a anterior');
    await p.waitForSelector('text=Retirar e apagar também a anterior');
    await p.evaluate(() => adminApagarListaTel(true)); await p.waitForTimeout(400);
    ok(await p.evaluate(() => !__docs['listaTelefonica/atual'] && !__docs['listaTelefonica/anterior']), tag + ': apagar tudo apaga também a anterior');
    await p.evaluate(() => document.getElementById('modalAdmin').classList.remove('open'));
    // Lista retirada pelo administrador
    await p.evaluate(async () => { await listaTelSincronizar(undefined); });
    ok(await p.evaluate(() => !listaTelLocal() && !localStorage.getItem('sip_lista_tel')), tag + ': lista retirada');
    await p.context().close();
  }
  await b.close();
  console.log(falhas.length ? 'FALHAS:\n' + falhas.join('\n') : 'LISTA TEL: sem erros');
})();
