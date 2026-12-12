/*
 * SIP — 🚦 Trânsito: calculadora de procedimentos (contraordenações rodoviárias)
 *
 * Ficheiro à parte (a pedido do dono), para as mudanças de trânsito não mexerem no resto da app.
 * No index.html só há: o botão «🚦 Trânsito» no menu Mais, o painel #panelTransito, a linha que
 * carrega este ficheiro e duas chamadas (trRenderizar ao abrir o separador e trVoltar no botão voltar).
 *
 * Fonte das regras: TRANSITO_REGRAS.md (cada regra confirmada no Diário da República ou marcada
 * como «Orientação» / «a confirmar»). Nada entra aqui sem a confirmação do dono.
 * Fase 1: velocidade, álcool, telemóvel, cinto e crianças, seguro, documentos e inspeção.
 */
(function () {
  'use strict';

  // ---------- utilitários ----------
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = (n) => '€' + Number(n).toLocaleString('pt-PT', { maximumFractionDigits: 2 }).replace(/ /g, ' ');
  const num = (v) => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) ? x : NaN; };
  const dec = (n, c) => Number(n).toLocaleString('pt-PT', { minimumFractionDigits: c, maximumFractionDigits: c });
  const ORI = ' <span class="tr-tag ori">Orientação</span>';
  const CONF = ' <span class="tr-tag conf">a confirmar</span>';

  // ---------- estilo (só deste separador) ----------
  const CSS = `
  #panelTransito .tr-aviso { font-size: .8rem; color: #7c2d12; background: #ffedd5; border: 1px solid #fdba74; border-radius: 10px; padding: 9px 11px; line-height: 1.45; margin: 8px 0 12px; }
  #panelTransito .tr-prog { font-size: .78rem; color: #64748b; margin-bottom: 6px; }
  #panelTransito .tr-perg { font-size: 1.08rem; font-weight: 700; color: #0f172a; margin: 2px 0 6px; line-height: 1.35; }
  #panelTransito .tr-ajuda { font-size: .8rem; color: #475569; background: #f1f5f9; border-radius: 10px; padding: 8px 10px; margin: 0 0 10px; line-height: 1.45; }
  #panelTransito .tr-ops { display: flex; flex-direction: column; gap: 8px; }
  #panelTransito .tr-op { text-align: left; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 14px; padding: 12px 13px; font: inherit; font-size: .95rem; color: #0f172a; cursor: pointer; line-height: 1.3; }
  #panelTransito .tr-op small { display: block; color: #64748b; font-size: .78rem; margin-top: 3px; }
  #panelTransito .tr-op:active { transform: scale(.99); background: #e2e8f0; }
  #panelTransito .tr-grelha { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  #panelTransito .tr-grelha .tr-op { min-height: 76px; }
  #panelTransito .tr-op .ic { font-size: 1.5rem; display: block; margin-bottom: 4px; }
  #panelTransito .tr-campo { display: block; margin: 0 0 10px; font-size: .88rem; color: #334155; }
  #panelTransito .tr-campo input { display: block; width: 100%; box-sizing: border-box; margin-top: 4px; font: inherit; font-size: 1.15rem; padding: 10px 12px; border: 1px solid #94a3b8; border-radius: 10px; }
  #panelTransito .tr-erro { color: #b91c1c; font-size: .85rem; margin: 4px 0 8px; min-height: 1em; }
  #panelTransito .tr-barra { display: flex; gap: 8px; margin-top: 14px; flex-wrap: wrap; }
  #panelTransito .tr-barra .btn { flex: 1 1 auto; }
  #panelTransito .tr-sec { border: 1px solid #e2e8f0; border-radius: 14px; padding: 11px 12px; margin: 10px 0; background: #fff; }
  #panelTransito .tr-sec h4 { margin: 0 0 7px; font-size: .98rem; color: #0f172a; }
  #panelTransito .tr-sec ul, #panelTransito .tr-sec ol { margin: 0; padding-left: 20px; }
  #panelTransito .tr-sec li { margin: 4px 0; font-size: .88rem; line-height: 1.45; color: #1e293b; }
  #panelTransito .tr-inf { border-left: 5px solid #64748b; }
  #panelTransito .tr-inf.leve { border-left-color: #16a34a; }
  #panelTransito .tr-inf.grave { border-left-color: #ea580c; }
  #panelTransito .tr-inf.mg { border-left-color: #b91c1c; }
  #panelTransito .tr-inf.crime { border-left-color: #7f1d1d; background: #fef2f2; }
  #panelTransito .tr-inf.nada { border-left-color: #0ea5e9; background: #f0f9ff; }
  #panelTransito .tr-inf.aviso { border-left-color: #ca8a04; background: #fefce8; }
  #panelTransito .tr-tab { width: 100%; border-collapse: collapse; font-size: .86rem; }
  #panelTransito .tr-tab td { padding: 5px 4px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
  #panelTransito .tr-tab td:first-child { color: #64748b; width: 42%; }
  #panelTransito .tr-tab td:last-child { color: #0f172a; font-weight: 600; }
  #panelTransito .tr-tag { display: inline-block; font-size: .68rem; font-weight: 700; padding: 1px 6px; border-radius: 999px; vertical-align: 1px; }
  #panelTransito .tr-tag.ori { background: #e0e7ff; color: #3730a3; }
  #panelTransito .tr-tag.conf { background: #fef3c7; color: #92400e; }
  #panelTransito .tr-resp li { font-size: .82rem; color: #475569; }
  #panelTransito .tr-lista-inf { font-size: .84rem; color: #475569; margin: 8px 0 0; line-height: 1.5; }
  `;

  // ---------- opções das perguntas ----------
  const INFRACOES = [
    { v: 'velocidade', ic: '🏎️', t: 'Velocidade' },
    { v: 'alcool', ic: '🍺', t: 'Álcool' },
    { v: 'telemovel', ic: '📱', t: 'Telemóvel ou auscultadores' },
    { v: 'cinto', ic: '🪢', t: 'Cinto e crianças' },
    { v: 'seguro', ic: '🛡️', t: 'Seguro' },
    { v: 'documentos', ic: '🪪', t: 'Documentos' },
    { v: 'inspecao', ic: '🔧', t: 'Inspeção' }
  ];
  const VEICULOS = [
    { v: 'ligeiro_pass', t: 'Automóvel ligeiro de passageiros' },
    { v: 'ligeiro_merc', t: 'Automóvel ligeiro de mercadorias' },
    { v: 'motociclo', t: 'Motociclo' },
    { v: 'ciclomotor', t: 'Ciclomotor' },
    { v: 'triquadri', t: 'Triciclo ou quadriciclo' },
    { v: 'pesado_pass', t: 'Automóvel pesado de passageiros' },
    { v: 'pesado_merc', t: 'Automóvel pesado de mercadorias' },
    { v: 'trator', t: 'Trator agrícola ou florestal' }
  ];
  const USOS = [
    { v: 'nenhum', t: 'Nenhum destes (uso normal)' },
    { v: 'socorro', t: 'Veículo de socorro ou de serviço urgente' },
    { v: 'criancas', t: 'Transporte coletivo de crianças e jovens até aos 16 anos' },
    { v: 'taxi', t: 'Táxi' },
    { v: 'tvde', t: 'TVDE' },
    { v: 'perigosas', t: 'Transporte de mercadorias perigosas' },
    { v: 'publico', t: 'Outro transporte público de passageiros' },
    { v: 'doentes', t: 'Transporte de doentes' }
  ];
  const DOCS = {
    id: { t: 'Documento de identificação (cartão de cidadão…)', al: 'n.º 1 a)' },
    carta: { t: 'Título de condução (carta)', al: 'n.º 1 b)' },
    seguro: { t: 'Certificado de seguro', al: 'n.º 1 c)' },
    nif: { t: 'Número de identificação fiscal (NIF)', al: 'n.º 1 d)', ajuda: 'Só quando o NIF não consta do documento de identificação e o condutor reside em Portugal.' },
    dua: { t: 'Documento do veículo (certificado de matrícula / DUA, livrete, título de registo)', al: 'n.º 2 a) e b)' },
    ficha: { t: 'Ficha de inspeção periódica', al: 'n.º 2 c)' }
  };
  const ligeiroOuMoto = (v) => ['ligeiro_pass', 'ligeiro_merc', 'motociclo'].includes(v);
  const automovelOuMoto = (v) => ['ligeiro_pass', 'ligeiro_merc', 'pesado_pass', 'pesado_merc', 'motociclo'].includes(v);
  const semInspecao = (v) => ['motociclo', 'ciclomotor', 'triquadri', 'trator'].includes(v);
  const nomeOp = (lista, v) => (lista.find(o => o.v === v) || {}).t || v;

  // ---------- perguntas (a ordem conta: aparece a primeira por responder que se aplique) ----------
  const PASSOS = [
    { id: 'inf', p: 'O que aconteceu?', grelha: true, ops: INFRACOES },
    { id: 'veic', p: 'Que veículo conduzia?', ops: VEICULOS,
      ajuda: 'Muda as coimas da velocidade e do seguro, os documentos obrigatórios e as inspeções.' },
    { id: 'uso', p: 'O veículo estava num destes usos?', ops: USOS,
      mostrar: r => r.inf === 'alcool' || r.inf === 'cinto',
      ajuda: 'No álcool, estes condutores (e os de pesados) têm limites mais baixos (art.º 81.º n.º 3 e n.º 7). No transporte de crianças, táxi, TVDE, transporte público e de doentes têm regras próprias (art.º 55.º n.º 5).' },
    { id: 'hab', p: 'O condutor está habilitado para conduzir este veículo?', ops: [
      { v: 'valida', t: 'Sim, tem carta portuguesa válida para esta categoria' },
      { v: 'estrangeira', t: 'Tem carta estrangeira' },
      { v: 'outra_cat', t: 'Tem carta, mas de outra categoria' },
      { v: 'caducada', t: 'Tem carta caducada' },
      { v: 'revogada', t: 'Traz uma carta revogada' },
      { v: 'sem', t: 'Não tem nenhuma carta' }
    ], ajuda: 'Confirme as equivalências da carta (RHLC, art.º 3.º n.º 4). Ex.: a carta B só dá para motociclo até 125 cm³ e 11 kW (A1) se o condutor tiver mais de 25 anos, ou se também tiver categoria AM ou licença de ciclomotor.' },
    { id: 'habcat', p: 'Que carta tem?', mostrar: r => r.hab === 'outra_cat', ops: [
      { v: 'T', t: 'Só categoria T (veículos agrícolas)' },
      { v: 'AM_A1', t: 'Só categoria AM ou A1' },
      { v: 'outra', t: 'Outra categoria' }
    ] },
    { id: 'habest', p: 'Onde foi emitida a carta estrangeira?', mostrar: r => r.hab === 'estrangeira', ops: [
      { v: 'ue', t: 'União Europeia ou Espaço Económico Europeu' },
      { v: 'ocde', t: 'País da OCDE ou da CPLP', d: 'Inclui o Brasil.' },
      { v: 'outro', t: 'Outro país (Convenção de Genebra ou de Viena, reciprocidade, ou licença internacional com a carta do país)' }
    ] },
    { id: 'habocde', p: 'A carta cumpre as três condições do art.º 125.º n.º 1 c)?', mostrar: r => r.hab === 'estrangeira' && r.habest === 'ocde', ops: [
      { v: 'sim', t: 'Sim, cumpre as três' },
      { v: 'nao', t: 'Não cumpre alguma' }
    ], ajuda: '1) O país assinou a Convenção de Genebra ou de Viena, ou tem acordo com Portugal; 2) não passaram mais de 15 anos desde a emissão ou a última renovação; 3) o titular tem menos de 60 anos.<br>Brasil: o acordo do Decreto n.º 4/2026 ainda não tem aviso de entrada em vigor (a confirmar). Usam-se as regras gerais.' },
    { id: 'habres', p: 'O condutor reside em Portugal?', mostrar: r => r.hab === 'estrangeira' && (r.habest === 'outro' || r.habocde === 'nao'), ops: [
      { v: 'nr_ate185', t: 'Não reside, e entrou em Portugal há 185 dias ou menos' },
      { v: 'nr_mais185', t: 'Não reside, e entrou em Portugal há mais de 185 dias' },
      { v: 'res_ate90', t: 'Reside, e fixou residência há 90 dias ou menos' },
      { v: 'res_mais90', t: 'Reside há mais de 90 dias e não trocou a carta' }
    ], ajuda: 'Art.º 125.º n.º 3: quem não reside pode conduzir nos primeiros 185 dias depois de entrar. N.º 4: depois de fixar residência, tem 90 dias para trocar a carta.' },
    { id: 'prob', p: 'A carta está em regime probatório?', mostrar: r => r.hab === 'valida', ops: [
      { v: 'sim', t: 'Sim (carta com menos de 3 anos)' },
      { v: 'nao', t: 'Não' }
    ], ajuda: 'Regime probatório: os 3 primeiros anos da carta (art.º 122.º). Confirme no título ou no registo de condutores.' },
    { id: 'dono', p: 'O condutor é o titular do documento do veículo (o dono)?', ops: [
      { v: 'sim', t: 'Sim, o condutor é o dono' },
      { v: 'nao', t: 'Não, o dono é outra pessoa ou uma empresa' }
    ], ajuda: 'Decide o que se apreende se não pagar nem depositar (art.º 173.º n.º 4).' },

    // --- Velocidade ---
    { id: 'vloc', p: 'Onde foi?', mostrar: r => r.inf === 'velocidade', ops: [
      { v: 'dentro', t: 'Dentro de uma localidade' },
      { v: 'fora', t: 'Fora das localidades' }
    ] },
    { id: 'vlim', p: 'Que limite foi ultrapassado?', mostrar: r => r.inf === 'velocidade', ops: [
      { v: 'via', t: 'O limite da via', d: 'O limite geral ou o que está no sinal.' },
      { v: 'especial', t: 'Um limite próprio do veículo ou do condutor', d: 'Art.º 27.º n.º 3: limite estabelecido para o condutor ou fixado especialmente para o veículo.' }
    ] },
    { id: 'vcoex', p: 'Foi numa zona de coexistência?', mostrar: r => r.inf === 'velocidade' && r.vloc === 'dentro', ops: [
      { v: 'nao', t: 'Não' }, { v: 'sim', t: 'Sim' }
    ], ajuda: 'Só muda os pontos: na zona de coexistência perde 3 pontos (grave) ou 5 (muito grave), em vez de 2 ou 4 (art.º 148.º).' },
    { id: 'vnum', p: 'Velocidades', mostrar: r => r.inf === 'velocidade', campos: [
      { k: 'vlimite', rot: 'Limite de velocidade (km/h)', min: 5, max: 200 },
      { k: 'vreg', rot: 'Velocidade registada pelo aparelho (km/h)', min: 1, max: 400 }
    ], validar: r => (r.vreg <= r.vlimite ? 'A velocidade registada não passa o limite.' : '') },
    { id: 'vmar', p: 'Que margem de erro se desconta?', mostrar: r => r.inf === 'velocidade', ops: [
      { v: '5', t: '5 km/h ou 5 %', d: 'Radar ou lidar fixo, sensores estáticos, perseguição, vídeo por secção, tratamento de imagem.' },
      { v: '7', t: '7 km/h ou 7 %', d: 'Radar ou lidar em movimento.' },
      { v: '10', t: '10 km/h ou 10 %', d: 'Em aeronave.' },
      { v: 'outra', t: 'Outra margem' }
    ], ajuda: 'Portaria n.º 352/2023 (verificação periódica): até 100 km/h desconta-se o valor em km/h; acima de 100 km/h, a percentagem. A escolha é do utilizador. Ficam a confirmar: o arredondamento e se um radar móvel parado num tripé conta como fixo.' },
    { id: 'vmarx', p: 'Margem de erro', mostrar: r => r.inf === 'velocidade' && r.vmar === 'outra', campos: [
      { k: 'vmarn', rot: 'Margem (km/h até 100 km/h; % acima de 100 km/h)', min: 0, max: 50 }
    ] },

    // --- Álcool ---
    { id: 'ateste', p: 'O teste de álcool:', mostrar: r => r.inf === 'alcool', ops: [
      { v: 'fez', t: 'Fez o teste no aparelho quantitativo' },
      { v: 'recusou', t: 'Recusou fazer os testes' },
      { v: 'naopode', t: 'Não pôde fazer o teste no ar expirado', d: 'Ex.: 3 tentativas sem soprar o suficiente, doença ou ferimentos.' }
    ] },
    { id: 'aunid', p: 'Em que unidade está o resultado?', mostrar: r => r.inf === 'alcool' && r.ateste === 'fez', ops: [
      { v: 'gl', t: 'g/l — álcool no sangue (TAS)' },
      { v: 'mgl', t: 'mg/l — álcool no ar expirado (TAE)', d: 'A app converte: 1 mg/l = 2,3 g/l (art.º 81.º n.º 4).' }
    ] },
    { id: 'aval', p: 'Resultado apurado', mostrar: r => r.inf === 'alcool' && r.ateste === 'fez', campos: [
      { k: 'avaln', rot: 'Valor apurado, depois de descontar o erro máximo admissível', min: 0, max: 10, dec: true }
    ], ajuda: 'Art.º 170.º n.º 1 b): o auto menciona o valor registado e o valor apurado depois de descontar o erro máximo admissível; prevalece o apurado. Se houve contraprova, vale o resultado da contraprova (art.º 153.º n.º 6).' },

    // --- Telemóvel ---
    { id: 'tmarcha', p: 'Foi durante a marcha do veículo?', mostrar: r => r.inf === 'telemovel', ops: [
      { v: 'sim', t: 'Sim' }, { v: 'nao', t: 'Não' }
    ] },
    { id: 'tmodo', p: 'Como usava o aparelho?', mostrar: r => r.inf === 'telemovel' && r.tmarcha === 'sim', ops: [
      { v: 'mao', t: 'Na mão ou a manusear de forma continuada' },
      { v: 'auscultadores', t: 'Com auscultadores' },
      { v: 'auricular', t: 'Com um só auricular, ou em alta voz, sem manusear de forma continuada' },
      { v: 'ensino', t: 'Aparelho usado no ensino da condução ou no exame' }
    ] },

    // --- Cinto e crianças ---
    { id: 'cquem', p: 'Quem não usava o cinto ou o sistema de segurança?', mostrar: r => r.inf === 'cinto', ops: [
      { v: 'condutor', t: 'O condutor' },
      { v: 'adulto', t: 'Um passageiro adulto' },
      { v: 'menor', t: 'Um passageiro menor (ou inimputável)', d: 'Menor de 18 anos que já não precisa de cadeirinha.' },
      { v: 'crianca', t: 'Uma criança com menos de 12 anos e menos de 135 cm' }
    ] },
    { id: 'cprob', p: 'Qual é a situação da criança?', mostrar: r => r.inf === 'cinto' && r.cquem === 'crianca', ops: [
      { v: 'sem_sistema', t: 'Sem sistema de retenção (cadeirinha) homologado e adequado ao tamanho e peso' },
      { v: 'frente', t: 'No banco da frente' },
      { v: 'menos3_semcintos', t: 'Com menos de 3 anos, num automóvel sem cintos de segurança' }
    ] },
    { id: 'cfrente', p: 'Aplica-se alguma destas exceções?', mostrar: r => r.inf === 'cinto' && r.cquem === 'crianca' && r.cprob === 'frente' && !['taxi', 'tvde', 'publico', 'doentes'].includes(r.uso), ops: [
      { v: 'a', t: 'Menos de 3 anos, cadeirinha virada para trás e airbag frontal do passageiro desligado' },
      { v: 'b', t: '3 anos ou mais, e o automóvel não tem banco de trás, ou não tem cintos no banco de trás' },
      { v: 'nenhuma', t: 'Nenhuma' }
    ], ajuda: 'Art.º 55.º n.º 2.' },
    { id: 'cnum', p: 'Quantas crianças?', mostrar: r => r.inf === 'cinto' && r.cquem === 'crianca', campos: [
      { k: 'cnumn', rot: 'Número de crianças transportadas indevidamente', min: 1, max: 20 }
    ], ajuda: 'A coima do art.º 55.º é por cada criança (n.º 6).' },

    // --- Seguro ---
    { id: 'sseg', p: 'O seguro:', mostrar: r => r.inf === 'seguro', ops: [
      { v: 'nao_existe', t: 'Não existe seguro válido (confirmado no portal da ASF)' },
      { v: 'nao_traz', t: 'Existe seguro, mas o condutor não traz o certificado' },
      { v: 'nao_confirmou', t: 'Não traz o certificado e não foi possível confirmar no local' }
    ], ajuda: 'Confirma-se no portal da ASF. A SEGURNET é só indicativa e não serve para autuar nem apreender (Circular 2/DO/2022).' },

    // --- Documentos ---
    { id: 'dqual', p: 'Que documento falta?', mostrar: r => r.inf === 'documentos', ops: Object.entries(DOCS).map(([v, d]) => ({ v, t: d.t, d: d.ajuda })),
      ajuda: 'Faça um cálculo por cada documento em falta (a confirmar se é um auto por documento).' },
    { id: 'dsit', p: 'Qual é a situação?', mostrar: r => r.inf === 'documentos', ops: [
      { v: 'nao_traz', t: 'Não traz o documento físico' },
      { v: 'foto', t: 'Traz uma fotocópia' },
      { v: 'app_falhou', t: 'Usa a aplicação (id.gov) e não foi possível verificar os dados no local' },
      { v: 'app_ok', t: 'Usa a aplicação (id.gov) e os dados foram verificados no local' }
    ] },
    { id: 'dfoto', p: 'Que fotocópia?', mostrar: r => r.inf === 'documentos' && r.dsit === 'foto' && (r.dqual === 'dua' || r.dqual === 'ficha'), opsFn: r => r.dqual === 'dua' ? [
      { v: 'livrete', t: 'Fotocópia autenticada do livrete ou do título de registo de propriedade (modelo antigo)' },
      { v: 'arac', t: 'Veículo de aluguer sem condutor: cópia autenticada pela ARAC, com holograma da INCM' },
      { v: 'dua', t: 'Fotocópia do certificado de matrícula (DUA)' },
      { v: 'simples', t: 'Fotocópia simples (não autenticada)' }
    ] : [
      { v: 'arac', t: 'Veículo de aluguer sem condutor' },
      { v: 'comum', t: 'Outro veículo' }
    ] },

    // --- Inspeção ---
    { id: 'isit', p: 'A inspeção:', mostrar: r => r.inf === 'inspecao' && !semInspecao(r.veic), ops: [
      { v: 'fora_prazo', t: 'A inspeção periódica está fora do prazo' },
      { v: 'sem_ficha', t: 'Está em dia, mas o condutor não traz a ficha de inspeção' },
      { v: 'extra', t: 'Não foi à inspeção extraordinária que lhe foi determinada (art.º 116.º n.º 2)' }
    ] },
    { id: 'iextra_just', p: 'A falta à inspeção extraordinária está devidamente justificada?', mostrar: r => r.inf === 'inspecao' && r.isit === 'extra', ops: [
      { v: 'nao', t: 'Não' }, { v: 'sim', t: 'Sim' }
    ], ajuda: 'Sem justificação, o veículo é apreendido (art.º 162.º n.º 1 g).' },

    // --- Comuns ---
    { id: 'paga', p: 'O infrator paga ou deposita agora?', mostrar: r => temCoima(r), ops: [
      { v: 'paga', t: 'Paga já, pelo mínimo da coima' },
      { v: 'deposita', t: 'Deposita já o valor mínimo da coima' },
      { v: 'nao', t: 'Não paga nem deposita agora' }
    ], ajudaFn: r => { const d = depositoTotal(analisar(r)); return d ? `Valor mínimo a pagar ou depositar: <b>${eur(d)}</b>.` : ''; } },
    { id: 'antigas', p: 'O condutor ou o dono têm sanções antigas por cumprir?', ops: [
      { v: 'nao', t: 'Não' },
      { v: 'coimas', t: 'Coimas definitivas por pagar' },
      { v: 'inibicao', t: 'Inibição de conduzir ou apreensão de veículo por cumprir' }
    ], ajuda: 'Art.º 174.º. Pode aplicar-se ao mesmo tempo que o art.º 173.º.' }
  ];

  // ---------- análise (o «motor» das regras) ----------
  function inibicao(grav, r) {
    if (grav !== 'grave' && grav !== 'mg') return '';
    const t = grav === 'grave' ? '1 mês a 1 ano' : '2 meses a 2 anos';
    if (r.hab === 'sem') return `Apreensão do veículo de ${t}, em vez de inibição, porque não tem título de condução (art.º 147.º n.º 2 e n.º 3)`;
    return `Inibição de conduzir de ${t} (art.º 147.º n.º 2)`;
  }
  function pontos(grav, mais) {   // mais = álcool, telemóvel, coexistência… (art.º 148.º n.º 1)
    if (grav === 'grave') return `−${mais ? 3 : 2} pontos (art.º 148.º n.º 1 a)`;
    if (grav === 'mg') return `−${mais ? 5 : 4} pontos (art.º 148.º n.º 1 b)`;
    return 'Não perde pontos';
  }
  const condutorEspecialAlcool = (r) => r.prob === 'sim' || ['socorro', 'criancas', 'taxi', 'tvde', 'perigosas'].includes(r.uso) || ['pesado_pass', 'pesado_merc'].includes(r.veic);

  // Cada item: { tipo: 'co'|'crime'|'nada'|'aviso', tit, violado, punido, min, max, porCada, grav, gravTxt, sancao, pontos, resp, notas[], passos[] }
  function analisar(r) {
    const it = [];
    const add = (o) => { it.push(Object.assign({ notas: [], passos: [] }, o)); return it[it.length - 1]; };

    // --- habilitação (infração à parte) ---
    if (r.hab === 'sem') {
      const motoAuto = automovelOuMoto(r.veic);
      add({ tipo: 'crime', tit: 'Condução sem habilitação legal (crime)',
        violado: 'Art.º 121.º n.º 1 do Código da Estrada', punido: `DL 2/98, art.º 3.º n.º ${motoAuto ? 2 : 1}`,
        penaTxt: motoAuto ? 'Prisão até 2 anos ou multa até 240 dias (motociclo ou automóvel)' : 'Prisão até 1 ano ou multa até 120 dias',
        notas: ['Também responde quem lhe facultou o veículo (art.º 135.º n.º 7 e).', 'Procedimento de crime: não está nesta fase da calculadora. Seguir os procedimentos oficiais em vigor.'] });
    } else if (r.hab === 'outra_cat') {
      const [mi, ma, al] = r.habcat === 'T' ? [120, 600, 'a)'] : r.habcat === 'AM_A1' ? [700, 3500, 'b)'] : [500, 2500, 'c)'];
      add({ tipo: 'co', tit: 'Condução de veículo para o qual a carta não habilita', violado: 'Art.º 123.º n.º 1', punido: `Art.º 123.º n.º 3 ${al}`,
        min: mi, max: ma, grav: 'mg', gravTxt: 'Art.º 146.º p)', resp: 'condutor', pontosMais: false });
    } else if (r.hab === 'caducada') {
      add({ tipo: 'co', tit: 'Condução com título caducado', violado: 'Art.º 130.º n.º 1', punido: 'Art.º 130.º n.º 7',
        min: 120, max: 600, grav: 'leve', resp: 'condutor',
        notas: ['Para voltar a conduzir pode ter de fazer exame especial (art.º 130.º n.º 2 e n.º 4).'] });
    } else if (r.hab === 'revogada') {
      add({ tipo: 'co', tit: 'Carta revogada: considera-se que não traz título de condução', violado: 'Art.º 85.º n.º 1 b) (RHLC, art.º 2.º n.º 3)', punido: 'Art.º 85.º n.º 7',
        min: 60, max: 300, grav: 'leve', resp: 'condutor',
        notas: ['É falta de documento, não é condução sem carta (RHLC, art.º 2.º n.º 3).'] });
    } else if (r.hab === 'estrangeira') {
      const fora = r.habres === 'nr_mais185' || r.habres === 'res_mais90';
      if (fora) add({ tipo: 'co', tit: r.habres === 'nr_mais185' ? 'Carta estrangeira: passaram mais de 185 dias desde a entrada' : 'Carta estrangeira: residente que não trocou a carta em 90 dias',
        violado: `Art.º 125.º n.º ${r.habres === 'nr_mais185' ? 3 : 4}`, punido: 'Art.º 125.º n.º 8', min: 300, max: 1500, grav: 'leve', resp: 'condutor',
        notas: ['O n.º 8 aplica-se a quem é titular de licença válida. Confirme também a idade mínima e se a carta está válida, não apreendida, suspensa, caducada ou cassada (art.º 125.º n.º 5).'] });
    }

    // --- infração principal ---
    const f = { velocidade: anVelocidade, alcool: anAlcool, telemovel: anTelemovel, cinto: anCinto, seguro: anSeguro, documentos: anDocumentos, inspecao: anInspecao }[r.inf];
    if (f) f(r, add);

    it.forEach(x => {
      if (x.tipo === 'co') {
        x.sancao = x.sancao != null ? x.sancao : (x.grav === 'leve' ? 'Só coima (leve, art.º 136.º n.º 2)' : x.grav ? inibicao(x.grav, r) : '');
        x.pontos = x.pontos != null ? x.pontos : pontos(x.grav, x.pontosMais);
      }
    });
    return it;
  }

  function anVelocidade(r, add) {
    const lm = ligeiroOuMoto(r.veic), dentro = r.vloc === 'dentro';
    const lim = r.vlimite, reg = r.vreg;
    const m = r.vmar === 'outra' ? r.vmarn : Number(r.vmar);
    if (!isFinite(lim) || !isFinite(reg) || !isFinite(m)) return;
    const pct = reg > 100;
    const margem = pct ? reg * m / 100 : m;
    const cons = reg - margem;
    const ex = cons - lim;
    const contas = `Registada ${dec(reg, 0)} km/h − margem ${pct ? m + ' % (' + dec(margem, 1) + ' km/h)' : m + ' km/h'} = <b>${dec(cons, pct ? 1 : 0)} km/h</b> considerados. Limite ${dec(lim, 0)} km/h.`;
    if (ex <= 0) {
      add({ tipo: 'nada', tit: 'Sem excesso de velocidade, depois de descontar a margem', notas: [contas, 'Prevalece o valor apurado (art.º 170.º n.º 1 b).'] });
      return;
    }
    const t = dentro ? (lm ? [20, 40, 60] : [10, 20, 40]) : (lm ? [30, 60, 80] : [20, 40, 60]);
    const escalao = ex <= t[0] ? 1 : ex <= t[1] ? 2 : ex <= t[2] ? 3 : 4;
    const COIMAS = [[60, 300], [120, 600], [300, 1500], [500, 2500]];
    let grav = escalao === 1 ? 'leve' : escalao === 2 ? 'grave' : 'mg';
    let gravTxt = grav === 'leve' ? '' : grav === 'grave' ? `Art.º 145.º n.º 1 ${dentro ? 'c)' : 'b)'}` : `Art.º 146.º i) (com o art.º 145.º n.º 1 ${dentro ? 'c)' : 'b)'})`;
    if (r.vlim === 'especial') {
      const gd = ex > 40 ? 'mg' : ex > 20 ? 'grave' : 'leve';
      const ordem = { leve: 0, grave: 1, mg: 2 };
      if (ordem[gd] > ordem[grav]) { grav = gd; gravTxt = gd === 'grave' ? 'Art.º 145.º n.º 1 d)' : 'Art.º 146.º i) (com o art.º 145.º n.º 1 d)'; }
    }
    const [mi, ma] = COIMAS[escalao - 1];
    const coex = r.vcoex === 'sim';
    add({ tipo: 'co', tit: `Excesso de velocidade: ${dec(ex, pct ? 1 : 0)} km/h acima do limite, ${dentro ? 'dentro da localidade' : 'fora das localidades'}`,
      violado: r.vlim === 'especial' ? 'Art.º 27.º n.º 3' : 'Art.º 27.º n.º 1 (ou o limite do sinal, que se indica no auto)',
      punido: `Art.º 27.º n.º 2 ${lm ? 'a)' : 'b)'} ${escalao}.º`, min: mi, max: ma, grav, gravTxt, resp: 'condutor', pontosMais: coex,
      notas: [contas, `Escalão para ${lm ? 'automóvel ligeiro ou motociclo' : 'outros veículos'}: ${['até', 'mais de ' + t[0] + ' e até', 'mais de ' + t[1] + ' e até', 'mais de'][escalao - 1]} ${escalao === 4 ? t[2] : t[escalao - 1]} km/h.`,
        'Arredondamento do valor depois de descontar a margem: a confirmar.'],
      passos: ['No auto, escrever o valor registado e o valor apurado depois de descontar a margem de erro (art.º 170.º n.º 1 b).'] });
  }

  function anAlcool(r, add) {
    const esp = condutorEspecialAlcool(r);
    const passosPos = [
      'Notificar por escrito (ou verbalmente, se não for possível): o resultado, as sanções, que pode pedir contraprova de imediato (que prevalece) e que paga as despesas da contraprova se der positivo (art.º 153.º n.º 2).',
      'Contraprova, à escolha do examinando: novo exame em aparelho aprovado, de imediato, ou análise de sangue em estabelecimento oficial de saúde, o mais rapidamente possível (art.º 153.º n.º 3 a 5).',
      'Notificar o impedimento de conduzir por 12 horas, sob pena de crime de desobediência qualificada (art.º 154.º n.º 1 a 3).'
    ];
    if (r.ateste === 'recusou') {
      add({ tipo: 'crime', tit: 'Recusa dos testes de álcool: crime de desobediência', violado: 'Art.º 152.º n.º 1 a) do Código da Estrada', punido: 'Art.º 152.º n.º 3 do Código da Estrada (Código Penal, art.º 348.º)',
        penaTxt: 'Crime de desobediência. Pena acessória de proibição de conduzir de 3 meses a 3 anos (Código Penal, art.º 69.º n.º 1 c)',
        passos: ['Notificar o impedimento de conduzir por 12 horas (art.º 154.º n.º 1 e n.º 3).'],
        notas: ['Procedimento de crime: não está nesta fase da calculadora. Seguir os procedimentos oficiais em vigor.'] });
      return;
    }
    if (r.ateste === 'naopode') {
      add({ tipo: 'aviso', tit: 'Não foi possível o teste no ar expirado',
        passos: ['Colheita de sangue para análise ou, se não for possível por razões médicas, exame médico em estabelecimento oficial de saúde (art.º 153.º n.º 8).',
          'Notificar o impedimento de conduzir por 12 horas (art.º 154.º n.º 1 e n.º 3).',
          'Entregar no hospital o Anexo I e a bolsa (kit de recolha); o comprovativo de entrega fica no processo.' + ORI],
        notas: ['A classificação depende do resultado da análise. Quando chegar, faça de novo o cálculo com esse valor.'] });
      return;
    }
    let tas = r.avaln;
    if (!isFinite(tas)) return;
    const conv = r.aunid === 'mgl';
    if (conv) tas = tas * 2.3;
    const conta = conv ? `${dec(r.avaln, 2)} mg/l × 2,3 = <b>${dec(tas, 2)} g/l</b> (art.º 81.º n.º 4).` : `TAS apurada: <b>${dec(tas, 2)} g/l</b>.`;
    const [l1, l2] = esp ? [0.2, 0.5] : [0.5, 0.8];
    const quem = esp ? 'Condutor com limites mais baixos (probatório, profissional ou pesado): art.º 81.º n.º 3 e n.º 7.' : 'Limites gerais (art.º 81.º n.º 2 e n.º 6).';
    if (tas < l1 - 1e-9) {
      add({ tipo: 'nada', tit: `Sem contraordenação de álcool (abaixo de ${dec(l1, 1)} g/l)`, notas: [conta, quem] });
      return;
    }
    if (tas >= 1.2 - 1e-9) {
      add({ tipo: 'crime', tit: 'Condução em estado de embriaguez (crime): 1,2 g/l ou mais', violado: 'Art.º 81.º n.º 1 do Código da Estrada', punido: 'Código Penal, art.º 292.º n.º 1',
        penaTxt: 'Prisão até 1 ano ou multa até 120 dias. Pena acessória de proibição de conduzir de 3 meses a 3 anos (Código Penal, art.º 69.º n.º 1 a). Subtração de 6 pontos com a condenação (art.º 148.º n.º 2).',
        passos: passosPos, notas: [conta, 'Procedimento de crime: não está nesta fase da calculadora. Seguir os procedimentos oficiais em vigor.'] });
      return;
    }
    const mg = tas >= l2 - 1e-9;
    add({ tipo: 'co', tit: `Condução sob influência de álcool: ${dec(tas, 2)} g/l`, violado: `Art.º 81.º n.º 1 (com o n.º ${esp ? 3 : 2})`,
      punido: `Art.º 81.º n.º 6 ${mg ? 'b)' : 'a)'}${esp ? ' (limites do n.º 7)' : ''}`, min: mg ? 500 : 250, max: mg ? 2500 : 1250,
      grav: mg ? 'mg' : 'grave', gravTxt: mg ? 'Art.º 146.º j)' : 'Art.º 145.º n.º 1 l)', resp: 'condutor', pontosMais: true,
      passos: passosPos.concat(['No auto, escrever o valor registado e o valor apurado depois de descontar o erro máximo admissível (art.º 170.º n.º 1 b).']),
      notas: [conta, quem] });
  }

  function anTelemovel(r, add) {
    if (r.tmarcha === 'nao') { add({ tipo: 'nada', tit: 'Sem infração ao art.º 84.º n.º 1', notas: ['A proibição é «durante a marcha do veículo».'] }); return; }
    if (r.tmodo === 'auricular') { add({ tipo: 'nada', tit: 'Sem infração: exceção do art.º 84.º n.º 2 a)', notas: ['Aparelho com um só auricular ou microfone com alta voz, sem manuseamento continuado.'] }); return; }
    if (r.tmodo === 'ensino') { add({ tipo: 'nada', tit: 'Sem infração: exceção do art.º 84.º n.º 2 b)', notas: ['Aparelhos usados no ensino da condução e no exame, nos termos do regulamento.'] }); return; }
    if (!r.tmodo) return;
    add({ tipo: 'co', tit: r.tmodo === 'auscultadores' ? 'Condução com auscultadores' : 'Uso de telemóvel ou aparelho durante a marcha', violado: 'Art.º 84.º n.º 1', punido: 'Art.º 84.º n.º 4',
      min: 250, max: 1250, grav: 'grave', gravTxt: 'Art.º 145.º n.º 1 n)', resp: 'condutor', pontosMais: true });
  }

  function anCinto(r, add) {
    const q = r.cquem;
    if (q === 'condutor' || q === 'adulto') {
      add({ tipo: 'co', tit: q === 'condutor' ? 'Condutor sem cinto de segurança' : 'Passageiro adulto sem cinto de segurança', violado: 'Art.º 82.º n.º 1', punido: 'Art.º 82.º n.º 6',
        min: 120, max: 600, grav: 'leve', resp: q === 'condutor' ? 'condutor' : 'passageiro',
        notas: q === 'adulto' ? ['Responde o próprio passageiro (art.º 135.º n.º 1).'] : [] });
      return;
    }
    if (q === 'menor') {
      add({ tipo: 'co', tit: 'Passageiro menor (ou inimputável) sem cinto de segurança', violado: 'Art.º 82.º n.º 1', punido: 'Art.º 82.º n.º 6',
        min: 120, max: 600, grav: 'grave', gravTxt: 'Art.º 145.º n.º 1 p)', resp: 'condutor', pontosMais: false,
        notas: ['Responde o condutor que permitiu (art.º 135.º n.º 7 d).'] });
      return;
    }
    if (q !== 'crianca') return;
    const n = Math.max(1, Math.round(r.cnumn || 1));
    const n5 = ['taxi', 'tvde', 'publico', 'doentes'].includes(r.uso);
    const base = { min: 120, max: 600, porCada: n, resp: 'condutor', punido: 'Art.º 55.º n.º 6', notas: ['Responde o condutor (art.º 135.º n.º 7 d).'] };
    if (n5) {
      if (r.cprob === 'frente') add(Object.assign({}, base, { tipo: 'co', tit: 'Criança no banco da frente, em transporte público, táxi, TVDE ou de doentes', violado: 'Art.º 55.º n.º 5', grav: null }));
      else add({ tipo: 'nada', tit: 'Sem infração: exceção do art.º 55.º n.º 5', notas: ['Nestes veículos as crianças podem ser transportadas sem cumprir os n.os 1 a 4, desde que não vão nos bancos da frente.'] });
      return;
    }
    if (r.cprob === 'sem_sistema') {
      add(Object.assign({}, base, { tipo: 'co', tit: 'Criança sem sistema de retenção homologado e adequado', violado: 'Art.º 55.º n.º 1', grav: 'grave', gravTxt: 'Art.º 145.º n.º 1 p)', pontosMais: false }));
      return;
    }
    if (r.cprob === 'frente') {
      if (r.cfrente === 'a' || r.cfrente === 'b') {
        add({ tipo: 'nada', tit: `Sem infração no lugar da frente: exceção do art.º 55.º n.º 2 ${r.cfrente})`, notas: ['Continua obrigatório o sistema de retenção homologado e adequado (art.º 55.º n.º 1).'] });
        return;
      }
      add(Object.assign({}, base, { tipo: 'co', tit: 'Criança no banco da frente, sem exceção aplicável', violado: 'Art.º 55.º n.º 2', grav: null }));
      return;
    }
    if (r.cprob === 'menos3_semcintos') add(Object.assign({}, base, { tipo: 'co', tit: 'Criança com menos de 3 anos em automóvel sem cintos', violado: 'Art.º 55.º n.º 3', grav: null }));
  }

  function anSeguro(r, add) {
    if (r.sseg === 'nao_existe') {
      const am = automovelOuMoto(r.veic);
      add({ tipo: 'co', tit: 'Circulação sem seguro de responsabilidade civil', violado: 'Art.º 150.º n.º 1', punido: 'Art.º 150.º n.º 2',
        min: am ? 500 : 250, max: am ? 2500 : 1250, grav: 'grave', gravTxt: 'Art.º 145.º n.º 2 a)', resp: 'titular',
        sancao: 'Inibição de conduzir de 1 mês a 1 ano, ou apreensão do veículo pelo mesmo tempo se o responsável não tiver carta ou for uma empresa (art.º 145.º n.º 2 a) e art.º 147.º n.º 2 e n.º 3)',
        pontos: 'Pontos: a confirmar (o responsável é o titular do documento do veículo)',
        apreendeVeiculo: '162.º n.º 1 f)',
        passos: ['Apreender o veículo (art.º 162.º n.º 1 f) e o documento do veículo, com todos os documentos do veículo (art.º 161.º n.º 1 e) e n.º 2).',
          'Guia do documento do veículo só para o percurso até ao local de destino (art.º 161.º n.º 4).'],
        notas: ['Se houve acidente, a apreensão mantém-se até estarem pagas as indemnizações ou prestada caução no valor mínimo do seguro obrigatório (art.º 162.º n.º 6), salvo se pagas pelo Fundo de Garantia Automóvel (n.º 7).'] });
      return;
    }
    if (r.sseg === 'nao_traz' || r.sseg === 'nao_confirmou') {
      add({ tipo: 'co', tit: 'Não traz o certificado de seguro', violado: 'Art.º 85.º n.º 1 c)', punido: 'Art.º 85.º n.º 7', min: 60, max: 300, grav: 'leve', resp: 'condutor',
        passos: r.sseg === 'nao_confirmou' ? ['Passar aviso de apresentação: 5 dias para apresentar o documento à autoridade indicada.' + ORI,
          'Se não apresentar em 5 dias: auto de €60 a €300 (art.º 85.º n.º 8).' + ORI,
          'Se depois se verificar que não há seguro: novo auto pela inexistência (art.º 150.º), comunicado ao primeiro processo.' + ORI] : [],
        notas: ['O seguro em falta é sempre o art.º 85.º n.º 1 c), seja qual for o veículo.'] });
    }
  }

  function anDocumentos(r, add) {
    const d = DOCS[r.dqual]; if (!d) return;
    if (r.dsit === 'app_ok') { add({ tipo: 'nada', tit: 'Sem infração: a aplicação substitui o documento', notas: ['Art.º 85.º n.º 4 a): os dados foram verificados no local.'] }); return; }
    if (r.dsit === 'app_falhou') {
      add({ tipo: 'aviso', tit: 'Aviso de apresentação: 5 dias', passos: [
        'Passar aviso de apresentação: no prazo de 5 dias, apresentar os documentos físicos à autoridade indicada, ou enviar por meios eletrónicos o documento retirado da aplicação (art.º 85.º n.º 5).',
        'Se apresentar no prazo: não há infração.',
        'Se não apresentar: auto de €60 a €300 (art.º 85.º n.º 8).'], notas: ['Por agora não há coima a pagar nem depósito.'] });
      return;
    }
    if (r.dqual === 'ficha' && semInspecao(r.veic)) { add({ tipo: 'nada', tit: 'A ficha de inspeção não é obrigatória para este veículo', notas: ['Art.º 85.º n.º 2 c): só «quando obrigatória nos termos legais». Este veículo não tem inspeção periódica (DL 144/2012, anexo I, com a Lei 25/2025).'] }); return; }
    if (r.dsit === 'foto') {
      if (r.dqual === 'dua' && (r.dfoto === 'livrete' || r.dfoto === 'arac')) {
        add({ tipo: 'nada', tit: 'A cópia é aceite', notas: [r.dfoto === 'livrete'
          ? 'Acórdão do STJ n.º 4/96: o livrete pode ser substituído pela fotocópia autenticada, mas a autoridade pode exigir que o original seja mostrado em 8 dias. O acórdão fala do livrete e do Código de 1954; aplicá-lo ao título de registo é orientação.' + ORI
          : 'Aluguer sem condutor: o documento do veículo pode ser cópia autenticada pela ARAC, com holograma da INCM.' + ORI] });
        return;
      }
      if (r.dqual === 'ficha') {
        if (r.dfoto === 'arac') { add({ tipo: 'nada', tit: 'A cópia da ficha de inspeção é aceite (aluguer sem condutor)', notas: ['Orientação do ecrã.' + ORI] }); return; }
        add({ tipo: 'aviso', tit: 'Fotocópia da ficha de inspeção: a confirmar', notas: ['Os dois ecrãs de orientação não batem certo: um diz que a ficha pode ser cópia, outro diz que não. Fica a confirmar antes de autuar.' + CONF] });
        return;
      }
      if (r.dqual === 'seguro') {
        add({ tipo: 'nada', tit: 'A cópia do certificado de seguro pode ser aceite', notas: ['Uma cópia em folha branca não permite confirmar que é original: confirmar no portal da ASF.' + ORI] });
        return;
      }
    }
    // não traz (ou a fotocópia não vale)
    const ficha = r.dqual === 'ficha';
    add({ tipo: 'co', tit: `Não traz: ${d.t.replace(/ \(.*\)$/, '')}${r.dsit === 'foto' ? ' (a fotocópia não substitui este documento)' : ''}`,
      violado: `Art.º 85.º ${d.al}`, punido: 'Art.º 85.º n.º 7' + (ficha ? ' (DL 144/2012, art.º 14.º n.º 2 d)' : ''), min: 60, max: 300, grav: 'leve', resp: 'condutor',
      passos: ['Auto logo, por falta do documento físico (art.º 85.º n.º 1 a 3 e n.º 7).' + ORI,
        'Se não for possível verificar no local que o documento existe: aviso de apresentação de 5 dias.' + ORI,
        'Se depois se verificar que o seguro ou a inspeção não existem: novo auto pela inexistência, comunicado ao primeiro processo.' + ORI],
      notas: r.dsit === 'foto' ? ['Não podem ser fotocópia: título de condução, documento de identificação, certificado de matrícula (DUA).' + ORI] : [] });
  }

  function anInspecao(r, add) {
    if (semInspecao(r.veic)) {
      add({ tipo: 'nada', tit: 'Este veículo não tem inspeção periódica', notas: ['Motociclos, triciclos e quadriciclos deixaram de ter inspeção periódica (Lei 25/2025, que revogou os pontos 10 a 12 do anexo I do DL 144/2012). Ciclomotores e tratores não estão no anexo I.',
        'A confirmar: se continuam sujeitos a inspeção extraordinária quando o documento ou o veículo é apreendido.' + CONF] });
      return;
    }
    if (r.isit === 'fora_prazo') {
      add({ tipo: 'co', tit: 'Circulação sem inspeção periódica', violado: 'DL 144/2012, art.º 7.º (periodicidade do anexo I)', punido: 'DL 144/2012, art.º 14.º n.º 2 a)',
        min: 250, max: 1250, grav: 'leve', resp: 'titular', tabelaIPO: true,
        notas: ['O processo segue as regras do Código da Estrada (DL 144/2012, art.º 14.º n.º 3).', 'A inspeção pode fazer-se nos 3 meses antes da data-limite (art.º 7.º n.º 3).'] });
    } else if (r.isit === 'sem_ficha') {
      add({ tipo: 'co', tit: 'Não traz a ficha de inspeção', violado: 'Art.º 85.º n.º 2 c)', punido: 'Art.º 85.º n.º 7 (DL 144/2012, art.º 14.º n.º 2 d)',
        min: 60, max: 300, grav: 'leve', resp: 'condutor' });
    } else if (r.isit === 'extra') {
      const it = add({ tipo: 'co', tit: 'Falta à inspeção extraordinária determinada', violado: 'Art.º 116.º n.º 2', punido: 'Art.º 116.º n.º 3 (e DL 144/2012, art.º 14.º n.º 2 c)',
        min: 250, max: 1250, grav: 'leve', resp: 'titular' });
      if (r.iextra_just !== 'sim') { it.apreendeVeiculo = '162.º n.º 1 g)'; it.passos.push('Apreender o veículo: não compareceu à inspeção sem justificação (art.º 162.º n.º 1 g).'); }
    }
  }

  // ---------- funções de apoio ao resultado ----------
  const coimas = (it) => it.filter(x => x.tipo === 'co');
  function temCoima(r) { try { return coimas(analisar(r)).some(x => x.resp !== 'passageiro'); } catch (_) { return false; } }
  function depositoTotal(it) { return coimas(it).filter(x => x.resp !== 'passageiro').reduce((s, x) => s + x.min * (x.porCada || 1), 0); }

  function apreensao(r, it) {
    const cs = coimas(it).filter(x => x.resp !== 'passageiro');
    if (!cs.length || r.paga !== 'nao') return null;
    const doCondutor = cs.some(x => x.resp === 'condutor'), doTitular = cs.some(x => x.resp === 'titular');
    const dono = r.dono === 'sim';
    const L = [];
    let al = '';
    if (doCondutor && dono) { al = 'c)'; L.push('Título de condução', 'Documento de identificação do veículo e título de registo de propriedade (o DUA junta os dois)'); }
    else if (doCondutor) { al = 'a)'; L.push('Título de condução'); }
    if (doTitular && dono && !doCondutor) { al = 'b)'; L.push('Documento de identificação do veículo e título de registo de propriedade (o DUA junta os dois)'); }
    const notas = [];
    if (doTitular && !dono) notas.push('Infração do dono, mas conduz outra pessoa: não se exige depósito ao condutor nem se apreende (Instrução Técnica ANSR 2/2008, ponto 4).' + ORI + ' O dono pode ser notificado na pessoa do condutor (art.º 176.º n.º 10).');
    if (doCondutor && r.hab === 'sem') notas.push('O condutor não tem título de condução para apreender: procedimento a confirmar.' + CONF);
    if (doCondutor && r.hab === 'estrangeira') notas.push('Título estrangeiro: a apreensão e a guia (só válida em Portugal) ficam a confirmar.' + CONF);
    return { al, L, notas };
  }

  // ---------- estado e ecrã ----------
  let R = {}, H = [], inicio = true;

  function passoAtual() {
    for (const p of PASSOS) {
      const ok = !p.mostrar || p.mostrar(R);
      if (!ok) continue;
      if (p.campos ? p.campos.some(c => !isFinite(R[c.k])) : R[p.id] == null) return p;
    }
    return null;
  }

  function raiz() { return document.getElementById('trRaiz'); }

  function instalarCss() {
    if (document.getElementById('trCss')) return;
    const s = document.createElement('style'); s.id = 'trCss'; s.textContent = CSS; document.head.appendChild(s);
  }

  function ecraInicio() {
    return `<div class="card-title" style="margin:0 0 4px 0;">🚦 Trânsito</div>
      <div class="admin-sub">Calculadora de procedimentos: responde às perguntas e vê os passos, os artigos, a coima, a gravidade, as apreensões e o que dizer ao infrator.</div>
      <div class="tr-aviso">⚠️ <b>Apoio à decisão.</b> Confirme sempre com a lei em vigor e os procedimentos oficiais. Os códigos das infrações ainda estão <b>a confirmar</b>.</div>
      <button type="button" class="btn btn-primary" style="width:100%;" onclick="trComecar()">▶️ Começar</button>
      <div class="tr-lista-inf"><b>Nesta fase:</b> ${INFRACOES.map(i => i.ic + ' ' + esc(i.t)).join(' · ')}.</div>`;
  }

  function ecraPergunta(p) {
    const n = H.length + 1;
    const ops = p.opsFn ? p.opsFn(R) : p.ops;
    const ajuda = p.ajudaFn ? p.ajudaFn(R) : p.ajuda;
    let corpo = '';
    if (p.campos) {
      corpo = p.campos.map(c => `<label class="tr-campo">${esc(c.rot)}<input type="text" inputmode="decimal" id="trC_${c.k}" value="${isFinite(R[c.k]) ? String(R[c.k]).replace('.', ',') : ''}" onkeydown="if(event.key==='Enter')trConfirmarCampos()"></label>`).join('')
        + `<div class="tr-erro" id="trErro"></div><button type="button" class="btn btn-primary" style="width:100%;" onclick="trConfirmarCampos()">Continuar ➜</button>`;
    } else {
      corpo = `<div class="${p.grelha ? 'tr-grelha' : 'tr-ops'}">` + ops.map(o =>
        `<button type="button" class="tr-op" onclick="trResponder('${p.id}','${o.v}')">${o.ic ? `<span class="ic">${o.ic}</span>` : ''}${esc(o.t)}${o.d ? `<small>${esc(o.d)}</small>` : ''}</button>`).join('') + '</div>';
    }
    return `<div class="card-title" style="margin:0 0 4px 0;">🚦 Trânsito</div>
      <div class="tr-prog">Pergunta ${n}</div>
      <div class="tr-perg">${esc(p.p)}</div>
      ${ajuda ? `<div class="tr-ajuda">${ajuda}</div>` : ''}
      ${corpo}
      <div class="tr-barra">${H.length ? '<button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Voltar</button>' : ''}<button type="button" class="btn btn-neutral" onclick="trRecomecar()">🔄 Recomeçar</button></div>`;
  }

  function linha(a, b) { return b ? `<tr><td>${a}</td><td>${b}</td></tr>` : ''; }
  const GRAV = { leve: 'Leve', grave: 'Grave', mg: 'Muito grave' };

  function cartaoInfracao(x) {
    const cls = x.tipo === 'co' ? (x.grav || 'aviso') : x.tipo;
    let h = `<div class="tr-sec tr-inf ${cls}"><h4>${x.tipo === 'crime' ? '⛔ ' : x.tipo === 'nada' ? '✅ ' : x.tipo === 'aviso' ? '⚠️ ' : '📄 '}${esc(x.tit)}</h4>`;
    if (x.tipo === 'co' || x.tipo === 'crime') {
      h += '<table class="tr-tab">' + linha('Artigo violado', esc(x.violado)) + linha('Artigo que pune', esc(x.punido));
      if (x.tipo === 'co') {
        h += linha('Coima', `${eur(x.min)} a ${eur(x.max)}${x.porCada > 1 ? ` por cada criança (× ${x.porCada} = ${eur(x.min * x.porCada)} a ${eur(x.max * x.porCada)})` : x.porCada ? ' por cada criança' : ''}`)
          + linha('Gravidade', x.grav ? GRAV[x.grav] + (x.gravTxt ? ` (${esc(x.gravTxt)})` : '') : 'A confirmar' + CONF)
          + linha('Sanção acessória', x.grav ? esc(x.sancao) : 'A confirmar' + CONF)
          + linha('Pontos', x.grav ? esc(x.pontos) : 'A confirmar' + CONF)
          + linha('Responsável', x.resp === 'condutor' ? 'O condutor (art.º 135.º n.º 3 a)' : x.resp === 'titular' ? 'O titular do documento do veículo (art.º 135.º n.º 3 b)' : 'O próprio passageiro');
      } else h += linha('Pena', esc(x.penaTxt));
      h += linha('Código da infração', 'A confirmar' + CONF) + '</table>';
    }
    if (x.notas.length) h += '<ul style="margin-top:6px;">' + x.notas.map(n => `<li>${n}</li>`).join('') + '</ul>';
    if (x.tabelaIPO) h += tabelaIpo();
    return h + '</div>';
  }

  function tabelaIpo() {
    const L = [['Ligeiro de passageiros (M1)', '4 anos; depois de 2 em 2 até aos 8; depois anual'], ['Ligeiro de mercadorias (N1) e restantes ligeiros', '2 anos; depois anual'],
      ['Táxi, ambulância, transporte escolar, instrução', '1 ano; anual até aos 7; semestral a partir do 8.º'], ['Pesado de passageiros (M2/M3)', '1 ano; anual até aos 7; semestral a partir do 8.º'],
      ['Pesado de mercadorias (N2/N3)', '1 ano; depois anual'], ['TVDE (Lei 45/2018, art.º 12.º n.º 8)', '1 ano; depois anual']];
    return '<div style="margin-top:8px;font-size:.82rem;color:#334155;"><b>Periodicidade (Continente, anexo I do DL 144/2012):</b></div><table class="tr-tab">' + L.map(([a, b]) => linha(a, b)).join('') + '</table><div style="font-size:.76rem;color:#64748b;">Açores e Madeira: legislação regional, a confirmar.</div>';
  }

  function ecraResultado() {
    const it = analisar(R);
    const cs = coimas(it).filter(x => x.resp !== 'passageiro');
    const temCrime = it.some(x => x.tipo === 'crime');
    const ap = apreensao(R, it);
    const dep = depositoTotal(it);
    const algumGrave = cs.some(x => x.grav === 'grave' || x.grav === 'mg');
    let h = `<div class="card-title" style="margin:0 0 4px 0;">🚦 Resultado</div>
      <div class="tr-aviso">⚠️ Apoio à decisão. Confirme sempre com a lei em vigor e os procedimentos oficiais.</div>`;

    h += it.map(cartaoInfracao).join('');

    // Passos
    const P = [];
    P.push('Identificar o condutor e pedir os documentos (art.º 85.º).');
    it.forEach(x => x.passos.forEach(s => P.push(s)));
    if (cs.length || it.some(x => x.tipo === 'co')) {
      P.push('Levantar o auto de notícia: factos, dia, hora, local, circunstâncias, agente e, se possível, uma testemunha (art.º 170.º n.º 1 a).');
      P.push('Notificar o infrator no ato, sempre que possível (art.º 176.º n.º 2). Se recusar assinar ou receber, certifica-se a recusa e a notificação considera-se feita (n.º 11).');
    }
    if (cs.length) {
      if (R.paga === 'paga') P.push(`Receber o pagamento pelo mínimo: ${eur(dep)} (art.º 172.º).`);
      else if (R.paga === 'deposita') P.push(`Receber o depósito do mínimo: ${eur(dep)} (art.º 173.º n.º 1).`);
      else if (ap && ap.L.length) P.push(`Não pagou nem depositou: apreender provisoriamente ${ap.L.join(' + ').toLowerCase()} (art.º 173.º n.º 4 ${ap.al}) e passar uma guia de substituição por cada documento (art.º 173.º n.º 6).`);
    }
    it.filter(x => x.apreendeVeiculo).forEach(x => {
      P.push(`Auto de apreensão do veículo (art.º ${x.apreendeVeiculo}): notificar o titular do documento do veículo de que, se não regularizar a situação em 90 dias por negligência, perde o veículo a favor do Estado (art.º 162.º n.º 2 e n.º 3).`);
      P.push('Pode ser nomeado fiel depositário o titular do documento do veículo (art.º 162.º n.º 5). O fiel depositário não pode conduzir, vender nem ceder o veículo; se o conduzir, comete crime de desobediência.' + ORI);
    });
    if (R.antigas === 'coimas') P.push('Coimas antigas: o condutor paga no ato. Se não pagar, apreendem-se os documentos (mesma regra: carta, DUA ou ambos), com guia de 15 dias não renovável. Se não pagar nesse prazo, apreende-se o veículo (art.º 174.º n.º 1 a 5).');
    if (R.antigas === 'inibicao') P.push('Inibição ou apreensão de veículo por cumprir: apreender de imediato a carta ou o veículo, para cumprir a sanção (art.º 174.º n.º 6).');
    h += `<div class="tr-sec"><h4>🧭 Passos, por ordem</h4><ol>${P.map(s => `<li>${s}</li>`).join('')}</ol></div>`;

    // Apreensões e guias
    if (ap) {
      h += `<div class="tr-sec"><h4>📥 Apreensão de documentos (não pagou nem depositou)</h4><ul>`
        + (ap.L.length ? ap.L.map(d => `<li>${esc(d)}</li>`).join('') : '<li>Nada a apreender.</li>')
        + ap.notas.map(n => `<li>${n}</li>`).join('')
        + (ap.L.length ? '<li>Uma guia por cada documento, válida por 6 meses, renovável até ao fim do processo, e só válida em Portugal. Atenção ao prazo de validade da própria carta.' + ORI + '</li>'
          + '<li>Se o condutor usa os documentos na aplicação: regista-se a apreensão por meios eletrónicos e ele entrega os físicos em 5 dias; se não entregar, €60 a €300 (art.º 85.º n.º 6 b) e n.º 8).</li>' : '')
        + '</ul></div>';
    }

    // Avisos
    const A = [];
    if (R.prob === 'sim' && algumGrave) A.push('Carta em regime probatório: a condenação por uma contraordenação muito grave, ou por uma segunda grave, faz a carta caducar (art.º 130.º n.º 1 c).');
    if (R.prob === 'sim' && temCrime) A.push('Carta em regime probatório: a condenação por crime ligado à condução faz a carta caducar (art.º 130.º n.º 1 c).');
    if (it.length > 1 && cs.length > 1) A.push('Há mais de uma contraordenação: o depósito é a soma dos mínimos.');
    if (A.length) h += `<div class="tr-sec"><h4>⚠️ Avisos</h4><ul>${A.map(a => `<li>${a}</li>`).join('')}</ul></div>`;

    // Informações ao infrator
    const todas = coimas(it);
    if (todas.length) h += infoInfrator(it, ap, cs.length ? dep : todas.reduce((s, x) => s + x.min, 0), !cs.length);

    // Respostas dadas
    h += `<div class="tr-sec tr-resp"><h4>📝 As suas respostas</h4><ul>${resumoRespostas().map(s => `<li>${s}</li>`).join('')}</ul></div>`;

    h += `<div class="tr-barra"><button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Alterar a última resposta</button><button type="button" class="btn btn-primary" onclick="trRecomecar()">🔄 Novo cálculo</button></div>
      <div class="tr-barra"><button type="button" class="btn btn-neutral" onclick="trCopiar()">📋 Copiar resumo</button></div>`;
    return h;
  }

  function infoInfrator(it, ap, dep, soPassageiro) {
    const temSancao = coimas(it).some(x => x.grav === 'grave' || x.grav === 'mg');
    const I = [
      `Pode pagar <b>pelo valor mínimo</b> (${eur(dep)}) no prazo de <b>15 dias úteis</b> a contar da notificação (art.º 172.º).`,
      soPassageiro ? 'Passageiros: não se exige depósito nem há apreensão de documentos (Ofício DGV 8811/2005).' + ORI
        : 'Se não pagar no ato, deve <b>depositar</b> o valor mínimo de imediato ou no prazo máximo de <b>48 horas</b>. Com defesa, o depósito fica como garantia e é devolvido se não for condenado; sem defesa, passa a pagamento (art.º 173.º n.º 1, 3 e 7).',
      'Formas de pagamento: Multibanco ou terminal de pagamento; dinheiro (ninguém é obrigado a aceitar mais de 50 moedas, DL 246/2007, art.º 7.º n.º 2); cheque nacional cruzado à ordem do IGCP, com os dados no verso. Cheques estrangeiros não se aceitam.' + ORI,
      temSancao ? 'Por ser grave ou muito grave, pagar não acaba com o processo: continua para decidir a sanção acessória (art.º 172.º n.º 4).' : 'Por ser leve, o pagamento arquiva o processo (art.º 172.º n.º 4).',
      'No prazo de <b>15 dias úteis</b> pode apresentar <b>defesa</b> por escrito, com até 3 testemunhas' + (temSancao ? ', e pedir a suspensão da inibição (grave) ou a atenuação especial (muito grave)' : '') + ' (art.º 175.º n.º 2).',
      'Pode pedir pagamento em <b>prestações</b> se a coima mínima for de 2 UC ou mais: pelo menos €50 por mês, no máximo 12 meses; se falhar uma, vencem todas (art.º 183.º).',
      'Onde entregar a defesa: Portal de Contraordenações da ANSR, carta ao Presidente da ANSR, ou presencialmente na SCOR (PSP) ou no GAC (GNR).' + ORI
    ];
    if (ap && ap.L.length) I.push('<b>Documentos apreendidos:</b> até ao 5.º dia útil, levantam-se na esquadra ou posto do agente, com o comprovativo de pagamento ou depósito e a guia; no 6.º dia útil seguem para a SCOR (PSP) ou o GAC (GNR) da área de residência ou da área escolhida; a partir do 8.º dia útil levantam-se lá, e lá se renovam as guias.' + ORI);
    if (R.antigas === 'coimas') I.push('Coimas antigas: a guia é de 15 dias e não se renova; se não pagar nesse prazo, o veículo é apreendido (art.º 174.º).');
    return `<div class="tr-sec"><h4>🗣️ Informar o infrator</h4><ul>${I.map(s => `<li>${s}</li>`).join('')}</ul></div>`;
  }

  function resumoRespostas() {
    const S = [];
    for (const p of PASSOS) {
      if (p.mostrar && !p.mostrar(R)) continue;
      if (p.campos) { p.campos.forEach(c => { if (isFinite(R[c.k])) S.push(`${esc(c.rot)}: <b>${dec(R[c.k], c.dec ? 2 : 0)}</b>`); }); continue; }
      if (R[p.id] == null) continue;
      const ops = p.opsFn ? p.opsFn(R) : p.ops;
      S.push(`${esc(p.p)} <b>${esc(nomeOp(ops, R[p.id]))}</b>`);
    }
    return S;
  }

  function desenhar() {
    const el = raiz(); if (!el) return;
    instalarCss();
    if (inicio) { el.innerHTML = ecraInicio(); return; }
    const p = passoAtual();
    el.innerHTML = p ? ecraPergunta(p) : ecraResultado();
    const c = el.querySelector('input'); if (c && !('ontouchstart' in window)) try { c.focus(); } catch (_) {}
    const top = el.getBoundingClientRect().top + window.scrollY - 70;
    if (window.scrollY > top) window.scrollTo(0, Math.max(0, top));
  }

  // ---------- ações (globais, chamadas pelos botões e pelo index.html) ----------
  window.trRenderizar = function () { desenhar(); };
  window.trComecar = function () { inicio = false; R = {}; H = []; desenhar(); };
  window.trRecomecar = function () { R = {}; H = []; inicio = false; desenhar(); };
  window.trResponder = function (id, v) { R[id] = v; H.push([id]); desenhar(); };
  window.trConfirmarCampos = function () {
    const p = passoAtual(); if (!p || !p.campos) return;
    const novo = {};
    for (const c of p.campos) {
      const x = num((document.getElementById('trC_' + c.k) || {}).value);
      if (!isFinite(x) || x < c.min || x > c.max) { document.getElementById('trErro').textContent = `Escreva um número válido em «${c.rot}».`; return; }
      novo[c.k] = x;
    }
    if (p.validar) { const e = p.validar(Object.assign({}, R, novo)); if (e) { document.getElementById('trErro').textContent = e; return; } }
    Object.assign(R, novo); H.push(p.campos.map(c => c.k)); desenhar();
  };
  // Recua uma pergunta. Devolve false quando já está no início (o voltar do telemóvel segue o caminho normal).
  window.trVoltar = function () {
    if (inicio) return false;
    if (!H.length) { inicio = true; desenhar(); return true; }
    H.pop().forEach(k => { delete R[k]; });
    desenhar();
    return true;
  };
  window.trCopiar = function () {
    const el = raiz(); if (!el) return;
    const secs = [...el.querySelectorAll('.tr-sec')].map(s => s.innerText.trim()).join('\n\n');
    const txt = '🚦 SIP — Trânsito (apoio à decisão)\n\n' + secs;
    const ok = () => { if (typeof mostrarToast === 'function') mostrarToast('Resumo copiado.'); };
    try { navigator.clipboard.writeText(txt).then(ok, () => {}); } catch (_) {}
  };
  // Para os testes
  window.trAnalisar = function (r) { return analisar(r); };
  window.trEstado = function () { return { R: Object.assign({}, R), H: H.slice(), inicio, passo: (passoAtual() || {}).id || null }; };
})();
