/*
 * SIP — 🚦 Trânsito: calculadora de procedimentos (contraordenações rodoviárias)
 *
 * Ficheiro à parte (a pedido do dono), para as mudanças de trânsito não mexerem no resto da app.
 * No index.html só há: o botão «🚦 Trânsito» no menu Mais, o painel #panelTransito, a linha que
 * carrega este ficheiro e duas chamadas (trRenderizar ao abrir o separador e trVoltar no botão voltar).
 *
 * Funciona como um fluxograma: cada resposta decide a pergunta seguinte, e o resultado mostra só o
 * que se aplica àquela ocorrência («📋 O que preencher»).
 *
 * Fonte das regras: TRANSITO_REGRAS.md (cada regra confirmada no Diário da República ou marcada
 * como «Orientação» / «a confirmar»). Nada entra aqui sem a confirmação do dono.
 * Regras de procedimento indicadas pelo dono (v345):
 *  - uma coima por cada infração (somam-se), exceto os documentos: faltem um ou vários, é um só auto do art.º 85.º;
 *  - cada documento apreendido leva auto de apreensão + guia de substituição (são dois documentos);
 *  - coima antiga por pagar sobrepõe-se: passa-se só a guia de 15 dias seguidos;
 *  - o aviso de apresentação de documentos serve também para o caso do id.gov.
 */
