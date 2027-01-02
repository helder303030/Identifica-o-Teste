// 🚦 Trânsito — calculadora de procedimentos (transito.js), nos dois aspetos.
// 1) Regras: casos conferidos com a lei (Código da Estrada, DL 144/2012, DL 2/98, Código Penal).
// 2) Fluxograma e «O que preencher»: várias infrações, um só auto dos documentos, sanções antigas,
//    depósito (nunca pagamento no ato), guias certas (6 meses / 15 dias seguidos / percurso até ao destino),
//    aviso de apresentação só nos 3 casos (verificar a aplicação, seguro eletrónico, entregar para apreensão).
// 3) Ecrã: menu Mais, escolha múltipla, resultado, voltar (botão e voltar do telemóvel), recomeçar.
// Uso: node testes/transito.js   → tem de acabar em "TRANSITO: sem erros"
const { chromium, devices } = require('playwright');
const path = require('path');
const SAIDA = path.join(__dirname, 'saida');

// Respostas comuns (ligeiro, carta válida não probatória, o condutor é o dono)
const L = { veic: 'ligeiro_pass', hab: 'valida', prob: 'nao', dono: 'sim' };
const co = (x) => x.it.filter(i => i.tipo === 'co');
const tem = (L, re) => L.some(s => re.test(s));
const conta = (L, re) => L.filter(s => re.test(s)).length;
const window_opcoes_docs = (x) => JSON.stringify(x.ops.docs) === '["id"]';

