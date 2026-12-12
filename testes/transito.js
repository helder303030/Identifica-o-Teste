// 🚦 Trânsito — calculadora de procedimentos (transito.js), nos dois aspetos.
// 1) Regras: casos conferidos com a lei (Código da Estrada, DL 144/2012, DL 2/98, Código Penal).
// 2) Ecrã: menu Mais, perguntas, resultado, voltar (botão e voltar do telemóvel), copiar.
// Uso: node testes/transito.js   → tem de acabar em "TRANSITO: sem erros"
const { chromium, devices } = require('playwright');
const path = require('path');
const SAIDA = path.join(__dirname, 'saida');

// [descrição, respostas, verificação(itens) → true/mensagem]
const CASOS = [
  // --- Velocidade (art.º 27.º n.º 2, 145.º, 146.º; margem da Portaria 352/2023) ---
  ['ligeiro, localidade, 75 em 50 com 5 → 20 km/h: leve €60–300', { inf: 'velocidade', veic: 'ligeiro_pass', hab: 'valida', vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 75, vmar: '5' },
    it => it[0].tipo === 'co' && it[0].min === 60 && it[0].max === 300 && it[0].grav === 'leve' && /2 a\) 1\.º/.test(it[0].punido)],
  ['ligeiro, localidade, 76 em 50 → 21 km/h: grave €120–600, 145.º c)', { inf: 'velocidade', veic: 'ligeiro_pass', hab: 'valida', vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 76, vmar: '5' },
    it => it[0].min === 120 && it[0].grav === 'grave' && /145\.º n\.º 1 c\)/.test(it[0].gravTxt) && /−2/.test(it[0].pontos)],
  ['ligeiro, fora, 160 em 90 com 5 % → 62 km/h: muito grave €300–1500', { inf: 'velocidade', veic: 'ligeiro_pass', hab: 'valida', vloc: 'fora', vlim: 'via', vlimite: 90, vreg: 160, vmar: '5' },
    it => it[0].min === 300 && it[0].max === 1500 && it[0].grav === 'mg' && /−4/.test(it[0].pontos)],
  ['ligeiro, fora, 181 em 90 com 5 % → 81,95 km/h: muito grave €500–2500', { inf: 'velocidade', veic: 'ligeiro_pass', hab: 'valida', vloc: 'fora', vlim: 'via', vlimite: 90, vreg: 181, vmar: '5' },
    it => it[0].min === 500 && it[0].max === 2500 && it[0].grav === 'mg'],
  ['pesado, fora, 106 em 80 com 5 % → 20,7 km/h: grave €120–600, n.º 2 b) 2.º', { inf: 'velocidade', veic: 'pesado_merc', hab: 'valida', vloc: 'fora', vlim: 'via', vlimite: 80, vreg: 106, vmar: '5' },
    it => it[0].min === 120 && it[0].grav === 'grave' && /2 b\) 2\.º/.test(it[0].punido)],
  ['pesado, localidade, 61 em 50 com 5 → 6 km/h: leve', { inf: 'velocidade', veic: 'pesado_pass', hab: 'valida', vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 61, vmar: '5' },
    it => it[0].grav === 'leve' && it[0].min === 60],
  ['limite próprio (reboque), fora, 110 em 80 → 24,5 km/h: coima do 1.º escalão, mas grave (145.º d)', { inf: 'velocidade', veic: 'ligeiro_pass', hab: 'valida', vloc: 'fora', vlim: 'especial', vlimite: 80, vreg: 110, vmar: '5' },
    it => it[0].min === 60 && it[0].grav === 'grave' && /145\.º n\.º 1 d\)/.test(it[0].gravTxt)],
  ['zona de coexistência, muito grave → −5 pontos', { inf: 'velocidade', veic: 'ligeiro_pass', hab: 'valida', vloc: 'dentro', vlim: 'via', vcoex: 'sim', vlimite: 20, vreg: 70, vmar: '5' },
    it => it[0].grav === 'mg' && /−5/.test(it[0].pontos)],
  ['dentro da margem: 54 em 50 com 5 → sem excesso', { inf: 'velocidade', veic: 'ligeiro_pass', hab: 'valida', vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 54, vmar: '5' },
    it => it[0].tipo === 'nada'],
  ['motociclo conta como ligeiro: localidade 71 em 50 com 7 → 14: leve', { inf: 'velocidade', veic: 'motociclo', hab: 'valida', vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 71, vmar: '7' },
    it => it[0].grav === 'leve'],
  ['ciclomotor conta como «outros»: localidade 71 em 50 com 7 → 14: grave', { inf: 'velocidade', veic: 'ciclomotor', hab: 'valida', vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 71, vmar: '7' },
    it => it[0].grav === 'grave' && /2 b\)/.test(it[0].punido)],

  // --- Álcool (art.º 81.º, 145.º l), 146.º j), Código Penal 292.º) ---
  ['álcool 0,49 g/l → sem contraordenação', { inf: 'alcool', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'valida', prob: 'nao', ateste: 'fez', aunid: 'gl', avaln: 0.49 }, it => it[0].tipo === 'nada'],
  ['álcool 0,5 g/l → grave €250–1250, −3', { inf: 'alcool', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'valida', prob: 'nao', ateste: 'fez', aunid: 'gl', avaln: 0.5 },
    it => it[0].grav === 'grave' && it[0].min === 250 && it[0].max === 1250 && /−3/.test(it[0].pontos)],
  ['álcool 0,8 g/l → muito grave €500–2500, −5', { inf: 'alcool', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'valida', prob: 'nao', ateste: 'fez', aunid: 'gl', avaln: 0.8 },
    it => it[0].grav === 'mg' && it[0].min === 500 && /−5/.test(it[0].pontos)],
  ['álcool 1,2 g/l → crime (CP 292.º)', { inf: 'alcool', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'valida', prob: 'nao', ateste: 'fez', aunid: 'gl', avaln: 1.2 },
    it => it[0].tipo === 'crime' && /292/.test(it[0].punido)],
  ['probatório 0,2 g/l → grave', { inf: 'alcool', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'valida', prob: 'sim', ateste: 'fez', aunid: 'gl', avaln: 0.2 }, it => it[0].grav === 'grave'],
  ['probatório 0,19 g/l → sem contraordenação', { inf: 'alcool', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'valida', prob: 'sim', ateste: 'fez', aunid: 'gl', avaln: 0.19 }, it => it[0].tipo === 'nada'],
  ['probatório 0,5 g/l → muito grave', { inf: 'alcool', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'valida', prob: 'sim', ateste: 'fez', aunid: 'gl', avaln: 0.5 }, it => it[0].grav === 'mg'],
  ['pesado (profissional) 0,3 g/l → grave', { inf: 'alcool', veic: 'pesado_merc', uso: 'nenhum', hab: 'valida', prob: 'nao', ateste: 'fez', aunid: 'gl', avaln: 0.3 }, it => it[0].grav === 'grave'],
  ['táxi 0,3 g/l → grave', { inf: 'alcool', veic: 'ligeiro_pass', uso: 'taxi', hab: 'valida', prob: 'nao', ateste: 'fez', aunid: 'gl', avaln: 0.3 }, it => it[0].grav === 'grave'],
  ['TAE 0,35 mg/l × 2,3 = 0,805 g/l → muito grave', { inf: 'alcool', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'valida', prob: 'nao', ateste: 'fez', aunid: 'mgl', avaln: 0.35 }, it => it[0].grav === 'mg'],
  ['recusa → crime de desobediência', { inf: 'alcool', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'valida', prob: 'nao', ateste: 'recusou' }, it => it[0].tipo === 'crime' && /152\.º n\.º 3/.test(it[0].punido)],

  // --- Telemóvel (art.º 84.º) ---
  ['telemóvel na mão → grave €250–1250, −3', { inf: 'telemovel', veic: 'ligeiro_pass', hab: 'valida', prob: 'nao', tmarcha: 'sim', tmodo: 'mao' },
    it => it[0].grav === 'grave' && it[0].min === 250 && /−3/.test(it[0].pontos)],
  ['um auricular, sem manusear → sem infração', { inf: 'telemovel', veic: 'ligeiro_pass', hab: 'valida', prob: 'nao', tmarcha: 'sim', tmodo: 'auricular' }, it => it[0].tipo === 'nada'],

  // --- Cinto e crianças (art.º 82.º e 55.º) ---
  ['condutor sem cinto → leve €120–600', { inf: 'cinto', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'valida', prob: 'nao', cquem: 'condutor' }, it => it[0].grav === 'leve' && it[0].min === 120],
  ['passageiro menor sem cinto → grave, responde o condutor', { inf: 'cinto', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'valida', prob: 'nao', cquem: 'menor' }, it => it[0].grav === 'grave' && it[0].resp === 'condutor'],
  ['2 crianças sem cadeirinha → grave, por cada criança', { inf: 'cinto', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'valida', prob: 'nao', cquem: 'crianca', cprob: 'sem_sistema', cnumn: 2 },
    it => it[0].grav === 'grave' && it[0].porCada === 2 && /55\.º n\.º 1/.test(it[0].violado)],
  ['táxi, criança atrás sem cadeirinha → sem infração (55.º n.º 5)', { inf: 'cinto', veic: 'ligeiro_pass', uso: 'taxi', hab: 'valida', prob: 'nao', cquem: 'crianca', cprob: 'sem_sistema', cnumn: 1 }, it => it[0].tipo === 'nada'],
  ['bebé à frente, virado para trás, airbag desligado → sem infração', { inf: 'cinto', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'valida', prob: 'nao', cquem: 'crianca', cprob: 'frente', cfrente: 'a', cnumn: 1 }, it => it[0].tipo === 'nada'],
  ['criança à frente sem exceção → infração, gravidade a confirmar', { inf: 'cinto', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'valida', prob: 'nao', cquem: 'crianca', cprob: 'frente', cfrente: 'nenhuma', cnumn: 1 }, it => it[0].tipo === 'co' && it[0].grav === null],

  // --- Seguro (art.º 150.º, 145.º n.º 2 a), 162.º n.º 1 f) ---
  ['motociclo sem seguro → €500–2500, grave, titular, apreensão do veículo', { inf: 'seguro', veic: 'motociclo', hab: 'valida', prob: 'nao', sseg: 'nao_existe' },
    it => it[0].min === 500 && it[0].grav === 'grave' && it[0].resp === 'titular' && /162\.º n\.º 1 f\)/.test(it[0].apreendeVeiculo)],
  ['ciclomotor sem seguro → €250–1250', { inf: 'seguro', veic: 'ciclomotor', hab: 'valida', prob: 'nao', sseg: 'nao_existe' }, it => it[0].min === 250 && it[0].max === 1250],
  ['seguro existe mas não traz → 85.º n.º 1 c), €60–300', { inf: 'seguro', veic: 'pesado_merc', hab: 'valida', prob: 'nao', sseg: 'nao_traz' }, it => /85\.º n\.º 1 c\)/.test(it[0].violado) && it[0].min === 60],

  // --- Documentos (art.º 85.º) ---
  ['não traz a carta → 85.º n.º 1 b), €60–300', { inf: 'documentos', veic: 'ligeiro_pass', hab: 'valida', prob: 'nao', dqual: 'carta', dsit: 'nao_traz' }, it => /n\.º 1 b\)/.test(it[0].violado) && it[0].min === 60 && it[0].grav === 'leve'],
  ['id.gov verificada → sem infração', { inf: 'documentos', veic: 'ligeiro_pass', hab: 'valida', prob: 'nao', dqual: 'carta', dsit: 'app_ok' }, it => it[0].tipo === 'nada'],
  ['id.gov sem verificação → aviso de 5 dias', { inf: 'documentos', veic: 'ligeiro_pass', hab: 'valida', prob: 'nao', dqual: 'dua', dsit: 'app_falhou' }, it => it[0].tipo === 'aviso'],
  ['fotocópia autenticada do livrete → aceite (STJ 4/96)', { inf: 'documentos', veic: 'ligeiro_pass', hab: 'valida', prob: 'nao', dqual: 'dua', dsit: 'foto', dfoto: 'livrete' }, it => it[0].tipo === 'nada'],
  ['fotocópia da carta → não vale, auto', { inf: 'documentos', veic: 'ligeiro_pass', hab: 'valida', prob: 'nao', dqual: 'carta', dsit: 'foto' }, it => it[0].tipo === 'co'],
  ['motociclo sem ficha de inspeção → não é obrigatória', { inf: 'documentos', veic: 'motociclo', hab: 'valida', prob: 'nao', dqual: 'ficha', dsit: 'nao_traz' }, it => it[0].tipo === 'nada'],

  // --- Inspeção (DL 144/2012) ---
  ['ligeiro sem inspeção → €250–1250, titular', { inf: 'inspecao', veic: 'ligeiro_pass', hab: 'valida', prob: 'nao', isit: 'fora_prazo' }, it => it[0].min === 250 && it[0].resp === 'titular' && /14\.º n\.º 2 a\)/.test(it[0].punido)],
  ['motociclo → já não tem inspeção periódica (Lei 25/2025)', { inf: 'inspecao', veic: 'motociclo', hab: 'valida', prob: 'nao' }, it => it[0].tipo === 'nada'],
  ['falta injustificada à inspeção extraordinária → apreensão do veículo (162.º g)', { inf: 'inspecao', veic: 'ligeiro_merc', hab: 'valida', prob: 'nao', isit: 'extra', iextra_just: 'nao' }, it => /162\.º n\.º 1 g\)/.test(it[0].apreendeVeiculo || '')],

  // --- Habilitação ---
  ['sem carta, motociclo → crime, DL 2/98 art.º 3.º n.º 2', { inf: 'cinto', veic: 'motociclo', uso: 'nenhum', hab: 'sem', cquem: 'condutor' }, it => it[0].tipo === 'crime' && /n\.º 2/.test(it[0].punido)],
  ['sem carta, ciclomotor → crime, n.º 1', { inf: 'cinto', veic: 'ciclomotor', uso: 'nenhum', hab: 'sem', cquem: 'condutor' }, it => it[0].tipo === 'crime' && /n\.º 1$/.test(it[0].punido)],
  ['só AM/A1 a conduzir outra categoria → €700–3500, muito grave', { inf: 'cinto', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'outra_cat', habcat: 'AM_A1', cquem: 'condutor' }, it => it[0].min === 700 && it[0].max === 3500 && it[0].grav === 'mg'],
  ['carta caducada → €120–600', { inf: 'cinto', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'caducada', cquem: 'condutor' }, it => it[0].min === 120 && /130\.º n\.º 7/.test(it[0].punido)],
  ['carta revogada → falta de documento, €60–300', { inf: 'cinto', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'revogada', cquem: 'condutor' }, it => it[0].min === 60 && /85\.º n\.º 7/.test(it[0].punido)],
  ['carta estrangeira, residente há mais de 90 dias → €300–1500', { inf: 'cinto', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'estrangeira', habest: 'outro', habres: 'res_mais90', cquem: 'condutor' }, it => it[0].min === 300 && /125\.º n\.º 8/.test(it[0].punido)],
  ['carta da UE → sem infração de habilitação', { inf: 'cinto', veic: 'ligeiro_pass', uso: 'nenhum', hab: 'estrangeira', habest: 'ue', cquem: 'condutor' }, it => it.length === 1 && /cinto/.test(it[0].tit)]
];