(function () {
  'use strict';

  // ---------- utilitários ----------
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = (n) => '€' + Number(n).toLocaleString('pt-PT', { maximumFractionDigits: 2 }).replace(/ /g, ' ');
  const num = (v) => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) ? x : NaN; };
  const dec = (n, c) => Number(n).toLocaleString('pt-PT', { minimumFractionDigits: c, maximumFractionDigits: c });
  const juntar = (L) => L.length <= 1 ? (L[0] || '') : L.slice(0, -1).join(', ') + ' e ' + L[L.length - 1];
  const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const ORI = ' <span class="tr-tag ori">Orientação</span>';
  const DONO = ' <span class="tr-tag ori">Indicação do dono</span>';
  const CONF = ' <span class="tr-tag conf">a confirmar</span>';

  // ---------- estilo (só deste separador) ----------
  const CSS = `
  #panelTransito .tr-aviso { font-size: .8rem; color: #7c2d12; background: #ffedd5; border: 1px solid #fdba74; border-radius: 10px; padding: 9px 11px; line-height: 1.45; margin: 8px 0 12px; }
  #panelTransito .tr-prog { font-size: .78rem; color: #64748b; margin-bottom: 6px; }
  #panelTransito .tr-grupo { display: inline-block; font-size: .74rem; font-weight: 700; color: #1e3a8a; background: #dbeafe; border-radius: 999px; padding: 2px 9px; margin-bottom: 6px; }
  #panelTransito .tr-perg { font-size: 1.08rem; font-weight: 700; color: #0f172a; margin: 2px 0 6px; line-height: 1.35; }
  #panelTransito .tr-ajuda { font-size: .8rem; color: #475569; background: #f1f5f9; border-radius: 10px; padding: 8px 10px; margin: 0 0 10px; line-height: 1.45; }
  #panelTransito .tr-ops { display: flex; flex-direction: column; gap: 8px; }
  #panelTransito .tr-op { position: relative; text-align: left; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 14px; padding: 12px 13px; font: inherit; font-size: .95rem; color: #0f172a; cursor: pointer; line-height: 1.3; }
  #panelTransito .tr-op small { display: block; color: #64748b; font-size: .78rem; margin-top: 3px; }
  #panelTransito .tr-op:active { transform: scale(.99); background: #e2e8f0; }
  #panelTransito .tr-op.sel { background: #dbeafe; border: 2px solid #2563eb; padding: 11px 30px 11px 12px; }
  #panelTransito .tr-op.sel::after { content: '✓'; position: absolute; top: 8px; right: 11px; font-weight: 800; color: #1d4ed8; }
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
  #panelTransito .tr-fazer { border: 2px solid #1d4ed8; background: #eff6ff; }
  #panelTransito .tr-fazer h4 { color: #1e3a8a; font-size: 1.04rem; }
  #panelTransito .tr-fazer li { font-size: .92rem; margin: 8px 0; }
  #panelTransito .tr-fazer li small { display: block; color: #475569; font-size: .8rem; margin-top: 2px; line-height: 1.4; }
  #panelTransito .tr-valor { margin-top: 8px; padding: 8px 10px; background: #fff; border-radius: 10px; font-size: .9rem; color: #0f172a; border: 1px solid #bfdbfe; line-height: 1.5; }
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
    { v: 'inspecao', ic: '🔧', t: 'Inspeção' },
    { v: 'documentos', ic: '🪪', t: 'Documentos em falta' }
  ];
  const NOME_INF = Object.fromEntries(INFRACOES.map(i => [i.v, i.ic + ' ' + i.t]));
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
  // Documentos do art.º 85.º (pela ordem da lei)
  const DOCS = {
    id: { t: 'Documento de identificação (cartão de cidadão…)', curto: 'documento de identificação', al: 'n.º 1 a)' },
    carta: { t: 'Título de condução (carta)', curto: 'carta de condução', al: 'n.º 1 b)' },
    seguro: { t: 'Certificado de seguro', curto: 'certificado de seguro', al: 'n.º 1 c)' },
    nif: { t: 'Número de identificação fiscal (NIF)', curto: 'NIF', al: 'n.º 1 d)', ajuda: 'Só quando o NIF não consta do documento de identificação e o condutor reside em Portugal.' },
    dua: { t: 'Documento do veículo (certificado de matrícula / DUA, livrete, título de registo)', curto: 'documento do veículo (DIV)', al: 'n.º 2 a) e b)' },
    ficha: { t: 'Ficha de inspeção periódica', curto: 'ficha de inspeção', al: 'n.º 2 c)' }
  };
  const ORDEM_DOCS = ['id', 'carta', 'seguro', 'nif', 'dua', 'ficha'];
  const ligeiroOuMoto = (v) => ['ligeiro_pass', 'ligeiro_merc', 'motociclo'].includes(v);
  const automovelOuMoto = (v) => ['ligeiro_pass', 'ligeiro_merc', 'pesado_pass', 'pesado_merc', 'motociclo'].includes(v);
  const semInspecao = (v) => ['motociclo', 'ciclomotor', 'triquadri', 'trator'].includes(v);
  const tem = (r, k) => Array.isArray(r.infs) && r.infs.includes(k);
  const contem = (r, id, v) => Array.isArray(r[id]) && r[id].includes(v);

  // Documentos que podem ir na lista «Documentos em falta» (sem repetir o que outra pergunta já trata)
  function docsPossiveis(r) {
    return ORDEM_DOCS.filter(d =>
      !(d === 'seguro' && tem(r, 'seguro')) &&                       // o seguro trata-se na infração «Seguro»
      !(d === 'ficha' && (tem(r, 'inspecao') || semInspecao(r.veic))) && // a ficha trata-se na «Inspeção»; ou o veículo não tem inspeção periódica
      !(d === 'carta' && (r.hab === 'sem' || r.hab === 'revogada')));    // sem carta / carta revogada já tratadas na habilitação
  }
  // Situação de um documento da lista: 'falta' (entra no auto), 'app_ok', 'app_falhou', 'aceite' (cópia aceite), 'conf' (a confirmar); null = falta responder
  function estadoDoc(r, d) {
    if (d === 'nif') return r.dsit_nif === 'app_ok' || r.dsit_nif === 'app_falhou' ? r.dsit_nif : r.dsit_nif === 'nao_traz' ? 'falta' : null;
    const s = r['dsit_' + d];
    if (s === 'app_ok' || s === 'app_falhou') return s;
    if (s === 'nao_traz') return 'falta';
    if (s !== 'foto') return null;
    if (d === 'seguro') return 'aceite';
    if (d === 'dua') { const f = r.dfoto_dua; return !f ? null : (f === 'livrete' || f === 'arac') ? 'aceite' : 'falta'; }
    if (d === 'ficha') { const f = r.dfoto_ficha; return !f ? null : f === 'arac' ? 'aceite' : 'conf'; }
    return 'falta';   // documento de identificação e carta: a fotocópia não vale
  }

  // ---------- perguntas: o fluxograma (cada resposta decide as seguintes) ----------
  function construirPassos(R) {
    const S = [];
    const add = (o) => S.push(o);
    add({ id: 'infs', multi: true, grelha: true, p: 'O que aconteceu? Marque todas as infrações.', ops: INFRACOES,
      ajuda: 'Pode marcar várias. Cada infração tem o seu auto e a sua coima, e somam-se. Os documentos em falta dão um só auto, faltem um ou vários.' });
    if (!Array.isArray(R.infs)) return S;
    const GV = '🚗 Veículo e condutor';

    // --- Veículo, uso, carta, dono ---
    add({ id: 'veic', grupo: GV, p: 'Que veículo conduzia?', ops: VEICULOS,
      ajuda: 'Muda as coimas da velocidade e do seguro, os documentos obrigatórios e as inspeções.' });
    if (tem(R, 'alcool') || tem(R, 'cinto')) add({ id: 'uso', grupo: GV, p: 'O veículo estava num destes usos?', ops: USOS,
      ajuda: 'No álcool, estes condutores (e os de pesados) têm limites mais baixos (art.º 81.º n.º 3 e n.º 7). No táxi, TVDE, transporte público e de doentes as crianças têm regras próprias (art.º 55.º n.º 5).' });
    add({ id: 'hab', grupo: GV, p: 'O condutor está habilitado para conduzir este veículo?', ops: [
      { v: 'valida', t: 'Sim, tem carta portuguesa válida para esta categoria', d: 'Mesmo que não a traga consigo.' },
      { v: 'estrangeira', t: 'Tem carta estrangeira' },
      { v: 'outra_cat', t: 'Tem carta, mas de outra categoria' },
      { v: 'caducada', t: 'Tem carta caducada' },
      { v: 'revogada', t: 'Traz uma carta revogada', d: 'Ex.: uma carta antiga que foi substituída por outra.' },
      { v: 'sem', t: 'Não tem nenhuma carta' }
    ], ajuda: 'Confirme as equivalências da carta (RHLC, art.º 3.º n.º 4). Ex.: a carta B só dá para motociclo até 125 cm³ e 11 kW (A1) se o condutor tiver mais de 25 anos, ou se também tiver categoria AM ou licença de ciclomotor.' });
    if (R.hab === 'outra_cat') add({ id: 'habcat', grupo: GV, p: 'Que carta tem?', ops: [
      { v: 'T', t: 'Só categoria T (veículos agrícolas)' },
      { v: 'AM_A1', t: 'Só categoria AM ou A1' },
      { v: 'outra', t: 'Outra categoria' }] });
    if (R.hab === 'estrangeira') {
      add({ id: 'habest', grupo: GV, p: 'Onde foi emitida a carta estrangeira?', ops: [
        { v: 'ue', t: 'União Europeia ou Espaço Económico Europeu' },
        { v: 'ocde', t: 'País da OCDE ou da CPLP', d: 'Inclui o Brasil.' },
        { v: 'outro', t: 'Outro país (Convenção de Genebra ou de Viena, reciprocidade, ou licença internacional com a carta do país)' }] });
      if (R.habest === 'ocde') add({ id: 'habocde', grupo: GV, p: 'A carta cumpre as três condições do art.º 125.º n.º 1 c)?', ops: [
        { v: 'sim', t: 'Sim, cumpre as três' }, { v: 'nao', t: 'Não cumpre alguma' }],
        ajuda: '1) O país assinou a Convenção de Genebra ou de Viena, ou tem acordo com Portugal; 2) não passaram mais de 15 anos desde a emissão ou a última renovação; 3) o titular tem menos de 60 anos.<br>Brasil: o acordo do Decreto n.º 4/2026 ainda não tem aviso de entrada em vigor (a confirmar). Usam-se as regras gerais.' });
      if (R.habest === 'outro' || R.habocde === 'nao') add({ id: 'habres', grupo: GV, p: 'O condutor reside em Portugal?', ops: [
        { v: 'nr_ate185', t: 'Não reside, e entrou em Portugal há 185 dias ou menos' },
        { v: 'nr_mais185', t: 'Não reside, e entrou em Portugal há mais de 185 dias' },
        { v: 'res_ate90', t: 'Reside, e fixou residência há 90 dias ou menos' },
        { v: 'res_mais90', t: 'Reside há mais de 90 dias e não trocou a carta' }],
        ajuda: 'Art.º 125.º n.º 3: quem não reside pode conduzir nos primeiros 185 dias depois de entrar. N.º 4: depois de fixar residência, tem 90 dias para trocar a carta.' });
    }
    if (R.hab === 'valida') add({ id: 'prob', grupo: GV, p: 'A carta está em regime probatório?', ops: [
      { v: 'sim', t: 'Sim (carta com menos de 3 anos)' }, { v: 'nao', t: 'Não' }],
      ajuda: 'Regime probatório: os 3 primeiros anos da carta (art.º 122.º). Confirme no título ou no registo de condutores.' });
    add({ id: 'dono', grupo: GV, p: 'O condutor é o titular do documento do veículo (o dono)?', ops: [
      { v: 'sim', t: 'Sim, o condutor é o dono' }, { v: 'nao', t: 'Não, o dono é outra pessoa ou uma empresa' }],
      ajuda: 'Decide quem responde por cada infração e o que se apreende se não pagar nem depositar (art.º 135.º e art.º 173.º n.º 4).' });

    // --- Velocidade ---
    if (tem(R, 'velocidade')) {
      const g = NOME_INF.velocidade;
      add({ id: 'vloc', grupo: g, p: 'Onde foi?', ops: [{ v: 'dentro', t: 'Dentro de uma localidade' }, { v: 'fora', t: 'Fora das localidades' }] });
      add({ id: 'vlim', grupo: g, p: 'Que limite foi ultrapassado?', ops: [
        { v: 'via', t: 'O limite da via', d: 'O limite geral ou o que está no sinal.' },
        { v: 'especial', t: 'Um limite próprio do veículo ou do condutor', d: 'Art.º 27.º n.º 3: limite estabelecido para o condutor ou fixado especialmente para o veículo.' }] });
      if (R.vloc === 'dentro') add({ id: 'vcoex', grupo: g, p: 'Foi numa zona de coexistência?', ops: [{ v: 'nao', t: 'Não' }, { v: 'sim', t: 'Sim' }],
        ajuda: 'Só muda os pontos: na zona de coexistência perde 3 pontos (grave) ou 5 (muito grave), em vez de 2 ou 4 (art.º 148.º).' });
      add({ id: 'vnum', grupo: g, p: 'Velocidades', campos: [
        { k: 'vlimite', rot: 'Limite de velocidade (km/h)', min: 5, max: 200 },
        { k: 'vreg', rot: 'Velocidade registada pelo aparelho (km/h)', min: 1, max: 400 }],
        validar: r => (r.vreg <= r.vlimite ? 'A velocidade registada não passa o limite.' : '') });
      add({ id: 'vmar', grupo: g, p: 'Que margem de erro se desconta?', ops: [
        { v: '5', t: '5 km/h ou 5 %', d: 'Radar ou lidar fixo, sensores estáticos, perseguição, vídeo por secção, tratamento de imagem.' },
        { v: '7', t: '7 km/h ou 7 %', d: 'Radar ou lidar em movimento.' },
        { v: '10', t: '10 km/h ou 10 %', d: 'Em aeronave.' },
        { v: 'outra', t: 'Outra margem' }],
        ajuda: 'Portaria n.º 352/2023 (verificação periódica): até 100 km/h desconta-se o valor em km/h; acima de 100 km/h, a percentagem. A escolha é do utilizador. Ficam a confirmar: o arredondamento e se um radar móvel parado num tripé conta como fixo.' });
      if (R.vmar === 'outra') add({ id: 'vmarx', grupo: g, p: 'Margem de erro', campos: [{ k: 'vmarn', rot: 'Margem (km/h até 100 km/h; % acima de 100 km/h)', min: 0, max: 50 }] });
    }

    // --- Álcool ---
    if (tem(R, 'alcool')) {
      const g = NOME_INF.alcool;
      add({ id: 'ateste', grupo: g, p: 'O teste de álcool:', ops: [
        { v: 'fez', t: 'Fez o teste no aparelho quantitativo' },
        { v: 'recusou', t: 'Recusou fazer os testes' },
        { v: 'naopode', t: 'Não pôde fazer o teste no ar expirado', d: 'Ex.: 3 tentativas sem soprar o suficiente, doença ou ferimentos.' }] });
      if (R.ateste === 'fez') {
        add({ id: 'aunid', grupo: g, p: 'Em que unidade está o resultado?', ops: [
          { v: 'gl', t: 'g/l — álcool no sangue (TAS)' },
          { v: 'mgl', t: 'mg/l — álcool no ar expirado (TAE)', d: 'A app converte: 1 mg/l = 2,3 g/l (art.º 81.º n.º 4).' }] });
        add({ id: 'aval', grupo: g, p: 'Resultado apurado', campos: [{ k: 'avaln', rot: 'Valor apurado, depois de descontar o erro máximo admissível', min: 0, max: 10, dec: true }],
          ajuda: 'Art.º 170.º n.º 1 b): o auto menciona o valor registado e o valor apurado depois de descontar o erro máximo admissível; prevalece o apurado. Se houve contraprova, vale o resultado da contraprova (art.º 153.º n.º 6).' });
      }
    }

    // --- Telemóvel ---
    if (tem(R, 'telemovel')) {
      const g = NOME_INF.telemovel;
      add({ id: 'tmarcha', grupo: g, p: 'Foi durante a marcha do veículo?', ops: [{ v: 'sim', t: 'Sim' }, { v: 'nao', t: 'Não' }] });
      if (R.tmarcha === 'sim') add({ id: 'tmodo', grupo: g, p: 'Como usava o aparelho?', ops: [
        { v: 'mao', t: 'Na mão ou a manusear de forma continuada' },
        { v: 'auscultadores', t: 'Com auscultadores' },
        { v: 'auricular', t: 'Com um só auricular, ou em alta voz, sem manusear de forma continuada' },
        { v: 'ensino', t: 'Aparelho usado no ensino da condução ou no exame' }] });
    }

    // --- Cinto e crianças ---
    if (tem(R, 'cinto')) {
      const g = NOME_INF.cinto;
      add({ id: 'cquem', grupo: g, multi: true, p: 'Quem não usava o cinto ou o sistema de segurança? Marque todos.', ops: [
        { v: 'condutor', t: 'O condutor' },
        { v: 'adulto', t: 'Passageiro(s) adulto(s)' },
        { v: 'menor', t: 'Passageiro(s) menor(es) ou inimputável(eis)', d: 'Menores de 18 anos que já não precisam de cadeirinha.' },
        { v: 'crianca', t: 'Criança(s) com menos de 12 anos e menos de 135 cm' }] });
      if (contem(R, 'cquem', 'adulto')) add({ id: 'cad', grupo: g, p: 'Passageiros adultos', campos: [{ k: 'cadn', rot: 'Quantos passageiros adultos sem cinto?', min: 1, max: 60 }],
        ajuda: 'Cada passageiro adulto responde pela sua infração (art.º 135.º n.º 1): um auto por cada um.' });
      if (contem(R, 'cquem', 'menor')) add({ id: 'cmen', grupo: g, p: 'Passageiros menores', campos: [{ k: 'cmenn', rot: 'Quantos passageiros menores (ou inimputáveis) sem cinto?', min: 1, max: 60 }],
        ajuda: 'Responde o condutor por cada um (art.º 135.º n.º 7 d).' });
      if (contem(R, 'cquem', 'crianca')) {
        add({ id: 'cprob', grupo: g, p: 'Qual é a situação da(s) criança(s)?', ops: [
          { v: 'sem_sistema', t: 'Sem sistema de retenção (cadeirinha) homologado e adequado ao tamanho e peso' },
          { v: 'frente', t: 'No banco da frente' },
          { v: 'menos3_semcintos', t: 'Com menos de 3 anos, num automóvel sem cintos de segurança' }],
          ajuda: 'Se as crianças estiverem em situações diferentes, faça um cálculo para cada situação.' });
        if (R.cprob === 'frente' && !['taxi', 'tvde', 'publico', 'doentes'].includes(R.uso)) add({ id: 'cfrente', grupo: g, p: 'Aplica-se alguma destas exceções?', ops: [
          { v: 'a', t: 'Menos de 3 anos, cadeirinha virada para trás e airbag frontal do passageiro desligado' },
          { v: 'b', t: '3 anos ou mais, e o automóvel não tem banco de trás, ou não tem cintos no banco de trás' },
          { v: 'nenhuma', t: 'Nenhuma' }], ajuda: 'Art.º 55.º n.º 2.' });
        add({ id: 'cnum', grupo: g, p: 'Quantas crianças?', campos: [{ k: 'cnumn', rot: 'Número de crianças nesta situação', min: 1, max: 20 }],
          ajuda: 'A coima do art.º 55.º é por cada criança (n.º 6).' });
      }
    }

    // --- Seguro ---
    if (tem(R, 'seguro')) add({ id: 'sseg', grupo: NOME_INF.seguro, p: 'O seguro:', ops: [
      { v: 'nao_existe', t: 'Não existe seguro válido (confirmado no portal da ASF)' },
      { v: 'nao_traz', t: 'Existe seguro (confirmado), mas o condutor não traz o certificado' },
      { v: 'nao_confirmou', t: 'Não traz o certificado e não foi possível confirmar no local' }],
      ajuda: 'Confirma-se no portal da ASF. A SEGURNET é só indicativa e não serve para autuar nem apreender (Circular 2/DO/2022).' });

    // --- Inspeção ---
    if (tem(R, 'inspecao') && !semInspecao(R.veic)) {
      const g = NOME_INF.inspecao;
      add({ id: 'isit', grupo: g, p: 'A inspeção:', ops: [
        { v: 'fora_prazo', t: 'A inspeção periódica está fora do prazo' },
        { v: 'sem_ficha', t: 'Está em dia, mas o condutor não traz a ficha de inspeção' },
        { v: 'extra', t: 'Não foi à inspeção extraordinária que lhe foi determinada (art.º 116.º n.º 2)' }] });
      if (R.isit === 'extra') add({ id: 'iextra_just', grupo: g, p: 'A falta à inspeção extraordinária está devidamente justificada?', ops: [{ v: 'nao', t: 'Não' }, { v: 'sim', t: 'Sim' }],
        ajuda: 'Sem justificação, o veículo é apreendido (art.º 162.º n.º 1 g).' });
    }

    // --- Documentos em falta ---
    if (tem(R, 'documentos')) {
      const g = NOME_INF.documentos;
      const poss = docsPossiveis(R);
      add({ id: 'docs', grupo: g, multi: true, p: 'Que documentos não apresentou? Marque todos.', ops: poss.map(d => ({ v: d, t: DOCS[d].t, d: DOCS[d].ajuda })),
        ajuda: 'Faltem um ou vários, é um só auto do art.º 85.º.'
          + (tem(R, 'seguro') ? ' O certificado de seguro trata-se na infração «Seguro».' : '')
          + (tem(R, 'inspecao') ? ' A ficha de inspeção trata-se na infração «Inspeção».' : '')
          + (semInspecao(R.veic) ? ' Este veículo não tem inspeção periódica, por isso a ficha não é obrigatória (art.º 85.º n.º 2 c).' : '')
          + (R.hab === 'revogada' ? ' A carta revogada já conta como falta da carta.' : '') });
      if (Array.isArray(R.docs)) {
        const ds = R.docs.filter(d => poss.includes(d));
        ds.forEach(d => {
          const ops = [{ v: 'nao_traz', t: 'Não traz o documento', d: d === 'carta' ? 'Uma guia de substituição caducada conta como não trazer a carta.' : '' }];
          if (d !== 'nif') ops.push({ v: 'foto', t: 'Traz uma fotocópia' });
          ops.push({ v: 'app_falhou', t: 'Usa a aplicação (id.gov) e não foi possível verificar os dados no local' },
            { v: 'app_ok', t: 'Usa a aplicação (id.gov) e os dados foram verificados no local' });
          add({ id: 'dsit_' + d, grupo: g, p: `${DOCS[d].t}: qual é a situação?`, ops });
          if (R['dsit_' + d] === 'foto' && (d === 'dua' || d === 'ficha')) add({ id: 'dfoto_' + d, grupo: g, p: 'Que fotocópia?', ops: d === 'dua' ? [
            { v: 'livrete', t: 'Fotocópia autenticada do livrete ou do título de registo de propriedade (modelo antigo)' },
            { v: 'arac', t: 'Veículo de aluguer sem condutor: cópia autenticada pela ARAC, com holograma da INCM' },
            { v: 'dua', t: 'Fotocópia do certificado de matrícula (DUA)' },
            { v: 'simples', t: 'Fotocópia simples (não autenticada)' }] : [
            { v: 'arac', t: 'Veículo de aluguer sem condutor' }, { v: 'comum', t: 'Outro veículo' }] });
        });
        const emFalta = ds.filter(d => estadoDoc(R, d) === 'falta');
        if (emFalta.length && ds.every(d => estadoDoc(R, d))) add({ id: 'dverif', grupo: g, p: `Foi possível confirmar no local que ${emFalta.length > 1 ? 'esses documentos existem e são válidos' : 'esse documento existe e é válido'}?`, ops: [
          { v: 'sim', t: 'Sim', d: 'Ex.: carta no registo de condutores, matrícula no registo automóvel.' },
          { v: 'nao', t: 'Não' }],
          ajuda: `Em falta: ${esc(juntar(emFalta.map(d => DOCS[d].curto)))}. Se não for possível confirmar, passa-se também aviso de apresentação de 5 dias.` });
      }
    }

    // --- Pagamento das coimas de agora ---
    if (exigiveis(analisar(R), R).length) add({ id: 'paga', grupo: '💶 Pagamento', p: 'O infrator paga ou deposita agora?', ops: [
      { v: 'paga', t: 'Paga já, pelo mínimo das coimas' },
      { v: 'deposita', t: 'Deposita já o valor mínimo das coimas' },
      { v: 'nao', t: 'Não paga nem deposita agora' }],
      ajudaFn: r => { const A = analisar(r); const n = exigiveis(A, r).length; return `Valor mínimo a pagar ou depositar: <b>${eur(depositoTotal(A, r))}</b>${n > 1 ? ` (soma dos mínimos dos ${n} autos)` : ''}.`; } });

    // --- Sanções antigas (art.º 174.º) ---
    const GA = '🗂️ Sanções antigas';
    add({ id: 'antigas', grupo: GA, multi: true, exclusiva: 'nenhuma', p: 'O condutor ou o dono têm sanções antigas por cumprir? Marque todas.', ops: [
      { v: 'coimas', t: 'Coimas definitivas por pagar' },
      { v: 'inibicao', t: 'Inibição de conduzir por cumprir' },
      { v: 'veiculo', t: 'Apreensão de veículo por cumprir' },
      { v: 'nenhuma', t: 'Nenhuma' }], ajuda: 'Art.º 174.º. Aplica-se ao mesmo tempo que o art.º 173.º.' });
    if (contem(R, 'antigas', 'coimas')) {
      if (R.dono === 'nao') add({ id: 'antquem', grupo: GA, p: 'De quem são as coimas antigas por pagar?', ops: [
        { v: 'condutor', t: 'Do condutor' }, { v: 'dono', t: 'Do dono do veículo' }, { v: 'ambos', t: 'Dos dois' }],
        ajuda: 'Do condutor: apreende-se a carta. Do dono: o documento do veículo e o título de registo (art.º 174.º n.º 2).' });
      add({ id: 'antpaga', grupo: GA, p: 'Paga agora as coimas antigas?', ops: [{ v: 'sim', t: 'Sim, paga agora' }, { v: 'nao', t: 'Não' }],
        ajuda: 'O condutor deve pagar de imediato (art.º 174.º n.º 1). Se não pagar, apreendem-se os documentos com guia de 15 dias seguidos (art.º 174.º n.º 2 e n.º 3).' });
    }

    // --- Onde estão os documentos a apreender (decide se há auto de apreensão, guia ou aviso) ---
    const N = necessidades(R);
    const GP = '📥 Apreensão';
    if (N.carta && presenca(R, 'carta') === null) add({ id: 'apfis_carta', grupo: GP, p: 'A carta de condução, que vai ser apreendida:', ops: [
      { v: 'fisico', t: 'Está aqui, em papel (cartão)' },
      { v: 'app', t: 'Está só na aplicação (id.gov)' },
      { v: 'guia', t: 'Traz uma guia de substituição válida, de outra apreensão' },
      { v: 'ausente', t: 'Não a traz' }] });
    if (N.div && presenca(R, 'dua') === null) add({ id: 'apfis_div', grupo: GP, p: 'O documento do veículo (DIV), que vai ser apreendido:', ops: [
      { v: 'fisico', t: 'Está aqui, em papel' },
      { v: 'app', t: 'Está só na aplicação (id.gov)' },
      { v: 'ausente', t: 'Não o traz' }] });
    return S;
  }

  // ---------- análise: as infrações e as suas regras ----------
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

  // Devolve { itens, docsFalta, aviso, veiculo, impedimento, notifAlcool, colheita }.
  // Cada item: { tipo: 'co'|'crime'|'nada'|'aviso', tit, curto, violado, punido, min, max, porCada, nAutos, grav, gravTxt,
  //              sancao, pontos, resp: 'condutor'|'titular'|'passageiro', notas[], passos[] }
  function analisar(r) {
    const A = { itens: [], docsFalta: [], aviso: [], veiculo: [], impedimento: false, notifAlcool: false, colheita: false };
    const add = (o) => { A.itens.push(Object.assign({ notas: [], passos: [] }, o)); return A.itens[A.itens.length - 1]; };

    // --- habilitação ---
    if (r.hab === 'sem') {
      const motoAuto = automovelOuMoto(r.veic);
      add({ tipo: 'crime', tit: 'Condução sem habilitação legal (crime)', curto: 'condução sem habilitação legal',
        violado: 'Art.º 121.º n.º 1 do Código da Estrada', punido: `DL 2/98, art.º 3.º n.º ${motoAuto ? 2 : 1}`,
        penaTxt: motoAuto ? 'Prisão até 2 anos ou multa até 240 dias (motociclo ou automóvel)' : 'Prisão até 1 ano ou multa até 120 dias',
        notas: ['Também responde quem lhe facultou o veículo (art.º 135.º n.º 7 e).', 'Procedimento de crime: ainda não está na calculadora. Seguir os procedimentos oficiais em vigor.'] });
    } else if (r.hab === 'outra_cat') {
      const [mi, ma, al] = r.habcat === 'T' ? [120, 600, 'a)'] : r.habcat === 'AM_A1' ? [700, 3500, 'b)'] : [500, 2500, 'c)'];
      add({ tipo: 'co', tit: 'Condução de veículo para o qual a carta não habilita', curto: 'carta de outra categoria', violado: 'Art.º 123.º n.º 1', punido: `Art.º 123.º n.º 3 ${al}`,
        min: mi, max: ma, grav: 'mg', gravTxt: 'Art.º 146.º p)', resp: 'condutor', pontosMais: false });
    } else if (r.hab === 'caducada') {
      add({ tipo: 'co', tit: 'Condução com título caducado', curto: 'carta caducada', violado: 'Art.º 130.º n.º 1', punido: 'Art.º 130.º n.º 7',
        min: 120, max: 600, grav: 'leve', resp: 'condutor', notas: ['Para voltar a conduzir pode ter de fazer exame especial (art.º 130.º n.º 2 e n.º 4).'] });
    } else if (r.hab === 'revogada') {
      A.docsFalta.push({ doc: 'carta', nota: 'Carta revogada: considera-se que não traz título de condução (RHLC, art.º 2.º n.º 3). É falta de documento, não é condução sem carta.' });
    } else if (r.hab === 'estrangeira' && (r.habres === 'nr_mais185' || r.habres === 'res_mais90')) {
      add({ tipo: 'co', tit: r.habres === 'nr_mais185' ? 'Carta estrangeira: passaram mais de 185 dias desde a entrada' : 'Carta estrangeira: residente que não trocou a carta em 90 dias',
        curto: 'carta estrangeira fora das condições', violado: `Art.º 125.º n.º ${r.habres === 'nr_mais185' ? 3 : 4}`, punido: 'Art.º 125.º n.º 8', min: 300, max: 1500, grav: 'leve', resp: 'condutor',
        notas: ['O n.º 8 aplica-se a quem é titular de licença válida. Confirme também a idade mínima e se a carta está válida, não apreendida, suspensa, caducada ou cassada (art.º 125.º n.º 5).'] });
    }

    // --- infrações escolhidas ---
    if (tem(r, 'velocidade')) anVelocidade(r, add);
    if (tem(r, 'alcool')) anAlcool(r, add, A);
    if (tem(r, 'telemovel')) anTelemovel(r, add);
    if (tem(r, 'cinto')) anCinto(r, add);
    if (tem(r, 'seguro')) anSeguro(r, add, A);
    if (tem(r, 'inspecao')) anInspecao(r, add, A);
    if (tem(r, 'documentos')) anDocumentos(r, add, A);

    // --- documentos em falta: um só auto do art.º 85.º ---
    if (A.docsFalta.length) {
      const ds = ORDEM_DOCS.filter(d => A.docsFalta.some(x => x.doc === d));
      const lista = juntar(ds.map(d => DOCS[d].curto));
      const notas = [];
      if (ds.length > 1) notas.push('Um só auto e uma só coima, mesmo faltando vários documentos.' + DONO);
      A.docsFalta.forEach(x => { if (x.nota) notas.push(x.nota); });
      notas.push('Documento físico que não traz: auto logo, por falta de portabilidade (art.º 85.º n.º 1 a 3 e n.º 7).' + ORI);
      if (ds.includes('seguro')) notas.push('O seguro em falta é sempre o art.º 85.º n.º 1 c), seja qual for o veículo.');
      if (A.aviso.some(a => a.doc === 'seguro' || a.doc === 'ficha')) notas.push('Se depois se verificar que o seguro ou a inspeção não existem: novo auto pela inexistência (art.º 150.º ou DL 144/2012), comunicado ao primeiro processo.' + ORI);
      add({ tipo: 'co', tit: `Falta de documentos: ${lista}`, curto: `falta de documentos (${lista})`,
        violado: `Art.º 85.º ${juntar(ds.map(d => DOCS[d].al))}`, punido: 'Art.º 85.º n.º 7' + (ds.includes('ficha') ? ' (DL 144/2012, art.º 14.º n.º 2 d)' : ''),
        min: 60, max: 300, grav: 'leve', resp: 'condutor', notas });
    }

    A.itens.forEach(x => {
      if (x.tipo === 'co') {
        x.sancao = x.sancao != null ? x.sancao : (x.grav === 'leve' ? 'Só coima (leve, art.º 136.º n.º 2)' : x.grav ? inibicao(x.grav, r) : '');
        x.pontos = x.pontos != null ? x.pontos : pontos(x.grav, x.pontosMais);
      }
    });
    return A;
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
    if (ex <= 0) { add({ tipo: 'nada', tit: 'Velocidade: sem excesso, depois de descontar a margem', notas: [contas, 'Prevalece o valor apurado (art.º 170.º n.º 1 b).'] }); return; }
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
    add({ tipo: 'co', tit: `Excesso de velocidade: ${dec(ex, pct ? 1 : 0)} km/h acima do limite, ${dentro ? 'dentro da localidade' : 'fora das localidades'}`, curto: 'excesso de velocidade',
      violado: r.vlim === 'especial' ? 'Art.º 27.º n.º 3' : 'Art.º 27.º n.º 1 (ou o limite do sinal, que se indica no auto)',
      punido: `Art.º 27.º n.º 2 ${lm ? 'a)' : 'b)'} ${escalao}.º`, min: mi, max: ma, grav, gravTxt, resp: 'condutor', pontosMais: r.vcoex === 'sim',
      notas: [contas, `Escalão para ${lm ? 'automóvel ligeiro ou motociclo' : 'outros veículos'}: ${['até', 'mais de ' + t[0] + ' e até', 'mais de ' + t[1] + ' e até', 'mais de'][escalao - 1]} ${escalao === 4 ? t[2] : t[escalao - 1]} km/h.`,
        'Arredondamento do valor depois de descontar a margem: a confirmar.'],
      passos: ['No auto da velocidade, escrever o valor registado e o valor apurado depois de descontar a margem de erro (art.º 170.º n.º 1 b).'] });
  }

  function anAlcool(r, add, A) {
    const esp = condutorEspecialAlcool(r);
    const passosPos = [
      'Álcool: notificar por escrito (ou verbalmente, se não for possível) o resultado, as sanções, que pode pedir contraprova de imediato (que prevalece) e que paga as despesas da contraprova se der positivo (art.º 153.º n.º 2).',
      'Contraprova, à escolha do examinando: novo exame em aparelho aprovado, de imediato, ou análise de sangue em estabelecimento oficial de saúde, o mais rapidamente possível (art.º 153.º n.º 3 a 5).'
    ];
    const crimeNota = 'Procedimento de crime: ainda não está na calculadora. Seguir os procedimentos oficiais em vigor.';
    if (r.ateste === 'recusou') {
      A.impedimento = true;
      add({ tipo: 'crime', tit: 'Recusa dos testes de álcool: crime de desobediência', curto: 'recusa dos testes de álcool (desobediência)', violado: 'Art.º 152.º n.º 1 a) do Código da Estrada', punido: 'Art.º 152.º n.º 3 do Código da Estrada (Código Penal, art.º 348.º)',
        penaTxt: 'Crime de desobediência. Pena acessória de proibição de conduzir de 3 meses a 3 anos (Código Penal, art.º 69.º n.º 1 c)', notas: [crimeNota] });
      return;
    }
    if (r.ateste === 'naopode') {
      A.impedimento = true; A.colheita = true;
      add({ tipo: 'aviso', tit: 'Álcool: não foi possível o teste no ar expirado',
        passos: ['Álcool: colheita de sangue para análise ou, se não for possível por razões médicas, exame médico em estabelecimento oficial de saúde (art.º 153.º n.º 8).',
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
    if (tas < l1 - 1e-9) { add({ tipo: 'nada', tit: `Álcool: sem contraordenação (abaixo de ${dec(l1, 1)} g/l)`, notas: [conta, quem] }); return; }
    A.impedimento = true; A.notifAlcool = true;
    if (tas >= 1.2 - 1e-9) {
      add({ tipo: 'crime', tit: 'Condução em estado de embriaguez (crime): 1,2 g/l ou mais', curto: 'condução em estado de embriaguez', violado: 'Art.º 81.º n.º 1 do Código da Estrada', punido: 'Código Penal, art.º 292.º n.º 1',
        penaTxt: 'Prisão até 1 ano ou multa até 120 dias. Pena acessória de proibição de conduzir de 3 meses a 3 anos (Código Penal, art.º 69.º n.º 1 a). Subtração de 6 pontos com a condenação (art.º 148.º n.º 2).',
        passos: passosPos, notas: [conta, crimeNota] });
      return;
    }
    const mg = tas >= l2 - 1e-9;
    add({ tipo: 'co', tit: `Condução sob influência de álcool: ${dec(tas, 2)} g/l`, curto: 'condução sob influência de álcool', violado: `Art.º 81.º n.º 1 (com o n.º ${esp ? 3 : 2})`,
      punido: `Art.º 81.º n.º 6 ${mg ? 'b)' : 'a)'}${esp ? ' (limites do n.º 7)' : ''}`, min: mg ? 500 : 250, max: mg ? 2500 : 1250,
      grav: mg ? 'mg' : 'grave', gravTxt: mg ? 'Art.º 146.º j)' : 'Art.º 145.º n.º 1 l)', resp: 'condutor', pontosMais: true,
      passos: passosPos.concat(['No auto do álcool, escrever o valor registado e o valor apurado depois de descontar o erro máximo admissível (art.º 170.º n.º 1 b).']),
      notas: [conta, quem] });
  }

  function anTelemovel(r, add) {
    if (r.tmarcha === 'nao') { add({ tipo: 'nada', tit: 'Telemóvel: sem infração ao art.º 84.º n.º 1', notas: ['A proibição é «durante a marcha do veículo».'] }); return; }
    if (r.tmodo === 'auricular') { add({ tipo: 'nada', tit: 'Telemóvel: sem infração (exceção do art.º 84.º n.º 2 a)', notas: ['Aparelho com um só auricular ou microfone com alta voz, sem manuseamento continuado.'] }); return; }
    if (r.tmodo === 'ensino') { add({ tipo: 'nada', tit: 'Telemóvel: sem infração (exceção do art.º 84.º n.º 2 b)', notas: ['Aparelhos usados no ensino da condução e no exame, nos termos do regulamento.'] }); return; }
    if (!r.tmodo) return;
    add({ tipo: 'co', tit: r.tmodo === 'auscultadores' ? 'Condução com auscultadores' : 'Uso de telemóvel ou aparelho durante a marcha', curto: r.tmodo === 'auscultadores' ? 'condução com auscultadores' : 'uso de telemóvel durante a marcha',
      violado: 'Art.º 84.º n.º 1', punido: 'Art.º 84.º n.º 4', min: 250, max: 1250, grav: 'grave', gravTxt: 'Art.º 145.º n.º 1 n)', resp: 'condutor', pontosMais: true });
  }

  function anCinto(r, add) {
    const Q = Array.isArray(r.cquem) ? r.cquem : [];
    if (Q.includes('condutor')) add({ tipo: 'co', tit: 'Condutor sem cinto de segurança', curto: 'condutor sem cinto', violado: 'Art.º 82.º n.º 1', punido: 'Art.º 82.º n.º 6', min: 120, max: 600, grav: 'leve', resp: 'condutor' });
    if (Q.includes('adulto')) {
      const n = Math.max(1, Math.round(r.cadn || 1));
      add({ tipo: 'co', tit: n > 1 ? `${n} passageiros adultos sem cinto de segurança` : 'Passageiro adulto sem cinto de segurança', curto: n > 1 ? 'passageiros adultos sem cinto' : 'passageiro adulto sem cinto',
        violado: 'Art.º 82.º n.º 1', punido: 'Art.º 82.º n.º 6', min: 120, max: 600, grav: 'leve', resp: 'passageiro', nAutos: n,
        notas: ['Responde o próprio passageiro (art.º 135.º n.º 1): um auto por cada passageiro, em nome dele.'] });
    }
    if (Q.includes('menor')) {
      const n = Math.max(1, Math.round(r.cmenn || 1));
      add({ tipo: 'co', tit: n > 1 ? `${n} passageiros menores (ou inimputáveis) sem cinto de segurança` : 'Passageiro menor (ou inimputável) sem cinto de segurança', curto: n > 1 ? 'passageiros menores sem cinto' : 'passageiro menor sem cinto',
        violado: 'Art.º 82.º n.º 1', punido: 'Art.º 82.º n.º 6', min: 120, max: 600, grav: 'grave', gravTxt: 'Art.º 145.º n.º 1 p)', resp: 'condutor', pontosMais: false, nAutos: n,
        notas: ['Responde o condutor que permitiu (art.º 135.º n.º 7 d).'].concat(n > 1 ? ['Um auto por cada passageiro menor.' + CONF] : []) });
    }
    if (!Q.includes('crianca')) return;
    const n = Math.max(1, Math.round(r.cnumn || 1));
    const n5 = ['taxi', 'tvde', 'publico', 'doentes'].includes(r.uso);
    const base = { min: 120, max: 600, porCada: n, resp: 'condutor', punido: 'Art.º 55.º n.º 6', curto: 'transporte de crianças', notas: ['Responde o condutor (art.º 135.º n.º 7 d).'] };
    if (n5) {
      if (r.cprob === 'frente') add(Object.assign({}, base, { tipo: 'co', tit: 'Criança no banco da frente, em transporte público, táxi, TVDE ou de doentes', violado: 'Art.º 55.º n.º 5', grav: null }));
      else add({ tipo: 'nada', tit: 'Crianças: sem infração (exceção do art.º 55.º n.º 5)', notas: ['Nestes veículos as crianças podem ser transportadas sem cumprir os n.os 1 a 4, desde que não vão nos bancos da frente.'] });
      return;
    }
    if (r.cprob === 'sem_sistema') { add(Object.assign({}, base, { tipo: 'co', tit: 'Criança sem sistema de retenção homologado e adequado', violado: 'Art.º 55.º n.º 1', grav: 'grave', gravTxt: 'Art.º 145.º n.º 1 p)', pontosMais: false })); return; }
    if (r.cprob === 'frente') {
      if (r.cfrente === 'a' || r.cfrente === 'b') { add({ tipo: 'nada', tit: `Crianças: sem infração no lugar da frente (exceção do art.º 55.º n.º 2 ${r.cfrente})`, notas: ['Continua obrigatório o sistema de retenção homologado e adequado (art.º 55.º n.º 1).'] }); return; }
      if (r.cfrente === 'nenhuma') add(Object.assign({}, base, { tipo: 'co', tit: 'Criança no banco da frente, sem exceção aplicável', violado: 'Art.º 55.º n.º 2', grav: null }));
      return;
    }
    if (r.cprob === 'menos3_semcintos') add(Object.assign({}, base, { tipo: 'co', tit: 'Criança com menos de 3 anos em automóvel sem cintos', violado: 'Art.º 55.º n.º 3', grav: null }));
  }

  function anSeguro(r, add, A) {
    if (r.sseg === 'nao_existe') {
      const am = automovelOuMoto(r.veic);
      add({ tipo: 'co', tit: 'Circulação sem seguro de responsabilidade civil', curto: 'circulação sem seguro', violado: 'Art.º 150.º n.º 1', punido: 'Art.º 150.º n.º 2',
        min: am ? 500 : 250, max: am ? 2500 : 1250, grav: 'grave', gravTxt: 'Art.º 145.º n.º 2 a)', resp: 'titular',
        sancao: 'Inibição de conduzir de 1 mês a 1 ano, ou apreensão do veículo pelo mesmo tempo se o responsável não tiver carta ou for uma empresa (art.º 145.º n.º 2 a) e art.º 147.º n.º 2 e n.º 3)',
        pontos: 'Pontos: a confirmar (o responsável é o titular do documento do veículo)',
        notas: ['Se houve acidente, a apreensão do veículo mantém-se até estarem pagas as indemnizações ou prestada caução no valor mínimo do seguro obrigatório (art.º 162.º n.º 6), salvo se pagas pelo Fundo de Garantia Automóvel (n.º 7).'] });
      A.veiculo.push({ motivo: 'circulação sem seguro', art: '162.º n.º 1 f)', fiel: true });
      return;
    }
    if (r.sseg === 'nao_traz') A.docsFalta.push({ doc: 'seguro' });
    if (r.sseg === 'nao_confirmou') { A.docsFalta.push({ doc: 'seguro' }); A.aviso.push({ doc: 'seguro', motivo: 'confirmar que o seguro existe' }); }
  }

  function anInspecao(r, add, A) {
    if (semInspecao(r.veic)) {
      add({ tipo: 'nada', tit: 'Inspeção: este veículo não tem inspeção periódica', notas: ['Motociclos, triciclos e quadriciclos deixaram de ter inspeção periódica (Lei 25/2025, que revogou os pontos 10 a 12 do anexo I do DL 144/2012). Ciclomotores e tratores não estão no anexo I.',
        'A confirmar: se continuam sujeitos a inspeção extraordinária quando o documento ou o veículo é apreendido.' + CONF] });
      return;
    }
    if (r.isit === 'fora_prazo') {
      add({ tipo: 'co', tit: 'Circulação sem inspeção periódica', curto: 'falta de inspeção periódica', violado: 'DL 144/2012, art.º 7.º (periodicidade do anexo I)', punido: 'DL 144/2012, art.º 14.º n.º 2 a)',
        min: 250, max: 1250, grav: 'leve', resp: 'titular', tabelaIPO: true,
        notas: ['O processo segue as regras do Código da Estrada (DL 144/2012, art.º 14.º n.º 3).', 'A inspeção pode fazer-se nos 3 meses antes da data-limite (art.º 7.º n.º 3).'] });
    } else if (r.isit === 'sem_ficha') {
      A.docsFalta.push({ doc: 'ficha' });
    } else if (r.isit === 'extra') {
      add({ tipo: 'co', tit: 'Falta à inspeção extraordinária determinada', curto: 'falta à inspeção extraordinária', violado: 'Art.º 116.º n.º 2', punido: 'Art.º 116.º n.º 3 (e DL 144/2012, art.º 14.º n.º 2 c)',
        min: 250, max: 1250, grav: 'leve', resp: 'titular' });
      if (r.iextra_just !== 'sim') A.veiculo.push({ motivo: 'falta injustificada à inspeção extraordinária', art: '162.º n.º 1 g)', fiel: true });
    }
  }

  function anDocumentos(r, add, A) {
    const poss = docsPossiveis(r);
    const ds = (Array.isArray(r.docs) ? r.docs : []).filter(d => poss.includes(d));
    const ok = [];
    ds.forEach(d => {
      const e = estadoDoc(r, d), nome = maiuscula(DOCS[d].curto);
      if (e === 'app_ok') ok.push(`${nome}: verificado na aplicação no local. A aplicação substitui o documento (art.º 85.º n.º 4 a).`);
      else if (e === 'app_falhou') A.aviso.push({ doc: d, motivo: 'verificar os dados da aplicação (art.º 85.º n.º 5)' });
      else if (e === 'aceite') ok.push(d === 'dua' && r.dfoto_dua === 'livrete'
        ? `${nome}: a fotocópia autenticada do livrete é aceite (Acórdão do STJ n.º 4/96), mas pode exigir-se que o original seja mostrado em 8 dias. O acórdão fala do livrete e do Código de 1954; aplicá-lo ao título de registo é orientação.` + ORI
        : d === 'seguro' ? `${nome}: a cópia pode ser aceite. Uma cópia em folha branca não permite confirmar que é original: confirmar no portal da ASF.` + ORI
          : `${nome}: a cópia é aceite (aluguer sem condutor).` + ORI);
      else if (e === 'conf') add({ tipo: 'aviso', tit: 'Fotocópia da ficha de inspeção: a confirmar', notas: ['Os dois ecrãs de orientação não batem certo: um diz que a ficha pode ser cópia, outro diz que não. Confirmar antes de autuar.' + CONF] });
      else if (e === 'falta') {
        A.docsFalta.push({ doc: d, nota: r['dsit_' + d] === 'foto' ? `${nome}: a fotocópia não substitui este documento. Não podem ser fotocópia: título de condução, documento de identificação e certificado de matrícula (DUA).` + ORI : '' });
        if (r.dverif === 'nao') A.aviso.push({ doc: d, motivo: 'confirmar que o documento existe' });
      }
    });
    if (ok.length) add({ tipo: 'nada', tit: 'Documentos sem infração', notas: ok });
  }

  // ---------- pagamento, sanções antigas e apreensões ----------
  const coimasDe = (A) => A.itens.filter(x => x.tipo === 'co');
  // Coimas exigíveis agora ao condutor: as dele e, se for o dono, as do dono. Passageiros e dono ausente: não (Instrução Técnica ANSR 2/2008, ponto 4; Ofício DGV 8811/2005)
  const exigiveis = (A, r) => coimasDe(A).filter(x => x.resp === 'condutor' || (x.resp === 'titular' && r.dono === 'sim'));
  const depositoTotal = (A, r) => exigiveis(A, r).reduce((s, x) => s + x.min * (x.porCada || 1) * (x.nAutos || 1), 0);

  // O que se apreende, e porquê (sem saber ainda se os documentos estão presentes)
  function necessidades(r) {
    const A = analisar(r);
    const cs = exigiveis(A, r);
    const dono = r.dono === 'sim';
    const N = { cartaMotivos: [], divMotivos: [], veiculo: A.veiculo.slice(), s173: null, s174: null, inib: false };
    if (cs.length && r.paga === 'nao') {
      const doC = cs.some(x => x.resp === 'condutor'), doT = cs.some(x => x.resp === 'titular');
      if (doC) N.cartaMotivos.push('173');
      if (dono) N.divMotivos.push('173');
      N.s173 = doC && dono ? 'c)' : doC ? 'a)' : 'b)';
    }
    if (contem(r, 'antigas', 'coimas') && r.antpaga === 'nao') {
      const q = dono ? 'ambos' : r.antquem;
      if (q === 'condutor' || q === 'ambos') N.cartaMotivos.push('174');
      if (q === 'dono' || q === 'ambos') N.divMotivos.push('174');
      N.s174 = dono ? 'c)' : q === 'condutor' ? 'a)' : q === 'dono' ? 'b)' : q === 'ambos' ? 'a) e b)' : null;
    }
    if (contem(r, 'antigas', 'inibicao')) { N.cartaMotivos.push('inib'); N.inib = true; }
    if (contem(r, 'antigas', 'veiculo')) N.veiculo.push({ motivo: 'para cumprir a sanção de apreensão do veículo', art: '162.º n.º 1 l) e art.º 174.º n.º 6', fiel: false });
    if (N.veiculo.length) N.divMotivos.push('161');   // com o veículo apreendido, apreende-se o DIV (art.º 161.º n.º 1 e)
    N.semCarta = N.cartaMotivos.length > 0 && r.hab === 'sem';
    N.carta = N.cartaMotivos.length > 0 && !N.semCarta;
    N.div = N.divMotivos.length > 0;
    N.titularAusente = coimasDe(A).some(x => x.resp === 'titular') && !dono;
    return N;
  }
  // Onde está o documento a apreender: 'fisico' | 'app' | 'guia' | 'ausente' (null = é preciso perguntar)
  function presenca(r, d) {
    if (tem(r, 'documentos') && Array.isArray(r.docs) && r.docs.includes(d) && docsPossiveis(r).includes(d)) {
      const s = r['dsit_' + d];
      if (s === 'app_ok' || s === 'app_falhou') return 'app';
      if (s === 'nao_traz' || s === 'foto') return 'ausente';
    }
    if (d === 'carta' && r.hab === 'revogada') return 'ausente';   // traz só a carta revogada: a válida não está presente
    return null;
  }

  // O plano: o que preencher, por ordem, só com o que se aplica a esta ocorrência
  function planear(r) {
    const A = analisar(r);
    const N = necessidades(r);
    const cos = coimasDe(A);
    const crimes = A.itens.filter(x => x.tipo === 'crime');
    const ex = exigiveis(A, r);
    const dep = depositoTotal(A, r);
    const F = [];            // { t: título, d: pormenor }
    const extra = [];        // notas para «Passos e avisos»
    const AP = [];           // documentos apreendidos: { doc: 'carta'|'div', guia: '6m'|'15d'|'destino'|'nova'|null, pres }
    const aviso = A.aviso.map(a => ({ doc: DOCS[a.doc].curto, motivo: a.motivo }));
    let garantia = false;

    // 1) Autos de notícia
    cos.forEach(x => {
      const n = x.nAutos || 1;
      F.push({ t: `Auto de notícia por contraordenação${n > 1 ? ` (× ${n}, um por cada passageiro)` : ''}`,
        d: `${maiuscula(x.curto || x.tit)} — ${x.violado}; coima de ${eur(x.min)} a ${eur(x.max)}${x.porCada > 1 ? ` por cada criança (× ${x.porCada}). Um auto ou um por cada criança: a confirmar.` + CONF : ''}` });
    });
    crimes.forEach(x => F.push({ t: 'Auto de notícia por crime', d: `${maiuscula(x.curto || x.tit)} — ${x.punido}. Procedimento do crime: seguir os procedimentos oficiais em vigor (ainda não está na calculadora).` }));
    if (A.notifAlcool) F.push({ t: 'Notificação do resultado do teste de álcool', d: 'Resultado, sanções, direito à contraprova e despesas (art.º 153.º n.º 2).' });
    if (A.colheita) F.push({ t: 'Pedido de colheita de sangue ou de exame médico', d: 'Anexo I e bolsa (kit de recolha), entregues no estabelecimento oficial de saúde (art.º 153.º n.º 8).' + ORI });
    if (A.impedimento) F.push({ t: 'Notificação do impedimento de conduzir por 12 horas', d: 'Sob pena de crime de desobediência qualificada (art.º 154.º n.º 1 a 3).' });

    // 2) Veículo
    const pDiv = presenca(r, 'dua') || r.apfis_div || null;
    if (N.veiculo.length) {
      const fiel = N.veiculo.some(v => v.fiel);
      F.push({ t: 'Auto de apreensão do veículo', d: `${maiuscula(juntar(N.veiculo.map(v => `${v.motivo} (art.º ${v.art})`)))}. Notificar o titular do documento do veículo, mesmo que não seja o condutor: se não regularizar a situação em 90 dias, por negligência, perde o veículo a favor do Estado (art.º 162.º n.º 2 e n.º 3).`
        + (fiel ? ' O titular pode ser nomeado fiel depositário (art.º 162.º n.º 5).' : '')
        + (pDiv === 'ausente' ? ' Escrever no auto que o documento do veículo não foi apreendido porque o condutor não o trazia.' + ORI : '') });
    }

    // 3) Carta de condução
    const pCarta = presenca(r, 'carta') || r.apfis_carta || null;
    if (N.carta) {
      const m = N.cartaMotivos;
      const porque = [];
      if (m.includes('inib')) porque.push('para cumprir a inibição de conduzir (art.º 174.º n.º 6)');
      if (m.includes('174')) porque.push(`coimas antigas por pagar (art.º 174.º n.º 2 ${N.s174})`);
      if (m.includes('173')) porque.push(`não pagou nem depositou (art.º 173.º n.º 4 ${N.s173})`);
      const guia = m.includes('inib') ? null : m.includes('174') ? '15d' : '6m';
      const motivo = maiuscula(juntar(porque));
      if (pCarta === 'fisico') F.push({ t: 'Auto de apreensão da carta de condução', d: motivo + '.' });
      else if (pCarta === 'app') {
        F.push({ t: 'Auto de apreensão da carta de condução', d: `${motivo}. A carta está na aplicação: regista-se a apreensão por meios eletrónicos e o condutor entrega a carta física em 5 dias (art.º 85.º n.º 6 b).` });
        aviso.push({ doc: 'carta de condução', motivo: 'entregar a carta física (apreensão)' }); garantia = true;
      } else if (pCarta === 'guia') {
        F.push({ t: 'Auto de apreensão da guia de substituição que o condutor traz', d: `${motivo}. A carta já estava apreendida noutro processo.` + ORI });
      } else {
        extra.push(`A carta não está presente, por isso não se apreende agora. Apreende-se quando for apresentada, se ainda não tiver ${m.includes('174') ? 'pago' : 'pago nem depositado'} (art.º 173.º n.º 5).` + (aviso.length ? '' : ' Passar aviso de apresentação só para isto: a confirmar.' + CONF));
        if (aviso.length) aviso.push({ doc: 'carta de condução', motivo: 'apresentar, para ser apreendida se ainda não tiver pago' });
      }
      const depois = pCarta === 'app' ? ' Passa-se quando a carta física for entregue.' + CONF : '';
      if (pCarta !== 'ausente') {
        if (pCarta === 'guia') {
          F.push({ t: `Nova guia de substituição da carta: ${guia === '15d' ? '15 dias seguidos' : '6 meses'}, com referência a todos os autos`, d: guia === '15d' ? 'Art.º 174.º n.º 3. Guia nova com coima antiga por pagar: a confirmar.' + CONF : 'Art.º 173.º n.º 6.' + ORI });
          AP.push({ doc: 'carta', guia: guia || '6m', pres: pCarta });
        } else if (guia === '15d') {
          F.push({ t: 'Guia de substituição da carta: 15 dias seguidos', d: 'Art.º 174.º n.º 3.' + (m.includes('173') ? ' A coima antiga sobrepõe-se: não se passa a guia de 6 meses.' + DONO : '') + depois });
          AP.push({ doc: 'carta', guia, pres: pCarta });
        } else if (guia === '6m') {
          F.push({ t: 'Guia de substituição da carta: 6 meses', d: 'Renovável até ao fim do processo e só válida em Portugal (art.º 173.º n.º 6). Atenção ao prazo de validade da própria carta.' + ORI + depois });
          AP.push({ doc: 'carta', guia, pres: pCarta });
        } else {
          extra.push('Inibição por cumprir: a carta fica apreendida para cumprir a sanção. Não se passa guia de substituição (art.º 174.º n.º 6).');
          AP.push({ doc: 'carta', guia: null, pres: pCarta });
        }
      }
      if (r.hab === 'estrangeira') extra.push('Carta estrangeira: a apreensão e a guia (só válida em Portugal) ficam a confirmar.' + CONF);
      if (r.hab === 'revogada') extra.push('Carta revogada: o que fazer ao título revogado fica a confirmar.' + CONF);
    }
    if (N.semCarta) extra.push('O condutor não tem carta: não há título de condução para apreender. Procedimento a confirmar.' + CONF);

    // 4) Documento do veículo (DIV)
    if (N.div) {
      const m = N.divMotivos;
      const porque = [];
      if (m.includes('161')) porque.push('o veículo foi apreendido (art.º 161.º n.º 1 e); com o DIV apreendem-se todos os documentos do veículo (n.º 2)');
      if (m.includes('174')) porque.push(`coimas antigas por pagar (art.º 174.º n.º 2 ${N.s174})`);
      if (m.includes('173')) porque.push(`não pagou nem depositou (art.º 173.º n.º 4 ${N.s173})`);
      const guia = m.includes('161') ? 'destino' : m.includes('174') ? '15d' : '6m';
      const motivo = maiuscula(juntar(porque));
      const nome = 'Auto de apreensão do documento do veículo (DIV) e do título de registo';
      if (pDiv === 'fisico') F.push({ t: nome, d: motivo + '. O DUA junta os dois.' });
      else if (pDiv === 'app') {
        F.push({ t: nome, d: `${motivo}. O documento está na aplicação: regista-se a apreensão por meios eletrónicos e o condutor entrega o documento físico em 5 dias (art.º 85.º n.º 6 b).` });
        aviso.push({ doc: 'documento do veículo (DIV)', motivo: 'entregar o documento físico (apreensão)' }); garantia = true;
      } else if (!m.includes('161')) {
        extra.push(`O documento do veículo não está presente, por isso não se apreende agora. Apreende-se quando for apresentado, se ainda não tiver pago (art.º 173.º n.º 5).` + (aviso.length ? '' : ' Passar aviso de apresentação só para isto: a confirmar.' + CONF));
        if (aviso.length) aviso.push({ doc: 'documento do veículo (DIV)', motivo: 'apresentar, para ser apreendido se ainda não tiver pago' });
      }
      const depois = pDiv === 'app' ? ' Passa-se quando o documento físico for entregue.' + CONF : '';
      if (pDiv !== 'ausente') {
        if (guia === 'destino') F.push({ t: 'Guia de substituição do DIV: só para o percurso até ao local de destino do veículo', d: 'Art.º 161.º n.º 4.' + ((m.includes('173') || m.includes('174')) ? ' O DIV também é apreendido por falta de pagamento: qual das guias se passa fica a confirmar.' + CONF : '') + depois });
        if (guia === '15d') F.push({ t: 'Guia de substituição do DIV: 15 dias seguidos', d: 'Art.º 174.º n.º 3.' + (m.includes('173') ? ' A coima antiga sobrepõe-se: não se passa a guia de 6 meses.' + DONO : '') + depois });
        if (guia === '6m') F.push({ t: 'Guia de substituição do DIV: 6 meses', d: 'Renovável até ao fim do processo e só válida em Portugal (art.º 173.º n.º 6).' + ORI + depois });
        AP.push({ doc: 'div', guia, pres: pDiv });
      }
    }

    // 5) Aviso de apresentação (um só, com todos os documentos)
    if (aviso.length) {
      const L = [];
      aviso.forEach(a => { const j = L.find(x => x.doc === a.doc); if (j) { if (!j.motivos.includes(a.motivo)) j.motivos.push(a.motivo); } else L.push({ doc: a.doc, motivos: [a.motivo] }); });
      F.push({ t: 'Aviso de apresentação de documentos: 5 dias', d: maiuscula(L.map(x => `${x.doc} (${x.motivos.join('; ')})`).join('; ')) + '. Apresentar à autoridade indicada no aviso, ou enviar por meios eletrónicos o documento retirado da aplicação (art.º 85.º n.º 5).'
        + (garantia ? ' Escrever no aviso: «Para garantia de cumprimento do auto n.º …» (art.º 85.º n.º 6 b).' : '')
        + ' Se apresentar no prazo, não há infração por isso; se não apresentar em 5 dias, auto de €60 a €300 (art.º 85.º n.º 8).' });
    }

    // 6) Dinheiro
    const D = [];
    if (ex.length) {
      const soma = ex.length > 1 || ex.some(x => (x.porCada || 1) * (x.nAutos || 1) > 1) ? ' (soma dos mínimos)' : '';
      if (r.paga === 'paga') D.push(`Receber o pagamento pelo mínimo: <b>${eur(dep)}</b>${soma} (art.º 172.º).`);
      else if (r.paga === 'deposita') D.push(`Receber o depósito: <b>${eur(dep)}</b>${soma} (art.º 173.º n.º 1).`);
      else if (r.paga === 'nao') D.push(`Não pagou nem depositou: <b>${eur(dep)}</b>${soma}.`);
    }
    const pass = cos.find(x => x.resp === 'passageiro');
    if (pass) D.push(`${(pass.nAutos || 1) > 1 ? 'Passageiros adultos: cada um pode pagar' : 'Passageiro adulto: pode pagar'} pelo mínimo (${eur(pass.min)}). Não se exige depósito nem há apreensão (Ofício DGV 8811/2005).` + ORI);
    if (N.titularAusente) D.push('Infrações do dono (que não conduz): não se exige depósito ao condutor nem se apreende (Instrução Técnica ANSR 2/2008, ponto 4).' + ORI + ' O dono pode ser notificado na pessoa do condutor (art.º 176.º n.º 10).');
    if (contem(r, 'antigas', 'coimas')) D.push(r.antpaga === 'sim' ? 'Receber o pagamento das coimas antigas (art.º 174.º n.º 1).' : 'Coimas antigas: não pagou (art.º 174.º n.º 2).');

    return { A, N, F, D, extra, AP, dep, ex, pCarta, pDiv };
  }

  // ---------- estado e ecrã ----------
  let R = {}, H = [], inicio = true;
  let marcados = { id: null, v: [] };   // escolhas da pergunta de várias opções que está no ecrã
  let memoria = {};                       // respostas desfeitas com «Voltar», para aparecerem já preenchidas

  function respondido(p) {
    if (p.campos) return p.campos.every(c => isFinite(R[c.k]));
    if (p.multi) return Array.isArray(R[p.id]);
    return R[p.id] != null;
  }
  // As respostas podem acrescentar perguntas, por isso a lista refaz-se a cada passo
  function passoAtual() { return construirPassos(R).find(p => !respondido(p)) || null; }

  function raiz() { return document.getElementById('trRaiz'); }
  function instalarCss() {
    if (document.getElementById('trCss')) return;
    const s = document.createElement('style'); s.id = 'trCss'; s.textContent = CSS; document.head.appendChild(s);
  }

  function ecraInicio() {
    return `<div class="card-title" style="margin:0 0 4px 0;">🚦 Trânsito</div>
      <div class="admin-sub">Calculadora de procedimentos: responde às perguntas e vê o que preencher (autos, apreensões, guias, avisos), os artigos, as coimas e o que dizer ao infrator.</div>
      <div class="tr-aviso">⚠️ <b>Apoio à decisão.</b> Confirme sempre com a lei em vigor e os procedimentos oficiais. Os códigos das infrações ainda estão <b>a confirmar</b>.</div>
      <button type="button" class="btn btn-primary" style="width:100%;" onclick="trComecar()">▶️ Começar</button>
      <div class="tr-lista-inf"><b>Nesta fase</b> (pode juntar várias na mesma ocorrência): ${INFRACOES.map(i => i.ic + ' ' + esc(i.t)).join(' · ')}.</div>`;
  }

  function botaoOp(o, sel, acao) {
    return `<button type="button" class="tr-op${sel ? ' sel' : ''}"${sel != null ? ` aria-pressed="${sel}"` : ''} onclick="${acao}">${o.ic ? `<span class="ic">${o.ic}</span>` : ''}${esc(o.t)}${o.d ? `<small>${esc(o.d)}</small>` : ''}</button>`;
  }

  function ecraPergunta(p) {
    const ajuda = p.ajudaFn ? p.ajudaFn(R) : p.ajuda;
    let corpo;
    if (p.campos) {
      corpo = p.campos.map(c => { const v = isFinite(R[c.k]) ? R[c.k] : memoria[c.k]; return `<label class="tr-campo">${esc(c.rot)}<input type="text" inputmode="decimal" id="trC_${c.k}" value="${isFinite(v) ? String(v).replace('.', ',') : ''}" onkeydown="if(event.key==='Enter')trConfirmarCampos()"></label>`; }).join('')
        + `<div class="tr-erro" id="trErro"></div><button type="button" class="btn btn-primary" style="width:100%;" onclick="trConfirmarCampos()">Continuar ➜</button>`;
    } else if (p.multi) {
      const n = marcados.v.length;
      corpo = `<div class="${p.grelha ? 'tr-grelha' : 'tr-ops'}">` + p.ops.map(o => botaoOp(o, marcados.v.includes(o.v), `trMarcar('${o.v}')`)).join('') + '</div>'
        + `<div class="tr-erro" id="trErro"></div><button type="button" class="btn btn-primary" style="width:100%;margin-top:4px;" onclick="trConfirmarMulti()">Continuar ➜${n ? ` (${n} marcad${n > 1 ? 'as' : 'a'})` : ''}</button>`;
    } else {
      corpo = `<div class="${p.grelha ? 'tr-grelha' : 'tr-ops'}">` + p.ops.map(o => botaoOp(o, null, `trResponder('${p.id}','${o.v}')`)).join('') + '</div>';
    }
    return `<div class="card-title" style="margin:0 0 4px 0;">🚦 Trânsito</div>
      <div class="tr-prog">Pergunta ${H.length + 1}</div>
      ${p.grupo ? `<div class="tr-grupo">${esc(p.grupo)}</div>` : ''}
      <div class="tr-perg">${esc(p.p)}</div>
      ${ajuda ? `<div class="tr-ajuda">${ajuda}</div>` : ''}
      ${corpo}
      <div class="tr-barra">${H.length ? '<button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Voltar</button>' : ''}<button type="button" class="btn btn-neutral" onclick="trRecomecar()">🔄 Recomeçar</button></div>`;
  }

  function linha(a, b) { return b ? `<tr><td>${a}</td><td>${b}</td></tr>` : ''; }
  const GRAV = { leve: 'Leve', grave: 'Grave', mg: 'Muito grave' };
  const RESP = { condutor: 'O condutor (art.º 135.º n.º 3 a)', titular: 'O titular do documento do veículo (art.º 135.º n.º 3 b)', passageiro: 'O próprio passageiro (art.º 135.º n.º 1)' };

  function cartaoInfracao(x) {
    const cls = x.tipo === 'co' ? (x.grav || 'aviso') : x.tipo;
    let h = `<div class="tr-sec tr-inf ${cls}"><h4>${x.tipo === 'crime' ? '⛔ ' : x.tipo === 'nada' ? '✅ ' : x.tipo === 'aviso' ? '⚠️ ' : '📄 '}${esc(x.tit)}</h4>`;
    if (x.tipo === 'co' || x.tipo === 'crime') {
      h += '<table class="tr-tab">' + linha('Artigo violado', esc(x.violado)) + linha('Artigo que pune', esc(x.punido));
      if (x.tipo === 'co') {
        h += linha('Coima', `${eur(x.min)} a ${eur(x.max)}${x.porCada > 1 ? ` por cada criança (× ${x.porCada} = ${eur(x.min * x.porCada)} a ${eur(x.max * x.porCada)})` : x.porCada ? ' por cada criança' : ''}${x.nAutos > 1 ? ` cada (${x.nAutos} autos)` : ''}`)
          + linha('Gravidade', x.grav ? GRAV[x.grav] + (x.gravTxt ? ` (${esc(x.gravTxt)})` : '') : 'A confirmar' + CONF)
          + linha('Sanção acessória', x.grav ? esc(x.sancao) : 'A confirmar' + CONF)
          + linha('Pontos', x.grav ? esc(x.pontos) : 'A confirmar' + CONF)
          + linha('Responsável', RESP[x.resp]);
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
    const P = planear(R);
    const { A, N, F, D } = P;
    const cos = coimasDe(A);
    const temCrime = A.itens.some(x => x.tipo === 'crime');
    const algumGrave = cos.some(x => x.grav === 'grave' || x.grav === 'mg');
    let h = `<div class="card-title" style="margin:0 0 4px 0;">🚦 Resultado</div>
      <div class="tr-aviso">⚠️ Apoio à decisão. Confirme sempre com a lei em vigor e os procedimentos oficiais.</div>`;

    // 1) O que preencher (objetivo, só o que se aplica)
    h += `<div class="tr-sec tr-fazer"><h4>📋 O que preencher</h4>`
      + (F.length ? `<ol>${F.map(f => `<li><b>${esc(f.t)}</b><small>${f.d}</small></li>`).join('')}</ol>` : '<div style="font-size:.9rem;">Nada a preencher: não há infração.</div>')
      + (D.length ? `<div class="tr-valor">💶 ${D.join('<br>💶 ')}</div>` : '')
      + '</div>';

    // 2) As infrações, em pormenor
    h += A.itens.map(cartaoInfracao).join('');

    // 3) Passos e avisos, por ordem
    const S = ['Identificar o condutor e pedir os documentos (art.º 85.º).'];
    A.itens.forEach(x => x.passos.forEach(s => S.push(s)));
    if (cos.length) {
      S.push(`Levantar ${F.filter(f => /^Auto de notícia por contra/.test(f.t)).length > 1 || cos.some(x => x.nAutos > 1) ? 'os autos' : 'o auto'} de notícia: factos, dia, hora, local, circunstâncias, agente e, se possível, uma testemunha (art.º 170.º n.º 1 a).`);
      S.push('Notificar no ato, sempre que possível (art.º 176.º n.º 2). Se recusar assinar ou receber, certifica-se a recusa e a notificação considera-se feita (n.º 11).');
    }
    P.extra.forEach(n => S.push(n));
    if (N.veiculo.some(v => v.fiel)) S.push('Fiel depositário: não pode conduzir, vender nem ceder o veículo; se o conduzir, comete crime de desobediência.' + ORI);
    h += `<div class="tr-sec"><h4>🧭 Passos e avisos</h4><ol>${S.map(s => `<li>${s}</li>`).join('')}</ol></div>`;

    // 4) Regime probatório
    const AV = [];
    if (R.prob === 'sim' && algumGrave) AV.push('Carta em regime probatório: a condenação por uma contraordenação muito grave, ou por uma segunda grave, faz a carta caducar (art.º 130.º n.º 1 c).');
    if (R.prob === 'sim' && temCrime) AV.push('Carta em regime probatório: a condenação por crime ligado à condução faz a carta caducar (art.º 130.º n.º 1 c).');
    if (AV.length) h += `<div class="tr-sec"><h4>⚠️ Regime probatório</h4><ul>${AV.map(a => `<li>${a}</li>`).join('')}</ul></div>`;

    // 5) Informar o infrator
    h += infoInfrator(P);

    // 6) Respostas dadas
    h += `<div class="tr-sec tr-resp"><h4>📝 As suas respostas</h4><ul>${resumoRespostas().map(s => `<li>${s}</li>`).join('')}</ul></div>`;
    h += `<div class="tr-barra"><button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Alterar a última resposta</button><button type="button" class="btn btn-primary" onclick="trRecomecar()">🔄 Novo cálculo</button></div>
      <div class="tr-barra"><button type="button" class="btn btn-neutral" onclick="trCopiar()">📋 Copiar resumo</button></div>`;
    return h;
  }

  // O que dizer ao infrator: só o que se aplica a esta ocorrência
  function infoInfrator(P) {
    const { A, N, AP, dep, ex } = P;
    const cos = coimasDe(A);
    const temSancao = ex.some(x => x.grav === 'grave' || x.grav === 'mg');
    const varias = ex.length > 1;
    const I = [];
    if (ex.length) {
      if (R.paga === 'paga') I.push(`Pagou pelo mínimo (${eur(dep)}).` + (temSancao ? ' Por haver infração grave ou muito grave, o processo continua para decidir a sanção acessória (art.º 172.º n.º 4).' : ' Por ser leve, o pagamento arquiva o processo (art.º 172.º n.º 4).'));
      else if (R.paga === 'deposita') I.push(`Depositou ${eur(dep)}. Se apresentar defesa, o depósito fica como garantia e é devolvido se não for condenado; se não apresentar defesa, passa a pagamento (art.º 173.º n.º 3 e n.º 7).`);
      else I.push(`Pode pagar <b>pelo mínimo</b> (${eur(dep)}${varias ? ', a soma dos mínimos' : ''}) no prazo de <b>15 dias úteis</b> a contar da notificação (art.º 172.º). Ainda pode depositar esse valor no prazo máximo de <b>48 horas</b> (art.º 173.º n.º 1).`);
      if (R.paga !== 'paga') I.push('Formas de pagamento: Multibanco ou terminal de pagamento; dinheiro (ninguém é obrigado a aceitar mais de 50 moedas, DL 246/2007, art.º 7.º n.º 2); cheque nacional cruzado à ordem do IGCP, com os dados no verso. Cheques estrangeiros não se aceitam.' + ORI);
    }
    if (cos.some(x => x.resp === 'passageiro')) I.push('Passageiros adultos: cada um pode pagar pelo mínimo no prazo de 15 dias úteis (art.º 172.º). Não se exige depósito nem há apreensão (Ofício DGV 8811/2005).' + ORI);
    if (N.titularAusente) I.push('As infrações do dono do veículo são notificadas ao dono (pode ser na pessoa do condutor, art.º 176.º n.º 10).');
    if (cos.length) {
      I.push('No prazo de <b>15 dias úteis</b> pode apresentar <b>defesa</b> por escrito, com até 3 testemunhas' + (cos.some(x => x.grav === 'grave' || x.grav === 'mg') ? ', e pedir a suspensão da inibição (grave) ou a atenuação especial (muito grave)' : '') + ' (art.º 175.º n.º 2). Onde: Portal de Contraordenações da ANSR, carta ao Presidente da ANSR, ou presencialmente na SCOR (PSP) ou no GAC (GNR).' + ORI);
      if (R.paga !== 'paga') I.push('Pode pedir pagamento em <b>prestações</b> se a coima mínima for de 2 UC ou mais: pelo menos €50 por mês, no máximo 12 meses; se falhar uma, vencem todas (art.º 183.º).');
    }
    // Documentos apreendidos: só os que foram apreendidos, com a guia certa
    const nomeDoc = (d) => d === 'carta' ? 'a carta' : 'o documento do veículo';
    const fem = (L) => L.every(x => x.doc === 'carta');
    const g6 = AP.filter(x => x.guia === '6m'), g15 = AP.filter(x => x.guia === '15d');
    if (g6.length) {
      const pl = g6.length > 1, o = maiuscula(juntar(g6.map(x => nomeDoc(x.doc)))), a = fem(g6) ? 'a' : 'o';
      I.push(`<b>${o} ${pl ? 'ficam apreendidos' : 'fica apreendid' + a}</b>. ${pl ? 'As guias de substituição valem' : 'A guia de substituição vale'} 6 meses, ${pl ? 'são renováveis' : 'é renovável'} até ao fim do processo e só ${pl ? 'são válidas' : 'é válida'} em Portugal. ${pl ? 'São devolvidos' : 'É devolvid' + a} se pagar ou depositar (art.º 173.º n.º 6).`);
      I.push(`Onde ${pl ? 'levantá-los' : 'levantá-l' + a}: até ao 5.º dia útil, na esquadra ou posto do agente, com o comprovativo de pagamento ou depósito e a guia; no 6.º dia útil ${pl ? 'seguem' : 'segue'} para a SCOR (PSP) ou o GAC (GNR) da área de residência ou da área escolhida; a partir do 8.º dia útil ${pl ? 'levantam-se' : 'levanta-se'} lá, e lá se ${pl ? 'renovam as guias' : 'renova a guia'}.` + ORI);
    }
    if (g15.length) {
      const pl = g15.length > 1, o = maiuscula(juntar(g15.map(x => nomeDoc(x.doc)))), a = fem(g15) ? 'a' : 'o';
      I.push(`<b>Coimas antigas:</b> tem <b>15 dias seguidos</b> para as pagar. ${o} ${pl ? 'ficam apreendidos' : 'fica apreendid' + a} e ${pl ? 'são devolvidos' : 'é devolvid' + a} se pagar nesse prazo. Se não pagar, o veículo é apreendido (art.º 174.º n.º 3 a 5).`);
    } else if (contem(R, 'antigas', 'coimas') && R.antpaga === 'nao') {
      I.push('<b>Coimas antigas:</b> tem de as pagar. Se não pagar, o veículo pode ser apreendido (art.º 174.º n.º 5).');
    }
    if (N.inib) I.push('Tem uma inibição de conduzir por cumprir: a carta fica apreendida para a cumprir (art.º 174.º n.º 6).');
    if (N.veiculo.length) I.push('O veículo fica apreendido. Se o dono não regularizar a situação em 90 dias, por negligência, perde o veículo a favor do Estado (art.º 162.º n.º 2). O dono paga as despesas da apreensão (n.º 8).');
    if (!I.length) return '';
    return `<div class="tr-sec"><h4>🗣️ Informar o infrator</h4><ul>${I.map(s => `<li>${s}</li>`).join('')}</ul></div>`;
  }

  function resumoRespostas() {
    const S = [];
    for (const p of construirPassos(R)) {
      if (!respondido(p)) continue;
      if (p.campos) { p.campos.forEach(c => S.push(`${esc(c.rot)}: <b>${dec(R[c.k], c.dec ? 2 : 0)}</b>`)); continue; }
      const nomes = (p.multi ? R[p.id] : [R[p.id]]).map(v => (p.ops.find(o => o.v === v) || {}).t || v);
      S.push(`${esc(p.p)} <b>${esc(nomes.join('; '))}</b>`);
    }
    return S;
  }

  function desenhar() {
    const el = raiz(); if (!el) return;
    instalarCss();
    if (inicio) { el.innerHTML = ecraInicio(); return; }
    const p = passoAtual();
    if (p && p.multi && marcados.id !== p.id) marcados = { id: p.id, v: (Array.isArray(memoria[p.id]) ? memoria[p.id] : []).filter(v => p.ops.some(o => o.v === v)) };
    el.innerHTML = p ? ecraPergunta(p) : ecraResultado();
    const c = el.querySelector('input'); if (c && !('ontouchstart' in window)) try { c.focus(); } catch (_) {}
    const top = el.getBoundingClientRect().top + window.scrollY - 70;
    if (window.scrollY > top) window.scrollTo(0, Math.max(0, top));
  }
  function guardar(keys) { H.push(keys); marcados = { id: null, v: [] }; desenhar(); }

  // ---------- ações (globais, chamadas pelos botões e pelo index.html) ----------
  window.trRenderizar = function () { desenhar(); };
  window.trComecar = function () { inicio = false; R = {}; H = []; memoria = {}; marcados = { id: null, v: [] }; desenhar(); };
  window.trRecomecar = window.trComecar;
  window.trResponder = function (id, v) { R[id] = v; guardar([id]); };
  window.trMarcar = function (v) {
    const p = passoAtual(); if (!p || !p.multi) return;
    const L = marcados.v, i = L.indexOf(v);
    if (i >= 0) L.splice(i, 1);
    else {
      if (p.exclusiva && v === p.exclusiva) L.length = 0;            // «Nenhuma» desmarca as outras
      else if (p.exclusiva && L.includes(p.exclusiva)) L.splice(L.indexOf(p.exclusiva), 1);
      L.push(v);
    }
    desenhar();
  };
  window.trConfirmarMulti = function () {
    const p = passoAtual(); if (!p || !p.multi) return;
    if (!marcados.v.length) { const e = document.getElementById('trErro'); if (e) e.textContent = 'Marque pelo menos uma opção.'; return; }
    R[p.id] = p.ops.map(o => o.v).filter(v => marcados.v.includes(v));   // pela ordem das opções
    guardar([p.id]);
  };
  window.trConfirmarCampos = function () {
    const p = passoAtual(); if (!p || !p.campos) return;
    const novo = {};
    for (const c of p.campos) {
      const x = num((document.getElementById('trC_' + c.k) || {}).value);
      if (!isFinite(x) || x < c.min || x > c.max) { document.getElementById('trErro').textContent = `Escreva um número válido em «${c.rot}».`; return; }
      novo[c.k] = x;
    }
    if (p.validar) { const e = p.validar(Object.assign({}, R, novo)); if (e) { document.getElementById('trErro').textContent = e; return; } }
    Object.assign(R, novo); guardar(p.campos.map(c => c.k));
  };
  // Recua uma pergunta. Devolve false quando já está no início (o voltar do telemóvel segue o caminho normal).
  window.trVoltar = function () {
    if (inicio) return false;
    marcados = { id: null, v: [] };
    if (!H.length) { inicio = true; desenhar(); return true; }
    H.pop().forEach(k => { memoria[k] = R[k]; delete R[k]; });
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
  const semTags = (s) => String(s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  window.trAnalisar = function (r) { return analisar(r).itens; };
  window.trPlano = function (r) { const P = planear(r); return { F: P.F.map(f => semTags(f.t + ' | ' + f.d)), D: P.D.map(semTags), extra: P.extra.map(semTags), dep: P.dep, AP: P.AP }; };
  window.trPerguntas = function (r) { return construirPassos(r).map(p => p.id); };
  window.trOpcoes = function (r, id) { const p = construirPassos(r).find(x => x.id === id); return p && p.ops ? p.ops.map(o => o.v) : null; };
  window.trEstado = function () { return { R: JSON.parse(JSON.stringify(R)), H: H.slice(), inicio, passo: (passoAtual() || {}).id || null }; };
})();
