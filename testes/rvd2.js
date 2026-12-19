// Ficha RVD-2L (reavaliação): continuação a partir da RVD-1L, nº da reavaliação, bloqueio do S a partir da 2.ª,
// prazos da 1.ª (3/7/30/60) e da 2.ª (6/14/60/120), prazo contado da data da ficha, avisos no Início,
// «Não sou eu a reavaliar», fichas à parte, lista das Fichas, Histórico, aviso de «Recebido» e PDF no modelo oficial.
// Dados inventados. Tem de acabar em «RVD-2L: sem erros». Os prints do PDF ficam em testes/saida/.
const { chromium, devices } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 5'], viewport: { width: 393, height: 820 }, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', e => erros.push('PAGE: ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/TUNNEL/.test(m.text())) erros.push('console: ' + m.text().slice(0, 160)); });
  await require('./sessao.js')(p);
  await p.addInitScript(() => { localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); localStorage.setItem('sip_dp_ini_adiar', String(Date.now())); });
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
  const res = await p.evaluate(async () => {
    const F = []; const ok = (c, m) => { if (!c) F.push(m); };
    await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); fecharAvisoCentral();
    const dorme = ms => new Promise(r => setTimeout(r, ms));
    const R = window.RVD2; ok(R, 'RVD2 não carregou');
    const hoje = obterDataHojeISO(), dia = n => R.somarDias(hoje, n);
    // ---------- regras puras ----------
    ok(JSON.stringify(R.DIAS2[1]) === JSON.stringify({ Extremo: 3, Elevado: 7, 'Médio': 30, Baixo: 60 }), 'prazos da 1.ª reavaliação');
    ok(JSON.stringify(R.DIAS2[2]) === JSON.stringify({ Extremo: 6, Elevado: 14, 'Médio': 60, Baixo: 120 }), 'prazos da 2.ª reavaliação');
    ok(R.MARCADOS.join() === 'A1,A2,A5,A6,B1,B2,B4,B5,B6,C1.5,C2.3,C2.4,C3.4', 'fatores marcados');
    ['Extremo', 'Elevado', 'Médio', 'Baixo'].forEach(n => {
      ok(R.diasMax2({ reavN: 1 }, n) === R.DIAS2[1][n], 'máx. 1.ª ' + n);
      ok(R.diasMax2({ reavN: 2 }, n) === R.DIAS2[2][n], 'máx. 2.ª ' + n);
      ok(R.diasMax2({ reavN: 5 }, n) === R.DIAS2[2][n], 'máx. 5.ª ' + n);
    });
    ok(R.somarDias('2026-12-28', 7) === '2027-01-04', 'somar dias (mudança de ano)');
    ok(R.somarDias('2028-02-27', 3) === '2028-03-01', 'somar dias (ano bissexto)');
    // prazo conta da data da ficha, não de hoje (ficha recebida dias depois)
    { const q = R.prazoDe({ data: dia(-5), dias: '7', nivelAval: 'Elevado' }, 'rvd1'); ok(q.ate === dia(2) && q.faltam === 2, 'prazo a contar da data da ficha (5 dias depois)'); }
    { const q = R.prazoDe({ data: hoje, dias: '3', nivelAval: 'Extremo' }, 'rvd1'); ok(q.faltam === 3, 'prazo no próprio dia'); }
    { const q = R.prazoDe({ data: dia(-40), dias: '30', nivelAval: 'Médio' }, 'rvd1'); ok(q.faltam === -10, 'prazo ultrapassado'); }
    { const q = R.prazoDe({ data: dia(-1), dias: '', nivelAval: 'Elevado', reavN: 2 }, 'rvd2'); ok(q.dias === 14, 'sem dias escritos usa o máximo (2.ª)'); }
    // ---------- pessoas inventadas ----------
    const L = { dataISO: hoje, dataPT: formatarDataPT(hoje), horaPT: '22:00', localOcorrencia: 'Rua Inventada, Lisboa' };
    const P = o => ({ tipoRegisto: 'civil', tipoInterveniente: 'pessoa', tipoDoc: 'Cartão de Cidadão', tituloOcorrencia: 'Violência Doméstica', grupoOcorrenciaId: 'g2l', nuipc: '999/26.0XXXXX', ...L, ...o });
    const t = Date.now();
    registos.unshift(P({ id: t - 10, nome: 'ANA EXEMPLO DOIS', qualidade: 'Vítima', sexo: 'Feminino', dataNasc: '1990-03-10', numDoc: '11112222', principalOco: true }));
    registos.unshift(P({ id: t - 9, nome: 'RUI INVENTADO DOIS', qualidade: 'Suspeito', sexo: 'Masculino', dataNasc: '1987-05-02', numDoc: '22223333' }));
    persistirRegistos();
    const ana = t - 10, r = () => registos.find(x => x.id === ana);
    // ---------- RVD-1L feita há 4 dias ----------
    abrirRvd({ tipo: 'registo', id: ana }); await dorme(500);
    Object.assign(rvdA.av, { comando: 'COMANDO INVENTADO', destacamento: '1.ª Divisão', posto: 'Esquadra Inventada', matricula: 'M/000001', contacto: '210000001' });
    Object.assign(rvdA.sup, { matricula: 'M/000002', categoria: 'Chefe' });
    rvdA.vit.rel = 'Casadao'; rvdA.vit.sexo = 'Feminino'; rvdA.den.sexo = 'Masculino'; rvdA.tip = 'C1'; rvdA.data = dia(-4);
    rvdA.local = 'posto'; rvdA.contexto = 'auto'; rvdA.fontes.vitima = true;
    const SIM = ['A1', 'A3', 'A5', 'B1', 'B2', 'C1.1', 'C1.3', 'C1.5'];
    const responder = (a, sim, extra) => fatoresRvd(a).forEach(fa => {
      a.r[fa.id] = sim.includes(fa.id) ? 'S' : (extra && extra[fa.id]) || 'N';
      if (a.r[fa.id] === 'S') { if (fa.esp) a.esp[fa.id] = fa.esp.tipo === 'um' ? fa.esp.ops[0][0] : [fa.esp.ops[0][0]]; if (fa.txt) a.txt[fa.txt.k] = 'Texto inventado'; }
    });
    responder(rvdA, SIM);
    RVD_D.v.concat(RVD_D.d).forEach(([k]) => { rvdA.d[k] = k === 'd2' ? 'S' : 'N'; });
    { const c = calcularRvd(rvdA); rvdA.nivelAval = c.nivel; rvdA.dias = String(RVD_DIAS[c.nivel]); }
    rvdA.f = [3, 14, 23];
    ok(!faltasRvd(rvdA).length, 'RVD-1L de teste completa: ' + faltasRvd(rvdA).map(f => f.txt).join(' | '));
    const nivel1 = rvdA.nivelAval, dias1 = +rvdA.dias;
    gravarRvd(); await dorme(400); fecharAvisoCentral();
    ok(r().rvdR && r().rvdR.data === dia(-4), 'RVD-1L gravada');
    // ---------- Histórico e Início ----------
    ok(/Fazer a reavaliação \(RVD-2L\)/.test(botaoRvd2Historico(r())), 'botão RVD-2L no Histórico');
    const prazo1 = R.prazoDe(r().rvdR, 'rvd1');
    ok(prazo1.ate === dia(dias1 - 4), 'prazo da RVD-1L = data da ficha + dias (' + prazo1.ate + ')');
    const avisoIni = rvd2AvisosInicio();
    ok(prazo1.faltam <= 7 ? /ANA EXEMPLO DOIS/.test(avisoIni) : !/ANA EXEMPLO DOIS/.test(avisoIni), 'aviso no Início só nos últimos 7 dias (faltam ' + prazo1.faltam + ')');
    // forçar o prazo para daqui a 2 dias e ver o aviso
    r().rvdR.dias = String(dias1 >= 6 ? 6 : dias1); const faltamAgora = R.prazoDe(r().rvdR, 'rvd1').faltam;
    ok(/ANA EXEMPLO DOIS/.test(rvd2AvisosInicio()) === (faltamAgora <= 7 && faltamAgora >= -30), 'aviso no Início com o prazo perto');
    // ultrapassado há 31 dias: já não aparece
    { const g = r().rvdR.data; r().rvdR.data = dia(-31 - (+r().rvdR.dias)); ok(!/ANA EXEMPLO DOIS/.test(rvd2AvisosInicio()), 'sem aviso 31 dias depois do prazo'); r().rvdR.data = dia(-(+r().rvdR.dias) - 1); ok(/prazo ultrapassado há 1 dia/.test(rvd2AvisosInicio()), 'aviso de prazo ultrapassado'); r().rvdR.data = g; }
    r().rvdR.dias = String(dias1);
    // aviso → «Não sou eu a reavaliar»
    r().rvdR.data = dia(-dias1 + 2);
    ok(/ANA EXEMPLO DOIS/.test(rvd2AvisosInicio()), 'aviso antes de «Não sou eu»');
    rvd2AvisoAbrir(0); await dorme(200);
    const botoesAviso = [...document.querySelectorAll('#avisoCentral button')].map(x => x.textContent.trim());
    ok(botoesAviso.some(x => /Fazer agora/.test(x)) && botoesAviso.some(x => /Enviar a outro utilizador/.test(x)) && botoesAviso.some(x => /Não sou eu a reavaliar/.test(x)), 'botões do aviso: ' + botoesAviso.join(' / '));
    [...document.querySelectorAll('#avisoCentral button')].find(x => /Não sou eu/.test(x.textContent)).click(); await dorme(200);
    ok(!/ANA EXEMPLO DOIS/.test(rvd2AvisosInicio()), '«Não sou eu a reavaliar» tira o aviso');
    ok(R.pendentes(true).some(x => x.nome === 'ANA EXEMPLO DOIS'), 'continua na lista completa');
    r().rvdR.data = dia(-4);
    // linhas do aviso «Recebido de outro utilizador»
    { const l = rvd2LinhasRecebido([r()]).join(' '); ok(/RVD-1L de/.test(l) && /reavaliação \(RVD-2L\) até/.test(l) && l.includes(formatarDataPT(prazo1.ate)), 'linhas do «Recebido»: ' + l); }
    // ---------- 1.ª reavaliação (nº 1) ----------
    rvd2NovaDoRegisto(ana); await dorme(400);
    ok(document.getElementById('modalRvd2').classList.contains('open'), 'abre o ecrã da RVD-2L');
    let B2 = (() => { const uid = [...document.querySelectorAll('#r2Vitima')][0] && null; return null; })();
    // ler o estado pelo que fica gravado: completar pelo ecrã
    const ecraTxt = () => document.getElementById('r2Corpo').innerText;
    ok(/Avaliação anterior:\s*RVD-1L/.test(ecraTxt()), 'mostra a avaliação anterior (RVD-1L)');
    const inp = c => document.querySelector(`#r2Corpo [data-campo="${c}"]`);
    ok(inp('reavN').value === '1', 'reavaliação nº 1');
    ok(inp('dataUlt').value === dia(-4), 'data da última avaliação = data da RVD-1L');
    ok(inp('nuipc').value === '999/26.0XXXXX' && inp('vit.nome').value === 'ANA EXEMPLO DOIS' && inp('den.nome').value === 'RUI INVENTADO DOIS', 'dados passam da RVD-1L');
    ok(inp('av.matricula').value === 'M/000001', 'avaliador/a preenchido');
    ok(!document.querySelector('#r2Corpo [data-campo="contexto"]'), 'a RVD-2L não tem «Contexto»');
    // Secção A: nº 1 → nada bloqueado (pergunta-se tudo)
    rvd2IrPasso(1); await dorme(100);
    ok(!document.querySelector('#r2Corpo .r2-trava'), 'nº 1: nenhum fator bloqueado');
    ok(/Avaliação anterior: Sim/.test(ecraTxt()), 'mostra a resposta anterior em cada fator');
    // responder pelo ecrã: A1 N (era S) — permitido na nº 1
    document.querySelector('#r2Corpo [data-campo="r.A1"][data-v="N"]').click(); await dorme(50);
    ok(document.querySelector('#r2Corpo [data-campo="r.A1"][data-v="N"]').classList.contains('sel'), 'nº 1: pode mudar o S para N');
    // completar o resto por código (mesmas regras do ecrã)
    const SIM2 = ['A1', 'A3', 'B1', 'B2', 'C1.1', 'C1.5'];
    // aceder ao objeto em edição: gravar incompleta e ler
    rvd2Gravar(); await dorme(300);
    [...document.querySelectorAll('#avisoCentral button')].find(x => /Gravar assim/.test(x.textContent)).click(); await dorme(400); fecharAvisoCentral();
    ok(Array.isArray(r().rvd2) && r().rvd2.length === 1, 'RVD-2L incompleta gravada no registo');
    let a2 = JSON.parse(JSON.stringify(r().rvd2[0]));
    ok(a2.reavN === 1 && a2.base && a2.base.origem === 'rvd1' && a2.base.data === dia(-4), 'avaliação anterior guardada na ficha');
    ok(R.faltasRvd2(a2).length > 0, 'incompleta tem faltas');
    responder(a2, SIM2, { A2: 'NA' });
    RVD_D.v.concat(RVD_D.d).forEach(([k]) => { a2.d[k] = 'N'; });
    a2.fontes = { vitima: true }; a2.local = 'outro'; a2.localQual = 'Residência da vítima';
    const c2 = calcularRvd(a2); a2.nivelAval = c2.nivel;
    a2.dias = String(R.DIAS2[1][c2.nivel] + 1);
    ok(R.faltasRvd2(a2).some(f => f.id === 'dias'), 'nº 1: dias acima do máximo da 1.ª dá falta');
    a2.dias = String(R.DIAS2[1][c2.nivel]);
    ok(R.faltasRvd2(a2).some(f => f.id === 'f'), 'sem medidas dá falta');
    ok(JSON.stringify(R.sugAdotadas(a2)) === '[3,14,23]', 'sugestões de «adotadas» = as «a adotar» da RVD-1L');
    a2.fA = [3, 23]; a2.f = [13];
    a2.dataUlt = dia(1); ok(R.faltasRvd2(a2).some(f => f.id === 'dataUlt'), 'data da última depois da atual dá falta'); a2.dataUlt = dia(-4);
    ok(!R.faltasRvd2(a2).length, 'nº 1 completa: ' + R.faltasRvd2(a2).map(f => f.txt).join(' | '));
    r().rvd2[0] = Object.assign(a2, { atualizado: new Date(Date.now() - 60000).toISOString() }); persistirRegistos();
    ok(R.cadeiaRegisto(r()).map(x => x.tipo).join() === 'rvd1,rvd2', 'cadeia RVD-1L → RVD-2L');
    ok(R.prazoDe(a2, 'rvd2').ate === dia(R.DIAS2[1][c2.nivel]), 'prazo da nº 1 a contar da data dela');
    // ---------- 2.ª reavaliação (nº 2): S bloqueado nos fatores marcados ----------
    rvd2NovaDoRegisto(ana); await dorme(400);
    ok(inp('reavN').value === '2', 'reavaliação nº 2');
    ok(inp('dataUlt').value === hoje, 'data da última = data da nº 1');
    rvd2IrPasso(1); await dorme(100);
    const trav = [...document.querySelectorAll('#r2Corpo .rvd-fator')].filter(x => x.querySelector('.r2-trava')).map(x => x.dataset.falta);
    ok(trav.join() === 'A1', 'Secção A: só A1 bloqueado (S e marcado); A3 era S mas não é marcado → ' + trav.join());
    document.querySelector('#r2Corpo [data-campo="r.A1"][data-v="N"]').click(); await dorme(50);
    ok(document.querySelector('#r2Corpo [data-campo="r.A1"][data-v="S"]').classList.contains('sel'), 'nº 2: o S bloqueado não muda para N');
    ok(!document.querySelector('#r2Corpo [data-campo="r.A3"][data-v="S"]').classList.contains('sel'), 'A3 (não marcado) volta a ser perguntado');
    rvd2IrPasso(2); await dorme(100);
    const travB = [...document.querySelectorAll('#r2Corpo .rvd-fator')].filter(x => x.querySelector('.r2-trava')).map(x => x.dataset.falta);
    ok(travB.join() === 'B1,B2', 'Secção B: B1 e B2 bloqueados → ' + travB.join());
    rvd2IrPasso(3); await dorme(100);
    const travC = [...document.querySelectorAll('#r2Corpo .rvd-fator')].filter(x => x.querySelector('.r2-trava')).map(x => x.dataset.falta);
    ok(travC.join() === 'C1.5', 'Secção C: C1.5 bloqueado (C1.1 era S mas não é marcado) → ' + travC.join());
    rvd2IrPasso(5); await dorme(100);
    ok(/conta a coluna\s+após 2ª reavaliação/.test(ecraTxt()), 'Secção E indica os prazos da 2.ª');
    rvd2IrPasso(6); await dorme(300); fecharAvisoCentral();
    ok(/Na avaliação anterior ficou «a adotar»/.test(ecraTxt()), 'Secção F: sugestão de «adotada» a partir da anterior');
    ok(!document.querySelector('#r2Corpo .r2-med button.ad.sel'), 'nenhuma «adotada» marcada sozinha');
    // fechar sem alterações não pergunta; com alterações pergunta
    document.querySelector('#r2Corpo .r2-med button.ad').click(); await dorme(50);
    rvd2Fechar(); await dorme(200);
    { const tx = document.getElementById('avisoCentral').innerText; ok(/Guardar em «Por acabar»/.test(tx) && /Sair sem guardar/.test(tx) && /Continuar a preencher/.test(tx), 'ao sair com alterações pergunta (Por acabar / sair / continuar)');
      [...document.querySelectorAll('#avisoCentral button')].find(x => /Continuar a preencher/.test(x.textContent)).click(); await dorme(150);
      ok(document.getElementById('modalRvd2').classList.contains('open'), '«Continuar a preencher» fica na ficha'); }
    rvd2Gravar(); await dorme(300);
    { const bt = [...document.querySelectorAll('#avisoCentral button')].find(x => /Gravar assim/.test(x.textContent)); if (bt) bt.click(); } await dorme(400); fecharAvisoCentral();
    ok(r().rvd2.length === 2 && r().rvd2[1].reavN === 2 && r().rvd2[1].r.A1 === 'S' && r().rvd2[1].r.B1 === 'S', 'nº 2 gravada com os S mantidos');
    const a3 = r().rvd2[1];
    responder(a3, ['A1', 'B1', 'B2', 'C1.5']); a3.d = {}; RVD_D.v.concat(RVD_D.d).forEach(([k]) => { a3.d[k] = 'N'; });
    const c3 = calcularRvd(a3); a3.nivelAval = c3.nivel; a3.dias = String(R.DIAS2[2][c3.nivel]); a3.fA = [13];
    ok(!R.faltasRvd2(a3).length, 'nº 2 completa com o máximo da 2.ª (' + a3.dias + ' dias): ' + R.faltasRvd2(a3).map(f => f.txt).join(' | '));
    a3.dias = String(R.DIAS2[2][c3.nivel] + 1); ok(R.faltasRvd2(a3).some(f => f.id === 'dias'), 'nº 2: acima do máximo da 2.ª dá falta'); a3.dias = String(R.DIAS2[2][c3.nivel]);
    persistirRegistos();
    // nº 3 continua da nº 2
    { const e = R.cadeiaRegisto(r()); const n = R.novaFicha(e[e.length - 1], r()); ok(n.reavN === 3 && n.base.reavN === 2 && n.r.A1 === 'S' && n.r.B2 === 'S' && !n.r.A3, 'nº 3 a partir da nº 2 (S mantidos)'); }
    ok(/RVD-2L \(2\)/.test(botaoRvd2Historico(r())), 'botão do Histórico mostra 2 reavaliações');
    // ---------- fichas à parte ----------
    rvd2EmBranco(); await dorme(300);
    ok(inp('reavN').value === '1' && inp('dataUlt').value === '', 'em branco: nº 1 e sem data da última');
    inp('vit.nome').value = 'VÍTIMA À PARTE'; rvd2Escrever(inp('vit.nome'));
    inp('reavN').value = '2'; rvd2Escrever(inp('reavN'));
    rvd2Gravar(); await dorme(300);
    { const bt = [...document.querySelectorAll('#avisoCentral button')].find(x => /Gravar assim/.test(x.textContent)); if (bt) bt.click(); } await dorme(500); fecharAvisoCentral();
    await carregarFichasSoltas();
    const solta = fichasSoltas.find(x => x.tipo === 'rvd2');
    ok(solta && solta.dados.vit.nome === 'VÍTIMA À PARTE' && solta.dados.reavN === '2', 'ficha à parte gravada em 📋 Fichas');
    // RVD-1L à parte → RVD-2L a partir dela
    await guardarFichaSolta('rvd', {}, { ...JSON.parse(JSON.stringify(r().rvdR)), vit: { ...r().rvdR.vit, nome: 'OUTRA VÍTIMA 1L' } });
    const s1 = fichasSoltas.find(x => x.tipo === 'rvd');
    await rvd2NovaDeSolta(s1.id); await dorme(300);
    ok(inp('vit.nome').value === 'OUTRA VÍTIMA 1L' && inp('dataUlt').value === dia(-4), 'RVD-2L a partir de uma RVD-1L à parte');
    rvd2Fechar(); await dorme(100); try { document.getElementById('modalConfirmar').classList.remove('open'); } catch (_) {}
    document.getElementById('modalRvd2').classList.remove('open');
    // ---------- 📋 Fichas ----------
    const itens = await itensFichaTipo('rvd2');
    ok(itens.length === 3, 'lista das Fichas RVD-2L: ' + itens.map(x => x.nome).join(' / '));
    ok(Object.keys(FICHAS_TIPOS)[0] === 'rvd' && Object.keys(FICHAS_TIPOS)[1] === 'rvd2', 'RVD-2L logo a seguir à RVD-1L');
    abrirAba('fichas'); await dorme(600);
    const cartoes = [...document.querySelectorAll('#fichasGrelha .fx-cartao .n')].map(x => x.textContent);
    ok(cartoes[0] === 'Ficha RVD-1L' && cartoes[1] === 'Ficha RVD-2L', 'cartões: ' + cartoes.slice(0, 3).join(', '));
    await abrirFichaTipo('rvd2'); await dorme(500);
    ok(/Nova ficha RVD-2L/.test(document.getElementById('fichasTipo').innerText), 'página das Fichas RVD-2L');
    // ---------- aspeto Clássico: aviso no topo do Histórico ----------
    { const a3b = r().rvd2[1], dOrig = a3b.dias; a3b.dias = '3'; persistirRegistos();
      const novo = document.documentElement.classList.contains('aspeto-novo');
      document.documentElement.classList.remove('aspeto-novo'); abrirAba('historico'); await dorme(300); renderizarHistorico(); await dorme(100);
      const tx = document.getElementById('rvd2AvisosHist').innerText;
      ok(/Reavaliação RVD-2L · ANA EXEMPLO DOIS/.test(tx) && /faltam 3 dias/.test(tx), 'Clássico: aviso no Histórico → ' + tx.replace(/\s+/g, ' '));
      document.documentElement.classList.add('aspeto-novo'); renderizarHistorico(); await dorme(100);
      ok(!document.getElementById('rvd2AvisosHist').innerText.trim(), 'Novo: o aviso fica no Início, não no Histórico');
      if (!novo) document.documentElement.classList.remove('aspeto-novo');
      a3b.dias = dOrig; persistirRegistos(); }
    // ---------- juntar a uma ocorrência de outro tipo: as RVD-2L vão para 📋 Fichas; ao desassociar voltam ----------
    { const rr = r();
      ok(fichasDeRegisto(rr).join() === 'RVD-1L,RVD-2L', 'fichas do registo: ' + fichasDeRegisto(rr).join());
      rr.dadosAntesAssoc = { tituloOcorrencia: rr.tituloOcorrencia, fichas: [] };
      const feitas = await separarFichasDoRegisto(rr); tirarFichasDoRegisto(rr); rr.dadosAntesAssoc.fichas = feitas.ids; rr.tituloOcorrencia = 'Furto'; persistirRegistos();
      ok(feitas.join() === 'RVD-1L,RVD-2L (2)' && !rr.rvd2 && !rr.rvdR, 'ao juntar: RVD-1L e as 2 RVD-2L saem do registo (' + feitas.join() + ')');
      await carregarFichasSoltas();
      ok(fichasSoltas.filter(x => x.tipo === 'rvd2' && x.dados.vit.nome === 'ANA EXEMPLO DOIS').length === 2, 'as 2 RVD-2L ficam em 📋 Fichas, à parte');
      ok((await itensFichaTipo('rvd2')).length === 3, 'a lista das Fichas RVD-2L continua com 3');
      const pa = R.pendentes(true).filter(x => x.nome === 'ANA EXEMPLO DOIS');
      ok(pa.length === 1 && pa[0].u.tipo === 'rvd2' && pa[0].u.a.reavN === 2, 'prazo das fichas à parte: conta só a última (RVD-2L nº 2) → ' + pa.map(x => x.u.tipo + ' ' + x.u.a.reavN).join());
      const rep = await reporDadosAntesAssoc(rr); persistirRegistos();
      ok(rep.fichas.join() === 'RVD-1L,RVD-2L' && rr.rvdR && Array.isArray(rr.rvd2) && rr.rvd2.length === 2 && rr.tituloOcorrencia === 'Violência Doméstica', 'ao desassociar: voltam a RVD-1L e as 2 RVD-2L (' + rep.fichas.join() + ')');
      ok(rr.rvd2.map(x => x.reavN).join() === '1,2', 'pela ordem certa');
      await carregarFichasSoltas();
      ok(!fichasSoltas.some(x => x.tipo === 'rvd2' && x.dados.vit.nome === 'ANA EXEMPLO DOIS'), 'e saem de 📋 Fichas'); }
    // ---------- editar e gravar a vítima no Registo: as RVD-2L não se perdem ----------
    { await editarRegisto(ana); await dorme(600);
      ok(fichasDoFormAtual().rvd2 && fichasDoFormAtual().rvd2.length === 2, 'formulário vê as RVD-2L da pessoa');
      finalizarGravacao(recolherDados(), 0, 0, 0); await dorme(400); try { fecharAvisoCentral(); } catch (_) {}
      const rr = registos.find(x => x.nome === 'ANA EXEMPLO DOIS');
      ok(rr && Array.isArray(rr.rvd2) && rr.rvd2.length === 2 && rr.rvdR, 'depois de editar e gravar a vítima, as RVD-2L continuam lá');
      document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); }
    // ---------- PDF ----------
    const POS = R.POS, tem = (pg, k) => !!(POS[pg] && POS[pg][k]);
    const todas = Object.keys(POS).flatMap(pg => Object.keys(POS[pg]));
    ['C1', 'C2', 'C3', 'OUTRA'].forEach(tip => fatoresRvd({ tip }).forEach(fa => {
      ['S', 'N', 'NA', 'SI'].forEach(v => ok(todas.includes(fa.id + '.' + v), 'PDF sem ' + fa.id + '.' + v));
      if (fa.esp) fa.esp.ops.forEach(([k]) => ok(todas.includes(fa.id + '.esp.' + k), 'PDF sem ' + fa.id + '.esp.' + k));
      if (fa.txt) ok(todas.includes(fa.id + '.txt'), 'PDF sem ' + fa.id + '.txt');
      if (fa.esp && fa.esp.outro) ok(todas.includes(fa.id + '.outroTxt'), 'PDF sem ' + fa.id + '.outroTxt');
    }));
    for (let n = 1; n <= RVD_F_LISTA.length; n++) ok(todas.includes(`F.${n}.adot`) && todas.includes(`F.${n}.aadotar`), 'PDF sem medida ' + n);
    RVD_D.v.concat(RVD_D.d).forEach(([k, , kt]) => { ok(tem(5, 'D.' + k), 'PDF sem D.' + k); if (kt) ok(tem(5, 'D.' + kt), 'PDF sem D.' + kt); });
    RVD_NIVEIS.forEach(n => ok(tem(7, 'N.cot.' + n) && tem(7, 'N.aval.' + n), 'PDF sem nível ' + n));
    RVD_RELACOES.forEach(([k]) => ok(tem(1, 'v1.rel.' + k), 'PDF sem relação ' + k));
    for (let pg = 2; pg <= 8; pg++) ['hdr.C1', 'hdr.C2', 'hdr.C3', 'hdr.OUTRA', 'hdr.vitima', 'hdr.doc', 'hdr.nuipc'].forEach(k => ok(tem(pg, k), `PDF sem ${k} na pág. ${pg}`));
    const anaId = registos.find(x => x.nome === 'ANA EXEMPLO DOIS').id;
    const pags = await paginasDeGravacao(await R.gerarPdf(a3, { tipo: 'registo', id: anaId, uid: a3.uid }, criarGravadorPdf()));
    ok(pags.length === 8, 'PDF com 8 páginas (' + pags.length + ')');
    const blob = await R.gerarPdf(a3, { tipo: 'registo', id: anaId, uid: a3.uid });
    ok(blob && blob.size > 50000, 'PDF verdadeiro gerado');
    // texto grande vai para o anexo
    const grande = JSON.parse(JSON.stringify(a3)); grande.fOutras = 'Medida inventada muito comprida. '.repeat(80);
    const pagsG = await paginasDeGravacao(await R.gerarPdf(grande, { tipo: 'registo', id: anaId, uid: a3.uid }, criarGravadorPdf()));
    ok(pagsG.length === 9, 'texto comprido continua no anexo (' + pagsG.length + ' páginas)');

    // =====================================================================================
    // Verificação geral pedida pelo dono: rascunhos, fora do prazo, as duas RVD juntas,
    // mexer numa não altera a outra, associar / desassociar a sério
    // =====================================================================================
    const btn = re => [...document.querySelectorAll('#avisoCentral button')].find(x => re.test(x.textContent));
    const avTxt = () => document.getElementById('avisoCentral').classList.contains('open') ? document.getElementById('avisoCentral').innerText.replace(/\s+/g, ' ') : '';
    const t2 = Date.now() + 1000;
    registos.unshift(P({ id: t2, nome: 'MARTA INVENTADA TRES', qualidade: 'Vítima', sexo: 'Feminino', dataNasc: '1985-07-07', numDoc: '33334444', grupoOcorrenciaId: 'g3', nuipc: '777/26.0YYYYY', principalOco: true }));
    registos.unshift(P({ id: t2 + 1, nome: 'PEDRO INVENTADO TRES', qualidade: 'Suspeito', sexo: 'Masculino', dataNasc: '1980-01-01', numDoc: '44445555', grupoOcorrenciaId: 'g3', nuipc: '777/26.0YYYYY' }));
    registos.unshift(P({ id: t2 + 2, nome: 'LOJA OFENDIDA', qualidade: 'Lesado/Ofendido', sexo: 'Masculino', tituloOcorrencia: 'Furto', grupoOcorrenciaId: 'g4', nuipc: '888/26.0ZZZZZ', principalOco: true }));
    persistirRegistos();
    const marta = t2, M = () => registos.find(x => x.id === marta);
    // RVD-1L de há 20 dias, a reavaliar em 7 dias → 13 dias fora do prazo
    { const a = JSON.parse(JSON.stringify(r().rvdR)); a.vit = { ...a.vit, nome: 'MARTA INVENTADA TRES', registoId: marta, numDoc: '33334444' }; a.den = { ...a.den, nome: 'PEDRO INVENTADO TRES' }; a.nuipc = '777/26.0YYYYY';
      a.data = dia(-20); a.dias = '7'; a.f = [5, 23]; a.atualizado = new Date(Date.now() - 864e5).toISOString(); M().rvdR = a; persistirRegistos(); }
    // ---- fora do prazo ----
    rvd2NovaDoRegisto(marta); await dorme(700);
    ok(/Reavaliação fora do prazo/.test(avTxt()) && /13 dia\(s\) depois/.test(avTxt()), 'aviso «fora do prazo» ao abrir: ' + avTxt().slice(0, 160));
    fecharAvisoCentral(); await dorme(100);
    ok(/Fora do prazo:/.test(ecraTxt()) && /13 dia\(s\) depois/.test(ecraTxt()), 'Dados: caixa «Fora do prazo»');
    ok(R.foraPrazo({ base: { data: dia(-20), dias: '7', nivel: 'Médio', origem: 'rvd1' }, data: dia(-13) }) === null, 'feita no último dia do prazo: não está fora');
    ok(R.foraPrazo({ base: { data: dia(-20), dias: '7', nivel: 'Médio', origem: 'rvd1' }, data: dia(-12) }).atraso === 1, 'um dia depois: 1 dia fora');
    ok(R.foraPrazo({ base: { data: dia(-20), dias: '7', nivel: 'Médio', origem: 'rvd1' }, data: dia(-18) }) === null, 'antes do prazo: nada');
    ok(R.foraPrazo({ base: null, data: hoje }) === null, 'em branco (sem avaliação anterior): nada');
    rvd2IrPasso(4); await dorme(100);
    ok(/Reavaliação 13 dia\(s\) depois do prazo/.test(ecraTxt()), 'Secção D lembra que pode explicar o atraso');
    // ---- rascunhos (📝 Por acabar) ----
    rvd2IrPasso(1); await dorme(100);
    document.querySelector('#r2Corpo [data-campo="r.A2"][data-v="SI"]').click(); await dorme(1400);
    await carregarIndiceRasc();
    let rs = rascParaCompletar().filter(x => x.ftipo === 'rvd2');
    ok(rs.length === 1 && /MARTA/.test(rs[0].sub), 'rascunho guardado sozinho ao mexer na ficha (' + rs.length + ')');
    rvd2Fechar(); await dorme(200);
    btn(/Guardar em «Por acabar»/).click(); await dorme(600);
    ok(!document.getElementById('modalRvd2').classList.contains('open'), '«Guardar em Por acabar» fecha a ficha');
    rs = rascParaCompletar().filter(x => x.ftipo === 'rvd2');
    ok(rs.length === 1, 'continua em 📝 Por acabar (' + rs.length + ')');
    ok(!(M().rvd2 || []).length, 'o rascunho não grava a ficha na vítima');
    { const it = (await itensFichaTipo('rvd2')).filter(x => x.pill[0] === 'Por acabar'); ok(it.length === 1 && /MARTA/.test(it[0].nome), 'aparece em 📋 Fichas → RVD-2L como «Por acabar»'); }
    await continuarPorAcabar(rs[0].id); await dorme(500);
    ok(document.getElementById('modalRvd2').classList.contains('open'), 'continuar o rascunho abre a ficha');
    ok(document.querySelector('#r2Passos .rvd-passo.sel') && /^A/.test(document.querySelector('#r2Passos .rvd-passo.sel').textContent), 'volta à página onde parou (A)');
    ok(document.querySelector('#r2Corpo [data-campo="r.A2"][data-v="SI"]').classList.contains('sel'), 'com a resposta que tinha dado');
    // sair sem guardar apaga o rascunho
    rvd2Fechar(); await dorme(200); btn(/Sair sem guardar/).click(); await dorme(500);
    ok(!rascParaCompletar().some(x => x.ftipo === 'rvd2'), '«Sair sem guardar» apaga o rascunho');
    // de novo: rascunho, continuar, completar e gravar → o rascunho sai e a ficha fica na vítima
    rvd2NovaDoRegisto(marta); await dorme(600); fecharAvisoCentral();
    rvd2IrPasso(1); await dorme(100);
    document.querySelector('#r2Corpo [data-campo="r.A2"][data-v="N"]').click(); await dorme(1400);
    rvd2Fechar(); await dorme(200); btn(/Guardar em «Por acabar»/).click(); await dorme(500);
    rs = rascParaCompletar().filter(x => x.ftipo === 'rvd2');
    await continuarPorAcabar(rs[0].id); await dorme(500);
    rvd2Gravar(); await dorme(300); { const b2 = btn(/Gravar assim/); if (b2) b2.click(); } await dorme(600); fecharAvisoCentral();
    ok(!rascParaCompletar().some(x => x.ftipo === 'rvd2'), 'ao gravar, o rascunho sai de 📝 Por acabar');
    ok((M().rvd2 || []).length === 1 && M().rvd2[0].r.A2 === 'N' && M().rvd2[0].reavN === 1, 'a ficha fica gravada na vítima');
    // completar a nº 1 da Marta (para os testes seguintes)
    { const a = M().rvd2[0]; responder(a, ['B1']); a.d = {}; RVD_D.v.concat(RVD_D.d).forEach(([k]) => { a.d[k] = 'N'; }); a.fontes = { vitima: true };
      const c = calcularRvd(a); a.nivelAval = c.nivel; a.dias = String(R.DIAS2[1][c.nivel]); a.fA = [5]; a.atualizado = new Date().toISOString(); persistirRegistos();
      ok(!R.faltasRvd2(a).length, 'nº 1 da Marta completa: ' + R.faltasRvd2(a).map(x => x.txt).join(' | ')); }
    // rascunho de ficha à parte (em branco)
    rvd2EmBranco(); await dorme(300);
    inp('vit.nome').value = 'VÍTIMA RASCUNHO'; inp('vit.nome').dispatchEvent(new Event('input', { bubbles: true })); await dorme(1400);
    rs = rascParaCompletar().filter(x => x.ftipo === 'rvd2');
    ok(rs.length === 1 && /VÍTIMA RASCUNHO/.test(rs[0].sub) && /à parte/.test(rs[0].sub), 'rascunho de uma ficha à parte: ' + (rs[0] && rs[0].sub));
    rvd2Fechar(); await dorme(200); btn(/Sair sem guardar/).click(); await dorme(500);
    ok(!rascParaCompletar().some(x => x.ftipo === 'rvd2'), 'rascunho à parte apagado ao sair sem guardar');
    // sem alterações: não fica rascunho nem pergunta
    rvd2NovaDoRegisto(ana); await dorme(600);
    ok(!/fora do prazo/.test(avTxt()), 'dentro do prazo: sem aviso de fora do prazo');
    fecharAvisoCentral(); rvd2IrPasso(2); await dorme(1400);
    ok(!rascParaCompletar().some(x => x.ftipo === 'rvd2'), 'só a ver as páginas: não cria rascunho');
    rvd2Fechar(); await dorme(200);
    ok(!document.getElementById('modalRvd2').classList.contains('open') && !avTxt(), 'sem alterações fecha logo');
    // ---- as duas RVD juntas e cada uma com os seus dados ----
    const foto = () => JSON.stringify({ r1: M().rvdR, r2: M().rvd2 });
    ok(/RVD-1L/.test(botaoRvdHistorico(M())) && /RVD-2L/.test(botaoRvd2Historico(M())), 'Histórico: botões da RVD-1L e da RVD-2L no cartão');
    ok((await itensFichaTipo('rvd')).some(x => /MARTA/.test(x.nome)) && (await itensFichaTipo('rvd2')).some(x => /MARTA/.test(x.nome)), '📋 Fichas: a Marta aparece na RVD-1L e na RVD-2L');
    { abrirAba('historico'); limparFiltroData && limparFiltroData(); await dorme(300); renderizarHistorico(); await dorme(200);
      const h = document.getElementById('listaHistorico').innerText; ok(/RVD-1L/.test(h) && /RVD-2L/.test(h), 'Histórico mostra as duas fichas'); }
    // base da RVD-2L é uma cópia: mexer na RVD-1L não muda a RVD-2L
    { const antes = JSON.stringify(M().rvd2); abrirRvd({ tipo: 'registo', id: marta }); await dorme(400);
      rvdA.r.A3 = rvdA.r.A3 === 'S' ? 'N' : 'S'; rvdA.dTexto = 'mudança'; gravarRvd(); await dorme(400); fecharAvisoCentral();
      ok(JSON.stringify(M().rvd2) === antes, 'editar e gravar a RVD-1L não altera a RVD-2L');
      ok(M().rvd2[0].base.r.A3 !== M().rvdR.r.A3, 'a avaliação anterior guardada na RVD-2L fica como era'); }
    // nº 2 da Marta pelo ecrã; depois editar a nº 1 não mexe na nº 2 nem na RVD-1L
    rvd2NovaDoRegisto(marta); await dorme(600); fecharAvisoCentral();
    ok(inp('reavN').value === '2', 'Marta: nova reavaliação é a nº 2');
    rvd2Gravar(); await dorme(300); { const b2 = btn(/Gravar assim/); if (b2) b2.click(); } await dorme(600); fecharAvisoCentral();
    ok(M().rvd2.length === 2 && M().rvd2[0].uid !== M().rvd2[1].uid, 'Marta com 2 reavaliações diferentes');
    { const r1 = JSON.stringify(M().rvdR), n2 = JSON.stringify(M().rvd2[1]);
      rvd2AbrirRegisto(marta, M().rvd2[0].uid); await dorme(400);
      rvd2IrPasso(2); await dorme(100);
      document.querySelector('#r2Corpo [data-campo="r.B3"][data-v="SI"]').click(); await dorme(50);
      rvd2Gravar(); await dorme(300); { const b2 = btn(/Gravar assim/); if (b2) b2.click(); } await dorme(600); fecharAvisoCentral();
      ok(M().rvd2[0].r.B3 === 'SI', 'a nº 1 foi alterada');
      ok(JSON.stringify(M().rvd2[1]) === n2, 'alterar a nº 1 não muda a nº 2');
      ok(JSON.stringify(M().rvdR) === r1, 'alterar a nº 1 não muda a RVD-1L');
      ok(r().rvd2.length === 2 && r().rvd2.every(x => /ANA/.test(x.vit.nome)), 'as fichas da Ana não mudam com as da Marta'); }
    // apagar uma RVD-2L não apaga a outra nem a RVD-1L
    { const n1 = M().rvd2[0].uid; rvd2AbrirRegisto(marta, M().rvd2[1].uid); await dorme(300); rvd2Apagar(); await dorme(200); executarConfirmacao(); await dorme(500);
      ok(M().rvd2.length === 1 && M().rvd2[0].uid === n1 && M().rvdR, 'apagar a nº 2 deixa a nº 1 e a RVD-1L'); }
    // o envio a outro utilizador leva as duas
    { const pk = pacoteDe('registo', marta); ok(pk.registos[0].rvdR && pk.registos[0].rvd2 && pk.registos[0].rvd2.length === 1, 'enviar a outro utilizador leva a RVD-1L e a RVD-2L');
      const pg = pacoteDe('grupo', 'g3'); ok(pg.registos.some(x => x.rvd2 && x.rvd2.length), 'enviar a ocorrência toda também'); }
    // ---- associar a uma ocorrência de outro tipo (a sério) e desassociar ----
    { const antes = foto();
      registoParaAssociarId = marta; modoModalAssociar = 'historico';
      confirmarAssociacao(null, t2 + 2); await dorme(300);
      ok(/RVD-1L, RVD-2L/.test(avTxt()), 'associar a «Furto»: avisa que as fichas RVD-1L e RVD-2L são separadas → ' + avTxt().slice(0, 140));
      btn(/Associar e separar/).click(); await dorme(900); try { fecharAvisoCentral(); } catch (_) {}
      ok(M().grupoOcorrenciaId === 'g4' && M().tituloOcorrencia === 'Furto' && !M().rvdR && !M().rvd2, 'associada: as duas fichas saem da vítima');
      await carregarFichasSoltas();
      ok(fichasSoltas.filter(x => x.tipo === 'rvd' && x.dados.vit.nome === 'MARTA INVENTADA TRES').length === 1 && fichasSoltas.filter(x => x.tipo === 'rvd2' && x.dados.vit.nome === 'MARTA INVENTADA TRES').length === 1, 'ficam as duas em 📋 Fichas, à parte');
      ok((await itensFichaTipo('rvd2')).some(x => /MARTA/.test(x.nome) && x.sem), 'lista RVD-2L: a Marta como «sem pessoa associada»');
      ok((await itensFichaTipo('rvd')).some(x => /MARTA/.test(x.nome) && x.sem), 'lista RVD-1L: a Marta como «sem pessoa associada»');
      ok(!botaoRvd2Historico(M()), 'no Histórico já não mostra a RVD-2L na vítima');
      const rep = await desassociarRegistoGravado(M()); await dorme(300);
      ok(rep.fichas.join() === 'RVD-1L,RVD-2L' && M().tituloOcorrencia === 'Violência Doméstica', 'desassociar: voltam as duas fichas (' + rep.fichas.join() + ')');
      ok(foto() === antes, 'as duas fichas voltam exatamente como estavam');
      await carregarFichasSoltas();
      ok(!fichasSoltas.some(x => (x.tipo === 'rvd' || x.tipo === 'rvd2') && x.dados.vit && x.dados.vit.nome === 'MARTA INVENTADA TRES'), 'e saem de 📋 Fichas (sem ficarem a dobrar)');
      ok((await itensFichaTipo('rvd2')).filter(x => /MARTA/.test(x.nome)).length === 1, 'lista RVD-2L: a Marta uma só vez, associada');
      ok(/RVD-1L/.test(botaoRvdHistorico(M())) && /RVD-2L/.test(botaoRvd2Historico(M())), 'no Histórico voltam os dois botões'); }
    // ---- associar a uma ocorrência do mesmo tipo (VD com VD): as fichas ficam ----
    { const antes = foto(); M().grupoOcorrenciaId = 'g3b'; persistirRegistos();
      registoParaAssociarId = marta; modoModalAssociar = 'historico';
      confirmarAssociacao('g2l', null); await dorme(300);
      ok(!/separad/.test(avTxt()), 'VD com VD: não separa as fichas');
      executarConfirmacao(); await dorme(800); try { fecharAvisoCentral(); } catch (_) {}
      ok(M().grupoOcorrenciaId === 'g2l' || M().grupoOcorrenciaId === 'gvd2', 'associada à ocorrência de VD (' + M().grupoOcorrenciaId + ')');
      ok(foto() === antes, 'VD com VD: as duas fichas ficam iguais na vítima');
      await desassociarRegistoGravado(M()); await dorme(300);
      ok(foto() === antes, 'e depois de desassociar continuam iguais'); }
    return { F, pags };
  });
  // ---------- a app é fechada a meio da ficha: o rascunho fica guardado e continua depois ----------
  const r2 = await p.evaluate(async () => {
    const dorme = ms => new Promise(r => setTimeout(r, ms));
    const marta = registos.find(x => x.nome === 'MARTA INVENTADA TRES').id;
    rvd2NovaDoRegisto(marta); await dorme(600); fecharAvisoCentral();
    rvd2IrPasso(2); await dorme(100);
    document.querySelector('#r2Corpo [data-campo="r.B4"][data-v="NA"]').click(); await dorme(100);
    document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pagehide')); await dorme(800);
    return { marta };
  });
  await p.reload(); await p.waitForTimeout(1500);
  const r3 = await p.evaluate(async (marta) => {
    const dorme = ms => new Promise(r => setTimeout(r, ms)); const F = [];
    try { await abrirCofreComPasse('Abc12345'); } catch (e) { F.push('abrir cofre: ' + e.message); }
    try { desbloquearBio(); } catch (_) {}
    document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); try { fecharAvisoCentral(); } catch (_) {}
    await dorme(500);
    await carregarIndiceRasc();
    const rs = rascParaCompletar().filter(x => x.ftipo === 'rvd2');
    if (rs.length !== 1) F.push('depois de fechar a app: rascunho RVD-2L em Por acabar (' + rs.length + ')');
    else {
      await continuarPorAcabar(rs[0].id); await dorme(600);
      const sel = document.querySelector('#r2Passos .rvd-passo.sel');
      if (!(sel && /^B/.test(sel.textContent))) F.push('depois de fechar a app: volta à página B');
      const b = document.querySelector('#r2Corpo [data-campo="r.B4"][data-v="NA"]');
      if (!(b && b.classList.contains('sel'))) F.push('depois de fechar a app: a resposta B4 = N/A continua');
      if (!/Reavaliação nº 2/.test(document.getElementById('r2Vitima').innerText)) F.push('depois de fechar a app: continua a ser a nº 2');
      rvd2Fechar(); await dorme(200);
      const bt = [...document.querySelectorAll('#avisoCentral button')].find(x => /Sair sem guardar/.test(x.textContent)); if (bt) bt.click(); await dorme(400);
    }
    const m = registos.find(x => x.id === marta);
    if (!(m && m.rvdR && m.rvd2 && m.rvd2.length === 1)) F.push('depois de fechar a app: a Marta mantém a RVD-1L e a RVD-2L nº 1');
    return F;
  }, r2.marta);
  res.F.push(...r3);
  res.pags.forEach((u, i) => fs.writeFileSync(`${__dirname}/saida/rvd2_p${i + 1}.jpg`, Buffer.from(u.split(',')[1], 'base64')));
  const falhas = res.F.concat(erros);
  console.log(falhas.length ? 'FALHAS:\n - ' + falhas.join('\n - ') : 'RVD-2L: sem erros');
  await b.close();
  process.exit(falhas.length ? 1 : 0);
})();