(async () => {
  const b = await chromium.launch();
  const falhas = [];
  for (const novo of [false, true]) {
    const nome = novo ? 'NOVO' : 'CLASSICO';
    const ctx = await b.newContext({ ...devices['Pixel 5'], viewport: { width: 393, height: 820 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const erros = []; p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push('console: ' + m.text().slice(0, 150)); });
    await require('./sessao.js')(p);
    await p.addInitScript((novo) => { localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); if (novo) localStorage.setItem('sip_aspeto', 'novo'); }, novo);
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
    await p.evaluate(async () => { await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); fecharAvisoCentral(); });
    const ok = (cond, txt) => { if (!cond) falhas.push(`${nome}: ${txt}`); };

    // 1) Regras (só uma vez)
    if (!novo) {
      for (const [desc, r, f] of CASOS) {
        const it = await p.evaluate((r) => trAnalisar(r), r);
        let res; try { res = it.length && f(it); } catch (e) { res = false; }
        ok(res, `regra errada: ${desc} → ${JSON.stringify(it.map(x => [x.tipo, x.min, x.max, x.grav, x.punido]))}`);
      }
    }

    // 2) Ecrã: menu Mais
    await p.evaluate(() => abrirMenuMais()); await p.waitForTimeout(200);
    ok(await p.locator('#menuMaisTr').isVisible(), 'falta o botão 🚦 Trânsito no menu Mais');
    await p.click('#menuMaisTr'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => abaAtual() === 'transito'), 'menu Mais não abriu o Trânsito');
    await p.screenshot({ path: path.join(SAIDA, `transito_${nome.toLowerCase()}_inicio.png`) });
    await p.click('#trRaiz button:has-text("Começar")'); await p.waitForTimeout(150);
    const op = async (txt) => { await p.click(`#trRaiz .tr-op:has-text("${txt}")`); await p.waitForTimeout(80); };
    await p.screenshot({ path: path.join(SAIDA, `transito_${nome.toLowerCase()}_pergunta1.png`) });
    // Cenário: velocidade, ligeiro, carta válida não probatória, o condutor é o dono, localidade, 76 em 50, margem 5 → grave; não paga
    await op('Velocidade'); await op('Automóvel ligeiro de passageiros'); await op('Sim, tem carta portuguesa'); await op('Não');
    await op('Sim, o condutor é o dono'); await op('Dentro de uma localidade'); await op('O limite da via'); await op('Não');
    await p.fill('#trC_vlimite', '50'); await p.fill('#trC_vreg', '76'); await p.click('#trRaiz button:has-text("Continuar")'); await p.waitForTimeout(80);
    await p.screenshot({ path: path.join(SAIDA, `transito_${nome.toLowerCase()}_margem.png`) });
    await op('5 km/h ou 5 %');
    ok(/€120/.test(await p.locator('#trRaiz .tr-ajuda').innerText()), 'a pergunta do pagamento não mostra o valor mínimo (€120)');
    await op('Não paga nem deposita agora'); await op('Não');
    const txt = await p.locator('#trRaiz').innerText();
    ok(/Resultado/i.test(txt) && /€120 a €600/.test(txt) && /Grave/.test(txt), 'resultado sem coima €120 a €600 / Grave');
    ok(/Inibição de conduzir de 1 mês a 1 ano/.test(txt), 'falta a inibição');
    ok(/173\.º n\.º 4 c\)/.test(txt) && /Título de condução/.test(txt), 'apreensão errada (devia ser carta + DUA, 173.º n.º 4 c)');
    ok(/15 dias úteis/.test(txt) && /48 horas/.test(txt) && /5\.º dia útil/.test(txt), 'faltam as informações ao infrator');
    ok(/Código da infração/.test(txt) && /a confirmar/i.test(txt), 'falta o código «a confirmar»');
    await p.screenshot({ path: path.join(SAIDA, `transito_${nome.toLowerCase()}_resultado.png`), fullPage: true });
    // Voltar: botão da app e voltar do telemóvel
    await p.click('#trRaiz button:has-text("Alterar a última resposta")'); await p.waitForTimeout(80);
    ok(await p.evaluate(() => trEstado().passo === 'antigas'), 'o botão voltar não recuou uma pergunta');
    await p.evaluate(() => navRecuar()); await p.waitForTimeout(80);
    ok(await p.evaluate(() => trEstado().passo === 'paga' && abaAtual() === 'transito'), 'o voltar do telemóvel não recuou uma pergunta');
    await op('Paga já, pelo mínimo da coima'); await op('Não');
    const txt2 = await p.locator('#trRaiz').innerText();
    ok(/Receber o pagamento pelo mínimo: €120/.test(txt2) && !/Apreensão de documentos/.test(txt2), 'pagou, mas aparece apreensão / falta o pagamento');
    // Copiar e recomeçar
    await p.click('#trRaiz button:has-text("Novo cálculo")'); await p.waitForTimeout(80);
    ok(await p.evaluate(() => trEstado().passo === 'inf' && trEstado().H.length === 0), 'Novo cálculo não recomeçou');
    // Sair do separador e voltar mantém-se a funcionar
    await p.evaluate(() => abrirAba('definicoes')); await p.evaluate(() => abrirAba('transito')); await p.waitForTimeout(80);
    ok(await p.locator('#trRaiz .tr-op').count() === 7, 'ao voltar ao separador não aparecem as 7 infrações');

    ok(!erros.length, 'erros na página: ' + erros.join(' | '));
    await ctx.close();
  }
  await b.close();
  if (falhas.length) { console.log('FALHAS:\n- ' + falhas.join('\n- ')); console.log('TRANSITO: COM ERROS'); process.exit(1); }
  console.log(`Casos de regras conferidos: ${CASOS.length}`);
  console.log('TRANSITO: sem erros');
})().catch(e => { console.error(e); process.exit(1); });
