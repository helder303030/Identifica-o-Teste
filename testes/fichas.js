const { chromium, devices } = require('playwright'); const fs = require('fs');
const NOVO = process.argv[2] === 'novo';
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['Pixel 5'], viewport:{width:393,height:820}, serviceWorkers:'block', acceptDownloads: true }); const p = await ctx.newPage();
 const erros=[]; p.on('pageerror', e => erros.push('PAGE: ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/TUNNEL/.test(m.text())) erros.push('console: ' + m.text().slice(0,160)); });
 await require('./sessao.js')(p);
 await p.addInitScript((novo) => { localStorage.setItem('sip_aviso_uso_ok','1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.3' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); localStorage.setItem('sip_dp_ini_adiar', String(Date.now())); if (novo) localStorage.setItem('sip_aspeto','novo'); }, NOVO);
 await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
 const ids = await p.evaluate(async () => { await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m=>m.classList.remove('open')); fecharAvisoCentral();
  window.dorme = ms => new Promise(r => setTimeout(r, ms));
  const hoje = obterDataHojeISO(), L = { ocoDist: 'Lisboa', ocoConc: 'Lisboa', ocoFreg: 'Arroios', ocoRua: 'Rua Inventada', ocoPorta: 'N.º 10', ocoCP: '1000-001', localOcorrencia: 'Rua Inventada, N.º 10, Lisboa', dataOcorrencia: hoje, horaOcorrencia: '21:30', dataISO: hoje, dataPT: formatarDataPT(hoje), horaPT: '22:00' };
  const P = (o) => ({ tipoRegisto: 'civil', tipoInterveniente: 'pessoa', contactos: ['910000000'], tipoDoc: 'Cartão de Cidadão', origemNat: 'PT', ...L, ...o });
  const t = Date.now();
  registos.unshift(P({ id: t-10, nome: 'ANA EXEMPLO TESTE', qualidade: 'Vítima', sexo: 'Feminino', dataNasc: '1990-03-10', idade: '36 anos', numDoc: '11111111', tituloOcorrencia: 'Violência Doméstica', grupoOcorrenciaId: 'gvd', nuipc: '123/26.0PSLSB', principalOco: true, moradaRua: 'Rua da Vítima 1' }));
  registos.unshift(P({ id: t-9, nome: 'RUI INVENTADO TESTE', qualidade: 'Suspeito', sexo: 'Masculino', dataNasc: '1987-05-02', idade: '39 anos', numDoc: '22222222', tituloOcorrencia: 'Violência Doméstica', grupoOcorrenciaId: 'gvd', nuipc: '123/26.0PSLSB' }));
  registos.unshift(P({ id: t-8, nome: 'TOMÁS EXEMPLO TESTE', qualidade: 'Vítima', sexo: 'Masculino', dataNasc: '2016-01-20', idade: '10 anos', numDoc: '33333333', tituloOcorrencia: 'Violência Doméstica', grupoOcorrenciaId: 'gvd', nuipc: '123/26.0PSLSB' }));
  registos.unshift(P({ id: t-7, nome: 'CARLOS FICTÍCIO', qualidade: 'Vítima', sexo: 'Masculino', dataNasc: '1980-02-02', numDoc: '44444444', profissao: 'Serralheiro', tituloOcorrencia: 'Acidente de Trabalho', grupoOcorrenciaId: 'gact', nuipc: '456/26.0PSLSB', principalOco: true, moradaRua: 'Rua do Sinistrado 5', moradaCP: '2825-889' }));
  registos.unshift({ ...L, id: t-6, tipoRegisto: 'civil', tipoInterveniente: 'entidade', nome: 'EMPRESA FICTÍCIA LDA', nif: '500000000', cae: '25110', qualidade: 'Interveniente Envolvido', moradaRua: 'Av. da Empresa 9', moradaCP: '2650-294', contactos: ['210000000'], tituloOcorrencia: 'Acidente de Trabalho', grupoOcorrenciaId: 'gact', nuipc: '456/26.0PSLSB' });
  registos.unshift({ ...L, id: t-5, tipoRegisto: 'profissional', nome: 'ELEMENTO INEM', categoria: 'INEM', hospital: 'Hospital Inventado', tituloOcorrencia: 'Acidente de Trabalho', grupoOcorrenciaId: 'gact' });
  registos.unshift(P({ id: t-4, nome: 'MIGUEL MENOR TESTE', qualidade: 'Suspeito', sexo: 'Masculino', dataNasc: '2012-02-01', numDoc: '55555555', tituloOcorrencia: 'Furto', grupoOcorrenciaId: 'glte', npp: '789/2026', principalOco: true }));
  persistirRegistos();
  return { ana: t-10, tomas: t-8, carlos: t-7, miguel: t-4 };
 });
 const salvarPags = async (nome, expr, pags) => { const urls = await p.evaluate(expr); if (!Array.isArray(urls)) { console.log(nome, urls); return; } urls.forEach((u, i) => { if (!pags || pags.includes(i + 1)) fs.writeFileSync(`${__dirname}/saida/fichas_${nome}_p${i + 1}.jpg`, Buffer.from(u.split(',')[1], 'base64')); }); console.log('  páginas', nome, urls.length); };
 // ===== RVD pelo registo =====
 const rvd = await p.evaluate(async (ids) => {
  abrirRvd({ tipo: 'registo', id: ids.ana }); await dorme(600);
  const auto = { den: rvdA.den && rvdA.den.nome, denSexo: rvdA.den.sexo, denIdade: rvdA.den.idade, denDoc: rvdA.den.doc, vit: rvdA.vit.nome, vitIdade: rvdA.vit.idade, vitSexo: rvdA.vit.sexo, nuipc: rvdA.nuipc, tip: rvdA.tip, data: rvdA.data, av: JSON.stringify(rvdA.av), sup: JSON.stringify(rvdA.sup) };
  const faltasIniciais = faltasRvd(rvdA).map(f => f.txt);
  // completar como um utilizador
  Object.assign(rvdA.av, { comando: 'COMETLIS', destacamento: '1.ª Divisão', posto: 'Esquadra Inventada', matricula: 'M/000001', contacto: '210000001' });
  Object.assign(rvdA.sup, { matricula: 'M/000002', categoria: 'Chefe' });
  rvdA.vit.rel = rvdA.vit.rel || 'Casadao'; rvdA.vit.sexo = 'Feminino'; rvdA.den.sexo = 'Masculino'; if (!rvdA.tip) rvdA.tip = tipologiaSugeridaRvd(rvdA);
  rvdA.local = 'posto'; rvdA.contexto = 'auto'; rvdA.fontes.vitima = true; rvdA.fontes.testemunha = true; rvdA.fontes.testemunhaEsp = 'Vizinha';
  const SIM = ['A1', 'A3', 'A5', 'B1', 'B2', 'B3', 'C1.1', 'C1.3'];
  fatoresRvd(rvdA).forEach(fa => { rvdA.r[fa.id] = SIM.includes(fa.id) ? 'S' : fa.id === 'A2' ? 'NA' : fa.id === 'B6' ? 'SI' : 'N';
    if (rvdA.r[fa.id] === 'S') { if (fa.esp) rvdA.esp[fa.id] = fa.esp.tipo === 'um' ? fa.esp.ops[0][0] : [fa.esp.ops[0][0]]; if (fa.txt) rvdA.txt[fa.txt.k] = 'Texto inventado'; } });
  RVD_D.v.concat(RVD_D.d).forEach(([k]) => { rvdA.d[k] = k === 'd2' || k === 'v3' ? 'S' : 'N'; });
  rvdA.dTexto = 'Informação adicional inventada.';
  const c = calcularRvd(rvdA); rvdA.nivelAval = c.nivel; rvdA.dias = String(RVD_DIAS[c.nivel]); rvdA.f = [RVD_F_LISTA[0], RVD_F_LISTA[5]];
  const faltasFinais = faltasRvd(rvdA).map(f => f.txt);
  gravarRvd(); await dorme(500); const av = document.getElementById('avisoCentral').innerText.replace(/\s+/g, ' ').slice(0, 200); fecharAvisoCentral();
  // 2.ª vítima (criança): Secção A deve vir igual
  abrirRvd({ tipo: 'registo', id: ids.tomas }); await dorme(600);
  const v2 = { den: rvdA.den.nome, denSexo: rvdA.den.sexo, tip: rvdA.tip, rel: rvdA.vit.rel, A1: rvdA.r.A1, A3: rvdA.r.A3, B1: rvdA.r.B1, av: rvdA.av.matricula, sup: rvdA.sup.matricula, faltas: faltasRvd(rvdA).map(f => f.txt) };
  rvdA.vit.sexo = 'Masculino'; rvdA.vit.rel = 'Filhao'; v2.tipSugerida = tipologiaSugeridaRvd(rvdA);
  fecharRvd();
  const r = registos.find(x => x.id === ids.ana);
  return { auto, faltasIniciais, cotacao: [c.pontos, c.nasi, c.nivel, c.motivo], faltasFinais, avisoGravar: av, gravada: !!r.rvdR, nivelCot: r.rvdR && r.rvdR.nivelCot, segundaVitima: v2 };
 }, ids);
 console.log('\n=== RVD pelo registo ===\n', JSON.stringify(rvd, null, 1));
 await salvarPags('rvd_reg', `(async () => paginasDeGravacao(await gerarFichaOficial('rvd', ${ids.ana}, criarGravadorPdf())))()`, [1, 3, 4, 6, 8, 9]);
 // ===== RVD pelo separador Fichas (em branco) =====
 const rvdS = await p.evaluate(async () => { abrirAba('fichas'); await dorme(300); abrirRvd({ tipo: 'solta' }); await dorme(500);
  const auto = { av: JSON.stringify(rvdA.av), sup: JSON.stringify(rvdA.sup), den: rvdA.den.nome || '', faltas: faltasRvd(rvdA).length };
  rvdA.vit = { nome: 'VÍTIMA SÓ FICHA', sexo: 'Feminino', idade: '70', rel: 'Filhao', doc: 'CC', numDoc: '66666666' }; rvdA.tip = tipologiaSugeridaRvd(rvdA);
  const n0 = (fichasSoltas || []).length; gravarRvd(); await dorme(400); const av = document.getElementById('avisoCentral').innerText.replace(/\s+/g, ' ').slice(0, 220); fecharAvisoCentral();
  await carregarFichasSoltas(); const it = fichasSoltas[fichasSoltas.length - 1];
  return { auto, tipologiaSugerida: it && it.dados.tip, guardouEmFichas: fichasSoltas.length - n0, avisoGravar: av }; });
 console.log('\n=== RVD pelo separador Fichas (em branco) ===\n', JSON.stringify(rvdS, null, 1));
 // ===== ACT pelo registo =====
 const act = await p.evaluate(async (ids) => { const au = autoAct({ tipo: 'registo', id: ids.carlos });
  const preenchidos = ACT_CAMPOS.filter(c => au[c.k]).map(c => c.k); const faltam = faltasAct(au).map(nomeCampoAct);
  abrirAct({ tipo: 'registo', id: ids.carlos }); await dorme(500); const avAbrir = document.getElementById('avisoCentral').classList.contains('open') ? document.getElementById('avisoCentral').innerText.replace(/\s+/g, ' ').slice(0, 200) : '(abriu direto)';
  fecharAvisoCentral(); if (!document.getElementById('modalAct').classList.contains('open')) abrirModalAct({ tipo: 'registo', id: ids.carlos }); await dorme(400);
  const a = lerAct(); const lidos = ACT_CAMPOS.filter(c => a[c.k]).length;
  // completar
  const comp = { centro: a.centro || 'Lisboa', centroMorada: a.centroMorada || 'Rua da ACT 1', centroCP: a.centroCP || '1000-000 Lisboa', gravidade: 'Grave', localTipo: a.localTipo || ACT_LOCAIS[0], participante: a.participante || ACT_PARTICIPANTES[0], participanteEsp: 'x', empSede: a.empSede || 'Av. da Empresa 9', empContacto: 'GERENTE INVENTADO', empCP: a.empCP || '2650-294 Amadora', empLocalidade: a.empLocalidade || 'Amadora', empConcelho: a.empConcelho || 'Amadora', empTel: a.empTel || '210000000', ltLocal: 'Obra inventada', ltCP: '1000-001 Lisboa', ltLocalidade: 'Lisboa', ltConcelho: 'Lisboa', sinMorada: a.sinMorada || 'Rua 5', sinCP: a.sinCP || '2825-889 Trafaria', sinLocalidade: a.sinLocalidade || 'Trafaria', sinNac: a.sinNac || 'Portuguesa', sinProf: a.sinProf || 'Serralheiro', sinSituacao: a.sinSituacao || ACT_SITUACOES[0], horario: ACT_HORARIOS[0], horDas: '08:00', horAs: '17:00', hospital: a.hospital || 'Hospital Inventado', hospPeriodo: a.hospPeriodo || '3 dias', descricao: 'Descrição inventada do acidente.', lesao: 'Lesão inventada na mão.' };
  const final = { ...a, ...comp, atualizado: new Date().toISOString() }; const r = registos.find(x => x.id === ids.carlos); r.act = final; persistirRegistos(); fecharAct();
  return { autoPreenchidos: preenchidos.length + ' de ' + ACT_CAMPOS.length, faltavamAoAbrir: faltam, avisoAoAbrir: avAbrir, lidosNoFormulario: lidos, faltasNoFim: faltasAct(final).map(nomeCampoAct) };
 }, ids);
 console.log('\n=== ACT pelo registo ===\n', JSON.stringify(act, null, 1));
 await salvarPags('act_reg', `(async () => paginasDeGravacao(await gerarFichaOficial('act', ${ids.carlos}, criarGravadorPdf())))()`);
 // ===== ACT pelo separador Fichas (em branco) =====
 const actS = await p.evaluate(async () => { abrirModalAct({ tipo: 'solta' }); await dorme(400); const el = document.querySelector('#actCorpo [data-k="sinNome"] input, #actCorpo input[data-k="sinNome"]'); if (el) { el.value = 'SINISTRADO SÓ FICHA'; el.dispatchEvent(new Event('input', { bubbles: true })); }
  await carregarFichasSoltas(); const n0 = fichasSoltas.length; gravarAct(); await dorme(500); const av = document.getElementById('avisoCentral').innerText.replace(/\s+/g, ' ').slice(0, 260); fecharAvisoCentral(); await carregarFichasSoltas();
  return { campoNomeEncontrado: !!el, guardouEmFichas: fichasSoltas.length - n0, avisoGravar: av }; });
 console.log('\n=== ACT pelo separador Fichas (em branco) ===\n', JSON.stringify(actS, null, 1));
 // ===== LTE pelo registo e pelo separador Fichas =====
 const lte = await p.evaluate(async (ids) => { const out = {};
  out.perguntas = cfgForm('lte').perguntas.length;
  abrirFormDoRegisto(ids.miguel, 'lte'); await dorme(600); const ab = [...document.querySelectorAll('.modal-bg.open')].map(m => m.id); out.abriu = ab;
  const box = document.getElementById('fichaFormPerg'); const inputs = box ? box.querySelectorAll('input, select, textarea') : []; out.campos = inputs.length;
  // responder: rádios -> primeira opção de cada grupo; texto -> inventado
  const grupos = new Set(); inputs.forEach(i => { if (i.type === 'radio') { if (!grupos.has(i.name)) { grupos.add(i.name); i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })); } } else if (i.type === 'checkbox') { } else if (i.tagName === 'SELECT') { if (i.options.length > 1) i.selectedIndex = 1; i.dispatchEvent(new Event('change', { bubbles: true })); } else { i.value = 'Resposta inventada'; i.dispatchEvent(new Event('input', { bubbles: true })); } });
  gravarFichaForm(); await dorme(600); out.avisoGravar = document.getElementById('avisoCentral').classList.contains('open') ? document.getElementById('avisoCentral').innerText.replace(/\s+/g, ' ').slice(0, 220) : '';
  fecharAvisoCentral(); const r = registos.find(x => x.id === ids.miguel); out.gravada = Array.isArray(r.lte) ? r.lte.length + ' respostas' : 'não';
  // separador Fichas: nova LTE em branco, menor com 13 anos
  abrirFichaForm('lte'); await dorme(400); document.getElementById('fichaFormNome').value = 'MENOR SÓ FICHA'; document.getElementById('fichaFormNasc').value = '2013-04-04'; atualizarNotaFichaForm(); out.notaIdade = document.getElementById('fichaFormNota').textContent;
  const b2 = document.getElementById('fichaFormPerg'); const g2 = new Set(); b2.querySelectorAll('input, select, textarea').forEach(i => { if (i.type === 'radio') { if (!g2.has(i.name)) { g2.add(i.name); i.checked = true; } } else if (i.type !== 'checkbox' && i.tagName !== 'SELECT') i.value = 'Resposta inventada'; });
  const n0 = registos.length; gravarFichaForm(); await dorme(600); out.avisoSoFicha = document.getElementById('avisoCentral').innerText.replace(/\s+/g, ' ').slice(0, 220); fecharAvisoCentral(); out.criouRegisto = registos.length - n0;
  // idade fora (17 anos)
  abrirFichaForm('lte'); await dorme(300); document.getElementById('fichaFormNome').value = 'MAIOR DE 16'; document.getElementById('fichaFormNasc').value = '2009-01-01'; atualizarNotaFichaForm(); out.nota17 = document.getElementById('fichaFormNota').textContent; gravarFichaForm(); await dorme(400); out.aviso17 = document.getElementById('avisoCentral').innerText.replace(/\s+/g, ' ').slice(0, 160); fecharAvisoCentral(); fecharFichaForm();
  return out; }, ids);
 console.log('\n=== LTE ===\n', JSON.stringify(lte, null, 1));
 await p.evaluate((id) => verFicha(id, 'lte'), ids.miguel); await p.waitForTimeout(800); await p.screenshot({ path: __dirname + '/saida/fichas_lte_ver.png', fullPage: false });
 const dl = p.waitForEvent('download', { timeout: 8000 }).catch(() => null); await p.evaluate((id) => pdfFicha(id, 'lte', 'download'), ids.miguel); const d = await dl; if (d) { await d.saveAs(__dirname + '/saida/fichas_lte.pdf'); console.log('  LTE pdf ok'); } else console.log('  LTE pdf: sem download');
 // ===== Separador Fichas: contagens e estados =====
 const lista = await p.evaluate(async () => { const o = {}; for (const t of ['rvd', 'act', 'lte']) { const it = await itensFichaTipo(t); o[t] = it.map(x => `${x.nome} [${(x.pill || []).join('/')}]`); } return o; });
 console.log('\n=== Separador Fichas ===\n', JSON.stringify(lista, null, 1));
 console.log('\nERROS:', erros.length ? erros : 'nenhum'); await b.close(); })();