// [descrição, respostas, verificação(x) → true]; x = { it: infrações, F: o que preencher, D: dinheiro, extra, dep, perg: perguntas, AP }
const CASOS = [
  // --- Velocidade (art.º 27.º n.º 2, 145.º, 146.º; margem da Portaria 352/2023) ---
  ['ligeiro, localidade, 75 em 50 com 5 → 20 km/h: leve €60–300', { ...L, infs: ['velocidade'], vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 75, vmar: '5' },
    x => x.it[0].tipo === 'co' && x.it[0].min === 60 && x.it[0].max === 300 && x.it[0].grav === 'leve' && /2 a\) 1\.º/.test(x.it[0].punido)],
  ['ligeiro, localidade, 76 em 50 → 21 km/h: grave €120–600, 145.º c)', { ...L, infs: ['velocidade'], vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 76, vmar: '5' },
    x => x.it[0].min === 120 && x.it[0].grav === 'grave' && /145\.º n\.º 1 c\)/.test(x.it[0].gravTxt) && /−2/.test(x.it[0].pontos)],
  ['ligeiro, fora, 160 em 90 com 5 % → 62 km/h: muito grave €300–1500', { ...L, infs: ['velocidade'], vloc: 'fora', vlim: 'via', vlimite: 90, vreg: 160, vmar: '5' },
    x => x.it[0].min === 300 && x.it[0].max === 1500 && x.it[0].grav === 'mg' && /−4/.test(x.it[0].pontos)],
  ['ligeiro, fora, 181 em 90 com 5 % → 81,95 km/h: muito grave €500–2500', { ...L, infs: ['velocidade'], vloc: 'fora', vlim: 'via', vlimite: 90, vreg: 181, vmar: '5' },
    x => x.it[0].min === 500 && x.it[0].max === 2500 && x.it[0].grav === 'mg'],
  ['pesado, fora, 106 em 80 com 5 % → 20,7 km/h: grave €120–600, n.º 2 b) 2.º', { ...L, infs: ['velocidade'], veic: 'pesado_merc', vloc: 'fora', vlim: 'via', vlimite: 80, vreg: 106, vmar: '5' },
    x => x.it[0].min === 120 && x.it[0].grav === 'grave' && /2 b\) 2\.º/.test(x.it[0].punido)],
  ['pesado, localidade, 61 em 50 com 5 → 6 km/h: leve', { ...L, infs: ['velocidade'], veic: 'pesado_pass', vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 61, vmar: '5' },
    x => x.it[0].grav === 'leve' && x.it[0].min === 60],
  ['limite próprio (reboque), fora, 110 em 80 → 24,5 km/h: coima do 1.º escalão, mas grave (145.º d)', { ...L, infs: ['velocidade'], vloc: 'fora', vlim: 'especial', vlimite: 80, vreg: 110, vmar: '5' },
    x => x.it[0].min === 60 && x.it[0].grav === 'grave' && /145\.º n\.º 1 d\)/.test(x.it[0].gravTxt)],
  ['zona de coexistência, muito grave → −5 pontos', { ...L, infs: ['velocidade'], vloc: 'dentro', vlim: 'via', vcoex: 'sim', vlimite: 20, vreg: 70, vmar: '5' },
    x => x.it[0].grav === 'mg' && /−5/.test(x.it[0].pontos)],
  ['dentro da margem: 54 em 50 com 5 → sem excesso, nada a preencher', { ...L, infs: ['velocidade'], vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 54, vmar: '5' },
    x => x.it[0].tipo === 'nada' && !x.F.length && !x.perg.includes('paga')],
  ['motociclo conta como ligeiro: localidade 71 em 50 com 7 → 14: leve', { ...L, infs: ['velocidade'], veic: 'motociclo', vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 71, vmar: '7' },
    x => x.it[0].grav === 'leve'],
  ['ciclomotor conta como «outros»: localidade 71 em 50 com 7 → 14: grave', { ...L, infs: ['velocidade'], veic: 'ciclomotor', vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 71, vmar: '7' },
    x => x.it[0].grav === 'grave' && /2 b\)/.test(x.it[0].punido)],

  // --- Álcool (art.º 81.º, 145.º l), 146.º j), Código Penal 292.º) ---
  ['álcool 0,49 g/l → sem contraordenação', { ...L, infs: ['alcool'], uso: 'nenhum', ateste: 'fez', aunid: 'gl', avaln: 0.49 }, x => x.it[0].tipo === 'nada' && !x.F.length],
  ['álcool 0,5 g/l → grave €250–1250, −3; notificação e impedimento de 12 horas', { ...L, infs: ['alcool'], uso: 'nenhum', ateste: 'fez', aunid: 'gl', avaln: 0.5 },
    x => x.it[0].grav === 'grave' && x.it[0].min === 250 && x.it[0].max === 1250 && /−3/.test(x.it[0].pontos) && tem(x.F, /resultado do teste de álcool/) && tem(x.F, /impedimento de conduzir por 12 horas/)],
  ['álcool 0,8 g/l → muito grave €500–2500, −5', { ...L, infs: ['alcool'], uso: 'nenhum', ateste: 'fez', aunid: 'gl', avaln: 0.8 },
    x => x.it[0].grav === 'mg' && x.it[0].min === 500 && /−5/.test(x.it[0].pontos)],
  ['álcool 1,2 g/l → crime (CP 292.º), auto de notícia por crime', { ...L, infs: ['alcool'], uso: 'nenhum', ateste: 'fez', aunid: 'gl', avaln: 1.2 },
    x => x.it[0].tipo === 'crime' && /292/.test(x.it[0].punido) && tem(x.F, /^Auto de notícia por detenção pelo crime de/)],
  ['probatório 0,2 g/l → grave', { ...L, infs: ['alcool'], uso: 'nenhum', prob: 'sim', ateste: 'fez', aunid: 'gl', avaln: 0.2 }, x => x.it[0].grav === 'grave'],
  ['probatório 0,19 g/l → sem contraordenação', { ...L, infs: ['alcool'], uso: 'nenhum', prob: 'sim', ateste: 'fez', aunid: 'gl', avaln: 0.19 }, x => x.it[0].tipo === 'nada'],
  ['probatório 0,5 g/l → muito grave', { ...L, infs: ['alcool'], uso: 'nenhum', prob: 'sim', ateste: 'fez', aunid: 'gl', avaln: 0.5 }, x => x.it[0].grav === 'mg'],
  ['pesado (profissional) 0,3 g/l → grave', { ...L, infs: ['alcool'], veic: 'pesado_merc', uso: 'nenhum', ateste: 'fez', aunid: 'gl', avaln: 0.3 }, x => x.it[0].grav === 'grave'],
  ['táxi 0,3 g/l → grave', { ...L, infs: ['alcool'], uso: 'taxi', ateste: 'fez', aunid: 'gl', avaln: 0.3 }, x => x.it[0].grav === 'grave'],
  ['TAE 0,35 mg/l × 2,3 = 0,805 g/l → muito grave', { ...L, infs: ['alcool'], uso: 'nenhum', ateste: 'fez', aunid: 'mgl', avaln: 0.35 }, x => x.it[0].grav === 'mg'],
  ['recusa → crime de desobediência, auto de notícia por detenção e impedimento', { ...L, infs: ['alcool'], uso: 'nenhum', ateste: 'recusou' }, x => x.it[0].tipo === 'crime' && /152\.º n\.º 3/.test(x.it[0].punido) && tem(x.F, /impedimento/) && tem(x.F, /^Auto de notícia por detenção pelo crime de.*/) && tem(x.F, /TIR/)],
  ['não pôde soprar, aguarda resultado → só colheita e impedimento, sem auto', { ...L, infs: ['alcool'], uso: 'nenhum', ateste: 'naopode', acolh: 'aguarda' },
    x => !co(x).length && tem(x.F, /^Pedido de colheita/) && tem(x.F, /impedimento/) && !x.perg.includes('paga')],
  ['não pôde soprar, relatório médico: influenciado → muito grave €500–2500 (81.º n.º 6 b)', { ...L, infs: ['alcool'], uso: 'nenhum', ateste: 'naopode', acolh: 'med_sim' },
    x => x.it[0].grav === 'mg' && x.it[0].min === 500 && /81\.º n\.º 6 b\)/.test(x.it[0].punido) && /146\.º j\)/.test(x.it[0].gravTxt)],
  ['não pôde soprar, análise ao sangue 0,9 g/l → muito grave, sem notificação do teste no ar', { ...L, infs: ['alcool'], uso: 'nenhum', ateste: 'naopode', acolh: 'sangue', avaln: 0.9 },
    x => x.it[0].grav === 'mg' && !tem(x.F, /resultado do teste de álcool/) && tem(x.F, /^Pedido de colheita/)],

  // --- Telemóvel (art.º 84.º) ---
  ['telemóvel na mão → grave €250–1250, −3', { ...L, infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao' },
    x => x.it[0].grav === 'grave' && x.it[0].min === 250 && /−3/.test(x.it[0].pontos)],
  ['um auricular, sem manusear → sem infração', { ...L, infs: ['telemovel'], tmarcha: 'sim', tmodo: 'auricular' }, x => x.it[0].tipo === 'nada'],

  // --- Cinto e crianças (art.º 82.º e 55.º) ---
  ['condutor sem cinto → leve €120–600', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['condutor'] }, x => x.it[0].grav === 'leve' && x.it[0].min === 120],
  ['passageiro menor sem cinto → grave, responde o condutor', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['menor'], cmenn: 1 }, x => x.it[0].grav === 'grave' && x.it[0].resp === 'condutor'],
  ['cinto: condutor sem cinto → 1.90.082.01.01; uso incorreto de dispositivo → 1.90.082.01.10', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['condutor'], ccm: 'dinc' }, x => x.it[0].cod === '1.90.082.01.10' && x.it[0].grav === 'leve'],
  ['cinto: passageiro adulto uso incorreto do cinto → 1.90.082.01.04, responde o passageiro', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['adulto'], cadn: 1, cam: 'inc' }, x => x.it[0].cod === '1.90.082.01.04' && x.it[0].resp === 'passageiro'],
  ['cinto: inimputável sem cinto → grave 2.90.082.01.06, −2 pontos', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['menor'], cmenn: 1, cmi: 'inimputavel' }, x => x.it[0].cod === '2.90.082.01.06' && x.it[0].grav === 'grave' && /2 pontos/.test(x.it[0].pontos)],
  ['cinto: menor com uso incorreto do cinto → leve 1.90.082.01.07, responde o condutor', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['menor'], cmenn: 1, cmm: 'inc' }, x => x.it[0].cod === '1.90.082.01.07' && x.it[0].grav === 'leve' && x.it[0].resp === 'condutor'],
  ['cinto: menor sem dispositivo → grave 2.90.082.01.13', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['menor'], cmenn: 1, cmm: 'dsem' }, x => x.it[0].cod === '2.90.082.01.13'],
  ['cinto: condutor sem cinto → 1.90.082.01.01', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['condutor'] }, x => x.it[0].cod === '1.90.082.01.01'],
  ['2 crianças sem cadeirinha → grave, um auto por cada criança', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['crianca'], cprob: 'sem_sistema', cnumn: 2 },
    x => x.it[0].grav === 'grave' && x.it[0].nAutos === 2 && /55\.º n\.º 1/.test(x.it[0].violado) && x.dep === 240 && tem(x.F, /× 2, um por cada criança/)],
  ['3 crianças sem cadeirinha → 3 autos, depósito €360', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['crianca'], cprob: 'sem_sistema', cnumn: 3 },
    x => x.it[0].nAutos === 3 && x.dep === 360 && conta(x.F, /^Auto de notícia por contra/) === 1 && tem(x.F, /× 3, um por cada criança.*€120 a €600 cada/)],
  ['2 passageiros menores sem cinto → 2 autos ao condutor, depósito €240', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['menor'], cmenn: 2 },
    x => x.it[0].nAutos === 2 && x.dep === 240 && tem(x.F, /× 2, um por cada passageiro menor/)],
  ['táxi, criança atrás sem cadeirinha → sem infração (55.º n.º 5)', { ...L, infs: ['cinto'], uso: 'taxi', cquem: ['crianca'], cprob: 'sem_sistema', cnumn: 1 }, x => x.it[0].tipo === 'nada'],
  ['bebé à frente, virado para trás, airbag desligado → sem infração', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['crianca'], cprob: 'frente', cfrente: 'a', cnumn: 1 }, x => x.it[0].tipo === 'nada'],
  ['criança à frente sem exceção → leve (não está no 145.º nem no 146.º)', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['crianca'], cprob: 'frente', cfrente: 'f12', cnumn: 1 }, x => x.it[0].tipo === 'co' && x.it[0].grav === 'leve' && /55\.º n\.º 2/.test(x.it[0].violado)],
  ['criança com menos de 3 anos em automóvel sem cintos → leve', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['crianca'], cprob: 'menos3_semcintos', cnumn: 1 }, x => x.it[0].grav === 'leve' && /55\.º n\.º 3/.test(x.it[0].violado)],
  ['táxi, criança à frente → infração do n.º 5, leve, código 1.90.055.05.01', { ...L, infs: ['cinto'], uso: 'taxi', cquem: ['crianca'], cprob: 'frente', cnumn: 1 }, x => x.it[0].tipo === 'co' && x.it[0].grav === 'leve' && /55\.º n\.º 5/.test(x.it[0].violado) && /^1\.90\.055\.05\.01 \(a confirmar/.test(x.it[0].cod) && x.it[0].notas.some(n => /Táxi/.test(n))],
  ['TVDE, criança à frente → código 1.90.055.05.02', { ...L, infs: ['cinto'], uso: 'tvde', cquem: ['crianca'], cprob: 'frente', cnumn: 1 }, x => x.it[0].cod === '1.90.055.05.02' && /TVDE/.test(x.it[0].auto)],
  ['bebé à frente virado para trás com airbag ativado → leve, 1.90.055.02.02', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['crianca'], cprob: 'frente', cfrente: 'f3air', cnumn: 1 }, x => x.it[0].grav === 'leve' && x.it[0].cod === '1.90.055.02.02' && /almofada de ar/.test(x.it[0].auto)],
  ['criança com deficiência em assento não prescrito → grave, 2.90.055.04.02', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['crianca'], cprob: 'def_presc', cnumn: 1 }, x => x.it[0].grav === 'grave' && x.it[0].cod === '2.90.055.04.02' && /55\.º n\.º 4/.test(x.it[0].violado)],
  ['2 crianças sem cadeirinha → texto do auto com «2 crianças»', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['crianca'], cprob: 'sem_sistema', cnumn: 2 }, x => x.it[0].cod === '2.90.055.01.01' && /transportava 2 crianças/.test(x.it[0].auto)],
  ['condutor e 3 passageiros adultos sem cinto → 1 auto ao condutor + 3 aos passageiros; depósito só do condutor', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['condutor', 'adulto'], cadn: 3 },
    x => co(x).length === 2 && x.it[1].resp === 'passageiro' && x.it[1].nAutos === 3 && x.dep === 120 && tem(x.F, /× 3, um por cada passageiro/)],
  ['só passageiros adultos → não pergunta o pagamento (sem depósito nem apreensão)', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['adulto'], cadn: 2 },
    x => !x.perg.includes('paga') && x.dep === 0 && tem(x.D, /Não se exige depósito/)],

  // --- Seguro (art.º 150.º, 145.º n.º 2 a), 162.º n.º 1 f) ---
  ['motociclo sem seguro → €500–2500, grave, titular, apreensão do veículo', { ...L, infs: ['seguro'], veic: 'motociclo', sseg: 'nao_existe' },
    x => x.it[0].min === 500 && x.it[0].grav === 'grave' && x.it[0].resp === 'titular' && tem(x.F, /^Auto de apreensão do veículo.*162\.º n\.º 1 f\)/)],
  ['ciclomotor sem seguro → €250–1250', { ...L, infs: ['seguro'], veic: 'ciclomotor', sseg: 'nao_existe' }, x => x.it[0].min === 250 && x.it[0].max === 1250],
  ['não traz o certificado de seguro → 85.º n.º 1 c), €60–300, sem aviso', { ...L, infs: ['seguro'], veic: 'pesado_merc', sseg: 'nao_traz' }, x => /85\.º n\.º 1 c\)/.test(x.it[0].violado) && x.it[0].min === 60 && !tem(x.F, /Aviso/)],
  ['seguro na aplicação, não verificável por falha do sistema → só aviso de apresentação, sem auto nem depósito', { ...L, infs: ['seguro'], sseg: 'eletronico_falhou' },
    x => !co(x).length && x.F.length === 1 && /^Aviso de apresentação.*comprovar que o seguro é válido.*não há auto/.test(x.F[0]) && !x.perg.includes('paga')],
  ['cópia do certificado de seguro → sem infração', { ...L, infs: ['seguro'], sseg: 'copia' }, x => x.it[0].tipo === 'nada' && !x.F.length],
  ['seguro: as opções são as 4 novas', { ...L, infs: ['seguro'] }, x => JSON.stringify(x.ops.sseg) === JSON.stringify(['nao_existe', 'nao_traz', 'eletronico_falhou', 'copia'])],

  // --- Documentos (art.º 85.º): um só auto, faltem um ou vários ---
  ['não traz a carta → 85.º n.º 1 b), €60–300', { ...L, infs: ['documentos'], docs: ['carta'], dsit_carta: 'nao_traz' },
    x => /n\.º 1 b\)/.test(x.it[0].violado) && x.it[0].min === 60 && x.it[0].grav === 'leve' && !tem(x.F, /Aviso/)],
  ['não traz a carta nem o DIV → UM só auto de €60', { ...L, infs: ['documentos'], docs: ['carta', 'dua'], dsit_carta: 'nao_traz', dsit_dua: 'nao_traz' },
    x => co(x).length === 1 && x.it[0].min === 60 && /n\.º 1 b\)/.test(x.it[0].violado) && /n\.º 2 a\) e b\)/.test(x.it[0].violado) && conta(x.F, /^Auto de notícia por contra/) === 1 && x.dep === 60],
  ['sem ficha de inspeção (infração Inspeção) + sem DIV → UM só auto de €60', { ...L, infs: ['inspecao', 'documentos'], isit: 'sem_ficha', docs: ['dua'], dsit_dua: 'nao_traz' },
    x => co(x).length === 1 && x.it[0].min === 60 && /n\.º 2 c\)/.test(x.it[0].violado) && x.dep === 60],
  ['não traz o documento (mesmo sem se confirmar que existe) → só auto, sem aviso', { ...L, infs: ['documentos'], docs: ['id'], dsit_id: 'nao_traz' },
    x => co(x).length === 1 && !tem(x.F, /Aviso/) && !x.perg.includes('dverif')],
  ['diz que tem na aplicação mas não a mostra (sem bateria) → conta como não trazer: auto, sem aviso', { ...L, infs: ['documentos'], docs: ['id'], dsit_id: 'app_sem' },
    x => co(x).length === 1 && x.it.find(i => i.tipo === 'co').min === 60 && !tem(x.F, /Aviso/)],
  ['id.gov verificada → sem infração', { ...L, infs: ['documentos'], docs: ['carta'], dsit_carta: 'app_ok' }, x => x.it[0].tipo === 'nada' && !co(x).length && !x.F.length],
  ['id.gov sem verificação → só aviso de apresentação, sem coima nem pagamento', { ...L, infs: ['documentos'], docs: ['dua'], dsit_dua: 'app_falhou' },
    x => !co(x).length && x.F.length === 1 && /^Aviso de apresentação/.test(x.F[0]) && !x.perg.includes('paga')],
  ['fotocópia autenticada do livrete → aceite (STJ 4/96)', { ...L, infs: ['documentos'], docs: ['dua'], dsit_dua: 'foto', dfoto_dua: 'livrete' }, x => x.it[0].tipo === 'nada' && !co(x).length],
  ['fotocópia da carta → não vale, auto', { ...L, infs: ['documentos'], docs: ['carta'], dsit_carta: 'foto' }, x => co(x).length === 1],
  ['motociclo: a ficha de inspeção não aparece na lista de documentos', { ...L, infs: ['documentos'], veic: 'motociclo' }, x => !x.ops.docs.includes('ficha') && x.ops.docs.includes('dua')],
  ['com a infração Seguro, o certificado não aparece na lista de documentos', { ...L, infs: ['seguro', 'documentos'] }, x => !x.ops.docs.includes('seguro') && x.ops.docs.includes('carta')],

  // --- Inspeção (DL 144/2012) ---
  ['ligeiro sem inspeção → €250–1250, titular', { ...L, infs: ['inspecao'], isit: 'fora_prazo' }, x => x.it[0].min === 250 && x.it[0].resp === 'titular' && /^Art\.º 116\.º n\.º 1 d\)$/.test(x.it[0].violado) && /^Art\.º 116\.º n\.º 3$/.test(x.it[0].punido) && tem(x.F, /infringido: Art\.º 116\.º n\.º 1 d\) do Código da Estrada; pune: Art\.º 116\.º n\.º 3 do Código da Estrada/)],
  ['não foi à reinspeção no prazo → €250–1250 + apreensão do veículo (162.º h) + DIV até ao destino', { ...L, infs: ['inspecao'], dono: 'nao', isit: 'reinsp', paga: 'nao', antigas: ['nenhuma'], apfis_div: 'fisico' },
    x => x.it[0].min === 250 && tem(x.F, /^Auto de apreensão do veículo.*162\.º n\.º 1 h\)/) && tem(x.F, /^Guia de substituição do DIV: só para o percurso/)],
  ['motociclo → já não tem inspeção periódica (Lei 25/2025)', { ...L, infs: ['inspecao'], veic: 'motociclo' }, x => x.it[0].tipo === 'nada'],
  ['falta injustificada à inspeção extraordinária → apreensão do veículo (162.º g)', { ...L, infs: ['inspecao'], veic: 'ligeiro_merc', isit: 'extra', iextra_just: 'nao' }, x => tem(x.F, /^Auto de apreensão do veículo.*162\.º n\.º 1 g\)/)],

  // --- Habilitação ---
  ['sem carta, motociclo → crime, DL 2/98 art.º 3.º n.º 2', { ...L, infs: ['cinto'], veic: 'motociclo', uso: 'nenhum', hab: 'sem', cquem: ['condutor'] }, x => x.it[0].tipo === 'crime' && /n\.º 2/.test(x.it[0].punido)],
  ['sem carta, ciclomotor → crime, n.º 1', { ...L, infs: ['cinto'], veic: 'ciclomotor', uso: 'nenhum', hab: 'sem', cquem: ['condutor'] }, x => x.it[0].tipo === 'crime' && /n\.º 1$/.test(x.it[0].punido)],
  ['só AM/A1 a conduzir outra categoria → €700–3500, muito grave', { ...L, infs: ['cinto'], uso: 'nenhum', hab: 'outra_cat', habcat: 'AM_A1', cquem: ['condutor'] }, x => x.it[0].min === 700 && x.it[0].max === 3500 && x.it[0].grav === 'mg'],
  ['carta caducada → €120–600', { ...L, infs: ['cinto'], uso: 'nenhum', hab: 'caducada', cquem: ['condutor'] }, x => x.it[0].min === 120 && /130\.º n\.º 7/.test(x.it[0].punido)],
  ['carta caducada → apreensão preventiva (159.º n.º 1 b), sem guia, mesmo que preste o depósito', { ...L, infs: ['cinto'], uso: 'nenhum', hab: 'caducada', cquem: ['condutor'], paga: 'deposita', antigas: ['nenhuma'], apfis_carta: 'fisico' },
    x => x.perg.includes('apfis_carta') && tem(x.F, /^Auto de apreensão preventiva da carta.*159\.º n\.º 1 b\)/) && !tem(x.F, /^Guia/) && tem(x.extra, /Não se passa guia/)],
  ['carta revogada → falta de documento, €60–300 (junta-se aos outros documentos)', { ...L, infs: ['cinto', 'documentos'], uso: 'nenhum', hab: 'revogada', cquem: ['condutor'], docs: ['id'], dsit_id: 'nao_traz' },
    x => co(x).length === 2 && co(x).some(i => i.min === 60 && /n\.º 1 a\)/.test(i.violado) && /n\.º 1 b\)/.test(i.violado)) && !x.ops.docs.includes('carta')],
  ['carta estrangeira, residente há mais de 90 dias → €300–1500', { ...L, infs: ['cinto'], uso: 'nenhum', hab: 'estrangeira', habest: 'outro', habres: 'res_mais90', cquem: ['condutor'] }, x => x.it[0].min === 300 && /125\.º n\.º 8/.test(x.it[0].punido)],
  ['carta da UE → sem infração de habilitação', { ...L, infs: ['cinto'], uso: 'nenhum', hab: 'estrangeira', habest: 'ue', cquem: ['condutor'] }, x => x.it.length === 1 && /cinto/.test(x.it[0].tit)],

  // --- Várias infrações: autos e coimas somam-se ---
  ['velocidade + telemóvel + documentos → 3 autos; depósito = soma dos mínimos', { ...L, infs: ['velocidade', 'telemovel', 'documentos'], vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 76, vmar: '5', tmarcha: 'sim', tmodo: 'mao', docs: ['id', 'nif'], dsit_id: 'nao_traz', dsit_nif: 'nao_traz' },
    x => co(x).length === 3 && x.dep === 120 + 250 + 60 && conta(x.F, /^Auto de notícia por contra/) === 3],

  // --- Apreensões e guias (art.º 173.º, 174.º, 161.º, 162.º) ---
  ['exemplo do dono: sem seguro + sem inspeção + falta documento + não paga + coimas antigas não pagas',
    { ...L, infs: ['seguro', 'inspecao', 'documentos'], sseg: 'nao_existe', isit: 'fora_prazo', docs: ['id'], dsit_id: 'nao_traz', paga: 'nao', antigas: ['coimas'], antpaga: 'nao', apfis_carta: 'fisico', apfis_div: 'fisico' },
    x => conta(x.F, /^Auto de notícia por contra/) === 3 && x.dep === 500 + 250 + 60
      && tem(x.F, /^Auto de apreensão do veículo/) && tem(x.F, /^Auto de apreensão da carta/) && tem(x.F, /^Guia de substituição da carta: 15 dias seguidos/)
      && !tem(x.F, /^Guia[^|]*6 meses/) && !tem(x.F, /^Guia de substituição do DIV: 15/) && tem(x.F, /^Guia de substituição do DIV: só para o percurso/) && x.perg.includes('apfis_carta') && x.perg.includes('apfis_div')],
  ['só a carta apreendida (telemóvel, não é o dono, não paga) → auto de apreensão da carta + guia de 6 meses, sem DIV',
    { ...L, dono: 'nao', infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'nao', antigas: ['nenhuma'], apfis_carta: 'fisico' },
    x => x.F.length === 3 && /^Auto de apreensão da carta/.test(x.F[1]) && /^Guia de substituição da carta: 6 meses/.test(x.F[2]) && !tem(x.F, /DIV/) && !x.perg.includes('apfis_div') && !x.perg.includes('antquem')],
  ['o condutor é o dono e não paga → carta e DIV (173.º n.º 4 c), guias de 6 meses',
    { ...L, infs: ['velocidade'], vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 76, vmar: '5', paga: 'nao', antigas: ['nenhuma'], apfis_carta: 'fisico', apfis_div: 'fisico' },
    x => tem(x.F, /^Auto de apreensão da carta.*173\.º n\.º 4 c\)/) && tem(x.F, /^Guia de substituição da carta: 6 meses/) && tem(x.F, /^Guia de substituição do DIV: 6 meses/) && !tem(x.F, /15 dias/)],
  ['presta o depósito → não se apreende nada e não pergunta onde estão os documentos',
    { ...L, infs: ['velocidade'], vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 76, vmar: '5', paga: 'deposita', antigas: ['nenhuma'] },
    x => !tem(x.F, /apreensão|Guia/) && !x.perg.includes('apfis_carta') && tem(x.D, /Receber o depósito: €120/) && !tem(x.D, /pagamento/)],
  ['no ato não há pagamento: só «presta o depósito» ou «não presta»', { ...L, infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao' },
    x => JSON.stringify(x.ops.paga) === JSON.stringify(['deposita', 'nao'])],
  ['não presta o depósito → informa: 48 horas (devolvido se ganhar) e depois 15 dias úteis pelo mínimo (não devolvido)', { ...L, dono: 'nao', infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'nao', antigas: ['nenhuma'], apfis_carta: 'fisico' },
    x => /48 horas.*devolvido/.test(x.info) && /15 dias úteis.*não é devolvido/.test(x.info) && tem(x.D, /Não prestou o depósito de €250/)],
  ['dono ausente: só as infrações do condutor contam para o depósito; seguro inexistente → veículo + DIV com guia até ao destino',
    { ...L, dono: 'nao', infs: ['seguro', 'telemovel'], sseg: 'nao_existe', tmarcha: 'sim', tmodo: 'mao', paga: 'nao', antigas: ['nenhuma'], apfis_carta: 'fisico', apfis_div: 'fisico' },
    x => x.dep === 250 && tem(x.F, /^Auto de apreensão da carta.*173\.º n\.º 4 a\)/) && tem(x.F, /^Guia de substituição do DIV: só para o percurso/) && !tem(x.F, /DIV: 6 meses/) && tem(x.D, /Infrações do dono/)],
  ['coimas antigas só do dono (que não conduz), não paga → DIV com guia de 15 dias, a carta fica',
    { ...L, dono: 'nao', infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'deposita', antigas: ['coimas'], antquem: 'dono', antpaga: 'nao', apfis_div: 'fisico' },
    x => tem(x.F, /^Guia de substituição do DIV: 15 dias seguidos/) && !tem(x.F, /carta de condução/) && !x.perg.includes('apfis_carta')],
  ['coimas antigas pagas agora → não se apreende por elas', { ...L, infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'deposita', antigas: ['coimas'], antpaga: 'sim' },
    x => !tem(x.F, /apreensão|Guia/) && tem(x.D, /coimas antigas/)],
  ['inibição por cumprir → apreensão efetiva da carta, sem guia', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['condutor'], paga: 'deposita', antigas: ['inibicao'], apfis_carta: 'fisico' },
    x => tem(x.F, /^Auto de apreensão da carta.*inibição/) && !tem(x.F, /^Guia/) && tem(x.extra, /Não se passa guia/)],
  ['apreensão de veículo por cumprir → auto de apreensão do veículo (174.º n.º 6), DIV até ao destino', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['condutor'], paga: 'deposita', antigas: ['veiculo'], apfis_div: 'fisico' },
    x => tem(x.F, /^Auto de apreensão do veículo.*174\.º n\.º 6/) && tem(x.F, /^Guia de substituição do DIV: só para o percurso/)],
  ['carta na aplicação → aviso para entregar (garantia de cumprimento); auto de apreensão e guia só na entrega', { ...L, dono: 'nao', infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'nao', antigas: ['nenhuma'], apfis_carta: 'app' },
    x => !tem(x.F, /apreensão da carta|^Guia/) && !tem(x.F, /^Na entrega/) && tem(x.depois, /^Se vier entregar a carta sem ter prestado o depósito nem pago: nessa altura, auto de apreensão e guia de substituição de 6 meses/) && !/A carta fica apreendida/.test(x.info) && /o documento fica apreendido e recebe uma guia/.test(x.info)
      && tem(x.F, /^Aviso de apresentação.*Para garantia de cumprimento.*85\.º n\.º 6 b\) e n\.º 8/) && x.AV.some(a => a.tipo === 'apre')],
  ['aviso para apreensão (carta na aplicação) + aviso para confirmação (DIV sem verificação) → 2 avisos separados, cada um com quantos documentos leva', { ...L, dono: 'nao', infs: ['telemovel', 'documentos'], tmarcha: 'sim', tmodo: 'mao', paga: 'nao', antigas: ['nenhuma'], apfis_carta: 'app', docs: ['dua'], dsit_dua: 'app_falhou' },
    x => x.F.filter(f => /^Aviso de apresentação/.test(f)).length === 2 && tem(x.F, /^Aviso de apresentação de documentos para APREENSÃO.*aviso 1 de 2.*1 documento.*carta de condução/) && tem(x.F, /^Aviso de apresentação de documentos para CONFIRMAÇÃO.*aviso 2 de 2.*documento do veículo/) && /Recebe 2 avisos de apresentação/.test(x.info)],
  ['2 documentos para confirmação → um só aviso, a dizer que leva 2 documentos', { ...L, infs: ['documentos'], docs: ['dua', 'id'], dsit_dua: 'app_falhou', dsit_id: 'app_falhou' },
    x => x.F.filter(f => /^Aviso de apresentação/.test(f)).length === 1 && tem(x.F, /^Aviso de apresentação de documentos para CONFIRMAÇÃO: 5 dias — 2 documentos.*Um só aviso com 2 documentos/) && /confirmação \(2 documentos\)/.test(x.info)],
  // --- Bicicletas e trotinetas (art.º 96.º, 112.º, 121.º n.º 6, 85.º n.º 3, 147.º n.º 3) ---
  ['bicicleta sem carta, telemóvel → €125–625 (metade, art.º 96.º), grave, apreensão do veículo em vez de inibição, sem pontos; não pergunta dono, uso nem probatório', { veic: 'bicicleta', hab: 'nao_precisa', infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x).length === 1 && x.it[0].min === 125 && x.it[0].max === 625 && x.it[0].grav === 'grave' && /art\.º 96\.º/.test(x.it[0].punido) && /Apreensão do veículo.*147\.º/.test(x.it[0].sancao) && /Não perde pontos/.test(x.it[0].pontos)
      && !x.perg.includes('dono') && !x.perg.includes('uso') && !x.perg.includes('prob') && !x.perg.includes('vtec') && x.dep === 125],
  ['trotineta (dentro dos limites) com carta, álcool 1,0 g/l → €250–1250, muito grave, inibição e pontos', { veic: 'trotineta', vtec: 'sim', hab: 'valida', infs: ['alcool'], ateste: 'fez', aunid: 'gl', avaln: 1.0 },
    x => x.it[0].min === 250 && x.it[0].max === 1250 && x.it[0].grav === 'mg' && /Inibição/.test(x.it[0].sancao) && /−5/.test(x.it[0].pontos)],
  ['bicicleta, álcool 1,3 g/l → continua a ser crime (CP art.º 292.º)', { veic: 'bicicleta', hab: 'nao_precisa', infs: ['alcool'], ateste: 'fez', aunid: 'gl', avaln: 1.3 },
    x => x.it[0].tipo === 'crime' && /292/.test(x.it[0].punido)],
  ['trotineta acima de 0,25 kW / 25 km/h → art.º 112.º n.º 6, €60–300 (sem reduzir), grave 145.º n.º 2 b), apreensão imediata do veículo, sem DIV', { veic: 'trotineta', vtec: 'nao', hab: 'nao_precisa', infs: ['telemovel'], tmarcha: 'nao', paga: 'nao', antigas: ['nenhuma'] },
    x => co(x).some(i => /112\.º n\.º 6/.test(i.violado) && i.min === 60 && i.max === 300 && i.grav === 'grave' && /145\.º n\.º 2 b\)/.test(i.gravTxt)) && tem(x.F, /^Auto de apreensão do veículo.*112\.º n\.º 7/) && !x.perg.includes('apfis_div') && !x.perg.includes('apfis_carta') && tem(x.extra, /Velocípede sem carta/)],
  ['bicicleta com motor acima dos limites → art.º 112.º n.º 8 (com o n.º 6)', { veic: 'bici_motor', vtec: 'nao', hab: 'valida', infs: ['telemovel'], tmarcha: 'nao' },
    x => co(x).some(i => /112\.º n\.º 8/.test(i.violado) && i.min === 60)],
  // v426: fora dos limites — código pelo tipo e pelo motivo, sem «a confirmar» do seguro/matrícula/carta, autos para a ANSR em 48 h
  ['v426 autoequilibrado a mais de 25 km/h → 2.90.112.06.06, só auto do 112.º e apreensão, autos à ANSR em 48 h', { veic: 'trotineta', vtec: 'nao', vtipo: 'autoeq', vmot: 'vel', hab: 'nao_precisa', infs: ['seguro'] },
    x => co(x).some(i => i.cod === '2.90.112.06.06' && i.notas.some(n => /48 horas/.test(n) && /ANSR/.test(n)) && !i.notas.some(n => /seguro, matrícula, carta\) e se/.test(n)))
      && x.it.some(i => i.tipo === 'nada' && i.notas.some(n => /sem auto de seguro/.test(n))) && x.perg.includes('vtipo') && x.perg.includes('vmot')],
  ['v426 bicicleta com motor que não corta ao deixar de pedalar → 2.90.112.08.02', { veic: 'bici_motor', vtec: 'nao', vmot: 'ped', hab: 'valida', infs: ['telemovel'], tmarcha: 'nao' },
    x => co(x).some(i => i.cod === '2.90.112.08.02') && !x.perg.includes('vtipo')],
  ['v426 trotineta dentro dos limites → não pergunta o tipo nem o motivo', { veic: 'trotineta', vtec: 'sim', hab: 'nao_precisa', infs: ['telemovel'], tmarcha: 'nao' },
    x => !x.perg.includes('vtipo') && !x.perg.includes('vmot')],
  // v426: tacógrafo (DL 84/2026, art.º 16.º e 61.º) — lei especial: sem depósito do art.º 173.º, sem inibição nem pontos, auto para o IMT
  ['v426 tacógrafo manipulado + cartão de outro + cartão substituído → 3 autos para o IMT, apreensões do art.º 61.º, pagamento voluntário', { ...L, veic: 'pesado_merc', infs: ['tacografo'], tsit: ['t16_2b', 't16_4b', 't16_5c'] },
    x => x.it.filter(i => i.tipo === 'coe').length === 3 && x.it.some(i => i.punido === 'Art.º 16.º n.º 2 b) do DL 84/2026' && /€1500 a €4500.*€1500 a €7500/.test(i.coimaTxt) && /empresa/.test(i.respTxt) && /IMT/.test(i.ent))
      && x.it.some(i => i.punido === 'Art.º 16.º n.º 4 b) do DL 84/2026' && i.min === 750 && i.max === 2250 && /condutor/.test(i.respTxt))
      && conta(x.F, /^Auto de notícia por contraordenação \|/) === 3 && conta(x.F, /^Auto de apreensão do cartão tacográfico/) === 1 && tem(x.F, /^Auto de apreensão dos documentos do veículo/)
      && tem(x.D, /art\.º 61\.º n\.º 7/) && x.dep === 0 && !x.perg.includes('paga')],
  // v427: tempos de condução, pausas e repouso (DL 84/2026, art.os 42.º a 60.º; processo da ACT)
  ['v427 condução diária de 12 h (limite 9 h) → muito grave, art.º 43.º n.º 1 c), ACT, 20 UC a 300 UC, imobilização e apreensão das folhas', { ...L, veic: 'pesado_merc', infs: ['tacografo'], tsit: ['a43_1'], tt_a43_1: 'c', tagr: 'nao' },
    x => x.it.filter(i => i.tipo === 'coe').length === 1 && x.it[0].punido === 'Art.º 43.º n.º 1 c) do DL 84/2026' && /^Muito grave/.test(x.it[0].gravTxt) && x.it[0].min === 2040 && x.it[0].max === 61200
      && /^20 UC a 300 UC \(€2040 a €30 600\) por negligência, ou 45 UC a 600 UC .* por dolo/.test(x.it[0].coimaTxt) && /ACT/.test(x.it[0].ent) && /empregador/.test(x.it[0].respTxt)
      && tem(x.F, /^Impedir o condutor de continuar a conduzir e imobilizar o veículo/) && tem(x.F, /^Apreender as folhas de registo/) && x.dep === 0 && !x.perg.includes('paga')],
  ['v427 condução diária de 14 h + mercadorias perigosas → agravada 30 % e 20 % (a confirmar a soma)', { ...L, veic: 'pesado_merc', infs: ['tacografo'], tsit: ['a43_1'], tt_a43_1: 'd', tagr: 'sim' },
    x => x.it[0].min === 3182.4 && x.it[0].notas.some(n => /30 %/.test(n)) && x.it[0].notas.some(n => /20 %/.test(n)) && x.it[0].notas.some(n => /um a seguir ao outro/.test(n))],
  ['v427 pausa em falta (menos de 5 h) → leve, 2 UC a 9 UC; pesado de passageiros agrava sem perguntar', { ...L, veic: 'pesado_pass', infs: ['tacografo'], tsit: ['a45'], tt_a45: 'a' },
    x => x.it[0].punido === 'Art.º 45.º a) do DL 84/2026' && /^Leve/.test(x.it[0].gravTxt) && x.it[0].min === 265.2 && !x.perg.includes('tagr')],
  ['v427 condução noturna sem segundo condutor 4 h 30 → art.º 48.º n.º 3 b), muito grave', { ...L, veic: 'pesado_pass', infs: ['tacografo'], tsit: ['a48_3'], tt_a48_3: 'b' },
    x => x.it[0].punido === 'Art.º 48.º n.º 3 b) do DL 84/2026' && /^Muito grave/.test(x.it[0].gravTxt)],
  ['v427 sem as horas respondidas → pergunta as horas e ainda não há auto', { ...L, veic: 'pesado_merc', infs: ['tacografo'], tsit: ['a46_1'] },
    x => x.perg.includes('tt_a46_1') && x.perg.includes('tagr') && x.it.filter(i => i.tipo === 'coe').length === 0],
  ['v427 não apresentou o cartão (ACT) + IMT → dois autos, nota da sobreposição, sem imobilização', { ...L, veic: 'pesado_merc', infs: ['tacografo'], tsit: ['t16_5b', 'a55_2b'], tagr: 'nao' },
    x => x.it.filter(i => i.tipo === 'coe').length === 2 && x.it.some(i => i.punido === 'Art.º 55.º n.º 2 b) do DL 84/2026' && i.notas.some(n => /16\.º n\.º 5 b\)/.test(n)))
      && !tem(x.F, /^Impedir o condutor/) && !tem(x.F, /^Apreender as folhas/)],
  ['v427 repouso diário reduzido de 7 h 30 + comutação incorreta → grave e grave, uma só apreensão das folhas', { ...L, veic: 'pesado_merc', infs: ['tacografo'], tsit: ['a46_2', 'a59'], tt_a46_2: 'b', tagr: 'nao' },
    x => x.it.filter(i => /^Grave/.test(i.gravTxt || '')).length === 2 && conta(x.F, /^Apreender as folhas/) === 1 && conta(x.F, /^Impedir o condutor/) === 1],
  // v430: destacamento e AETR (DL 84/2026, art.os 27.º a 32.º; ACT)
  ['v430 veículo de país terceiro sem registo manual (AETR) → art.º 27.º n.º 2, muito grave, ACT, sem imobilização', { ...L, veic: 'pesado_merc', infs: ['tacografo'], tsit: ['a27'], tagr: 'nao' },
    x => x.it.length === 1 && x.it[0].punido === 'Art.º 27.º n.º 2 do DL 84/2026' && /^Muito grave \(DL 84\/2026, art\.º 27\.º n\.º 2\)/.test(x.it[0].gravTxt) && x.it[0].min === 2040 && /ACT/.test(x.it[0].ent)
      && !tem(x.F, /^Impedir o condutor/) && !tem(x.F, /^Apreender as folhas/)],
  ['v430 sem declaração de destacamento válida + não apresentada → dois autos, nota das 48 horas e da sobreposição', { ...L, veic: 'pesado_merc', infs: ['tacografo'], tsit: ['a30_6b', 'a30_6c'], tagr: 'nao' },
    x => x.it.filter(i => i.tipo === 'coe').length === 2 && x.it.some(i => i.punido === 'Art.º 30.º n.º 6 b) do DL 84/2026' && i.notas.some(n => /48 horas.*20 %/.test(n)))
      && x.it.some(i => i.punido === 'Art.º 30.º n.º 6 c) do DL 84/2026' && i.notas.some(n => /32\.º n\.º 5 a\)/.test(n) && /tacógrafo inteligente/.test(n)))],
  ['v430 declaração de destacamento incompleta → grave, 6 UC a 40 UC', { ...L, veic: 'pesado_merc', infs: ['tacografo'], tsit: ['a30_5a'], tagr: 'nao' },
    x => /^Grave/.test(x.it[0].gravTxt) && x.it[0].min === 612 && /^6 UC a 40 UC/.test(x.it[0].coimaTxt)],
  // v431: organização do tempo de trabalho (DL 84/2026, art.os 18.º a 25.º; coimas do Código do Trabalho, art.os 554.º e 555.º)
  ['v431 trabalho semanal de 72 h → art.º 21.º n.º 6 c), muito grave, escalões do Código do Trabalho (20 UC a 600 UC), apreensão dos registos, sem imobilização', { ...L, veic: 'pesado_merc', infs: ['tacografo'], tsit: ['o21'], tt_o21: 'c', tagr: 'nao' },
    x => x.it.length === 1 && x.it[0].punido === 'Art.º 21.º n.º 6 c) do DL 84/2026' && /^Muito grave/.test(x.it[0].gravTxt) && x.it[0].min === 2040 && x.it[0].max === 61200
      && /554\.º n\.º 4.*menos de €500 000: 20 a 40 UC por negligência, 45 a 95 UC por dolo.*€10 000 000 ou mais: 90 a 300 UC.*300 a 600 UC.*Sem trabalhadores ao serviço: 10 a 25 UC/.test(x.it[0].coimaTxt)
      && x.it[0].notas.some(n => /volume de negócios/.test(n)) && tem(x.F, /^Apreender as folhas/) && !tem(x.F, /^Impedir o condutor/)],
  ['v431 intervalo de 15 min em 10 h de trabalho → art.º 23.º n.º 5 c); leve do art.º 19.º n.º 4 com 2 UC a 15 UC', { ...L, veic: 'pesado_merc', infs: ['tacografo'], tsit: ['o23b', 'o19_4'], tt_o23b: 'c', tagr: 'nao' },
    x => x.it.some(i => i.punido === 'Art.º 23.º n.º 5 c) do DL 84/2026' && /^Muito grave/.test(i.gravTxt)) && x.it.some(i => /^Leve/.test(i.gravTxt) && i.min === 204 && i.max === 1530)],
  ['v431 pesado de passageiros sem suporte de registo → muito grave agravado 30 %', { ...L, veic: 'pesado_pass', infs: ['tacografo'], tsit: ['o19_6a'] },
    x => x.it[0].min === 2652 && /26 a 52 UC por negligência/.test(x.it[0].coimaTxt)],
  ['v426 tacógrafo + velocidade → o depósito é só o da velocidade', { ...L, veic: 'pesado_merc', infs: ['velocidade', 'tacografo'], vloc: 'fora', vlim: 'via', vlimite: 80, vreg: 106, vmar: '5', tsit: ['t16_5d'] },
    x => x.dep === 120 && x.it.some(i => i.tipo === 'coe' && i.min === 600) && x.perg.includes('paga')],
  // v426: táxi (DL 101/2023, Lei 6/2013, Lei 37/2007)
  ['v426 táxi sem licença a bordo + CMT não afixado + fumar → notificações de 8 dias, entidades certas, sem depósito', { ...L, infs: ['taxis'], xsit: ['tx35h', 'mt22', 'tb_fumar'] },
    x => x.it.filter(i => i.tipo === 'coe').length === 3 && x.it.some(i => /36\.º n\.º 3/.test(i.coimaTxt) && /[Aa]utoridade de transportes/.test(i.ent) && /alvará/.test(i.respTxt))
      && x.it.some(i => i.punido === 'Art.º 22.º da Lei 6/2013' && /IMT/.test(i.ent)) && x.it.some(i => /25\.º n\.º 1 a\) da Lei 37\/2007/.test(i.punido) && i.min === 150 && i.max === 500 && /ASAE/.test(i.ent))
      && tem(x.F, /^Notificação do motorista para apresentar a licença de táxi no prazo de 8 dias/) && tem(x.F, /CMT \(8 dias úteis\)/) && tem(x.D, /^Táxi e TVDE: não se aplica o depósito/) && x.dep === 0],
  ['v426 táxi: recusa de serviço do motorista (Lei 6/2013) avisa que a mesma conduta está no DL 101/2023', { ...L, infs: ['taxis'], xsit: ['mt2a'] },
    x => x.it.some(i => i.min === 50 && i.max === 150 && i.notas.some(n => /35\.º n\.º 1 q\)/.test(n)))],
  ['v426 táxi sem dístico de proibição de fumar → grave (RJCE), operador', { ...L, infs: ['taxis'], xsit: ['tb_distico'] },
    x => x.it.some(i => /25\.º n\.º 2 a\)/.test(i.punido) && i.min === 650 && /operador/.test(i.respTxt))],
  // v429: extintor no táxi e no TVDE (RCE art.º 30.º n.º 1 b) e n.º 12; Lei 30/2006 art.º 35.º n.º 2)
  ['v429 táxi sem extintor → RCE art.º 30.º, coima €4,99 a €24,94, quem responde e decide a confirmar, sem depósito', { ...L, infs: ['taxis'], xsit: ['txex_sem'] },
    x => x.it.filter(i => i.tipo === 'coe').length === 1 && /30\.º n\.º 1 b\) do Regulamento do Código da Estrada/.test(x.it[0].violado) && /35\.º n\.º 2 da Lei 30\/2006/.test(x.it[0].punido)
      && x.it[0].min === 4.99 && x.it[0].max === 24.94 && /^A confirmar/.test(x.it[0].ent) && x.it[0].notas.some(n => /a confirmar/.test(n)) && x.dep === 0],
  ['v429 TVDE com extintor de 1 kg → Despacho 15680/2002 n.º 11, nota do transporte público', { ...L, infs: ['tvde'], vsit: ['tvex_kg'] },
    x => /n\.º 11 do Despacho 15680\/2002/.test(x.it[0].violado) && x.it[0].notas.some(n => /transporte público de passageiros/.test(n))],
  // v426: TVDE (Lei 45/2018 com a Lei 59/2026)
  ['v426 TVDE sem dístico + sem certificado a bordo → art.º 25.º n.º 2 o) e m), dístico atual até à portaria', { ...L, infs: ['tvde'], vsit: ['tv25o', 'tv25m'] },
    x => x.it.some(i => i.punido === 'Art.º 25.º n.º 2 o) da Lei 45/2018' && /€250 a €4500.*€5000 a €44 000/.test(i.coimaTxt) && i.notas.some(n => /1205-A\/2018/.test(n) && /interdição/.test(n)))
      && x.it.some(i => i.punido === 'Art.º 25.º n.º 2 m) da Lei 45/2018' && /motorista/.test(i.respTxt)) && x.dep === 0],
  ['bicicleta sem documento de identificação → art.º 85.º n.º 3, €60–300 (a confirmar), só se pergunta o documento de identificação', { veic: 'bicicleta', hab: 'nao_precisa', infs: ['documentos'], docs: ['id'], dsit_id: 'nao_traz' },
    x => co(x).length === 1 && /85\.º n\.º 3/.test(x.it[0].violado) && x.it[0].min === 60 && window_opcoes_docs(x)],
  ['bicicleta com seguro, cinto e inspeção marcados → «não se aplica», sem autos', { veic: 'bicicleta', hab: 'nao_precisa', infs: ['seguro', 'cinto', 'inspecao', 'cintos_inst'] },
    x => co(x).length === 0 && x.it.filter(i => i.tipo === 'nada' && /não se aplica a velocípedes/.test(i.tit)).length === 4 && !x.perg.includes('sseg') && !x.perg.includes('cquem') && !x.perg.includes('isit')],
  ['bicicleta, sentido proibido (C1) → €30–150', { veic: 'bicicleta', hab: 'nao_precisa', infs: ['sinais'], snl: ['C1'], sae: 'outra' },
    x => x.it[0].min === 30 && x.it[0].max === 150 && x.it[0].grav === 'grave'],
  ['tem carta mas não a traz e não presta o depósito → auto do art.º 85.º + aviso para apreensão; guia só na entrega', { ...L, dono: 'nao', infs: ['documentos'], docs: ['carta'], dsit_carta: 'nao_traz', paga: 'nao', antigas: ['nenhuma'] },
    x => !x.perg.includes('apfis_carta') && co(x).length === 1 && !tem(x.F, /^Auto de apreensão da carta|^Guia/) && tem(x.depois, /^Se vier entregar a carta.*173\.º n\.º 5/) && !tem(x.F, /^Na entrega/) && tem(x.F, /^Aviso de apresentação.*carta de condução/i) && /entregar a carta de condução/.test(x.info)],
  ['traz guia de 6 meses válida e não presta o depósito → apreende-se a guia e passa-se nova de 6 meses, com referência a todos os autos', { ...L, dono: 'nao', infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'nao', antigas: ['nenhuma'], apfis_carta: 'guia6' },
    x => tem(x.F, /^Auto de apreensão da guia de substituição de 6 meses.*fica junto deles/) && tem(x.F, /^Nova guia de substituição da carta: 6 meses, com referência a todos os autos/)],
  ['traz guia de 6 meses e tem coimas antigas por pagar → apreende-se a guia e passa-se a de 15 dias', { ...L, dono: 'nao', infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'nao', antigas: ['coimas'], antquem: 'condutor', antpaga: 'nao', apfis_carta: 'guia6' },
    x => tem(x.F, /^Auto de apreensão da guia de substituição de 6 meses/) && tem(x.F, /^Guia de substituição da carta: 15 dias seguidos.*Apreende-se a guia de 6 meses/) && !tem(x.F, /^Nova guia/)],
  ['já traz guia de 15 dias e volta a não pagar → o veículo é apreendido; DIV só até ao destino', { ...L, infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'nao', antigas: ['coimas'], antpaga: 'nao', apfis_carta: 'guia15', apfis_div: 'fisico' },
    x => tem(x.F, /^Auto de apreensão do veículo.*guia de substituição de 15 dias/) && tem(x.F, /^Guia de substituição do DIV: só para o percurso/) && !tem(x.F, /^Guia de substituição do DIV: (6 meses|15 dias)/) && tem(x.F, /sobrepõe-se/)],
  ['veículo apreendido (sem seguro, infração do dono que conduz) e não presta o depósito → só o DIV, sem guia de 6 meses (a apreensão do veículo sobrepõe-se); a carta fica', { ...L, infs: ['seguro'], sseg: 'nao_existe', paga: 'nao', antigas: ['nenhuma'], apfis_div: 'fisico' },
    x => tem(x.F, /^Auto de apreensão do documento do veículo.*sobrepõe-se/) && tem(x.F, /^Guia de substituição do DIV: só para o percurso/) && !tem(x.F, /^Guia de substituição do DIV: 6 meses/) && !tem(x.F, /carta/) && !x.perg.includes('apfis_carta')],
  ['veículo apreendido + telemóvel (o condutor é o dono) e não presta o depósito → carta com guia de 6 meses; DIV só até ao destino', { ...L, infs: ['seguro', 'telemovel'], sseg: 'nao_existe', tmarcha: 'sim', tmodo: 'mao', paga: 'nao', antigas: ['nenhuma'], apfis_carta: 'fisico', apfis_div: 'fisico' },
    x => x.dep === 750 && tem(x.F, /^Guia de substituição da carta: 6 meses/) && tem(x.F, /^Guia de substituição do DIV: só para o percurso/) && !tem(x.F, /^Guia de substituição do DIV: 6 meses/)],
  ['DIV na aplicação e não presta o depósito (o condutor é o dono) → aviso para entregar o DIV; carta apreendida já', { ...L, infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'nao', antigas: ['nenhuma'], apfis_carta: 'fisico', apfis_div: 'app' },
    x => tem(x.F, /^Auto de apreensão da carta/) && tem(x.depois, /^Se vier entregar o DIV.*guia de substituição de 6 meses/) && !tem(x.F, /^Na entrega|apreensão do documento do veículo/) && tem(x.F, /^Aviso de apresentação.*documento do veículo/i)],
  ['não entrega em 5 dias a carta que não trazia → auto de falta de documento €60', { ...L, dono: 'nao', infs: ['documentos'], docs: ['carta'], dsit_carta: 'nao_traz', paga: 'nao', antigas: ['nenhuma'] },
    x => tem(x.F, /^Aviso de apresentação.*auto de falta de documento, €60 a €300/) && !tem(x.F, /a confirmar/)],
  ['inibição por cumprir e traz guia de 6 meses → apreende-se a guia, sem passar outra', { ...L, dono: 'nao', infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'deposita', antigas: ['inibicao'], apfis_carta: 'guia6' },
    x => tem(x.F, /^Auto de apreensão da guia de substituição de 6 meses/) && !tem(x.F, /^(Nova )?[Gg]uia de substituição da carta/) && tem(x.extra, /não se passa outra/) && !tem(x.extra, /a confirmar/)],
  ['carta estrangeira (UE), não presta o depósito → pergunta a residência', { ...L, dono: 'nao', hab: 'estrangeira', habest: 'ue', infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'nao', antigas: ['nenhuma'] },
    x => x.perg.includes('estres') && !x.perg.includes('apfis_carta')],
  ['carta estrangeira, não reside → só o auto, a carta não é apreendida', { ...L, dono: 'nao', hab: 'estrangeira', habest: 'ue', estres: 'nao', infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'nao', antigas: ['nenhuma'] },
    x => !x.perg.includes('apfis_carta') && !tem(x.F, /carta de condução|Guia/) && tem(x.extra, /não reside.*não é apreendida/)],
  ['carta estrangeira, reside → apreende-se como a portuguesa', { ...L, dono: 'nao', hab: 'estrangeira', habest: 'ue', estres: 'sim', infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'nao', antigas: ['nenhuma'], apfis_carta: 'fisico' },
    x => tem(x.F, /^Auto de apreensão da carta/) && tem(x.F, /^Guia de substituição da carta: 6 meses/)],
  ['carta estrangeira de não residente (185 dias) → não pergunta de novo a residência, não apreende', { ...L, dono: 'nao', hab: 'estrangeira', habest: 'outro', habres: 'nr_ate185', infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'nao', antigas: ['nenhuma'] },
    x => !x.perg.includes('estres') && !x.perg.includes('apfis_carta')],
  ['guia de 15 dias da carta, coimas só do condutor, que não é o dono → o carro fica; apreende-se a guia e passa-se outra de 15 dias', { ...L, dono: 'nao', infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'nao', antigas: ['coimas'], antquem: 'condutor', antpaga: 'nao', apfis_carta: 'guia15' },
    x => !tem(x.F, /apreensão do veículo/) && tem(x.F, /^Auto de apreensão da guia de substituição de 15 dias.*não é apreendido/) && tem(x.F, /^Guia de substituição da carta: 15 dias seguidos/) && !x.perg.includes('apfis_div')],
  ['guia de 15 dias do DIV (coimas do dono, que não conduz) → veículo apreendido', { ...L, dono: 'nao', infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao', paga: 'deposita', antigas: ['coimas'], antquem: 'dono', antpaga: 'nao', apfis_div: 'guia15' },
    x => tem(x.F, /^Auto de apreensão do veículo/) && tem(x.F, /^Guia de substituição do DIV: só para o percurso/)],
  ['os artigos dos autos aparecem como do Código da Estrada (infringido e pune)', { ...L, infs: ['velocidade'], vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 76, vmar: '5', paga: 'deposita', antigas: ['nenhuma'] },
    x => tem(x.F, /infringido: Art\.º 27\.º n\.º 1 do Código da Estrada.*pune: Art\.º 27\.º n\.º 2 a\) 2\.º do Código da Estrada/)],
  ['nenhum auto de contraordenação usa artigos de fora do Código da Estrada', { ...L, infs: ['inspecao', 'documentos', 'cinto'], uso: 'nenhum', isit: 'reinsp', docs: ['id'], dsit_id: 'nao_traz', cquem: ['crianca'], cprob: 'sem_sistema', cnumn: 1, paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x).every(i => /^Art\.º/.test(i.violado) && /^Art\.º/.test(i.punido) && !/DL /.test(i.violado + i.punido))],
  ['informar o infrator: um bloco por infração (álcool grave: inibição, pontos, contraprova, impedimento; documentos: leve, arquivado)', { ...L, infs: ['alcool', 'documentos'], uso: 'nenhum', ateste: 'fez', aunid: 'gl', avaln: 0.6, docs: ['id'], dsit_id: 'nao_traz', paga: 'nao', antigas: ['nenhuma'], apfis_carta: 'fisico', apfis_div: 'fisico' },
    x => /condução sob influência de álcool.*grave.*inibição de conduzir de 1 mês a 1 ano.*3 pontos.*contraprova.*12 horas/i.test(x.info) && /Falta de documentos.*leve.*arquivado/.test(x.info) && /Em geral.*48 horas/.test(x.info)],
  ['informar o infrator: passageiro adulto → em nome do passageiro, sem depósito', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['adulto'], cadn: 1 },
    x => /em nome do passageiro/.test(x.info) && !/48 horas/.test(x.info)],
  // --- v350: habilitação, estupefacientes, detetor, capacete, cintos instalados ---
  ['cinto: pune o art.º 82.º n.º 7 (texto atual)', { ...L, infs: ['cinto'], uso: 'nenhum', cquem: ['condutor'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].punido === 'Art.º 82.º n.º 7'],
  ['só «Carta», sem nenhuma carta → crime, sem pedir documentos em falta', { ...L, infs: ['habilitacao'], hab: 'sem', paga: 'nao', antigas: ['nenhuma'] },
    x => x.it.length === 1 && x.it[0].tipo === 'crime' && !x.perg.includes('docs') && tem(x.F, /^Auto de notícia por detenção pelo crime de/) && !tem(x.F, /^Auto de detenção/) && tem(x.F, /TIR/)],
  ['só «Carta», carta válida → sem infração', { ...L, infs: ['habilitacao'] },
    x => x.it.length === 1 && x.it[0].tipo === 'nada' && !x.F.length],
  ['inibido por decisão da ANSR → crime de desobediência qualificada (138.º n.º 3; CP 348.º n.º 2)', { ...L, infs: ['habilitacao'], hab: 'inibido', habinib: 'admin', paga: 'nao', antigas: ['nenhuma'] },
    x => x.it[0].tipo === 'crime' && /138\.º n\.º 3/.test(x.it[0].violado) && /348\.º n\.º 2/.test(x.it[0].punido) && !x.perg.includes('apfis_carta')],
  ['proibido por sentença → crime do art.º 353.º do Código Penal (138.º n.º 2)', { ...L, infs: ['habilitacao'], hab: 'inibido', habinib: 'judicial' },
    x => x.it[0].tipo === 'crime' && /138\.º n\.º 2/.test(x.it[0].violado) && /353\.º/.test(x.it[0].punido)],
  ['carta cassada → 130.º n.º 1 d) / n.º 7, €120, a confirmar', { ...L, infs: ['habilitacao'], hab: 'cassada', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 120 && co(x)[0].punido === 'Art.º 130.º n.º 7' && /130\.º n\.º 1 d\)/.test(co(x)[0].violado)],
  ['licença de aprendizagem em aula → sem infração; sozinho → crime', { ...L, infs: ['habilitacao'], hab: 'aprendizagem', habapr: 'ensino' },
    x => x.it[0].tipo === 'nada'],
  ['licença de aprendizagem, sozinho → crime de condução sem habilitação legal', { ...L, infs: ['habilitacao'], hab: 'aprendizagem', habapr: 'sozinho' },
    x => x.it[0].tipo === 'crime' && /DL 2\/98/.test(x.it[0].punido)],
  ['carta suspeita de ser falsa → apreensão preventiva (159.º n.º 1 a) e guia de condução (159.º n.º 2), sem perguntar onde está', { ...L, infs: ['habilitacao'], hab: 'falsa' },
    x => tem(x.F, /^Auto de apreensão preventiva da carta.*159\.º n\.º 1 a\)/) && tem(x.F, /^Guia de condução.*159\.º n\.º 2/) && !x.perg.includes('apfis_carta') && /guia de condução/.test(x.info)],
  ['carta ilegível → apreensão preventiva (159.º n.º 1 c) e guia de condução', { ...L, infs: ['habilitacao'], hab: 'ilegivel' },
    x => tem(x.F, /^Auto de apreensão preventiva da carta.*159\.º n\.º 1 c\)/) && tem(x.F, /^Guia de condução/)],
  ['carta estrangeira sem a idade mínima → 125.º n.º 5 / n.º 8, €300', { ...L, infs: ['habilitacao'], hab: 'estrangeira', habest: 'ue', habest5: 'idade', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 300 && co(x)[0].punido === 'Art.º 125.º n.º 8'],
  ['carta estrangeira cassada ou suspensa → crime de condução sem habilitação legal (a confirmar)', { ...L, infs: ['habilitacao'], hab: 'estrangeira', habest: 'ue', habest5: 'invalida' },
    x => x.it[0].tipo === 'crime' && /125\.º n\.º 5/.test(x.it[0].violado)],
  ['carta estrangeira caducada há menos de 10 anos → contraordenação 125.º n.º 8, €300 (Acórdão STJ 13/2025)', { ...L, infs: ['habilitacao'], hab: 'estrangeira', habest: 'ocde', habocde: 'sim', habest5: 'caducada', habcad: 'menos10', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 300 && co(x)[0].max === 1500 && co(x)[0].punido === 'Art.º 125.º n.º 8' && !x.it.some(i => i.tipo === 'crime') && x.perg.includes('habcad')],
  ['carta estrangeira caducada há 10 anos ou mais → crime', { ...L, infs: ['habilitacao'], hab: 'estrangeira', habest: 'ocde', habocde: 'sim', habest5: 'caducada', habcad: 'mais10' },
    x => x.it[0].tipo === 'crime' && /10 anos ou mais/.test(x.it[0].tit)],
  ['carta B num motociclo sem as condições → 123.º n.º 3 c), €500, muito grave', { ...L, infs: ['habilitacao'], veic: 'motociclo', hab: 'outra_cat', habcat: 'B_moto', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 500 && co(x)[0].grav === 'mg' && /123\.º n\.º 3 c\)/.test(co(x)[0].punido)],
  ['estupefacientes: rastreio positivo, aguarda confirmação → só notificação, 48 horas', { ...L, infs: ['estupefacientes'], erast: 'positivo', econf: 'aguarda' },
    x => x.it[0].tipo === 'aviso' && !co(x).length && tem(x.F, /48 horas/) && /48 horas/.test(x.info)],
  ['estupefacientes: confirmado → 81.º n.º 6 b), €500, muito grave 146.º m), −5 pontos', { ...L, infs: ['estupefacientes'], erast: 'positivo', econf: 'positivo', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 500 && co(x)[0].grav === 'mg' && /146\.º m\)/.test(co(x)[0].gravTxt) && /−5/.test(co(x)[0].pontos)],
  ['estupefacientes: sem condições de conduzir com segurança → crime (CP 292.º n.º 2)', { ...L, infs: ['estupefacientes'], erast: 'positivo', econf: 'sem_seguranca' },
    x => x.it[0].tipo === 'crime' && /292\.º n\.º 2/.test(x.it[0].punido) && tem(x.F, /^Auto de notícia por detenção pelo crime de.*/) && tem(x.F, /TIR/)],
  ['estupefacientes: recusa → crime de desobediência; negativo → nada', { ...L, infs: ['estupefacientes'], erast: 'recusou' },
    x => x.it[0].tipo === 'crime' && /152\.º n\.º 3/.test(x.it[0].punido)],
  ['detetor de radar retirado no local → €500, auto de apreensão do aparelho', { ...L, infs: ['detetor'], drem: 'sim', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 500 && co(x)[0].punido === 'Art.º 84.º n.º 5' && tem(x.F, /^Auto de apreensão do aparelho/) && !tem(x.F, /DIV/)],
  ['detetor que não se consegue retirar → apreensão do DIV e guia para os percursos (161.º n.º 5)', { ...L, infs: ['detetor'], drem: 'nao', paga: 'deposita', antigas: ['nenhuma'] },
    x => tem(x.F, /^Auto de apreensão do documento do veículo \(DIV\), até à remoção/) && tem(x.F, /^Guia de substituição do DIV: para os percursos.*161\.º n\.º 5/)],
  ['capacete: condutor de motociclo → 82.º n.º 3 / n.º 7, €120, leve', { ...L, infs: ['capacete'], veic: 'motociclo', kexc: 'nao', kquem: ['condutor'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 120 && co(x)[0].grav === 'leve' && co(x)[0].violado === 'Art.º 82.º n.º 3' && co(x)[0].punido === 'Art.º 82.º n.º 7'],
  ['capacete: passageiro menor → grave (145.º n.º 1 p), responde o condutor', { ...L, infs: ['capacete'], veic: 'ciclomotor', kexc: 'nao', kquem: ['menor'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'grave' && co(x)[0].resp === 'condutor'],
  ['capacete: condutor de motociclo mal ajustado → 1.90.082.03.11; passageiro de quadriciclo com uso incorreto → 1.90.082.03.29', { ...L, infs: ['capacete'], veic: 'triquadri', ktq: 'quadriciclo', kexc: 'nao', kquem: ['adulto'], kma: 'incorreto', antigas: ['nenhuma'] },
    x => co(x)[0].cod === '1.90.082.03.29' && co(x)[0].resp === 'passageiro' && /quadriciclo/.test(co(x)[0].auto)],
  ['capacete: condutor de motociclo não ajustado → 1.90.082.03.11', { ...L, infs: ['capacete'], veic: 'motociclo', kexc: 'nao', kquem: ['condutor'], kmc: 'ajuste', antigas: ['nenhuma'] },
    x => co(x)[0].cod === '1.90.082.03.11'],
  ['capacete: passageiro menor em triciclo → grave 2.90.082.03.23; condutor sem capacete → 1.90.082.03.17', { ...L, infs: ['capacete'], veic: 'triquadri', ktq: 'triciclo', kexc: 'nao', kquem: ['menor', 'condutor'], kmc: 'sem', antigas: ['nenhuma'] },
    x => co(x).some(i => i.cod === '2.90.082.03.23' && i.grav === 'grave') && co(x).some(i => i.cod === '1.90.082.03.17')],
  ['capacete: passageiro inimputável em ciclomotor → grave 2.90.082.03.08', { ...L, infs: ['capacete'], veic: 'ciclomotor', kexc: 'nao', kquem: ['menor'], kmi: 'inimputavel', antigas: ['nenhuma'] },
    x => co(x)[0].cod === '2.90.082.03.08' && co(x)[0].grav === 'grave' && /inimputável/.test(co(x)[0].auto)],

  ['capacete: automóvel ligeiro → não é obrigatório; caixa rígida → exceção', { ...L, infs: ['capacete'] },
    x => x.it[0].tipo === 'nada' && !x.perg.includes('kquem')],
  ['veículo sem cintos instalados → €250, responde o titular, veículo apreendido até inspeção extraordinária', { ...L, infs: ['cintos_inst'], paga: 'deposita', antigas: ['nenhuma'], apfis_div: 'fisico' },
    x => co(x)[0].min === 250 && co(x)[0].resp === 'titular' && tem(x.F, /^Auto de apreensão do veículo.*114\.º n\.º 6/) && tem(x.F, /^Guia de substituição do DIV: só para o percurso/)],
  // --- v351: sinais (RST) ---
  ['STOP → art.º 21.º e 23.º a) do RST, €120, muito grave (146.º n), −4 pontos; no auto «do RST»', { ...L, infs: ['sinais'], snl: ['B2'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 120 && co(x)[0].grav === 'mg' && /146\.º n\)/.test(co(x)[0].gravTxt) && /−4/.test(co(x)[0].pontos) && tem(x.F, /infringido: Art\.º 21\.º do RST \(sinal B2\); pune: Art\.º 23\.º a\) do RST;/) && !tem(x.F, /RST do Código/) && !x.perg.includes('sae')],
  ['cedência de passagem B1 fora de autoestrada → grave; em autoestrada → muito grave (146.º h)', { ...L, infs: ['sinais'], snl: ['B1'], sae: 'ae', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'mg' && /146\.º h\)/.test(co(x)[0].gravTxt)],
  ['sentido proibido em via com 2 vias por sentido → muito grave (146.º g)', { ...L, infs: ['sinais'], snl: ['C1'], sc1exc: 'nao', sae: 'vias2', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'mg' && /146\.º g\)/.test(co(x)[0].gravTxt) && co(x)[0].min === 60],
  ['luz vermelha + linha contínua → dois autos, depósito €240, ambos muito graves', { ...L, infs: ['sinais'], snl: ['S1v', 'M1t'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x).length === 2 && x.dep === 240 && co(x).every(i => i.grav === 'mg') && co(x).some(i => i.punido === 'Art.º 76.º a) i) do RST')],
  ['só pisar a linha mista (M3) → leve, €120, código 1.89.060.01.09; proibido virar à esquerda → grave, código 2.89.024.01.38', { ...L, infs: ['sinais'], snl: ['C11b', 'M3p'], sae: 'outra', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x).find(i => /M3/.test(i.violado)).grav === 'leve' && co(x).find(i => /C11b/.test(i.violado)).grav === 'grave' && tem(x.F, /código 1\.89\.060\.01\.09/) && tem(x.F, /código 2\.89\.024\.01\.38/)],
  ['sentido proibido com painel «exceto…» → leve, código 1.89.024.01.02, sem perguntar a via', { ...L, infs: ['sinais'], snl: ['C1'], sc1exc: 'sim', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'leve' && co(x)[0].cod === '1.89.024.01.02' && !x.perg.includes('sae')],
  ['luz amarela → leve €60; não parar ao agente na fiscalização → art.º 4.º n.º 3, €500', { ...L, infs: ['sinais'], snl: ['S1a', 'AGf'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'leve' && co(x)[0].min === 60 && co(x)[1].min === 500 && /4\.º n\.º 3/.test(co(x)[1].punido)],
  // --- v355: restantes sinais do RST e estacionamento sinalizado ---
  ['C3b (pesados) → art.º 24.º e 26.º n.º 1 do RST, €60–300, leve', { ...L, infs: ['sinais'], snl: ['C3b'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 60 && co(x)[0].max === 300 && co(x)[0].grav === 'leve' && /26\.º n\.º 1 do RST/.test(co(x)[0].punido) && /sinal C3b/.test(co(x)[0].violado)],
  ['C15 estacionamento proibido → €30–150; deficientes → CE 50.º, grave (145.º q)', { ...L, infs: ['sinais'], snl: ['C15', 'Pdef'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 30 && co(x)[1].min === 60 && co(x)[1].grav === 'grave' && /145\.º n\.º 1 q\)/.test(co(x)[1].gravTxt) && /50\.º n\.º 2/.test(co(x)[1].punido)],
  ['via BUS (D6) → €120–600 (29.º n.º 1 do RST); passadeira (M11) → CE 49.º, grave (145.º o)', { ...L, infs: ['sinais'], snl: ['D6', 'M11'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 120 && /29\.º n\.º 1 do RST/.test(co(x)[0].punido) && co(x)[1].grav === 'grave' && /49\.º n\.º 3/.test(co(x)[1].punido)],
  ['distância (C10) → sanção do CE (18.º n.º 4), grave; luz vermelha intermitente (S8) → €120, muito grave', { ...L, infs: ['sinais'], snl: ['C10', 'S8'], sae: 'outra', paga: 'deposita', antigas: ['nenhuma'] },
    x => /18\.º n\.º 4/.test(co(x)[0].punido) && co(x)[0].grav === 'grave' && co(x)[1].min === 120 && co(x)[1].grav === 'mg'],
  ['sentido obrigatório (D1) → leve, como na codificação (v424), com os códigos D1a a D1e e a nota das orientações; sem pergunta da autoestrada', { ...L, infs: ['sinais'], snl: ['D1'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'leve' && co(x)[0].min === 60 && /1\.89\.027\.01\.01 \(D1a\)/.test(co(x)[0].cod) && /1\.89\.027\.01\.05 \(D1e\)/.test(co(x)[0].cod) && tem(co(x)[0].notas, /Há orientações que a consideram grave/) && !x.perg.includes('sae')],
  // --- v424: códigos da codificação do RST (tabela separada, transito_codigos_rst.js) ---
  ['RST: STOP (B2) e sentido proibido (C1) → códigos do RST, sem «a confirmar»', { ...L, infs: ['sinais'], snl: ['B2', 'C1'], sae: 'outra', sc1exc: 'nao', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].cod === '3.89.021.01.04' && co(x)[1].cod === '2.89.024.01.01' && co(x).every(i => !i.codNota)],
  ['RST: cedência (B1) em autoestrada → muito grave, códigos da autoestrada e da via equiparada', { ...L, infs: ['sinais'], snl: ['B1'], sae: 'ae', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'mg' && /146\.º h\)/.test(co(x)[0].gravTxt) && /3\.89\.021\.01\.02 \(autoestrada\)/.test(co(x)[0].cod) && /3\.89\.021\.01\.03 \(via equiparada\)/.test(co(x)[0].cod)],
  ['RST: proibido virar à esquerda (C11b) em autoestrada → muito grave, código a confirmar (a codificação não o tem)', { ...L, infs: ['sinais'], snl: ['C11b'], sae: 'ae', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'mg' && /^2\.89\.024\.01\.38 \(em autoestrada, muito grave: código a confirmar\)$/.test(co(x)[0].cod) && tem(co(x)[0].notas, /não tem código próprio/)],
  ['RST: sentido proibido (C1) em via com 2 vias em cada sentido → 146.º g), código a confirmar', { ...L, infs: ['sinais'], snl: ['C1'], sae: 'vias2', sc1exc: 'nao', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'mg' && /146\.º g\)/.test(co(x)[0].gravTxt) && /nesta via, muito grave: código a confirmar/.test(co(x)[0].cod)],
  ['RST: carros de mão (C3j) → equiparado a peão, €10–50 (art.º 26.º n.º 2)', { ...L, infs: ['sinais'], snl: ['C3j'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 10 && co(x)[0].max === 50 && /26\.º n\.º 2/.test(co(x)[0].punido) && co(x)[0].cod === '1.89.024.01.13' && !co(x)[0].codNota],
  ['RST: raias oblíquas (M17) → €60–300 pela lei (art.º 65.º b), código 1.89.064.01.01 sem «a confirmar»', { ...L, infs: ['sinais'], snl: ['M17'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 60 && co(x)[0].max === 300 && co(x)[0].cod === '1.89.064.01.01' && !co(x)[0].codNota && !tem(co(x)[0].notas, /a confirmar/)],
  ['RST: semáforo vermelho (S1) e seta verde (S2/S4) → muito grave com código; seta leve como na codificação', { ...L, infs: ['sinais'], snl: ['S1v', 'S2d'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].cod === '3.89.069.01.01' && !co(x)[0].codNota && co(x)[1].grav === 'leve' && co(x)[1].min === 120 && /1\.89\.070\.01\.01/.test(co(x)[1].cod) && tem(co(x)[1].notas, /Há orientações/)],
  ['crime (sem carta) → auto de notícia por detenção; não há carta para apreender', { ...L, infs: ['telemovel'], hab: 'sem', tmarcha: 'sim', tmodo: 'mao', paga: 'nao', antigas: ['nenhuma'] },
    x => tem(x.F, /^Auto de notícia por detenção pelo crime de/) && !tem(x.F, /^Auto de detenção/) && tem(x.F, /TIR/) && !x.perg.includes('apfis_carta') && tem(x.extra, /não há título de condução para apreender/)],
  // --- v364: paragem e estacionamento ---
  ['estacionamento, condutor ausente, passeio impedindo peões → €60–300, leve, titular; sem perguntas da carta, do dono, do depósito nem das sanções antigas', { infs: ['estacionamento'], veic: 'ligeiro_pass', epres: 'ausente', esit: ['e49f_imp'] },
    x => co(x).length === 1 && co(x)[0].min === 60 && co(x)[0].max === 300 && co(x)[0].grav === 'leve' && co(x)[0].resp === 'titular' && /49\.º n\.º 3/.test(co(x)[0].punido)
      && !x.perg.includes('hab') && !x.perg.includes('dono') && !x.perg.includes('paga') && !x.perg.includes('antigas') && tem(co(x)[0].notas, /171\.º n\.º 2/) && tem(co(x)[0].notas, /164\.º n\.º 1 c\) e n\.º 2 d\)/)],
  ['ausente: estacionamento + sem seguro → sem carta, dono nem depósito; autos indiretos ao titular, destacável, sem apreensão', { infs: ['estacionamento', 'seguro'], veic: 'ligeiro_pass', epres: 'ausente', esit: ['e49f_imp'], sseg: 'nao_existe' },
    x => !x.perg.includes('hab') && !x.perg.includes('dono') && !x.perg.includes('paga') && !x.perg.includes('antigas') && co(x).length === 2 && co(x).every(i => i.resp === 'titular')
      && tem(x.F, /^Auto de notícia por contraordenação indireto/) && tem(x.F, /^Destacável deixado na viatura/) && !x.F.some(f => /apreensão do veículo/.test(f)) && x.ops.sseg.includes('nao_local') && !x.ops.sseg.includes('nao_traz')],
  ['ausente: só seguro → pergunta se o condutor está presente; «não se encontra no local» → sem auto', { infs: ['seguro'], veic: 'ligeiro_pass', epres: 'ausente', sseg: 'nao_local' },
    x => x.perg.includes('epres') && !x.perg.includes('hab') && co(x).length === 0 && x.it.some(i => i.tipo === 'nada')],
  ['presente: seguro continua igual (apreensão do veículo)', { ...L, infs: ['seguro'], epres: 'sim', sseg: 'nao_existe', paga: 'deposita', antigas: ['nenhuma'] },
    x => x.F.some(f => /apreensão do veículo/.test(f))],
  ['estacionamento, condutor presente: passadeira → grave (145.º o); deficientes → grave (145.º q); depósito ao condutor', { ...L, infs: ['estacionamento'], epres: 'sim', esit: ['e49d_nas', 'e50f_def'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x).length === 2 && co(x).every(i => i.grav === 'grave' && i.resp === 'condutor' && i.min === 60) && /145\.º n\.º 1 o\)/.test(co(x)[0].gravTxt) && /145\.º n\.º 1 q\)/.test(co(x)[1].gravTxt) && x.perg.includes('paga')],
  ['fora da localidade, de noite na faixa → €250–1250, muito grave (146.º b); autoestrada na berma → €120–600, grave (145.º g)', { ...L, infs: ['estacionamento'], epres: 'sim', esit: ['e49_2bn', 'eae_bm'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 250 && co(x)[0].grav === 'mg' && /146\.º b\)/.test(co(x)[0].gravTxt) && co(x)[1].min === 120 && co(x)[1].grav === 'grave' && /72\.º n\.º 3/.test(co(x)[1].punido)],
  ['autocaravana: pernoita em Rede Natura → 50.º-A, €120–600; mais de 48 horas → €60–300', { ...L, infs: ['estacionamento'], epres: 'sim', esit: ['e50A_1', 'e50A_2'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 120 && co(x)[0].max === 600 && /50\.º-A n\.º 4/.test(co(x)[0].punido) && co(x)[1].min === 60],
  ['zona paga sem pagar → 71.º n.º 2 a), €30–150; bicicleta → metade', { infs: ['estacionamento'], veic: 'bicicleta', hab: 'nao_precisa', epres: 'sim', esit: ['e71d'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 15 && /71\.º n\.º 2 a\)/.test(co(x)[0].punido)],
  // --- v365: respostas do dono (prints da codificação) ---
  ['passadeira sem impedir peões → €30–150 grave; passagem de velocípedes → €30–150 grave; 5 m antes → leve', { ...L, infs: ['estacionamento'], epres: 'sim', esit: ['e49d_nasl', 'e49d_vel', 'e49d_antes'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x).length === 3 && co(x)[0].min === 30 && co(x)[0].grav === 'grave' && co(x)[1].min === 30 && co(x)[1].grav === 'grave' && co(x)[2].min === 30 && co(x)[2].grav === 'leve'],
  ['lugar «em carga», elétrico sem carregar → €60–300, 50.º n.º 1 f); desbloquear → €300–1500 com nota do crime de dano', { ...L, infs: ['estacionamento'], epres: 'sim', esit: ['e50f_elc', 'e164'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 60 && /50\.º n\.º 1 f\)/.test(co(x)[0].violado) && co(x)[1].min === 300 && tem(co(x)[1].notas, /212\.º/)],
  ['condutor ausente → passo «deixar no veículo o destacável do auto»', { infs: ['estacionamento'], veic: 'ligeiro_pass', epres: 'ausente', esit: ['e50b_fila'] },
    x => co(x)[0].resp === 'titular' && co(x)[0].min === 30],
  // --- v366: passageiros, portas e carga; pesos e dimensões ---
  ['3 pessoas a mais da lotação → 3 autos de €60–300 ao condutor, imobilização; depósito €180', { ...L, infs: ['passageiros'], psit: ['p54_3l'], pn_lot: 3, paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].nAutos === 3 && co(x)[0].min === 60 && co(x)[0].resp === 'condutor' && /54\.º n\.º 6/.test(co(x)[0].punido) && x.dep === 180 && tem(co(x)[0].notas, /imobilizado/)],
  // --- v367: acidente, triângulo e colete ---
  ['acidente: não deu a identificação → €120–600 leve; saiu do local com feridos sem socorro e foi ele que causou → muito grave (146.º q) + crime CP 200.º n.º 2', { ...L, infs: ['acidente'], asit: ['a89_id', 'a89_2'], aaux: 'causou', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 120 && co(x)[0].grav === 'leve' && co(x)[1].min === 500 && co(x)[1].grav === 'mg' && /146\.º q\)/.test(co(x)[1].gravTxt) && x.it.some(i => i.tipo === 'crime' && /200\.º n\.º 2/.test(i.punido))],
  ['saiu do local, socorro já prestado → só contraordenação, sem crime', { ...L, infs: ['acidente'], asit: ['a89_2'], aaux: 'nao', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x).length === 1 && !x.it.some(i => i.tipo === 'crime')],
  ['sem triângulo nem colete → 2 coimas de €60–300; não colocou o triângulo em autoestrada → muito grave (146.º c)', { ...L, infs: ['acidente'], asit: ['a88_tri', 'a88_col', 'a88_2'], aae: 'ae', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x).length === 3 && co(x).filter(i => i.min === 60 && i.resp === 'titular').length === 2 && co(x).some(i => i.min === 120 && i.grav === 'mg' && /146\.º c\)/.test(i.gravTxt) && i.cod === '3.86.088.02.02')],
  ['não colocou o triângulo fora da autoestrada → grave (145.º m), código 2.86.088.02.01', { ...L, infs: ['acidente'], asit: ['a88_2'], aae: 'outra', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'grave' && /145\.º n\.º 1 m\)/.test(co(x)[0].gravTxt) && co(x)[0].cod === '2.86.088.02.01'],
  ['motociclo sem triângulo → não se aplica', { ...L, infs: ['acidente'], veic: 'motociclo', asit: ['a88_tri'], antigas: ['nenhuma'] },
    x => !co(x).length && x.it[0].tipo === 'nada'],
  // --- v368: manobras e códigos ---
  ['marcha-atrás numa lomba → grave €120–600, código 2.86.047.01.01; marcha lenta → leve €60–300', { ...L, infs: ['manobras'], msit: ['m47a', 'l26'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x).length === 2 && co(x).some(i => i.grav === 'grave' && i.min === 120 && i.cod === '2.86.047.01.01') && co(x).some(i => i.grav === 'leve' && i.min === 60)],
  ['inversão em autoestrada → muito grave €500–2500 (146.º h); sinal C12 → grave, código 2.89.024.01.41', { ...L, infs: ['manobras'], msit: ['i72', 'iC12'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x).some(i => i.grav === 'mg' && i.min === 500 && /146\.º h\)/.test(i.gravTxt)) && co(x).some(i => i.grav === 'grave' && i.cod === '2.89.024.01.41')],
  ['início de marcha → grave; retoma → leve', { ...L, infs: ['manobras'], msit: ['n12i', 'n12r'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x).some(i => i.grav === 'grave' && i.cod === '2.86.012.01.01') && co(x).some(i => i.grav === 'leve' && i.cod === '1.86.012.01.03')],
  ['códigos dos prints: acidente e passadeira', { ...L, infs: ['acidente'], asit: ['a89_doc'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].cod === '1.90.089.01.02' && /não exibiu aos restantes intervenientes/.test(co(x)[0].auto)],
  ['descrição para o auto: passeio, estacionado → texto com «estacionado»', { ...L, infs: ['estacionamento'], epres: 'sim', esit: ['e49f_imp'], epe: 'estacionado', paga: 'deposita', antigas: ['nenhuma'] },
    x => /^O veículo encontrava-se estacionado no passeio|^O veículo encontrava-se estacionado \[no passeio/.test(co(x)[0].auto)],
  ['descrição para o auto: lotação com 2 pessoas a mais → número no texto', { ...L, infs: ['passageiros'], psit: ['p54_3l'], pn_lot: 2, paga: 'deposita', antigas: ['nenhuma'] },
    x => /transportava 2 pessoa/.test(co(x)[0].auto)],
  ['telemóvel parado no semáforo vermelho → infração grave', { ...L, infs: ['telemovel'], tmarcha: 'transito', tmodo: 'mao', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x).length === 1 && co(x)[0].grav === 'grave' && co(x)[0].min === 250],
  ['rotunda: primeira saída sem ocupar a via da direita → grave €60–300, código 2.86.014.05.01', { ...L, infs: ['manobras'], msit: ['r14b'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'grave' && co(x)[0].min === 60 && co(x)[0].cod === '2.86.014.05.01' && /primeira via de saída/.test(co(x)[0].auto)],
  ['trator: distância inferior a 50 m e não facilitou a ultrapassagem → grave €60–300, códigos 2.86.040.01.01 e 2.86.040.03.01', { ...L, veic: 'trator', infs: ['agricola'], gsit: ['g40_1', 'g40_3'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x).length === 2 && co(x).every(i => i.grav === 'grave' && i.min === 60 && i.resp === 'condutor') && co(x).some(i => i.cod === '2.86.040.01.01') && co(x).some(i => i.cod === '2.86.040.03.01')],
  ['trator sem estrutura contra capotagem (proprietário) e máquina florestal com ela baixada (condutor) → códigos 06.01 / 06.06', { ...L, veic: 'trator', infs: ['agricola'], gsit: ['g82_6p'], gtipo: 'trator', antigas: ['nenhuma'] },
    x => co(x)[0].cod === '1.90.082.06.01' && co(x)[0].resp === 'titular' && co(x)[0].min === 120 && /trator/.test(co(x)[0].auto) && !/\{tv\}/.test(co(x)[0].auto)],
  ['máquina florestal com a estrutura baixada → condutor, código 1.90.082.06.06', { ...L, veic: 'trator', infs: ['agricola'], gsit: ['g82_6c'], gtipo: 'mflo', antigas: ['nenhuma'] },
    x => co(x)[0].cod === '1.90.082.06.06' && co(x)[0].resp === 'condutor' && /máquina florestal/.test(co(x)[0].auto)],
  ['veículo agrícola não matriculado → €300–1500, proprietário, apreensão do veículo (162.º n.º 1 b)', { ...L, veic: 'trator', infs: ['agricola'], gsit: ['g117'], antigas: ['nenhuma'] },
    x => co(x)[0].min === 300 && co(x)[0].max === 1500 && co(x)[0].resp === 'titular' && co(x)[0].cod === '1.86.117.01.02' && x.F.some(f => /apreensão do veículo.*162/.test(f))],
  ['trator: 3 pessoas a mais → 3 autos €60–300, imobilização', { ...L, veic: 'trator', infs: ['agricola'], gsit: ['g54'], gn_lot: 3, paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].nAutos === 3 && co(x)[0].cod === '1.86.054.03.01' && /3 pessoas/.test(co(x)[0].auto)],
  ['licença agrícola caducada → RHLC 62.º, €120–600; só carta F → não há infração', { ...L, veic: 'trator', infs: ['agricola'], gsit: ['g62_3', 'gF'], antigas: ['nenhuma'] },
    x => co(x).length === 1 && co(x)[0].cod === '1.84.062.03.01' && co(x)[0].min === 120 && x.it.some(i => i.tipo === 'nada' && /124\.º/.test(i.notas.join(' ')))],
  ['trator sem seguro → código 2.86.150.01.01, €250–1250', { ...L, veic: 'trator', infs: ['seguro'], sseg: 'nao_existe', antigas: ['nenhuma'] },
    x => co(x)[0].cod === '2.86.150.01.01' && co(x)[0].min === 250],
  ['mota: cavalinho e a par fora de pista → leves €60–300, códigos 1.86.090.01.04 e 01.05', { ...L, veic: 'motociclo', infs: ['moto'], osit: ['o90d', 'o90e'], opista: 'nao', antigas: ['nenhuma'] },
    x => co(x).length === 2 && co(x).every(i => i.grav === 'leve' && i.min === 60) && co(x).some(i => i.cod === '1.86.090.01.04') && co(x).some(i => i.cod === '1.86.090.01.05')],
  ['mota: criança com menos de 7 anos, caixa só para carga → 1.86.091.01.02', { ...L, veic: 'motociclo', infs: ['moto'], osit: ['o91'], ocaixa: 'carga', antigas: ['nenhuma'] },
    x => co(x)[0].cod === '1.86.091.01.02' && /caixa rígida destinada apenas/.test(co(x)[0].auto) && !/\{cx\}/.test(co(x)[0].auto)],
  ['mota sem médios: noutra via grave; em autoestrada muito grave (146.º h)', { ...L, veic: 'motociclo', infs: ['moto'], osit: ['o93'], oae: 'ae', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'mg' && co(x)[0].cod === '3.86.093.02.02' && /146\.º h/.test(co(x)[0].gravTxt)],
  ['mota sem 4 piscas em travagem súbita → grave 2.86.095.01.02', { ...L, veic: 'motociclo', infs: ['moto'], osit: ['o95'], o95s: 'reducao', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'grave' && co(x)[0].cod === '2.86.095.01.02' && /63\.º n\.º 2/.test(co(x)[0].violado)],
  ['mota imobilizada em autoestrada sem 4 piscas → muito grave (146.º c), código a confirmar', { ...L, veic: 'motociclo', infs: ['moto'], osit: ['o95'], o95s: 'imob', oae: 'ae', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'mg' && /a confirmar/.test(co(x)[0].cod) && !/\{/.test(co(x)[0].auto)],
  ['mota rebocada sem luz de presença → leve 1.86.095.01.06', { ...L, veic: 'motociclo', infs: ['moto'], osit: ['o95p'], o95ps: 'reb', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'leve' && co(x)[0].cod === '1.86.095.01.06'],
  ['mota com avaria nas luzes de fácil reparação → €30–150, código 1.86.062.01.02, guia 8 dias', { ...L, veic: 'motociclo', infs: ['moto'], osit: ['o62'], ofacil: 'sim', antigas: ['nenhuma'] },
    x => co(x)[0].min === 30 && co(x)[0].max === 150 && co(x)[0].cod === '1.86.062.01.02' && tem(co(x)[0].notas, /8 dias/)],
  ['piscas: manteve o sinal depois da manobra → leve €60–300, código 1.86.021.02.02', { ...L, infs: ['manobras'], msit: ['s21_2b'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'leve' && co(x)[0].min === 60 && co(x)[0].cod === '1.86.021.02.02'],
  ['passageiro fora dos assentos e porta aberta em andamento → responde o passageiro; sem depósito ao condutor', { ...L, infs: ['passageiros'], psit: ['p53_1', 'p54_4'], pn_ass: 2, antigas: ['nenhuma'] },
    x => co(x).every(i => i.resp === 'passageiro') && co(x)[0].min === 30 && co(x)[1].nAutos === 2 && !x.perg.includes('paga')],
  ['carga que pode cair → 56.º n.º 6, €120–600', { ...L, infs: ['passageiros'], psit: ['c56_3b'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 120 && co(x)[0].max === 600 && /56\.º n\.º 3 b\)/.test(co(x)[0].violado)],
  ['excesso de largura → 57.º n.º 2, €600–3000, proprietário; sem P2 → 58.º n.º 7, €120–600', { ...L, infs: ['pesos'], wsit: ['w57_larg', 'w58_p2'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 600 && co(x)[0].max === 3000 && /57\.º n\.º 2/.test(co(x)[0].punido) && /proprietário/.test(co(x)[0].respTxt) && co(x)[1].min === 120 && /58\.º n\.º 7/.test(co(x)[1].punido)],
  // --- Códigos da codificação (transito_codigos.js) ---
  ['velocidade: ligeiro, localidade, 75 em 50 com 5, instantânea → 1.86.027.01.09', { ...L, infs: ['velocidade'], vloc: 'dentro', vlim: 'via', vmed: 'inst', vcoex: 'nao', vlimite: 50, vreg: 75, vmar: '5' },
    x => x.it[0].cod === '1.86.027.01.09' && !x.it[0].codNota],
  ['velocidade: zona de coexistência, 45 km/h acima → 3.86.027.01.03', { ...L, infs: ['velocidade'], vloc: 'dentro', vlim: 'via', vmed: 'inst', vcoex: 'sim', vlimite: 20, vreg: 70, vmar: '5' },
    x => x.it[0].cod === '3.86.027.01.03' && x.it[0].grav === 'mg' && !x.it[0].codNota],
  ['velocidade: limite do sinal, fora, 35 km/h acima → art.º 28.º, 2.86.028.01.11', { ...L, infs: ['velocidade'], vloc: 'fora', vlim: 'sinal', vmed: 'inst', vlimite: 90, vreg: 125, vmar: 'outra', vmarn: 0 },
    x => x.it[0].cod === '2.86.028.01.11' && /28\.º n\.º 1 b\)/.test(x.it[0].violado) && /28\.º n\.º 5/.test(x.it[0].punido) && !x.it[0].codNota],
  ['velocidade média: pesado, fora, 70 km/h acima → 3.86.027.04.24', { ...L, infs: ['velocidade'], veic: 'pesado_merc', vloc: 'fora', vlim: 'via', vmed: 'media', vlimite: 80, vreg: 150, vmar: 'outra', vmarn: 0 },
    x => x.it[0].cod === '3.86.027.04.24' && /27\.º n\.º 4/.test(x.it[0].violado) && !x.it[0].codNota],
  ['velocidade: limite próprio, ligeiro, fora, 24,5 acima → 2.86.027.03.10 (grave, €60–300)', { ...L, infs: ['velocidade'], vloc: 'fora', vlim: 'especial', vmed: 'inst', vlimite: 80, vreg: 110, vmar: '5' },
    x => x.it[0].cod === '2.86.027.03.10' && x.it[0].grav === 'grave' && x.it[0].min === 60 && !x.it[0].codNota],
  ['velocidade: limite próprio, pesado, localidade, 15 km/h acima → grave pela lei (145.º n.º 1 c), código do quadro 2.86.027.03.20, a confirmar', { ...L, infs: ['velocidade'], veic: 'pesado_merc', vloc: 'dentro', vlim: 'especial', vmed: 'inst', vcoex: 'nao', vlimite: 50, vreg: 65, vmar: 'outra', vmarn: 0 },
    x => x.it[0].cod === '2.86.027.03.20' && x.it[0].grav === 'grave' && x.it[0].min === 120 && /pela lei é grave/.test(x.it[0].codNota || '')],
  ['estacionamento no lugar de outra categoria (art.º 71.º, alterado em 2025) → conferido com a lei, sem «a confirmar»', { ...L, infs: ['estacionamento'], epres: 'sim', esit: ['e71c'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].cod === '1.86.071.01.04' && !co(x)[0].codNota],
  ['velocidade sem saber como foi medida → sem código (a confirmar)', { ...L, infs: ['velocidade'], vloc: 'dentro', vlim: 'via', vcoex: 'nao', vlimite: 50, vreg: 75, vmar: '5' },
    x => !x.it[0].cod],
  ['rotunda: pesado na via da direita sem facultar a saída → leve, 1.86.014.06.03', { ...L, infs: ['manobras'], msit: ['r14_2'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'leve' && co(x)[0].cod === '1.86.014.06.03' && !co(x)[0].codNota],
  // --- v421: cedência de passagem e ultrapassagem (art.os 29.º a 41.º, 145.º n.º 1 f), 146.º h) ---
  ['cedência: não cedeu a quem vinha pela direita → grave €120–600, 2.86.030.01.01, −2 pontos', { ...L, infs: ['cedencia'], csit: ['c30'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x).length === 1 && co(x)[0].grav === 'grave' && co(x)[0].min === 120 && co(x)[0].max === 600 && co(x)[0].cod === '2.86.030.01.01' && !co(x)[0].codNota && /145\.º n\.º 1 f\)/.test(co(x)[0].gravTxt) && /−2/.test(co(x)[0].pontos) && /30\.º n\.º 1/.test(co(x)[0].violado) && /pela direita/.test(co(x)[0].auto)],
  ['cedência de bicicleta pela direita → €60–300 (art.º 96.º), 2.86.030.01.02, sem diferenças', { veic: 'bicicleta', hab: 'nao_precisa', infs: ['cedencia'], csit: ['c30'] },
    x => co(x)[0].min === 60 && co(x)[0].max === 300 && co(x)[0].cod === '2.86.030.01.02' && /96\.º/.test(co(x)[0].punido) && !co(x)[0].codNota],
  ['entrada em autoestrada pelo ramal sem ceder → muito grave €250–1250, 3.86.031.01.03, −4 pontos', { ...L, infs: ['cedencia'], csit: ['c31b'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'mg' && co(x)[0].min === 250 && co(x)[0].max === 1250 && co(x)[0].cod === '3.86.031.01.03' && !co(x)[0].codNota && /−4/.test(co(x)[0].pontos)],
  ['rotunda: entrou sem ceder → art.º 31.º n.º 1 c), 2.86.031.01.04; passagem de nível → €250–1250', { ...L, infs: ['cedencia'], csit: ['c31c', 'c31_2'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x).length === 2 && co(x)[0].cod === '2.86.031.01.04' && /31\.º n\.º 1 c\)/.test(co(x)[0].violado) && co(x)[1].cod === '2.86.031.02.01' && co(x)[1].min === 250 && co(x).every(i => !i.codNota)],
  ['princípio geral sem dizer como → pergunta c29q; «recuar» → 2.86.029.01.03', { ...L, infs: ['cedencia'], csit: ['c29_1'] },
    x => x.perg.includes('c29q') && !co(x).length],
  ['princípio geral: não recuou → 2.86.029.01.03, grave', { ...L, infs: ['cedencia'], csit: ['c29_1'], c29q: 'rec', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].cod === '2.86.029.01.03' && co(x)[0].grav === 'grave' && !co(x)[0].codNota && /recuou/.test(co(x)[0].auto)],
  ['com prioridade sem cautelas → grave pela lei (145.º n.º 1 f), código 1.86.029.02.01 com a diferença «a codificação diz leve»', { ...L, infs: ['cedencia'], csit: ['c29_2'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'grave' && /145\.º n\.º 1 f\)/.test(co(x)[0].gravTxt) && /−2/.test(co(x)[0].pontos) && co(x)[0].cod === '1.86.029.02.01' && /a codificação diz leve/.test(co(x)[0].codNota || '')],
  ['coluna ou escolta sem precauções → grave pela lei, 1.86.032.04.01 com a diferença', { ...L, infs: ['cedencia'], csit: ['c32_4c'], paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'grave' && /a codificação diz leve/.test(co(x)[0].codNota || '')],
  ['via estreita: não recuou, ia a subir → €60–300, 33.º n.º 2 d), 2.86.033.02.05', { ...L, infs: ['cedencia'], csit: ['c33_2'], c33r: 'sobe', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 60 && co(x)[0].max === 300 && /33\.º n\.º 2 d\)/.test(co(x)[0].violado) && co(x)[0].cod === '2.86.033.02.05' && !/\{/.test(co(x)[0].auto) && /a subir/.test(co(x)[0].auto)],
  ['via estreita de bicicleta, não recuou → €30–150, código do velocípede a confirmar', { veic: 'bicicleta', hab: 'nao_precisa', infs: ['cedencia'], csit: ['c33_2'], c33r: 'perto' },
    x => co(x)[0].min === 30 && co(x)[0].max === 150 && /a confirmar/.test(co(x)[0].cod)],
  ['velocípede a atravessar a passagem sem se certificar → só para velocípedes, €60–300, 2.86.032.05.01', { veic: 'bicicleta', hab: 'nao_precisa', infs: ['cedencia'], csit: ['c32_5'] },
    x => co(x)[0].min === 60 && co(x)[0].cod === '2.86.032.05.01' && !co(x)[0].codNota],
  ['opção só de velocípedes num ligeiro → não conta', { ...L, infs: ['cedencia'], csit: ['c32_5'] },
    x => !co(x).length],
  ['ultrapassagem sem dizer onde foi → pergunta se foi em autoestrada', { ...L, infs: ['ultrapassagem'], usit: ['u36'] },
    x => x.perg.includes('uae') && !co(x).length],
  ['ultrapassagem pela direita → grave €250–1250, 2.86.036.01.01', { ...L, infs: ['ultrapassagem'], usit: ['u36'], uae: 'outra', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'grave' && co(x)[0].min === 250 && co(x)[0].max === 1250 && co(x)[0].cod === '2.86.036.01.01' && !co(x)[0].codNota],
  ['ultrapassagem pela direita em autoestrada → muito grave (146.º h), 3.86.036.01.03', { ...L, infs: ['ultrapassagem'], usit: ['u36'], uae: 'ae', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'mg' && /146\.º h\)/.test(co(x)[0].gravTxt) && co(x)[0].cod === '3.86.036.01.03' && co(x)[0].min === 250 && !co(x)[0].codNota && /^Em \[autoestrada/.test(co(x)[0].auto)],
  ['bicicleta ultrapassou pela direita → €125–625, 2.86.036.01.02; não pergunta a autoestrada', { veic: 'bicicleta', hab: 'nao_precisa', infs: ['ultrapassagem'], usit: ['u36'] },
    x => !x.perg.includes('uae') && co(x)[0].min === 125 && co(x)[0].max === 625 && co(x)[0].cod === '2.86.036.01.02' && !co(x)[0].codNota],
  ['ultrapassagem antes da passadeira → grave, −3 pontos (148.º n.º 1 a), 2.86.041.01.09', { ...L, infs: ['ultrapassagem'], usit: ['u41d'], uae: 'outra', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'grave' && /−3/.test(co(x)[0].pontos) && co(x)[0].cod === '2.86.041.01.09' && !co(x)[0].codNota],
  ['ultrapassagem antes da passadeira em via equiparada → muito grave, −4 pontos, código a confirmar', { ...L, infs: ['ultrapassagem'], usit: ['u41d'], uae: 'ae', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'mg' && /−4/.test(co(x)[0].pontos) && /a confirmar/.test(co(x)[0].cod)],
  ['cruzamento: uma fila → 2.86.041.01.07; duas filas pela parte contrária → 2.86.041.01.05', { ...L, infs: ['ultrapassagem'], usit: ['u41c'], u41cq: 'uma', uae: 'outra' },
    x => co(x)[0].cod === '2.86.041.01.07' && /41\.º n\.º 1 c\)/.test(co(x)[0].violado)],
  ['cruzamento com duas filas pela parte contrária → 2.86.041.01.05', { ...L, infs: ['ultrapassagem'], usit: ['u41c'], u41cq: 'duas', uae: 'outra' },
    x => co(x)[0].cod === '2.86.041.01.05' && /sentido oposto/.test(co(x)[0].auto)],
  ['lomba e não voltou à direita → dois autos, 2.86.041.01.01 e 2.86.038.04.01; auto sem marcas por preencher do programa', { ...L, infs: ['ultrapassagem'], usit: ['u41a', 'u38_4n'], uae: 'outra', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x).length === 2 && co(x).map(i => i.cod).join() === '2.86.038.04.01,2.86.041.01.01' && co(x).every(i => !/\{/.test(i.auto) && !i.codNota)],
  ['aumentou a velocidade ao ser ultrapassado em autoestrada → 3.86.039.01.08', { ...L, infs: ['ultrapassagem'], usit: ['u39v'], uae: 'ae' },
    x => co(x)[0].cod === '3.86.039.01.08' && co(x)[0].grav === 'mg' && !co(x)[0].codNota],
  // --- v423: posição de marcha e vias de trânsito (art.os 13.º a 17.º), mudança de direção (43.º, 44.º, 35.º, 103.º n.º 3) ---
  ['sentido oposto sem dizer onde → pergunta pae (autoestrada / via com mais de uma via / outra)', { ...L, infs: ['posicao'], psit2: ['p13_5'] },
    x => x.perg.includes('pae') && !co(x).length],
  ['sentido oposto → grave (145.º n.º 1 a), €250–1250, 2.86.013.05.01', { ...L, infs: ['posicao'], psit2: ['p13_5'], pae: 'outra', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'grave' && /145\.º n\.º 1 a\)/.test(co(x)[0].gravTxt) && co(x)[0].min === 250 && co(x)[0].max === 1250 && co(x)[0].cod === '2.86.013.05.01' && !co(x)[0].codNota],
  ['sentido oposto em via com mais de uma via em cada sentido → muito grave (146.º g), 3.86.013.05.03', { ...L, infs: ['posicao'], psit2: ['p13_5'], pae: 'vias2', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'mg' && /146\.º g\)/.test(co(x)[0].gravTxt) && co(x)[0].cod === '3.86.013.05.03' && !co(x)[0].codNota && /^Em via com mais de uma via/.test(co(x)[0].auto)],
  ['sentido oposto em autoestrada → muito grave (146.º g), 3.86.013.05.03', { ...L, infs: ['posicao'], psit2: ['p13_5'], pae: 'ae' },
    x => co(x)[0].grav === 'mg' && /146\.º g\)/.test(co(x)[0].gravTxt) && co(x)[0].cod === '3.86.013.05.03'],
  ['bicicleta em sentido oposto, via com mais de uma via → €125–625, 3.86.013.05.04; sem a opção autoestrada', { veic: 'bicicleta', hab: 'nao_precisa', infs: ['posicao'], psit2: ['p13_5'], pae: 'vias2' },
    x => co(x)[0].grav === 'mg' && co(x)[0].min === 125 && co(x)[0].max === 625 && co(x)[0].cod === '3.86.013.05.04' && !co(x)[0].codNota && !x.ops.pae.includes('ae') && x.ops.pae.includes('vias2')],
  ['bicicleta em sentido oposto, outra via → 2.86.013.05.02', { veic: 'bicicleta', hab: 'nao_precisa', infs: ['posicao'], psit2: ['p13_5'], pae: 'outra' },
    x => co(x)[0].grav === 'grave' && co(x)[0].cod === '2.86.013.05.02' && co(x)[0].min === 125 && !co(x)[0].codNota],
  ['não seguia na via da direita em autoestrada → muito grave (146.º h), 3.86.013.03.03', { ...L, infs: ['posicao'], psit2: ['p13_3'], pae: 'ae' },
    x => co(x)[0].grav === 'mg' && /146\.º h\)/.test(co(x)[0].gravTxt) && co(x)[0].cod === '3.86.013.03.03' && co(x)[0].min === 60 && !co(x)[0].codNota],
  ['berma: leve, 1.86.017.01.01; em autoestrada muito grave (146.º f), 3.86.017.01.03', { ...L, infs: ['posicao'], psit2: ['p17'], pae: 'outra' },
    x => co(x)[0].grav === 'leve' && co(x)[0].cod === '1.86.017.01.01' && !co(x)[0].codNota],
  ['berma em autoestrada → muito grave (146.º f), 3.86.017.01.03', { ...L, infs: ['posicao'], psit2: ['p17'], pae: 'ae' },
    x => co(x)[0].grav === 'mg' && /146\.º f\)/.test(co(x)[0].gravTxt) && co(x)[0].cod === '3.86.017.01.03' && !co(x)[0].codNota],
  ['dentro da localidade, via mais conveniente → grave, 2.86.014.02.01, sem perguntar a autoestrada', { ...L, infs: ['posicao'], psit2: ['p14a', 'p16_1'], paga: 'deposita', antigas: ['nenhuma'] },
    x => !x.perg.includes('pae') && co(x).length === 2 && co(x)[0].cod === '2.86.014.02.01' && co(x)[0].grav === 'grave' && co(x)[1].cod === '1.86.016.01.01' && co(x)[1].grav === 'leve' && co(x).every(i => !i.codNota)],
  ['filas paralelas: saiu para a direita → grave €120–600, 2.86.015.01.01', { ...L, infs: ['posicao'], psit2: ['p15'], pae: 'outra' },
    x => co(x)[0].min === 120 && co(x)[0].max === 600 && co(x)[0].cod === '2.86.015.01.01' && !co(x)[0].codNota],
  ['não seguia pelo lado direito → código a confirmar', { ...L, infs: ['posicao'], psit2: ['p13_1e'], pae: 'outra' },
    x => co(x)[0].grav === 'grave' && /a confirmar/.test(co(x)[0].cod)],
  ['virou à direita sem se aproximar do limite direito → grave €60–300, 2.86.043.01.01', { ...L, infs: ['direcao'], dsit: ['d43'], paga: 'deposita', antigas: ['nenhuma'] },
    x => !x.perg.includes('dae') && co(x)[0].grav === 'grave' && co(x)[0].min === 60 && co(x)[0].cod === '2.86.043.01.01' && !co(x)[0].codNota],
  ['virou à esquerda numa via de dois sentidos sem se aproximar do eixo → 2.86.044.01.03', { ...L, infs: ['direcao'], dsit: ['d44a'], d44q: 'dois' },
    x => co(x)[0].cod === '2.86.044.01.03' && /eixo/.test(co(x)[0].auto) && !co(x)[0].codNota],
  ['bicicleta cortou a curva à esquerda → €30–150, 2.86.044.02.02', { veic: 'bicicleta', hab: 'nao_precisa', infs: ['direcao'], dsit: ['d44_2'] },
    x => co(x)[0].min === 30 && co(x)[0].max === 150 && co(x)[0].cod === '2.86.044.02.02' && !co(x)[0].codNota],
  ['mudou de direção sem deixar passar peões, dentro da localidade → grave (145.º n.º 1 i), 2.86.103.03.03', { ...L, infs: ['direcao'], dsit: ['d103'], d103q: 'dentro', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].grav === 'grave' && /145\.º n\.º 1 i\)/.test(co(x)[0].gravTxt) && co(x)[0].cod === '2.86.103.03.03' && co(x)[0].min === 120 && !co(x)[0].codNota],
  ['o mesmo fora das localidades → leve, 1.86.103.03.01', { ...L, infs: ['direcao'], dsit: ['d103'], d103q: 'fora' },
    x => co(x)[0].grav === 'leve' && co(x)[0].cod === '1.86.103.03.01' && !co(x)[0].codNota],
  ['mudança de via com perigo sem dizer onde → pergunta dae; em autoestrada muito grave, código a confirmar', { ...L, infs: ['direcao'], dsit: ['d35'] },
    x => x.perg.includes('dae') && !co(x).length],
  ['mudança de via com perigo em autoestrada → muito grave (146.º h), código a confirmar', { ...L, infs: ['direcao'], dsit: ['d35'], dae: 'ae' },
    x => co(x)[0].grav === 'mg' && /146\.º h\)/.test(co(x)[0].gravTxt) && /a confirmar/.test(co(x)[0].cod)]
];
// --- 🌍 Matrícula estrangeira e chapas (v446) ---
const M = { ...L, infs: ['matricula'], xmat: 'ue', xval: 'sim', xchapa: 'ok', xele: 'nao', antigas: ['nenhuma'] };
const coe = (x) => x.it.filter(i => i.tipo === 'coe');
CASOS.push(
  ['matrícula UE, residente, trazido para ficar, sem DAV há mais de 20 dias úteis → RGIT 109.º n.º 3 b), €250–165 000, notificação de 2 dias úteis, sem depósito nem apreensão automática', { ...M, xres: 'sim', xrs: 'fica', xdav: 'nao', xent: 'mais20' },
    x => coe(x).length === 1 && coe(x)[0].min === 250 && coe(x)[0].max === 165000 && /109\.º n\.º 3 b\)/.test(coe(x)[0].punido) && /20\.º n\.º 1 a\)/.test(coe(x)[0].violado) && tem(x.F, /DAV na alfândega: 2 dias úteis/) && !tem(x.F, /apreensão/i) && !x.dep && !x.perg.includes('paga')
      && x.it.some(i => i.tipo === 'aviso' && i.notas.some(n => /73\.º n\.º 8/.test(n)) && i.notas.some(n => /22\.º n\.º 1/.test(n))) && tem(x.D, /alfândega/) && !tem(x.D, /Táxi/)],
  ['o mesmo, mas ainda nos 20 dias úteis → sem auto, «a confirmar» se pode circular', { ...M, xres: 'sim', xrs: 'fica', xdav: 'nao', xent: 'ate20' },
    x => !coe(x).length && !co(x).length && !x.F.length && x.it.some(i => /no prazo/.test(i.tit) && i.notas.some(n => /tr-tag conf/.test(n)))],
  ['o mesmo, 100 % elétrico → sem coima automática (a confirmar), mas com notificação', { ...M, xres: 'sim', xrs: 'fica', xdav: 'nao', xent: 'mais20', xele: 'sim' }, x => !coe(x).length && tem(x.F, /DAV na alfândega/) && x.perg.includes('xele')],
  ['pesado de mercadorias sem DAV → fora do imposto: sem coima automática nem pergunta do elétrico', { ...M, veic: 'pesado_merc', xele: undefined, xres: 'sim', xrs: 'fica', xdav: 'nao', xent: 'mais20' }, x => !coe(x).length && !x.perg.includes('xele')],
  ['com DAV e conduzido pelo dono → pode circular', { ...M, xres: 'sim', xrs: 'fica', xdav: 'sim', xquem: 'dono' }, x => !x.F.length && x.it.some(i => i.tipo === 'nada' && /^Pode circular/.test(i.tit))],
  ['com DAV e conduzido por outra pessoa → 22.º n.º 3', { ...M, xres: 'sim', xrs: 'fica', xdav: 'sim', xquem: 'outro' }, x => coe(x).length === 1 && /22\.º n\.º 3/.test(coe(x)[0].violado)],
  ['comerciante, fora do armazém sem autorização → 109.º n.º 3 a)', { ...M, xres: 'sim', xrs: 'fica', xdav: 'sim', xquem: 'oper_nao' }, x => /n\.º 3 a\)/.test(coe(x)[0].punido)],
  ['residente com carro emprestado, sem autorização → 30.º n.º 5', { ...M, xres: 'sim', xrs: 'outro' }, x => /30\.º n\.º 5/.test(coe(x)[0].violado)],
  ['residente, carro de trabalho sem guia → 10 dias úteis, sem apreensão', { ...M, xres: 'sim', xrs: 'trab' }, x => tem(x.F, /10 dias úteis/) && !tem(x.F, /apreensão/i) && !x.it.some(i => /Apreender ou só/.test(i.tit))],
  ['residente, carro de aluguer estrangeiro → apreensão imediata do veículo (CISV 37.º n.º 4)', { ...M, xres: 'sim', xrs: 'alug', xal: 'nao' }, x => coe(x).length === 1 && tem(x.F, /Auto de apreensão do veículo/)],
  ['não residente, uso privado até 6 meses → pode circular', { ...M, xres: 'nao', xnr: 'priv', xt6: 'ate' }, x => !x.F.length && x.it.some(i => /^Pode circular/.test(i.tit))],
  ['não residente há mais de 6 meses → 30.º n.º 1 e notificação', { ...M, xres: 'nao', xnr: 'priv', xt6: 'mais' }, x => /30\.º n\.º 1/.test(coe(x)[0].violado) && tem(x.F, /2 dias úteis/)],
  ['não residente, matrícula provisória sem guia → só notificação para pedir a guia', { ...M, xmat: 'prov', xres: 'nao', xguia: 'nao', xt90: 'ate' }, x => !coe(x).length && tem(x.F, /pedir a guia de circulação: 2 dias úteis/) && !tem(x.F, /Auto de apreensão/)],
  ['matrícula de fora da UE, não residente → regras aduaneiras, a confirmar, sem prazos inventados', { ...M, xmat: 'fora', xres: 'nao' }, x => !x.F.length && !x.perg.includes('xnr') && x.it.some(i => i.tipo === 'aviso' && i.notas.some(n => /30\.º n\.º 9/.test(n)))],
  ['matrícula caducada → apreensão do veículo 162.º n.º 1 c)', { ...M, xval: 'caducada', xres: 'nao', xnr: 'priv', xt6: 'ate' }, x => tem(x.F, /Auto de apreensão do veículo/) && !x.it.some(i => /^Pode circular/.test(i.tit))],
  ['chapa portuguesa gasta, fácil reparação → €60–300, 1.86.118.08.02, guia de 8 dias', { ...L, infs: ['matricula'], xmat: 'pt', xchapa: 'gasta', xfacil: 'sim', paga: 'deposita', antigas: ['nenhuma'] },
    x => co(x)[0].min === 60 && co(x)[0].max === 300 && co(x)[0].cod === '1.86.118.08.02' && !co(x)[0].codNota && tem(x.F, /até 8 dias/) && x.dep === 60 && !x.perg.includes('xval')],
  ['chapa tapada sem reparação imediata → €120–600, 1.86.118.08.01', { ...L, infs: ['matricula'], xmat: 'pt', xchapa: 'tapada', xfacil: 'nao', paga: 'deposita', antigas: ['nenhuma'] }, x => co(x)[0].min === 120 && co(x)[0].cod === '1.86.118.08.01' && !co(x)[0].codNota],
  ['sem chapa → 1.86.118.08.03 e apreensão do veículo', { ...M, xmat: 'pt', xchapa: 'falta', paga: 'deposita' }, x => co(x)[0].cod === '1.86.118.08.03' && !co(x)[0].codNota && tem(x.F, /Auto de apreensão do veículo/)],
  ['tudo junto: sem DAV, chapa gasta, sem ficha e sem certificado → 1 auto fiscal, 1 da chapa, 1 dos documentos', { ...M, infs: ['matricula', 'seguro', 'inspecao'], xres: 'sim', xrs: 'fica', xdav: 'nao', xent: 'mais20', xchapa: 'gasta', xfacil: 'sim', sseg: 'nao_traz', isit: 'sem_ficha', paga: 'deposita' },
    x => coe(x).length === 1 && co(x).length === 2 && x.dep === 120],
  ['bicicleta com «matrícula» marcada → não se aplica', { veic: 'bicicleta', hab: 'nao_precisa', infs: ['matricula'] }, x => !x.F.length && !x.perg.includes('xmat')]
);

(async () => {
  const b = await chromium.launch();
  const falhas = [];

  // 0) Tabela da codificação (transito_codigos.js): integridade e códigos usados pela calculadora
  {
    const fs = require('fs'), vm = require('vm');
    const ctxT = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'transito_codigos.js'), 'utf8'), ctxT);
    const T = ctxT.window.TR_COD, f = (t) => falhas.push('CODIFICAÇÃO: ' + t);
    const I = {}; T.inf.forEach(x => { if (I[x[0]]) f('código repetido ' + x[0]); I[x[0]] = x; });
    if (T.inf.length < 1700) f('a tabela tem poucas infrações (' + T.inf.length + ')');
    T.inf.forEach(x => {
      if (!/^\d\.\d{2}\.\d{3}\.\d{2}\.\d{2,3}$/.test(x[0])) f('código mal escrito ' + x[0]);
      if (!['leve', 'grave', 'mg'].includes(x[4])) f('sem gravidade ' + x[0]);
      if (!(x[5] > 0 && x[6] > x[5])) f('sem coima ' + x[0]);
      if (!x[3] || x[3].length < 15 || /©|Sebenta|Pereira/i.test(x[3])) f('descrição estranha ' + x[0]);
      if (x[0][0] !== { leve: '1', grave: '2', mg: '3' }[x[4]] && !x[14]) f('o 1.º algarismo não bate com a gravidade e não está assinalado: ' + x[0]);
    });
    if (/António|Sebenta|COMETLIS|Pereira/.test(fs.readFileSync(path.join(__dirname, '..', 'transito_codigos.js'), 'utf8'))) f('a tabela tem nomes de pessoas ou do documento');
    // velocidade: cada grupo cobre todo o excesso, sem buracos nem sobreposições, e os códigos existem
    const G = {}; T.vel.forEach(v => { if (!I[v[0]]) f('código de velocidade sem infração ' + v[0]); (G[v.slice(1, 5).join('|')] = G[v.slice(1, 5).join('|')] || []).push(v); });
    if (Object.keys(G).length !== 36) f('a velocidade devia ter 36 grupos (tem ' + Object.keys(G).length + ')');
    Object.entries(G).forEach(([k, L]) => { L.sort((a, b) => a[5] - b[5]); let de = 0; L.forEach(v => { if (v[5] !== de) f('velocidade com buraco ' + k); de = v[6]; }); if (de != null) f('velocidade sem o último escalão ' + k); });
    // códigos da calculadora: os do Código da Estrada existem na tabela (ou em «troca»)
    const src = fs.readFileSync(path.join(__dirname, '..', 'transito.js'), 'utf8');
    const fam = new Set(T.inf.map(x => x[0].slice(2, 4)));
    [...new Set(src.match(/\b\d\.\d{2}\.\d{3}\.\d{2}\.\d{2,3}\b/g))].filter(c => fam.has(c.slice(2, 4)))
      .forEach(c => { if (!I[c] && !(T.troca || {})[c]) f('a calculadora usa um código que não está na tabela: ' + c); });
    if (!(T.mudados || []).includes('70.º')) f('falta a lista dos artigos alterados depois da codificação');
  }
  // 0-B) Tabela da codificação do RST (transito_codigos_rst.js, separada da do Código da Estrada)
  {
    const fs = require('fs'), vm = require('vm');
    const txtR = fs.readFileSync(path.join(__dirname, '..', 'transito_codigos_rst.js'), 'utf8');
    const ctxT = { window: {} }; vm.runInNewContext(txtR, ctxT);
    const T = ctxT.window.TR_COD_RST, f = (t) => falhas.push('CODIFICAÇÃO RST: ' + t);
    const I = {}; T.inf.forEach(x => { if (I[x[0]]) f('código repetido ' + x[0]); I[x[0]] = x; });
    if (T.inf.length !== 150) f('a tabela devia ter 150 infrações (tem ' + T.inf.length + ')');
    T.inf.forEach(x => {
      if (!/^\d\.89\.\d{3}\.\d{2}\.\d{2}$/.test(x[0])) f('código mal escrito ' + x[0]);
      if (!['leve', 'grave', 'mg'].includes(x[4])) f('sem gravidade ' + x[0]);
      if (!(x[5] > 0 && x[6] > x[5])) f('sem coima ' + x[0]);
      if (!x[3] || x[3].length < 15) f('descrição estranha ' + x[0]);
      if (x[0][0] !== { leve: '1', grave: '2', mg: '3' }[x[4]]) f('o 1.º algarismo não bate com a gravidade: ' + x[0]);
      if (x[14]) f('diferença por resolver ' + x[0] + ': ' + x[14]);
    });
    if (/Polícia|PSP|Direção Nacional|Departamento de Operações|COMETLIS/i.test(txtR)) f('a tabela tem o nome da entidade do documento');
    const ve = (c, mi, ma, rx) => { const x = I[c]; if (!x || x[5] !== mi || x[6] !== ma || (rx && !rx.test(x[13] + ' ' + x[8]))) f('correção pela lei em falta: ' + c); };
    ve('1.89.027.01.18', 60, 300, /coima corrigida/); ve('1.89.027.01.22', 10, 50, /n\.º 2/); ve('1.89.064.01.01', 60, 300, /65\.º b\)/); ve('1.89.001.02.01', 250, 1250); ve('3.89.103.01.01', 500, 2500);
    if (!/orientações/.test((I['1.89.027.01.03'] || [])[15] || '')) f('falta a nota das orientações nas setas (D1c)');
    if (T.versao !== 'Codificação RST 2021') f('versão estranha: ' + T.versao);
    // os códigos do RST que a calculadora usa existem na tabela
    const src = fs.readFileSync(path.join(__dirname, '..', 'transito.js'), 'utf8');
    [...new Set(src.match(/\b\d\.89\.\d{3}\.\d{2}\.\d{2,3}\b/g))].forEach(c => { if (!I[c]) f('a calculadora usa um código do RST que não está na tabela: ' + c); });
    // texto do RST (transito_lei.js): artigos do Regulamento completos, sem cortes
    const ctxL = {}; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'transito_lei.js'), 'utf8'), { window: ctxL });
    const RA = ctxL.TR_LEI.arts.filter(a => a[0] === 'RST'), g = (k) => RA.find(a => a[1] === k);
    if (RA.length !== 107) f('o RST devia ter 107 artigos (tem ' + RA.length + ')');
    if (RA.some(a => /\[…\]$/.test(a[3]))) f('há artigos do RST cortados');
    // v426: DL 84/2026 (tacógrafos) e Lei 6/2013 (motorista de táxi) inteiros; coimas do art.º 16.º iguais às da lei
    const TA = ctxL.TR_LEI.arts.filter(a => a[0] === 'TACO'), MT = ctxL.TR_LEI.arts.filter(a => a[0] === 'MTAXI');
    if (TA.length !== 66 || MT.length !== 34) f('o DL 84/2026 devia ter 66 artigos e a Lei 6/2013 34 (têm ' + TA.length + ' e ' + MT.length + ')');
    const a16 = (TA.find(a => a[1] === '16.º') || [])[3] || '';
    [['2', '1500 a € 4500 ou de € 1500 a € 7500'], ['3', '1200 a € 3600 ou de € 1200 a € 6000'], ['4', '750 a € 2250'], ['5', '600 a € 1800'], ['6', '400 a € 1200 ou € 400 a € 2000'], ['7', '200 a € 600'], ['8', '100 a € 300']]
      .forEach(([n, c]) => { if (!new RegExp('\\n' + n + ' - [^\\n]*' + c.replace(/ /g, '\\s')).test('\n' + a16)) f('DL 84/2026 art.º 16.º n.º ' + n + ': a coima não é ' + c); });
    if (!/€?\(euro\) 25 a \(euro\) 75/.test((MT.find(a => a[1] === '23.º') || [])[3] || '')) f('Lei 6/2013 art.º 23.º sem a coima de €25 a €75');
    // v425: nenhum artigo cortado em nenhum diploma (RHLC art.º 3.º e TVDE art.º 10.º estavam) e sem as «Notas» do Diário da República
    const cort = ctxL.TR_LEI.arts.filter(a => /\[…\]$/.test(a[3]) || /\nNotas\n/.test(a[3])).map(a => a[0] + ' ' + a[1]);
    if (cort.length) f('artigos cortados ou com notas em transito_lei.js: ' + cort.join(', '));
    const ah = (d, k) => ctxL.TR_LEI.arts.find(a => a[0] === d && a[1] === k);
    if (!/'Trator agrícola ou florestal'/.test((ah('RHLC', '3.º') || [])[3] || '') || ((ah('RHLC', '3.º') || [])[3] || '').length < 6500) f('o art.º 3.º do RHLC não está completo');
    if (((ah('TVDE', '10.º') || [])[3] || '').length < 6100 || /Presidente da República/.test((ah('TVDE', '33.º') || [])[3] || '')) f('o TVDE (art.os 10.º e 33.º) não está como no Diário da República');
    if (!g('1.º') || !/€?\(euro\) 250 a \(euro\) 1 250/.test(g('1.º')[3])) f('falta o art.º 1.º do Regulamento');
    if (!g('3.º') || g('3.º')[2] !== 'Competência para a instalação dos sinais') f('o art.º 3.º não é o do Regulamento');
    if (!/C15a - pictograma de autocaravana/.test((g('24.º') || [])[3] || '')) f('o art.º 24.º não tem o sinal C15a (Lei n.º 66/2021)');
  }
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

    // 1) Regras e plano (só uma vez)
    if (!novo) {
      for (const f of ['transito_codigos.js', 'transito_codigos_rst.js']) await p.evaluate((f) => new Promise((ok, mal) => { const sc = document.createElement('script'); sc.src = f; sc.onload = ok; sc.onerror = mal; document.head.appendChild(sc); }), f);
      // v424: todos os sinais da calculadora com código do RST batem certo com a tabela (gravidade e coima), fora da autoestrada
      const semNota = await p.evaluate(() => trSinaisCodigos().filter(x => x.nota).map(x => x.v + ': ' + x.nota));
      ok(!semNota.length, 'sinais com código que não bate com a codificação do RST: ' + semNota.join(' | '));
      for (const [desc, r, f] of CASOS) {
        const x = await p.evaluate((r) => { const P = trPlano(r); return { it: trAnalisar(r), F: P.F, D: P.D, extra: P.extra, dep: P.dep, AP: P.AP, AV: P.AV, depois: P.depois, info: P.info, perg: trPerguntas(r), ops: { docs: trOpcoes(r, 'docs') || [], sseg: trOpcoes(r, 'sseg') || [], paga: trOpcoes(r, 'paga') || [], pae: trOpcoes(r, 'pae') || [] } }; }, r);
        let res; try { res = f(x); } catch (e) { res = false; }
        ok(res, `regra errada: ${desc} → ${JSON.stringify({ it: x.it.map(i => [i.tipo, i.min, i.grav, i.violado]), F: x.F.map(s => s.slice(0, 90)), dep: x.dep })}`);
      }
    }

    // 2) Ecrã: menu Mais
    await p.evaluate(() => abrirMenuMais()); await p.waitForTimeout(200);
    ok(await p.locator('#menuMaisTr').isVisible(), 'falta o botão 🚦 Trânsito no menu Mais');
    await p.click('#menuMaisTr'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => abaAtual() === 'transito'), 'menu Mais não abriu o Trânsito');
    const n = nome.toLowerCase();
    await p.screenshot({ path: path.join(SAIDA, `transito_${n}_inicio.png`) });
    await p.click('#trRaiz button:has-text("Começar")'); await p.waitForTimeout(150);
    const op = async (txt) => { await p.click(`#trRaiz .tr-op:has-text("${txt}")`); await p.waitForTimeout(60); };
    const continuar = async () => { await p.click('#trRaiz button:has-text("Continuar")'); await p.waitForTimeout(60); };
    const passo = () => p.evaluate(() => trEstado().passo);

    // Cenário A: velocidade + documentos; o condutor é o dono; não paga; coimas antigas por pagar
    await continuar();
    ok(/Marque pelo menos uma/.test(await p.locator('#trErro').innerText()), 'escolha múltipla aceitou continuar sem nada marcado');
    await op('Velocidade'); await op('Documentos em falta');
    ok(await p.locator('#trRaiz .tr-op.sel').count() === 2, 'não ficaram 2 infrações marcadas');
    await p.screenshot({ path: path.join(SAIDA, `transito_${n}_varias.png`) });
    await continuar();
    await op('Automóvel ligeiro de passageiros'); await op('Sim, tem carta portuguesa'); await op('Não'); await op('Sim, o condutor é o dono');
    await op('Dentro de uma localidade'); await op('O limite geral'); await op('Velocidade instantânea'); await op('Não');
    await p.fill('#trC_vlimite', '50'); await p.fill('#trC_vreg', '76'); await continuar();
    await op('5 km/h ou 5 %');
    ok(await passo() === 'docs', 'depois da velocidade não perguntou os documentos');
    await op('Documento de identificação'); await continuar();
    await op('Não traz o documento');
    ok(await passo() === 'paga', 'depois do documento em falta não chegou ao depósito');
    const aj = await p.locator('#trRaiz .tr-ajuda').innerText();
    ok(/Valor do depósito: €180/.test(aj) && /2 autos/.test(aj) && /sempre depósito/.test(aj), 'o depósito não mostra a soma dos mínimos (€180, 2 autos): ' + aj);
    ok(!/Paga já/.test(await p.locator('#trRaiz').innerText()), 'ainda aparece a opção de pagar no ato');
    await op('Não presta o depósito agora');
    // «Nenhuma» desmarca as outras
    await op('Coimas definitivas por pagar'); await op('Nenhuma');
    ok(await p.locator('#trRaiz .tr-op.sel').count() === 1, '«Nenhuma» não desmarcou as outras');
    await op('Coimas definitivas por pagar');
    ok(await p.locator('#trRaiz .tr-op.sel').count() === 1, 'marcar outra opção não desmarcou «Nenhuma»');
    await continuar();
    ok(await passo() === 'antpaga', 'não perguntou se paga as coimas antigas');
    await op('Não');
    ok(await passo() === 'apfis_carta', 'não perguntou onde está a carta a apreender');
    await op('Está aqui, em papel'); await op('Está aqui, em papel');
    let txt = await p.locator('#trRaiz').innerText();
    const fazer = await p.locator('#trRaiz .tr-fazer').innerText();
    ok(/Resultado/i.test(txt) && /O que preencher/i.test(fazer), 'falta o resultado com «O que preencher»');
    ok((fazer.match(/Auto de notícia por contraordenação/g) || []).length === 2, 'não aparecem 2 autos de notícia');
    ok(/Auto de apreensão da carta/.test(fazer) && /Guia de substituição da carta: 15 dias seguidos/.test(fazer) && /Guia de substituição do DIV: 15 dias seguidos/.test(fazer), 'faltam as apreensões com guias de 15 dias seguidos');
    ok(!/Guia de substituição d[^\n:]+: 6 meses/.test(fazer) && /não se passa a guia de 6 meses/.test(fazer), 'com coimas antigas por pagar não devia aparecer a guia de 6 meses');
    ok(/€180/.test(fazer), 'falta o valor (€180) no «O que preencher»');
    ok(/15 dias seguidos/.test(txt) && /15 dias úteis/.test(txt) && /48 horas/.test(txt), 'faltam as informações ao infrator');
    ok(/Código da infração/.test(txt) && /a confirmar/i.test(txt), 'falta o código «a confirmar»');
    await p.screenshot({ path: path.join(SAIDA, `transito_${n}_resultado.png`), fullPage: true });
    // Voltar: botão da app e voltar do telemóvel
    await p.click('#trRaiz button:has-text("Alterar a última resposta")'); await p.waitForTimeout(60);
    ok(await passo() === 'apfis_div', 'o botão voltar não recuou uma pergunta');
    await p.evaluate(() => navRecuar()); await p.waitForTimeout(60);
    ok(await passo() === 'apfis_carta' && await p.evaluate(() => abaAtual() === 'transito'), 'o voltar do telemóvel não recuou uma pergunta');
    // recuar até às sanções antigas: a escolha anterior aparece marcada
    await p.evaluate(() => { trVoltar(); trVoltar(); }); await p.waitForTimeout(60);
    ok(await passo() === 'antigas' && await p.locator('#trRaiz .tr-op.sel').count() === 1, 'ao voltar, a escolha múltipla anterior não aparece marcada');
    await p.click('#trRaiz .tr-op.sel'); await op('Nenhuma'); await continuar();
    await op('Está aqui, em papel'); await op('Está aqui, em papel');
    const fazer2 = await p.locator('#trRaiz .tr-fazer').innerText();
    ok(/Guia de substituição da carta: 6 meses/.test(fazer2) && /Guia de substituição do DIV: 6 meses/.test(fazer2) && !/15 dias/.test(fazer2), 'sem coimas antigas, as guias deviam ser de 6 meses');

    // Cenário B: só telemóvel, não é o dono, não paga → só a carta (singular, sem DIV)
    await p.click('#trRaiz button:has-text("Novo cálculo")'); await p.waitForTimeout(60);
    ok(await p.evaluate(() => trEstado().passo === 'infs' && trEstado().H.length === 0), 'Novo cálculo não recomeçou');
    ok(await p.locator('#trRaiz .tr-op.sel').count() === 0, 'Novo cálculo ficou com infrações marcadas');
    await op('Telemóvel'); await continuar();
    await op('Automóvel ligeiro de passageiros'); await op('Sim, tem carta portuguesa'); await op('Não'); await op('Não, o dono é outra pessoa');
    await op('Sim'); await op('Na mão');
    await op('Não presta o depósito agora'); await op('Nenhuma'); await continuar();
    await op('Está aqui, em papel');
    txt = await p.locator('#trRaiz').innerText();
    const fazer3 = await p.locator('#trRaiz .tr-fazer').innerText();
    ok(/Auto de apreensão da carta/.test(fazer3) && /Guia de substituição da carta: 6 meses/.test(fazer3) && !/DIV/.test(fazer3), 'só a carta: o «O que preencher» não está certo');
    ok(/A carta fica apreendida/.test(txt) && /A guia de substituição vale 6 meses/.test(txt) && !/ficam apreendidos/.test(txt), 'a informação ao infrator não está personalizada (uma só guia)');
    await p.screenshot({ path: path.join(SAIDA, `transito_${n}_so_carta.png`), fullPage: true });

    // Sair do separador e voltar mantém-se a funcionar
    await p.click('#trRaiz button:has-text("Novo cálculo")');
    await p.evaluate(() => abrirAba('definicoes')); await p.evaluate(() => abrirAba('transito')); await p.waitForTimeout(80);
    ok(await p.locator('#trRaiz .tr-op').count() === 28, 'ao voltar ao separador não aparecem as 28 infrações');

    // 🔎 Consulta: catálogo calculado pelo mesmo motor, pesquisa com sinónimos, detalhe, voltar
    const cat = await p.evaluate(() => trCatalogo());
    ok(cat.length >= 80 && cat.every(e => e.tipo === 'crime' || (e.min > 0 && (e.grav || (e.tipo === 'coe' && e.gravTxt)))), 'o catálogo da consulta tem entradas sem coima ou gravidade (' + cat.length + ')');
    ok(cat.some(e => e.cod === '2.89.024.01.38'), 'o catálogo não mostra o código do C11b');
    const pr = await p.evaluate(() => [trProcurar('stop'), trProcurar('mota capacete'), trProcurar('drogas'), trProcurar('sem seguro trator')]);
    ok(pr[0].C.some(s => /STOP/.test(s)) && pr[1].C.some(s => /capacete/i.test(s)) && pr[2].C.some(s => /Estupefacientes/.test(s)) && pr[3].C.length === 1, 'a pesquisa da consulta não encontra o que devia');
    ok(await p.evaluate(() => trProcurar('').D.length === trDuvidas().length && trProcurar('crianca frente').D.length >= 1), 'as dúvidas rápidas não aparecem na consulta');
    ok(await p.evaluate(() => { trConsulta(); const h = document.getElementById('trRes').innerHTML; trVoltar(); return /Dúvidas rápidas/.test(h) && /em revisão/.test(h); }), 'a lista não mostra as dúvidas «em revisão»');
    await p.evaluate(() => trVoltar()); await p.waitForTimeout(60);
    await p.click('#trRaiz button:has-text("Consultar infrações")'); await p.waitForTimeout(60);
    await p.fill('#trPesq', 'stop'); await p.waitForTimeout(60);
    await p.click('#trRes .tr-op:has-text("STOP")'); await p.waitForTimeout(60);
    txt = await p.locator('#trRaiz').innerText();
    ok(/Art\.º 21\.º do RST/.test(txt) && /Muito grave/.test(txt) && /Calcular o procedimento/.test(txt), 'o detalhe da consulta não mostra o STOP');
    await p.screenshot({ path: path.join(SAIDA, `transito_${n}_consulta.png`), fullPage: true });
    await p.evaluate(() => navRecuar()); await p.waitForTimeout(60);
    ok(await p.locator('#trPesq').count() === 1 && await p.locator('#trPesq').inputValue() === 'stop', 'o voltar do telemóvel não voltou à lista da consulta');
    await p.click('#trRes .tr-op:has-text("STOP")'); await p.click('#trRaiz button:has-text("Calcular o procedimento")'); await p.waitForTimeout(60);
    ok(await p.evaluate(() => trEstado().passo === 'veic' && trEstado().R.infs.includes('sinais')), '«Calcular o procedimento» não começou a calculadora com a infração');

    // 💬 Perguntas e respostas por frase (transito_qa.js) e 📖 artigos da lei (transito_lei.js), carregados ao abrir a consulta
    await p.evaluate(() => trConsulta());
    await p.waitForFunction(() => window.TR_QA && window.TR_LEI, null, { timeout: 8000 });
    ok(await p.evaluate(() => window.TR_QA.QA.length) >= 150, 'há poucas perguntas e respostas');
    const perg = await p.evaluate(() => [
      trPerguntar('o que faço se o condutor não tem seguro')[0], trPerguntar('quanto tempo dura a inibição de conduzir')[0],
      trPerguntar('qual é o código da entidade autuante da madeira')[0], trPerguntar('carro estacionado em cima do passeio')[0],
      trPerguntar('o condutor recusou soprar no balão')[0], trPerguntar('carta brasileira pode conduzir?')[0], trPerguntar('o carro não tem inspeção')[0]]);
    ok(/sem seguro/.test(perg[0]) && /inibição de conduzir/.test(perg[1]) && /entidade autuante/.test(perg[2]) && /passeio/.test(perg[3]) && /teste de álcool/.test(perg[4]) && /brasileira/.test(perg[5]) && /sem inspeção/.test(perg[6]),
      'a pesquisa por frase não encontra a resposta certa: ' + perg.join(' | '));
    const leis = await p.evaluate(() => [trProcurarLei('art.º 85.º')[0], trProcurarLei('artigo 26 do RST')[0], trProcurarLei('bloqueamento e remoção')[0]]);
    ok(/^CE 85\.º/.test(leis[0]) && /^RST 26\.º/.test(leis[1]) && /^CE 164\.º/.test(leis[2]), 'a pesquisa na lei não encontra o artigo: ' + leis.join(' | '));
    await p.fill('#trPesq', 'o que faço se o condutor não tem seguro'); await p.waitForTimeout(80);
    txt = await p.locator('#trRes').innerText();
    ok(/Perguntas e respostas/.test(txt) && /Na lei/.test(txt) && /Infrações \(calculadora\)/.test(txt), 'os resultados não mostram perguntas, infrações e lei');
    await p.click('#trRes .tr-qop >> nth=0'); await p.waitForTimeout(60);
    txt = await p.locator('#trRaiz').innerText();
    ok(/Circular sem seguro/i.test(txt) && /Referência:/.test(txt) && /Artigos citados/.test(txt) && /Em revisão/.test(txt) && await p.locator('#trRaiz mark').count() > 0, 'a resposta não mostra a fonte, os artigos citados ou as palavras marcadas: ' + txt.slice(0, 300));
    await p.screenshot({ path: path.join(SAIDA, `transito_${n}_pergunta.png`), fullPage: true });
    await p.click('#trRaiz .tr-qop.lei >> nth=0'); await p.waitForTimeout(60);
    await p.waitForTimeout(250);   // os artigos do Código da Estrada mostram o texto do PDF (carregado à parte)
    ok(await p.locator('#trRaiz .tr-art').count() === 1 && /Diário da República|Texto do Código da Estrada/.test(await p.locator('#trRaiz').innerText()), 'o artigo da lei não abre');
    await p.evaluate(() => trVoltar()); await p.waitForTimeout(40);
    ok(/Circular sem seguro/i.test(await p.locator('#trRaiz').innerText()), 'voltar do artigo não voltou à resposta');
    await p.click('#trRaiz button:has-text("Calcular o procedimento")'); await p.waitForTimeout(60);
    ok(await p.evaluate(() => JSON.stringify(trEstado().R.infs) === '["seguro"]'), '«Calcular o procedimento» da resposta não começou com o seguro');
    // Temas e «a confirmar» (documento e lei não batem certo)
    await p.evaluate(() => trConsulta()); await p.waitForTimeout(60);
    ok(await p.locator('#trRes .tr-tema').count() >= 12, 'não aparecem os temas das perguntas');
    await p.click('#trRes .tr-tema:has-text("Paragem e estacionamento")'); await p.waitForTimeout(60);
    ok(await p.locator('#trRaiz .tr-qop').count() >= 15, 'o tema não mostra as perguntas');
    await p.click('#trRaiz .tr-qop:has-text("parques de estacionamento")'); await p.waitForTimeout(60);
    ok(await p.locator('#trRaiz .tr-dif').count() === 1, 'a resposta com diferença entre documento e lei não mostra «a confirmar»');
    await p.evaluate(() => { trVoltar(); trVoltar(); }); await p.waitForTimeout(40);
    ok(await p.locator('#trPesq').count() === 1, 'voltar do tema não voltou à lista');
    await p.evaluate(() => trVoltar());

    // v421: cedência de passagem e ultrapassagem pelo ecrã (grupos, sub-perguntas, autoestrada)
    await p.evaluate(() => { trComecar(); trMarcar('cedencia'); trMarcar('ultrapassagem'); trConfirmarMulti(); for (const [k, v] of [['veic', 'ligeiro_pass'], ['hab', 'valida'], ['prob', 'nao'], ['dono', 'sim']]) if (trEstado().passo === k) trResponder(k, v); });
    ok(await p.evaluate(() => trEstado().passo) === 'csit' && /Regras gerais/.test(await p.locator('#trRaiz').innerText()), 'a cedência de passagem não mostra as situações por grupos');
    await p.evaluate(() => { trMarcar('c33_2'); trConfirmarMulti(); });
    ok(await p.evaluate(() => trEstado().passo) === 'c33r', 'não perguntou porque era ele que tinha de recuar');
    await p.evaluate(() => { trResponder('c33r', 'sobe'); trMarcar('u41c'); trConfirmarMulti(); });
    ok(await p.evaluate(() => trEstado().passo) === 'u41cq', 'não perguntou como era a faixa no cruzamento');
    await p.evaluate(() => trResponder('u41cq', 'uma'));
    ok(await p.evaluate(() => trEstado().passo) === 'uae', 'não perguntou se a ultrapassagem foi em autoestrada');
    await p.evaluate(() => { trResponder('uae', 'outra'); if (trEstado().passo === 'paga') trResponder('paga', 'deposita'); if (trEstado().passo === 'antigas') { trMarcar('nenhuma'); trConfirmarMulti(); } });
    { const t = await p.locator('#trRaiz').innerText(); ok(/2\.86\.033\.02\.05/.test(t) && /2\.86\.041\.01\.07/.test(t) && !/\{/.test(t), 'o resultado da cedência e da ultrapassagem não tem os códigos certos'); }
    await p.evaluate(() => trVoltar());

    // Grelha dos sinais: desenhos por grupos, marcar sem voltar ao topo
    await p.evaluate(() => { trComecar(); trMarcar('sinais'); trConfirmarMulti(); for (const [k, v] of [['veic', 'ligeiro_pass'], ['hab', 'valida'], ['prob', 'nao'], ['dono', 'sim']]) if (trEstado().passo === k) trResponder(k, v); });
    ok(await p.evaluate(() => trEstado().passo) === 'snl', 'não chegou à pergunta dos sinais');
    ok(await p.locator('#panelTransito .tr-sinal svg').count() >= 80, 'a grelha dos sinais tem poucos sinais desenhados');
    await p.locator('#panelTransito .tr-sinal[data-v="M11"]').scrollIntoViewIfNeeded();
    const y0 = await p.evaluate(() => window.scrollY);
    await p.click('#panelTransito .tr-sinal[data-v="M11"]'); await p.waitForTimeout(60);
    ok(await p.evaluate(() => document.querySelector('#panelTransito .tr-sinal[data-v="M11"]').classList.contains('sel')), 'tocar no sinal não o marcou');
    ok(Math.abs(await p.evaluate(() => window.scrollY) - y0) < 5, 'marcar um sinal fez a página saltar');
    ok(/1 marcado/.test(await p.locator('#trSinaisOk').innerText()), 'o botão Continuar não conta os sinais marcados');
    await p.screenshot({ path: path.join(SAIDA, `transito_${n}_sinais.png`) });
    await p.click('#trSinaisOk'); await p.waitForTimeout(60);
    ok(await p.evaluate(() => JSON.stringify(trEstado().R.snl)) === '["M11"]', 'o sinal marcado não ficou nas respostas');
    // A consulta a partir de uma pergunta volta à mesma pergunta
    const antes = await p.evaluate(() => trEstado().passo);
    await p.evaluate(() => { trConsulta(); trVoltar(); });
    ok(await p.evaluate(() => trEstado().passo) === antes && await p.locator('#trPesq').count() === 0, 'sair da consulta não voltou à pergunta');

    // 🔢 Procurar código da infração (tabela da codificação)
    await p.evaluate(() => { for (let k = 0; k < 50 && trVoltar(); k++); });
    ok(await p.locator('#trRaiz button:has-text("Procurar código da infração")').count() === 1, 'falta o botão «Procurar código da infração» no início do Trânsito');
    await p.evaluate(() => trCodigos()); await p.waitForFunction(() => document.getElementById('trCodQ'), null, { timeout: 8000 });
    ok(await p.locator('#trCodRes .tr-qop').count() >= 30, 'sem pesquisa não aparece a lista por matéria');
    const pc = await p.evaluate(() => ({ cod: trProcurarCodigos('027.01.0'), art: trProcurarCodigos('14.º-A n.º 2'), pal: trProcurarCodigos('estacionamento passeio peões'), tel: trProcurarCodigos('telemóvel'), nada: trProcurarCodigos('xyzxyz') }));
    ok(pc.cod.length >= 9 && pc.cod.every(c => c.includes('027.01.0')), 'a pesquisa pelo código não está certa');
    ok(pc.art.includes('1.86.014.06.03'), 'a pesquisa pelo artigo não encontra a rotunda (14.º-A n.º 2)');
    ok(pc.pal.includes('1.90.049.01.311'), 'a pesquisa por palavras não encontra o estacionamento no passeio');
    ok(pc.tel.includes('2.90.084.01.06'), 'a pesquisa «telemóvel» não encontra o aparelho radiotelefónico');
    ok(pc.nada.length === 0, 'a pesquisa sem sentido encontrou infrações');
    await p.fill('#trCodQ', 'passeio peões'); await p.waitForTimeout(350);
    ok(/infrações/.test(await p.locator('#trCodRes').innerText()) && await p.locator('#trCodRes .tr-cod').count() >= 5, 'a pesquisa no ecrã não mostra resultados');
    await p.screenshot({ path: path.join(SAIDA, `transito_${n}_codigos.png`) });
    // v424: a tabela do RST também entra na pesquisa
    await p.waitForFunction(() => !!window.TR_COD_RST, null, { timeout: 8000 });
    const prs = await p.evaluate(() => ({ cod: trProcurarCodigos('89.024'), art: trProcurarCodigos('24.º'), pal: trProcurarCodigos('sentido proibido') }));
    ok(prs.cod.length === 55, 'a pesquisa pelo código do RST (89.024) não está certa: ' + prs.cod.length);
    ok(prs.art.includes('2.89.024.01.01') && prs.art.some(c => /\.86\.024\./.test(c)), 'a pesquisa pelo artigo 24.º não junta o RST e o Código da Estrada');
    ok(prs.pal.includes('2.89.024.01.01'), 'a pesquisa «sentido proibido» não encontra o sinal C1');
    await p.evaluate(() => trCodVer('1.89.027.01.18')); await p.waitForTimeout(60);
    txt = await p.locator('#trRaiz').innerText();
    ok(/€60 a €300/.test(txt) && /Coima corrigida pela lei/.test(txt) && /Regulamento de Sinalização do Trânsito/.test(txt) && /Codificação RST 2021/.test(txt) && !/A confirmar/.test(txt), 'o detalhe do código do RST (D7a) não mostra a coima da lei');
    ok(await p.locator('#trRaiz button:has-text("Ver o art.º 27.º do RST")').count() === 1, 'falta o botão para ver o artigo do RST');
    await p.click('#trRaiz button:has-text("Ver o art.º 27.º do RST")'); await p.waitForTimeout(80);
    ok(/RST — art\.º 27\.º/i.test(await p.locator('#trRaiz').innerText()), 'o botão não abriu o art.º 27.º do RST');
    await p.evaluate(() => trVoltar());
    await p.evaluate(() => trCodVer('1.89.027.01.03')); await p.waitForTimeout(60);
    txt = await p.locator('#trRaiz').innerText();
    ok(/há orientações que a consideram grave/.test(txt) && !/A confirmar/.test(txt), 'a seta obrigatória (D1c) não mostra a nota das orientações');
    await p.screenshot({ path: path.join(SAIDA, `transito_${n}_codigo_rst.png`), fullPage: true });
    await p.evaluate(() => { trVoltar(); trVoltar(); });
    await p.evaluate(() => trCodVer('1.86.070.01.01')); await p.waitForTimeout(60);
    txt = await p.locator('#trRaiz').innerText();
    ok(/1\.86\.070\.01\.01/.test(txt) && /Leve/.test(txt) && /€30 a €150/.test(txt) && /foi alterado depois desta codificação/.test(txt), 'o detalhe do código não mostra gravidade, coima e o aviso do artigo alterado');
    await p.screenshot({ path: path.join(SAIDA, `transito_${n}_codigo.png`), fullPage: true });
    await p.evaluate(() => trCodVer('2.86.036.01.02')); await p.waitForTimeout(60);
    txt = await p.locator('#trRaiz').innerText();
    ok(/€125 a €625/.test(txt) && /Coima corrigida pela lei em vigor \(a codificação diz €125 a €675\)/.test(txt), 'o código com a coima errada na codificação não mostra a coima da lei');
    await p.evaluate(() => trCodVer('1.86.027.03.20')); await p.waitForTimeout(60);
    txt = await p.locator('#trRaiz').innerText();
    ok(/Grave/.test(txt) && /Pela lei é grave \(art\.º 145\.º n\.º 1 c\)\): o código deve ser o 2\.86\.027\.03\.20/.test(txt), 'o código da velocidade corrigido pela lei não mostra a correção');
    await p.evaluate(() => trVoltar());
    await p.evaluate(() => { trVoltar(); trVoltar(); }); await p.waitForTimeout(60);
    ok(await p.locator('#trCodQ').count() === 1 && await p.locator('#trCodQ').inputValue() === 'passeio peões', 'voltar do detalhe não voltou à pesquisa');
    await p.evaluate(() => trVoltar()); await p.waitForTimeout(60);
    ok(await p.locator('#trRaiz button:has-text("Procurar código da infração")').count() === 1, 'voltar da pesquisa não voltou ao início');
    // no resultado da calculadora, o código abre o detalhe e o voltar regressa ao resultado
    await p.evaluate(() => { trCalcularInf('manobras'); for (const [k, v] of [['veic', 'ligeiro_pass'], ['hab', 'valida'], ['prob', 'nao'], ['dono', 'sim']]) if (trEstado().passo === k) trResponder(k, v); });
    await p.evaluate(() => { trMarcar('r14_2'); trConfirmarMulti(); }); await p.waitForTimeout(60);
    for (let k = 0; k < 6 && await p.locator('#trRaiz .tr-codver').count() === 0; k++) {
      const ps = await p.evaluate(() => trEstado().passo);
      if (ps === 'paga') await op('Sim, presta o depósito'); else if (ps === 'antigas') { await op('Nenhuma'); await continuar(); } else break;
    }
    ok(await p.locator('#trRaiz .tr-codver').count() >= 1, 'no resultado, o código da infração não tem o botão «ver»');
    if (await p.locator('#trRaiz .tr-codver').count()) {
      await p.evaluate(() => document.querySelector('#trRaiz .tr-codver').click()); await p.waitForTimeout(60);
      ok(/1\.86\.014\.06\.03/.test(await p.locator('#trRaiz').innerText()), '«ver» não abriu o código da rotunda');
      await p.evaluate(() => trVoltar()); await p.waitForTimeout(60);
      ok(await p.locator('#trRaiz .tr-codver').count() >= 1, 'voltar do código não regressou ao resultado');
    }

    ok(!erros.length, 'erros na página: ' + erros.join(' | '));
    await ctx.close();
  }

  // 4) Acesso (em testes): conta sem acesso não vê o Trânsito (menu, separador, deslizar, Ajuda)
  for (const novo of [false, true]) {
    const nome = (novo ? 'NOVO' : 'CLASSICO') + ' sem acesso';
    const ctx = await b.newContext({ ...devices['Pixel 5'], viewport: { width: 393, height: 820 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    const ok = (cond, txt) => { if (!cond) falhas.push(`${nome}: ${txt}`); };
    await require('./sessao.js')(p);
    await p.addInitScript((novo) => { localStorage.setItem('sip_transito', '0'); localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); if (novo) localStorage.setItem('sip_aspeto', 'novo'); }, novo);
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
    await p.evaluate(async () => { await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); fecharAvisoCentral(); });
    const r = await p.evaluate(() => { abrirMenuMais(); const vis = getComputedStyle(document.getElementById('menuMaisTr')).display !== 'none'; fecharMenuMais(); abrirAba('transito');
      const ab = document.getElementById('panelTransito').classList.contains('active'); const ord = abasOrdem().includes('transito');
      abrirAjuda(); const aj = /Trânsito \(calculadora/.test(document.getElementById('ajudaCorpo').innerText); fecharAjuda();
      localStorage.setItem('sip_transito', '1'); abrirMenuMais(); const vis2 = getComputedStyle(document.getElementById('menuMaisTr')).display !== 'none'; fecharMenuMais();
      return { vis, ab, ord, aj, vis2 }; });
    ok(!r.vis, 'o botão do Trânsito aparece a quem não tem acesso');
    ok(!r.ab, 'o separador do Trânsito abre sem acesso');
    ok(!r.ord, 'o Trânsito está na ordem do deslizar sem acesso');
    ok(!r.aj, 'a Ajuda mostra o Trânsito sem acesso');
    ok(r.vis2, 'com acesso, o botão do Trânsito não aparece');
    await ctx.close();
  }
  // 5) Ocorrências guardadas: guardar, pesquisar, ver, PDF, enviar/receber, editar, apagar, sem acesso
  for (const novo of [false, true]) {
    const nome = (novo ? 'NOVO' : 'CLASSICO') + ' ocorrências';
    const ctx = await b.newContext({ ...devices['Pixel 5'], viewport: { width: 393, height: 820 }, serviceWorkers: 'block', acceptDownloads: true });
    const p = await ctx.newPage();
    const erros = []; p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() === 'error') erros.push('console: ' + m.text().slice(0, 150)); });
    const ok = (cond, txt) => { if (!cond) falhas.push(`${nome}: ${txt}`); };
    await require('./sessao.js')(p);
    await p.addInitScript((novo) => { localStorage.setItem('sip_aviso_uso_ok', '1'); localStorage.setItem('sip_termos_aceites', JSON.stringify({ v: '1.0' })); localStorage.setItem('sip_dp_aviso', String(Date.now())); if (novo) localStorage.setItem('sip_aspeto', 'novo'); }, novo);
    await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1200);
    await p.evaluate(async () => { await criarCofre('Abc12345'); desbloquearBio(); document.querySelectorAll('.modal-bg.open').forEach(m => m.classList.remove('open')); fecharAvisoCentral();
      cfg.dadosProf = Object.assign(cfg.dadosProf || {}, { nome: 'Agente Inventado', posto: 'Agente', matricula: '000000' }); abrirAba('transito'); });
    ok(await p.locator('#trRaiz button:has-text("Ocorrências guardadas")').count() === 1, 'falta o botão «Ocorrências guardadas» no início');
    await p.evaluate(() => { trComecar(); trMarcar('telemovel'); trConfirmarMulti(); for (const [k, v] of [['veic', 'ligeiro_pass'], ['hab', 'valida'], ['prob', 'nao'], ['dono', 'sim'], ['tmarcha', 'sim'], ['tmodo', 'mao'], ['paga', 'deposita']]) if (trEstado().passo === k) trResponder(k, v); trMarcar('nenhuma'); trConfirmarMulti(); });
    const bG = p.locator('#panelTransito button:has-text("Guardar ocorrência")');
    ok(await bG.count() === 1, 'falta «Guardar ocorrência» no fim do cálculo');
    if (await bG.count()) {
      await bG.click(); await p.waitForTimeout(100);
      ok(/Agente Inventado/.test(await p.locator('#panelTransito').innerText()), 'os dados do agente não vêm dos dados profissionais');
      await p.fill('#trOcLocal', 'Rua Inventada, Lugar'); await p.fill('#trOcMat', 'zz-99-aa'); await p.fill('#trOcAutos', '999/2026');
      await p.click('#panelTransito button:has-text("💾 Guardar")'); await p.waitForTimeout(300);
      ok(await p.locator('.tr-oco').count() === 1, 'a ocorrência não ficou na lista');
      ok(/ZZ-99-AA/.test(await p.locator('#trOcoRes').innerText()), 'a matrícula não aparece na lista');
      await p.fill('#trOcoPesq', 'inventada'); await p.waitForTimeout(50); ok(await p.locator('.tr-oco').count() === 1, 'a pesquisa não encontra pelo local');
      await p.fill('#trOcoPesq', 'xyzw'); await p.waitForTimeout(50); ok(await p.locator('.tr-oco').count() === 0, 'a pesquisa não filtra');
      await p.fill('#trOcoPesq', ''); await p.waitForTimeout(50);
      await p.click('.tr-oco button[title="Ver"]'); await p.waitForTimeout(200);
      const ver = await p.locator('#verCorpo').innerText();
      ok(/Ocorrência de trânsito/.test(ver) && /O que preencher/.test(ver) && /Agente Inventado/.test(ver), 'o 👁️ Ver não mostra tudo');
      const pdf = await p.evaluate(async () => { let r = null; const orig = window.entregarFicheiroGerado; window.entregarFicheiroGerado = async (blob, nome, mime) => { r = { n: nome, t: mime, s: blob.size }; };
        try { await trOcoPdf(document.querySelector('.tr-oco button[title="Ver"]').getAttribute('onclick').match(/'([^']+)'/)[1], 'download'); } finally { window.entregarFicheiroGerado = orig; } return r; });
      ok(pdf && /\.pdf$/.test(pdf.n) && pdf.t === 'application/pdf' && pdf.s > 1000, 'o PDF não foi gerado: ' + JSON.stringify(pdf));
      await p.evaluate(() => fecharVisualizador());
      const env = await p.evaluate(() => { const id = document.querySelector('.tr-oco button[title="Ver"]').getAttribute('onclick').match(/'([^']+)'/)[1]; enviarAoColega('transito', id); const r = document.getElementById('envColResumo').innerText; const pk = JSON.parse(JSON.stringify(pacoteEnvio)); fecharEnviarColega(); return { r, pk }; });
      ok(/Trânsito/.test(env.r) && env.pk.transito, 'o envio a outro utilizador não leva a ocorrência');
      await p.evaluate((pk) => mostrarRecebido(pk), env.pk); await p.waitForTimeout(400);
      ok(/Ocorrência de trânsito recebida/.test(await p.locator('#avisoCentral').innerText()), 'falta o aviso de ocorrência recebida');
      await p.evaluate(() => { fecharAvisoCentral(); trOcoAbrir(); }); await p.waitForTimeout(200);
      ok(await p.locator('.tr-oco').count() === 2, 'a ocorrência recebida não ficou guardada');
      await p.click('.tr-oco >> nth=0 >> button[title="Editar"]'); await p.waitForTimeout(200);
      ok(await p.locator('#panelTransito button:has-text("Guardar alterações")').count() === 1, 'editar não reabre o cálculo');
      await p.click('#panelTransito button:has-text("Guardar alterações")'); await p.waitForTimeout(100);
      await p.fill('#trOcLocal', 'Avenida Inventada'); await p.click('#panelTransito button:has-text("💾 Guardar")'); await p.waitForTimeout(300);
      ok(await p.locator('.tr-oco').count() === 2 && /Avenida Inventada/.test(await p.locator('#trOcoRes').innerText()), 'editar não alterou (ou duplicou) a ocorrência');
      await p.click('.tr-oco >> nth=0 >> button[title="Apagar"]'); await p.waitForTimeout(200);
      await p.click('.modal-bg.open button:has-text("Apagar")').catch(() => {}); await p.waitForTimeout(300);
      ok(await p.locator('.tr-oco').count() === 1, 'apagar não removeu a ocorrência');
      if (novo) await p.screenshot({ path: path.join(SAIDA, 'transito_novo_ocorrencias.png') });
    }
    ok(!erros.length, 'erros na página: ' + erros.join(' | '));
    await ctx.close();
  }
  await b.close();
  if (falhas.length) { console.log('FALHAS:\n- ' + falhas.join('\n- ')); console.log('TRANSITO: COM ERROS'); process.exit(1); }
  console.log(`Casos de regras conferidos: ${CASOS.length}`);
  console.log('TRANSITO: sem erros');
})().catch(e => { console.error(e); process.exit(1); });
