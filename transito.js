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
 * Regras de procedimento indicadas pelo dono (v345 e v346):
 *  - uma coima por cada infração (somam-se), exceto os documentos: faltem um ou vários, é um só auto do art.º 85.º;
 *    no transporte de crianças e passageiros, um auto por cada um;
 *  - no ato é sempre depósito (art.º 173.º), nunca pagamento da coima; depois das 48 horas já não é depósito;
 *  - cada documento apreendido leva auto de apreensão + guia de substituição (são dois documentos);
 *  - coima antiga por pagar sobrepõe-se: passa-se só a guia de 15 dias seguidos; se traz uma guia de 6 meses,
 *    apreende-se e passa-se a de 15 dias; se já traz uma de 15 dias, o veículo é apreendido;
 *  - a apreensão do veículo sobrepõe-se: o DIV não leva guia de 6 meses nem de 15 dias;
 *  - documento que não traz: auto logo (art.º 85.º n.º 7), mesmo que se confirme que existe;
 *  - aviso de apresentação só em 3 casos: documento na aplicação (id.gov) que não se consegue verificar por falha
 *    da aplicação ou do sistema; seguro eletrónico que não se consegue verificar; documento a apreender que não
 *    está presente (está na aplicação ou não o traz): entrega em 5 dias e, na entrega, auto de apreensão + guia.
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
  const CRIME_NOTA = 'Procedimento do crime: auto de detenção (ver «O que preencher») e procedimentos oficiais em vigor.';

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
  #panelTransito .tr-notas { border: 2px dashed #a16207; background: #fefce8; }
  #panelTransito .tr-notas h4 { color: #713f12; }
  #panelTransito .tr-notas-aviso { font-size: .82rem; color: #713f12; margin-bottom: 6px; line-height: 1.4; }
  #panelTransito .tr-notas li small { display: block; color: #57534e; font-size: .8rem; margin-top: 2px; line-height: 1.4; }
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
  #panelTransito .tr-info-inf { margin: 6px 0 4px; font-size: .9rem; color: #0f172a; }
  #panelTransito .tr-pesq { display: block; width: 100%; box-sizing: border-box; margin: 8px 0 4px; font: inherit; font-size: 1.05rem; padding: 10px 12px; border: 1px solid #94a3b8; border-radius: 12px; }
  #panelTransito .tr-gcat { font-size: .82rem; font-weight: 800; color: #1e3a8a; margin: 14px 0 6px; }
  #panelTransito .tr-lista-inf { font-size: .84rem; color: #475569; margin: 8px 0 0; line-height: 1.5; }
  `;

  // ---------- opções das perguntas ----------
  const INFRACOES = [
    { v: 'velocidade', ic: '🏎️', t: 'Velocidade' },
    { v: 'alcool', ic: '🍺', t: 'Álcool' },
    { v: 'estupefacientes', ic: '💊', t: 'Estupefacientes (drogas)' },
    { v: 'telemovel', ic: '📱', t: 'Telemóvel ou auscultadores' },
    { v: 'sinais', ic: '🛑', t: 'Sinais, semáforos e agente (RST)' },
    { v: 'detetor', ic: '📡', t: 'Detetor de radar' },
    { v: 'cinto', ic: '🪢', t: 'Cinto e crianças' },
    { v: 'capacete', ic: '⛑️', t: 'Capacete' },
    { v: 'cintos_inst', ic: '🔩', t: 'Veículo sem os cintos instalados' },
    { v: 'seguro', ic: '🛡️', t: 'Seguro' },
    { v: 'inspecao', ic: '🔧', t: 'Inspeção' },
    { v: 'documentos', ic: '🪪', t: 'Documentos em falta' },
    { v: 'habilitacao', ic: '📜', t: 'Carta (habilitação legal para conduzir)' }
  ];
  // Sinais (RST). vi: infringido; pu: pune; g: gravidade fora de autoestrada; ae: muda em autoestrada ('mg') ou também com mais de uma via em cada sentido ('mg2')
  const SINAIS = [
    { v: 'B2', t: 'STOP (sinal B2): não parou', vi: 'Art.º 21.º do RST (sinal B2)', pu: 'Art.º 23.º a) do RST', min: 120, max: 600, g: 'mg', gt: 'Art.º 146.º n)' },
    { v: 'B1', t: 'Cedência de passagem (sinal B1): não cedeu a passagem', vi: 'Art.º 21.º do RST (sinal B1)', pu: 'Art.º 23.º a) do RST', min: 120, max: 600, g: 'grave', gt: 'Art.º 145.º n.º 1 f)', ae: 'mg' },
    { v: 'B5', t: 'Estreitamento (sinal B5): não cedeu a passagem a quem vinha em sentido contrário', vi: 'Art.º 21.º do RST (sinal B5)', pu: 'Art.º 23.º b) do RST', min: 60, max: 300, g: 'grave', gt: 'Art.º 145.º n.º 1 f)', ae: 'mg' },
    { v: 'C1', t: 'Sentido proibido (sinal C1)', vi: 'Art.º 24.º do RST (sinal C1)', pu: 'Art.º 26.º n.º 1 do RST', min: 60, max: 300, g: 'grave', gt: 'Art.º 145.º n.º 1 a)', ae: 'mg2',
      nota: 'Trânsito em sentido oposto ao estabelecido (art.º 145.º n.º 1 a): grave.' + DONO + ' Com painel adicional «exceto…» é leve.' },
    { v: 'C2', t: 'Trânsito proibido nos dois sentidos (sinal C2)', vi: 'Art.º 24.º do RST (sinal C2)', pu: 'Art.º 26.º n.º 1 do RST', min: 60, max: 300, g: 'leve' },
    { v: 'C11a', t: 'Proibido virar à direita (sinal C11a)', vi: 'Art.º 24.º do RST (sinal C11a)', pu: 'Art.º 26.º n.º 1 do RST', min: 60, max: 300, g: 'grave', gt: 'Art.º 145.º n.º 1 f)', ae: 'mg',
      nota: 'Desrespeito dos sinais relativos à mudança de direção (art.º 145.º n.º 1 f).' + DONO },
    { v: 'C11b', t: 'Proibido virar à esquerda (sinal C11b)', vi: 'Art.º 24.º do RST (sinal C11b)', pu: 'Art.º 26.º n.º 1 do RST', min: 60, max: 300, g: 'grave', gt: 'Art.º 145.º n.º 1 f)', ae: 'mg', cod: '2.89.024.01.38',
      nota: 'Desrespeito dos sinais relativos à mudança de direção (art.º 145.º n.º 1 f).' + DONO },
    { v: 'C12', t: 'Proibida a inversão do sentido de marcha (sinal C12)', vi: 'Art.º 24.º do RST (sinal C12)', pu: 'Art.º 26.º n.º 1 do RST', min: 60, max: 300, g: 'grave', gt: 'Art.º 145.º n.º 1 f)', ae: 'mg', cod: '2.89.024.01.41', nota: 'Grave.' + DONO },
    { v: 'C14', t: 'Proibição de ultrapassar (sinal C14a)', vi: 'Art.º 24.º do RST (sinal C14a)', pu: 'Art.º 26.º n.º 1 do RST', min: 60, max: 300, g: 'grave', gt: 'Art.º 145.º n.º 1 f)', ae: 'mg',
      nota: 'Não proíbe ultrapassar velocípedes, ciclomotores de duas rodas e motociclos de duas rodas sem carro lateral.' },
    { v: 'M1t', t: 'Linha contínua a separar os sentidos (M1): passou para o outro lado ou circulou em desrespeito', vi: 'Art.º 60.º n.º 1 do RST (marca M1)', pu: 'Art.º 65.º a) do RST', min: 120, max: 600, g: 'mg', gt: 'Art.º 146.º o)',
      nota: 'Também a linha mista com o mesmo significado (M3) e as duas linhas contínuas (art.º 60.º n.º 2).' },
    { v: 'M1p', t: 'Linha contínua a separar os sentidos (M1): só pisou a linha', vi: 'Art.º 60.º n.º 1 do RST (marca M1)', pu: 'Art.º 65.º a) do RST', min: 120, max: 600, g: 'leve', nota: 'Só pisar é leve.' + DONO },
    { v: 'M3p', t: 'Linha mista a separar os sentidos (M3), com a contínua do lado do condutor: só pisou a linha', vi: 'Art.º 60.º n.º 1 do RST (marca M3)', pu: 'Art.º 65.º a) do RST', min: 120, max: 600, g: 'leve', cod: '1.89.060.01.09', nota: 'Só pisar é leve.' + DONO },
    { v: 'M1v', t: 'Linha contínua entre vias do mesmo sentido (M1): pisou ou passou', vi: 'Art.º 60.º n.º 1 do RST (marca M1)', pu: 'Art.º 65.º b) do RST', min: 60, max: 300, g: 'leve' },
    { v: 'S1v', t: 'Semáforo: passou com luz vermelha', vi: 'Art.º 69.º n.º 1 a) do RST', pu: 'Art.º 76.º a) i) do RST', min: 120, max: 600, g: 'mg', gt: 'Art.º 146.º l)',
      nota: 'Seta vermelha (sinal S2): art.º 69.º n.º 2 a), mesma coima.' },
    { v: 'S1a', t: 'Semáforo: entrou com luz amarela, podendo parar em segurança', vi: 'Art.º 69.º n.º 1 b) do RST', pu: 'Art.º 76.º b) i) do RST', min: 60, max: 300, g: 'leve' },
    { v: 'AGp', t: 'Agente a regular o trânsito: não parou ao sinal de paragem', vi: 'Art.º 103.º a), b) ou c) do RST', pu: 'Art.º 4.º n.º 3 do Código da Estrada (por remissão do art.º 104.º do RST)', min: 500, max: 2500, g: 'mg', gt: 'Art.º 146.º l)',
      nota: 'O art.º 104.º do RST manda aplicar o n.º 2 do art.º 4.º (€120 a €600); o n.º 3 do art.º 4.º e os documentos do dono dão €500 a €2500 para o sinal de paragem, e o art.º 146.º l) dá muito grave.' + CONF },
    { v: 'AGa', t: 'Agente a regular o trânsito: desrespeitou o gesto para avançar', vi: 'Art.º 4.º n.º 1 do Código da Estrada (art.º 103.º d), e) ou f) do RST)', pu: 'Art.º 4.º n.º 2 do Código da Estrada', min: 120, max: 600, g: 'leve' },
    { v: 'AGf', t: 'Fiscalização: não parou ao sinal de paragem do agente', vi: 'Art.º 4.º n.º 1 do Código da Estrada', pu: 'Art.º 4.º n.º 3 do Código da Estrada', min: 500, max: 2500, g: 'mg', gt: 'Art.º 146.º l)' }
  ];

  // Situações da habilitação em que não há carta válida para apreender (a carta não se pede na lista de documentos)
  const HAB_SEM_CARTA = ['sem', 'inibido', 'cassada', 'aprendizagem'];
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
      !(d === 'carta' && (HAB_SEM_CARTA.includes(r.hab) || ['revogada', 'falsa', 'ilegivel'].includes(r.hab))));    // já tratadas na habilitação
  }
  // Carta estrangeira: reside em Portugal? true / false / null (falta perguntar). Carta portuguesa: true.
  function residente(r) {
    if (r.hab !== 'estrangeira') return true;
    if (/^res_/.test(r.habres || '')) return true;
    if (/^nr_/.test(r.habres || '')) return false;
    return r.estres === 'sim' ? true : r.estres === 'nao' ? false : null;
  }
  // Situação de um documento da lista: 'falta' (entra no auto), 'app_ok', 'app_falhou', 'aceite' (cópia aceite), 'conf' (a confirmar); null = falta responder
  function estadoDoc(r, d) {
    const s = r['dsit_' + d];
    if (s === 'app_ok' || s === 'app_falhou') return s;
    if (s === 'nao_traz' || s === 'app_sem') return 'falta';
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
      { v: 'outra_cat', t: 'Tem carta, mas de outra categoria', d: 'Inclui a carta B num motociclo sem as condições da equivalência.' },
      { v: 'aprendizagem', t: 'Tem só licença de aprendizagem' },
      { v: 'caducada', t: 'Tem carta caducada', d: 'A carta é apreendida (apreensão preventiva, art.º 159.º n.º 1 b).' },
      { v: 'cassada', t: 'A carta foi cassada (perdeu todos os pontos)', d: 'Art.º 148.º.' },
      { v: 'inibido', t: 'Tem carta, mas está inibido ou proibido de conduzir', d: 'A cumprir uma inibição (decisão da ANSR) ou uma proibição de conduzir (sentença do tribunal).' },
      { v: 'falsa', t: 'A carta parece falsa ou alterada', d: 'Suspeita de contrafação ou viciação (art.º 159.º n.º 1 a).' },
      { v: 'ilegivel', t: 'A carta está tão estragada que não se consegue ler', d: 'Art.º 159.º n.º 1 c).' },
      { v: 'revogada', t: 'Traz uma carta revogada', d: 'Ex.: uma carta antiga que foi substituída por outra.' },
      { v: 'sem', t: 'Não tem nenhuma carta' }
    ], ajuda: 'Confirme as equivalências da carta (RHLC, art.º 3.º n.º 4). Ex.: a carta B só dá para motociclo até 125 cm³ e 11 kW (A1) se o condutor tiver mais de 25 anos, ou se também tiver categoria AM ou licença de ciclomotor.' });
    if (R.hab === 'outra_cat') add({ id: 'habcat', grupo: GV, p: 'Que carta tem?', ops: [
      { v: 'T', t: 'Só categoria T (veículos agrícolas)' },
      { v: 'AM_A1', t: 'Só categoria AM ou A1' },
      { v: 'B_moto', t: 'Categoria B, num motociclo, sem as condições da equivalência', d: 'A carta B só dá para motociclo até 125 cm³ e 11 kW se tiver mais de 25 anos, ou se também tiver categoria AM ou licença de ciclomotor (RHLC, art.º 3.º n.º 4).' },
      { v: 'outra', t: 'Outra categoria' }] });
    if (R.hab === 'inibido') add({ id: 'habinib', grupo: GV, p: 'Quem decidiu que não pode conduzir?', ops: [
      { v: 'admin', t: 'Decisão administrativa definitiva (ANSR): inibição de conduzir' },
      { v: 'judicial', t: 'Sentença do tribunal transitada em julgado: proibição ou inibição de conduzir' }],
      ajuda: 'Confirme no registo de condutores. Se ainda não cumpriu a inibição e não está a cumpri-la, escolha antes «Sim, tem carta portuguesa válida» e marque, mais à frente, «Inibição de conduzir por cumprir».' });
    if (R.hab === 'aprendizagem') add({ id: 'habapr', grupo: GV, p: 'Com a licença de aprendizagem, estava:', ops: [
      { v: 'ensino', t: 'Em aula ou em exame de condução', d: 'Com o instrutor ou o examinador.' },
      { v: 'aprovado', t: 'Já passou na prova prática, há 90 dias ou menos', d: 'A licença substitui a carta até 90 dias depois da aprovação (RHLC, art.º 9.º n.º 4).' },
      { v: 'sozinho', t: 'Sozinho, fora de aula ou exame (ainda não passou na prova prática)' },
      { v: 'mais90', t: 'Passou na prova prática há mais de 90 dias' }] });
    if (R.hab === 'estrangeira') {
      add({ id: 'habest', grupo: GV, p: 'Onde foi emitida a carta estrangeira?', ops: [
        { v: 'ue', t: 'União Europeia ou Espaço Económico Europeu' },
        { v: 'ocde', t: 'País da OCDE ou da CPLP', d: 'Inclui o Brasil.' },
        { v: 'outro', t: 'Outro país (Convenção de Genebra ou de Viena, reciprocidade, ou licença internacional com a carta do país)' }] });
      if (R.habest === 'ocde') add({ id: 'habocde', grupo: GV, p: 'A carta cumpre as três condições do art.º 125.º n.º 1 c)?', ops: [
        { v: 'sim', t: 'Sim, cumpre as três' }, { v: 'nao', t: 'Não cumpre alguma' }],
        ajuda: '1) O país assinou a Convenção de Genebra ou de Viena, ou tem acordo com Portugal; 2) não passaram mais de 15 anos desde a emissão ou a última renovação; 3) o titular tem menos de 60 anos.<br>Brasil: o acordo do Decreto n.º 4/2026 ainda não tem aviso de entrada em vigor (a confirmar). Usam-se as regras gerais.' });
      add({ id: 'habest5', grupo: GV, p: 'A carta estrangeira está nalguma destas situações?', ops: [
        { v: 'ok', t: 'Nenhuma: é válida e tem a idade mínima' },
        { v: 'idade', t: 'Não tem a idade mínima que a lei portuguesa exige para esta categoria' },
        { v: 'invalida', t: 'Está caducada, apreendida, suspensa ou cassada (em Portugal ou no país que a emitiu)' }],
        ajuda: 'Art.º 125.º n.º 5.' });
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
      ajuda: 'Decide quem responde por cada infração e o que se apreende se não prestar o depósito (art.º 135.º e art.º 173.º n.º 4).' });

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
      if (R.ateste === 'naopode') {
        add({ id: 'acolh', grupo: g, p: 'Já há resultado da análise ao sangue ou do exame médico?', ops: [
          { v: 'aguarda', t: 'Ainda não: aguarda o resultado' },
          { v: 'sangue', t: 'Sim: análise ao sangue, com a taxa de álcool (g/l)' },
          { v: 'med_sim', t: 'Sim: o relatório médico considera-o influenciado pelo álcool', d: 'Exame médico, quando a colheita de sangue não foi possível por razões médicas (art.º 153.º n.º 8).' },
          { v: 'med_nao', t: 'Sim: o relatório médico não o considera influenciado' }],
          ajuda: 'Se ainda não há resultado, a calculadora mostra só o que fazer agora. Quando o resultado chegar, faça de novo o cálculo.' });
        if (R.acolh === 'sangue') add({ id: 'aval', grupo: g, p: 'Resultado da análise ao sangue', campos: [{ k: 'avaln', rot: 'Taxa de álcool no sangue (g/l)', min: 0, max: 10, dec: true }] });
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

    // --- Sinais (RST) ---
    if (tem(R, 'sinais')) {
      const g = NOME_INF.sinais;
      add({ id: 'snl', grupo: g, multi: true, p: 'Que sinal desrespeitou? Marque todos.', ops: SINAIS.map(s => ({ v: s.v, t: s.t })),
        ajuda: 'No auto vai o artigo do RST (Decreto Regulamentar 22-A/98) quando a regra é do RST (indicação do dono). A gravidade vem dos art.os 145.º e 146.º do Código da Estrada. O sinal de velocidade (C13) trata-se na infração «Velocidade».' });
      const S = Array.isArray(R.snl) ? SINAIS.filter(s => R.snl.includes(s.v)) : [];
      if (S.some(s => s.v === 'C1')) add({ id: 'sc1exc', grupo: g, p: 'O sinal de sentido proibido (C1) tinha um painel adicional «exceto…»?', ops: [
        { v: 'nao', t: 'Não' }, { v: 'sim', t: 'Sim (ex.: «exceto transportes públicos», «exceto moradores»)', d: 'Quem não está na exceção: leve.' }] });
      if (S.some(s => s.ae && !(s.v === 'C1' && R.sc1exc === 'sim'))) add({ id: 'sae', grupo: g, p: 'Onde foi?', ops: [
        { v: 'ae', t: 'Em autoestrada ou via equiparada' },
        ...(S.some(s => s.ae === 'mg2') ? [{ v: 'vias2', t: 'Noutra via com mais de uma via de trânsito em cada sentido' }] : []),
        { v: 'outra', t: 'Noutra via' }], ajuda: 'Em autoestrada (e, no sentido proibido, também em vias com mais de uma via em cada sentido) passa a muito grave (art.º 146.º g) e h).' });
    }

    // --- Detetor de radar ---
    if (tem(R, 'detetor')) add({ id: 'drem', grupo: NOME_INF.detetor, p: 'É possível retirar já o aparelho do veículo?', ops: [
      { v: 'sim', t: 'Sim, retira-se e apreende-se no local' },
      { v: 'nao', t: 'Não é possível retirá-lo no local' }],
      ajuda: 'Aparelhos, dispositivos ou produtos que revelem a presença ou perturbem os instrumentos de deteção ou registo das infrações (art.º 84.º n.º 3). O GPS não é proibido (OP 7284/09).' });

    // --- Estupefacientes ---
    if (tem(R, 'estupefacientes')) {
      const g = NOME_INF.estupefacientes;
      add({ id: 'erast', grupo: g, p: 'O exame de rastreio (saliva):', ops: [
        { v: 'positivo', t: 'Deu positivo' },
        { v: 'negativo', t: 'Deu negativo' },
        { v: 'recusou', t: 'Recusou fazer os exames' }],
        ajuda: 'Faz-se quando há indícios de que conduz sob influência de substâncias psicotrópicas, ou em acidente com mortos ou feridos graves (art.º 157.º n.º 1 e n.º 2).' });
      if (R.erast === 'positivo') add({ id: 'econf', grupo: g, p: 'Já há resultado do exame de confirmação (sangue ou exame médico)?', ops: [
        { v: 'aguarda', t: 'Ainda não: aguarda o resultado' },
        { v: 'positivo', t: 'Sim: considerado sob influência de substâncias psicotrópicas' },
        { v: 'sem_seguranca', t: 'Sim: sob influência, e sem condições de conduzir com segurança', d: 'O relatório diz que as substâncias perturbam a aptidão para conduzir.' },
        { v: 'negativo', t: 'Sim: deu negativo' }],
        ajuda: 'Se ainda não há resultado, a calculadora mostra só o que fazer agora. Quando o resultado chegar, faça de novo o cálculo.' });
    }

    // --- Capacete ---
    if (tem(R, 'capacete')) {
      const g = NOME_INF.capacete;
      if (['motociclo', 'ciclomotor', 'triquadri'].includes(R.veic)) {
        add({ id: 'kexc', grupo: g, p: 'O veículo tem caixa rígida, ou estrutura de proteção rígida e cintos de segurança?', ops: [
          { v: 'nao', t: 'Não' }, { v: 'sim', t: 'Sim' }], ajuda: 'Nesses veículos não é obrigatório o capacete (art.º 82.º n.º 4).' });
        if (R.kexc === 'nao') {
          add({ id: 'kquem', grupo: g, multi: true, p: 'Quem não usava capacete (ou o usava mal ajustado ou desapertado)? Marque todos.', ops: [
            { v: 'condutor', t: 'O condutor' },
            { v: 'adulto', t: 'O passageiro adulto' },
            { v: 'menor', t: 'O passageiro menor ou inimputável' }],
            ajuda: 'Capacete de modelo oficialmente aprovado, devidamente ajustado e apertado (art.º 82.º n.º 3).' });
        }
      }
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
      { v: 'nao_traz', t: 'Não traz o certificado de seguro', d: 'Nem em papel, nem num formato eletrónico que consiga mostrar. Mesmo que se confirme que o seguro existe, é auto de €60.' },
      { v: 'eletronico_falhou', t: 'Mostra o certificado na aplicação (id.gov) ou em formato eletrónico, mas não foi possível verificar na ASF', d: 'Só por falha da aplicação ou do sistema, nunca por falta de bateria ou de Internet.' },
      { v: 'copia', t: 'Mostra uma cópia em papel do certificado' }],
      ajuda: 'Confirma-se no portal da ASF. A SEGURNET é só indicativa e não serve para autuar nem apreender (Circular 2/DO/2022).' });

    // --- Inspeção ---
    if (tem(R, 'inspecao') && !semInspecao(R.veic)) {
      const g = NOME_INF.inspecao;
      add({ id: 'isit', grupo: g, p: 'A inspeção:', ops: [
        { v: 'fora_prazo', t: 'A inspeção periódica está fora do prazo' },
        { v: 'sem_ficha', t: 'Está em dia, mas o condutor não traz a ficha de inspeção' },
        { v: 'reinsp', t: 'Reprovou na inspeção e não foi à reinspeção no prazo que lhe foi fixado', d: 'Ex.: 30 ou 15 dias para corrigir as anomalias.' },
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
          const ops = [{ v: 'nao_traz', t: 'Não traz o documento', d: 'Mesmo que se consiga confirmar que existe, é auto (€60).' + (d === 'carta' || d === 'dua' ? ' Uma guia de substituição caducada conta como não trazer o documento.' : '') }];
          if (d !== 'nif') ops.push({ v: 'foto', t: 'Traz uma fotocópia' });
          ops.push({ v: 'app_sem', t: 'Diz que o tem na aplicação (id.gov), mas não o consegue mostrar', d: 'Ex.: sem bateria ou sem Internet. Conta como não trazer o documento.' },
            { v: 'app_falhou', t: 'Mostra-o na aplicação (id.gov), mas não foi possível verificar os dados no local', d: 'Só por falha da aplicação ou do sistema.' },
            { v: 'app_ok', t: 'Mostra-o na aplicação (id.gov) e os dados foram verificados no local' });
          add({ id: 'dsit_' + d, grupo: g, p: `${DOCS[d].t}: qual é a situação?`, ops });
          if (R['dsit_' + d] === 'foto' && (d === 'dua' || d === 'ficha')) add({ id: 'dfoto_' + d, grupo: g, p: 'Que fotocópia?', ops: d === 'dua' ? [
            { v: 'livrete', t: 'Fotocópia autenticada do livrete ou do título de registo de propriedade (modelo antigo)' },
            { v: 'arac', t: 'Veículo de aluguer sem condutor: cópia autenticada pela ARAC, com holograma da INCM' },
            { v: 'dua', t: 'Fotocópia do certificado de matrícula (DUA)' },
            { v: 'simples', t: 'Fotocópia simples (não autenticada)' }] : [
            { v: 'arac', t: 'Veículo de aluguer sem condutor' }, { v: 'comum', t: 'Outro veículo' }] });
        });
      }
    }

    // --- Depósito (garantia de cumprimento, art.º 173.º): no ato é sempre depósito, nunca pagamento ---
    if (exigiveis(analisar(R), R).length) add({ id: 'paga', grupo: '💶 Depósito', p: 'O infrator presta o depósito agora?', ops: [
      { v: 'deposita', t: 'Sim, presta o depósito do valor mínimo' },
      { v: 'nao', t: 'Não presta o depósito agora' }],
      ajudaFn: r => { const A = analisar(r); const n = exigiveis(A, r).reduce((s, x) => s + (x.nAutos || 1), 0); return `Valor do depósito: <b>${eur(depositoTotal(A, r))}</b>${n > 1 ? ` (soma dos mínimos dos ${n} autos)` : ''}. No ato não se recebe pagamento da coima: é sempre depósito do valor mínimo (art.º 173.º n.º 1).` + DONO; } });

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

    // --- Onde estão a carta e o DIV a apreender (decide se há auto de apreensão e guia, ou aviso para entregar) ---
    const N = necessidades(R);
    const GP = '📥 Apreensão';
    const opsPres = (papel) => [
      { v: 'fisico', t: papel },
      { v: 'app', t: 'Está só na aplicação (id.gov)' },
      { v: 'guia6', t: 'Traz uma guia de substituição de 6 meses, válida', d: 'De outra apreensão, por falta de depósito (art.º 173.º).' },
      { v: 'guia15', t: 'Traz uma guia de substituição de 15 dias, válida', d: 'De outra apreensão, por coimas antigas (art.º 174.º). O veículo só é apreendido se as coimas forem do dono ou se o condutor for o dono.' }];
    const semDoc = (o) => `Se não ${o} traz de todo (nem em papel, nem na aplicação, nem uma guia válida), é falta de documento: volte à 1.ª pergunta e marque também «🪪 Documentos em falta». Uma guia caducada conta como não trazer.`;
    if (N.cartaMotivos.length && R.hab === 'estrangeira' && !R.habres) add({ id: 'estres', grupo: GP, p: 'O condutor (com carta estrangeira) reside em Portugal?', ops: [
      { v: 'sim', t: 'Sim, reside em Portugal', d: 'A carta é apreendida como a portuguesa.' }, { v: 'nao', t: 'Não reside em Portugal', d: 'Leva só o auto: a carta não é apreendida.' }] });
    if (N.carta && residente(R) !== null && presenca(R, 'carta') === null) add({ id: 'apfis_carta', grupo: GP, p: 'A carta de condução, que vai ser apreendida:', ops: opsPres('Está aqui, em papel (cartão)'), ajuda: semDoc('a') });
    if (N.div && presenca(R, 'dua') === null) add({ id: 'apfis_div', grupo: GP, p: 'O documento do veículo (DIV), que vai ser apreendido:', ops: opsPres('Está aqui, em papel'), ajuda: semDoc('o') });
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
        notas: ['Também responde quem lhe facultou o veículo (art.º 135.º n.º 7 e).', CRIME_NOTA] });
    } else if (r.hab === 'inibido') {
      const jud = r.habinib === 'judicial';
      if (r.habinib) add({ tipo: 'crime', tit: jud ? 'Condução durante a proibição de conduzir aplicada por sentença (crime)' : 'Condução durante a inibição de conduzir (crime de desobediência qualificada)',
        curto: jud ? 'violação de proibição de conduzir' : 'condução durante a inibição de conduzir (desobediência qualificada)',
        violado: `Art.º 138.º n.º ${jud ? 2 : 3} do Código da Estrada`, punido: jud ? 'Código Penal, art.º 353.º' : 'Código Penal, art.º 348.º n.º 2',
        penaTxt: jud ? 'Crime de violação de imposições, proibições ou interdições: prisão até 2 anos ou multa até 240 dias' : 'Crime de desobediência qualificada: prisão até 2 anos ou multa até 240 dias',
        notas: ['Confirmar a decisão e as datas da inibição ou da proibição no registo de condutores.', 'Também responde quem lhe facultou o veículo, sabendo que não podia conduzir (art.º 135.º n.º 7 e).' + CONF, CRIME_NOTA] });
    } else if (r.hab === 'cassada') {
      add({ tipo: 'co', tit: 'Condução com a carta cassada (título caducado)', curto: 'condução com carta cassada', violado: 'Art.º 130.º n.º 1 d)', punido: 'Art.º 130.º n.º 7',
        min: 120, max: 600, grav: 'leve', resp: 'condutor',
        notas: ['A carta cassada caduca (art.º 130.º n.º 1 d) e o titular fica não habilitado a conduzir (n.º 5); quem conduz com título caducado é punido pelo n.º 7.' + CONF,
          'A confirmar: há quem trate este caso como condução sem habilitação legal (crime, DL 2/98, art.º 3.º), por ser «não habilitado» (art.º 130.º n.º 5). E se se apreende a carta cassada que traga consigo.' + CONF] });
    } else if (r.hab === 'aprendizagem') {
      if (r.habapr === 'ensino' || r.habapr === 'aprovado') add({ tipo: 'nada', tit: r.habapr === 'ensino' ? 'Licença de aprendizagem: sem infração (em aula ou exame)' : 'Licença de aprendizagem: sem infração (substitui a carta até 90 dias depois da aprovação)',
        notas: [r.habapr === 'ensino' ? 'A licença autoriza a conduzir na via pública em contexto de ensino e exame (art.º 121.º n.º 2; RHLC, art.º 9.º n.º 1).' : 'RHLC, art.º 9.º n.º 4.'] });
      else if (r.habapr) {
        const motoAuto = automovelOuMoto(r.veic);
        add({ tipo: 'crime', tit: 'Condução só com licença de aprendizagem, fora das condições (crime de condução sem habilitação legal)', curto: 'condução sem habilitação legal (só com licença de aprendizagem)',
          violado: 'Art.º 121.º n.º 1 do Código da Estrada', punido: `DL 2/98, art.º 3.º n.º ${motoAuto ? 2 : 1}`,
          penaTxt: motoAuto ? 'Prisão até 2 anos ou multa até 240 dias (motociclo ou automóvel)' : 'Prisão até 1 ano ou multa até 120 dias',
          notas: [(r.habapr === 'sozinho' ? 'A licença de aprendizagem só autoriza a conduzir em contexto de ensino e exame (RHLC, art.º 9.º n.º 1).' : 'Passados 90 dias da aprovação, a licença já não substitui a carta (RHLC, art.º 9.º n.º 4).') + ' Tratar como condução sem habilitação legal: a confirmar.' + CONF,
            'Se estava em aula, o instrutor responde pelas infrações do instruendo (art.º 135.º n.º 5).', CRIME_NOTA] });
      }
    } else if (r.hab === 'falsa' || r.hab === 'ilegivel') {
      const f = r.hab === 'falsa';
      add({ tipo: 'aviso', tit: f ? 'Carta com suspeita de ser falsa ou alterada' : 'Carta ilegível (mau estado de conservação)',
        passos: [f ? 'Confirmar no registo de condutores se o condutor está habilitado e para que categorias.' : 'Confirmar no registo de condutores os dados que não se conseguem ler.'],
        notas: [f ? 'Apreensão preventiva da carta (art.º 159.º n.º 1 a). A falsificação de documento pode ser crime (Código Penal, art.º 256.º): seguir os procedimentos oficiais em vigor.' + CONF
          : 'Apreensão preventiva da carta (art.º 159.º n.º 1 c).',
          'Se não estiver habilitado, é condução sem habilitação legal: faça o cálculo com «Não tem nenhuma carta».'] });
    } else if (r.hab === 'outra_cat') {
      const [mi, ma, al] = r.habcat === 'T' ? [120, 600, 'a)'] : r.habcat === 'AM_A1' ? [700, 3500, 'b)'] : [500, 2500, 'c)'];
      add({ tipo: 'co', tit: 'Condução de veículo para o qual a carta não habilita', curto: 'carta de outra categoria', violado: 'Art.º 123.º n.º 1', punido: `Art.º 123.º n.º 3 ${al}`,
        min: mi, max: ma, grav: 'mg', gravTxt: 'Art.º 146.º p)', resp: 'condutor', pontosMais: false });
    } else if (r.hab === 'caducada') {
      add({ tipo: 'co', tit: 'Condução com título caducado', curto: 'carta caducada', violado: 'Art.º 130.º n.º 1', punido: 'Art.º 130.º n.º 7',
        min: 120, max: 600, grav: 'leve', resp: 'condutor', notas: ['Para voltar a conduzir pode ter de fazer exame especial (art.º 130.º n.º 2 e n.º 4).'] });
    } else if (r.hab === 'revogada') {
      A.docsFalta.push({ doc: 'carta', nota: 'Carta revogada: considera-se que não traz título de condução (RHLC, art.º 2.º n.º 3). É falta de documento, não é condução sem carta.' });
    } else if (r.hab === 'estrangeira' && r.habest5 === 'invalida') {
      const motoAuto = automovelOuMoto(r.veic);
      add({ tipo: 'crime', tit: 'Carta estrangeira caducada, apreendida, suspensa ou cassada (crime de condução sem habilitação legal)', curto: 'condução sem habilitação legal (carta estrangeira sem validade)',
        violado: 'Art.º 125.º n.º 5 e art.º 121.º n.º 1 do Código da Estrada', punido: `DL 2/98, art.º 3.º n.º ${motoAuto ? 2 : 1}`,
        penaTxt: motoAuto ? 'Prisão até 2 anos ou multa até 240 dias (motociclo ou automóvel)' : 'Prisão até 1 ano ou multa até 120 dias',
        notas: ['O título estrangeiro só permite conduzir se estiver válido e não apreendido, suspenso, caducado ou cassado (art.º 125.º n.º 5). A coima do n.º 8 é só para quem é «titular de licença válida»; por isso, aqui, condução sem habilitação legal: a confirmar.' + CONF, CRIME_NOTA] });
    } else if (r.hab === 'estrangeira' && r.habest5 === 'idade') {
      add({ tipo: 'co', tit: 'Carta estrangeira sem a idade mínima exigida em Portugal', curto: 'carta estrangeira sem a idade mínima', violado: 'Art.º 125.º n.º 5', punido: 'Art.º 125.º n.º 8',
        min: 300, max: 1500, grav: 'leve', resp: 'condutor', notas: ['Os títulos estrangeiros só permitem conduzir em Portugal com a idade mínima exigida pela lei portuguesa para essa categoria (art.º 125.º n.º 5).'] });
    } else if (r.hab === 'estrangeira' && (r.habres === 'nr_mais185' || r.habres === 'res_mais90')) {
      add({ tipo: 'co', tit: r.habres === 'nr_mais185' ? 'Carta estrangeira: passaram mais de 185 dias desde a entrada' : 'Carta estrangeira: residente que não trocou a carta em 90 dias',
        curto: 'carta estrangeira fora das condições', violado: `Art.º 125.º n.º ${r.habres === 'nr_mais185' ? 3 : 4}`, punido: 'Art.º 125.º n.º 8', min: 300, max: 1500, grav: 'leve', resp: 'condutor',
        notas: ['O n.º 8 aplica-se a quem é titular de licença válida. Confirme também a idade mínima e se a carta está válida, não apreendida, suspensa, caducada ou cassada (art.º 125.º n.º 5).'] });
    }

    if (tem(r, 'habilitacao') && !A.itens.length && !A.docsFalta.length && r.hab && (r.hab === 'valida' || (r.hab === 'estrangeira' && r.habest5 === 'ok' && !['nr_mais185', 'res_mais90'].includes(r.habres))))
      add({ tipo: 'nada', tit: 'Habilitação: sem infração', notas: ['O condutor está habilitado para conduzir este veículo (art.º 121.º n.º 1).'] });

    // --- infrações escolhidas ---
    if (tem(r, 'velocidade')) anVelocidade(r, add);
    if (tem(r, 'estupefacientes')) anEstupefacientes(r, add, A);
    if (tem(r, 'sinais')) anSinais(r, add);
    if (tem(r, 'detetor')) anDetetor(r, add);
    if (tem(r, 'capacete')) anCapacete(r, add);
    if (tem(r, 'cintos_inst')) anCintosInst(r, add, A);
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
      notas.push('Documento físico que não traz: auto logo, sendo ou não possível verificar que existe (art.º 85.º n.º 1 a 3 e n.º 7). Não se passa aviso.' + DONO);
      if (ds.includes('seguro')) notas.push('O seguro em falta é sempre o art.º 85.º n.º 1 c), seja qual for o veículo.');
      if (ds.includes('seguro') || ds.includes('ficha')) notas.push('Se depois se verificar que o seguro ou a inspeção não existem: novo auto pela inexistência (art.º 150.º ou DL 144/2012), comunicado ao primeiro processo.' + ORI);
      add({ tipo: 'co', tit: `Falta de documentos: ${lista}`, curto: `falta de documentos (${lista})`,
        violado: `Art.º 85.º ${juntar(ds.map(d => DOCS[d].al))}`, punido: 'Art.º 85.º n.º 7',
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
      info: [`Valor considerado: ${contas} Vale o valor apurado depois de descontar a margem de erro (art.º 170.º n.º 1 b).`],
      passos: ['No auto da velocidade, escrever o valor registado e o valor apurado depois de descontar a margem de erro (art.º 170.º n.º 1 b).'] });
  }

  function anAlcool(r, add, A) {
    const esp = condutorEspecialAlcool(r);
    const passosPos = [
      'Álcool: notificar por escrito (ou verbalmente, se não for possível) o resultado, as sanções, que pode pedir contraprova de imediato (que prevalece) e que paga as despesas da contraprova se der positivo (art.º 153.º n.º 2).',
      'Contraprova, à escolha do examinando: novo exame em aparelho aprovado, de imediato, ou análise de sangue em estabelecimento oficial de saúde, o mais rapidamente possível (art.º 153.º n.º 3 a 5).'
    ];
    const crimeNota = 'Procedimento do crime: auto de detenção (ver «O que preencher») e procedimentos oficiais em vigor.';
    const IMPED = 'Fica <b>impedido de conduzir durante 12 horas</b>, a não ser que prove antes, por exame pedido por si, que não está influenciado pelo álcool; se conduzir, comete crime de desobediência qualificada (art.º 154.º).';
    const CONTRA = 'Pode pedir <b>de imediato a contraprova</b>: novo teste em aparelho aprovado ou análise ao sangue. O resultado da contraprova prevalece e, se der positivo, paga as despesas (art.º 153.º n.º 2 a 6).';
    if (r.ateste === 'recusou') {
      A.impedimento = true;
      add({ tipo: 'crime', tit: 'Recusa dos testes de álcool: crime de desobediência', curto: 'recusa dos testes de álcool (desobediência)', violado: 'Art.º 152.º n.º 1 a) do Código da Estrada', punido: 'Art.º 152.º n.º 3 do Código da Estrada (Código Penal, art.º 348.º)',
        penaTxt: 'Crime de desobediência. Pena acessória de proibição de conduzir de 3 meses a 3 anos (Código Penal, art.º 69.º n.º 1 c)', info: [IMPED], notas: [crimeNota] });
      return;
    }
    if (r.ateste === 'naopode') A.impedimento = true, A.colheita = true;
    if (r.ateste === 'naopode' && r.acolh === 'med_sim') {
      add({ tipo: 'co', tit: 'Condução sob influência de álcool: considerado influenciado em relatório médico', curto: 'condução sob influência de álcool (relatório médico)', violado: `Art.º 81.º n.º 1 (com o n.º ${esp ? 3 : 2})`,
        punido: 'Art.º 81.º n.º 6 b)', min: 500, max: 2500, grav: 'mg', gravTxt: 'Art.º 146.º j)', resp: 'condutor', pontosMais: true,
        info: ['Não foi possível medir a taxa: vale o relatório médico, que o considera influenciado pelo álcool (art.º 81.º n.º 6 b).', IMPED],
        notas: ['Sem taxa quantificada, vale o relatório médico (art.º 81.º n.º 2 e n.º 3, e n.º 6 b).'] });
      return;
    }
    if (r.ateste === 'naopode' && r.acolh === 'med_nao') { add({ tipo: 'nada', tit: 'Álcool: sem contraordenação (o relatório médico não o considera influenciado)', notas: [] }); return; }
    if (r.ateste === 'naopode' && r.acolh !== 'sangue') {
      add({ tipo: 'aviso', tit: 'Álcool: não foi possível o teste no ar expirado',
        passos: ['Álcool: colheita de sangue para análise ou, se não for possível por razões médicas, exame médico em estabelecimento oficial de saúde (art.º 153.º n.º 8).',
          'Entregar no hospital o Anexo I e a bolsa (kit de recolha); o comprovativo de entrega fica no processo.' + ORI],
        notas: ['A classificação depende do resultado da análise. Quando chegar, faça de novo o cálculo com esse valor.'] });
      return;
    }
    let tas = r.avaln;
    if (!isFinite(tas)) return;
    const fez = r.ateste === 'fez';   // teste no ar expirado; senão, análise ao sangue
    const conv = fez && r.aunid === 'mgl';
    if (conv) tas = tas * 2.3;
    const conta = conv ? `${dec(r.avaln, 2)} mg/l × 2,3 = <b>${dec(tas, 2)} g/l</b> (art.º 81.º n.º 4).` : `TAS ${fez ? 'apurada' : 'da análise ao sangue'}: <b>${dec(tas, 2)} g/l</b>.`;
    const [l1, l2] = esp ? [0.2, 0.5] : [0.5, 0.8];
    const quem = esp ? 'Condutor com limites mais baixos (probatório, profissional ou pesado): art.º 81.º n.º 3 e n.º 7.' : 'Limites gerais (art.º 81.º n.º 2 e n.º 6).';
    if (tas < l1 - 1e-9) { add({ tipo: 'nada', tit: `Álcool: sem contraordenação (abaixo de ${dec(l1, 1)} g/l)`, notas: [conta, quem] }); return; }
    A.impedimento = true; A.notifAlcool = fez;
    if (tas >= 1.2 - 1e-9) {
      add({ tipo: 'crime', tit: 'Condução em estado de embriaguez (crime): 1,2 g/l ou mais', curto: 'condução em estado de embriaguez', violado: 'Art.º 81.º n.º 1 do Código da Estrada', punido: 'Código Penal, art.º 292.º n.º 1',
        penaTxt: 'Prisão até 1 ano ou multa até 120 dias. Pena acessória de proibição de conduzir de 3 meses a 3 anos (Código Penal, art.º 69.º n.º 1 a). Subtração de 6 pontos com a condenação (art.º 148.º n.º 2).',
        info: [`Resultado: ${conta}`].concat(fez ? [CONTRA] : [], [IMPED]), passos: fez ? passosPos : [], notas: [conta, crimeNota] });
      return;
    }
    const mg = tas >= l2 - 1e-9;
    add({ tipo: 'co', tit: `Condução sob influência de álcool: ${dec(tas, 2)} g/l`, curto: 'condução sob influência de álcool', violado: `Art.º 81.º n.º 1 (com o n.º ${esp ? 3 : 2})`,
      punido: `Art.º 81.º n.º 6 ${mg ? 'b)' : 'a)'}${esp ? ' (limites do n.º 7)' : ''}`, min: mg ? 500 : 250, max: mg ? 2500 : 1250,
      grav: mg ? 'mg' : 'grave', gravTxt: mg ? 'Art.º 146.º j)' : 'Art.º 145.º n.º 1 l)', resp: 'condutor', pontosMais: true,
      passos: fez ? passosPos.concat(['No auto do álcool, escrever o valor registado e o valor apurado depois de descontar o erro máximo admissível (art.º 170.º n.º 1 b).']) : [],
      info: [`Resultado: ${conta}`].concat(fez ? [CONTRA] : [], [IMPED]),
      notas: [conta, quem] });
  }

  // Estupefacientes / substâncias psicotrópicas (art.º 81.º, 152.º e 157.º; Código Penal, art.º 292.º n.º 2)
  function anEstupefacientes(r, add, A) {
    const IMP48 = 'Com o rastreio positivo, fica <b>impedido de conduzir durante 48 horas</b>, a não ser que antes faça novo exame de rastreio com resultado negativo (art.º 157.º n.º 3 b).';
    if (r.erast === 'negativo') { add({ tipo: 'nada', tit: 'Estupefacientes: rastreio negativo, sem infração', notas: [] }); return; }
    if (r.erast === 'recusou') {
      add({ tipo: 'crime', tit: 'Recusa dos exames de substâncias psicotrópicas: crime de desobediência', curto: 'recusa dos exames de substâncias psicotrópicas (desobediência)',
        violado: 'Art.º 152.º n.º 1 a) e art.º 157.º n.º 3 a) do Código da Estrada', punido: 'Art.º 152.º n.º 3 do Código da Estrada (Código Penal, art.º 348.º)',
        penaTxt: 'Crime de desobediência. Pena acessória de proibição de conduzir de 3 meses a 3 anos (Código Penal, art.º 69.º n.º 1 c)', notas: [CRIME_NOTA] });
      return;
    }
    if (r.erast !== 'positivo') return;
    A.psico = true;
    const passos = ['Notificar o condutor de que deve fazer os exames de confirmação, sob pena de crime de desobediência, e de que fica impedido de conduzir durante 48 horas (art.º 157.º n.º 3 a) e b).',
      'Levar o condutor, o mais depressa possível, ao estabelecimento oficial de saúde, para a colheita de sangue (exame de confirmação) ou, se não for possível, exame médico (art.º 157.º n.º 4 a 6).' + ORI];
    if (r.econf === 'negativo') { add({ tipo: 'nada', tit: 'Estupefacientes: exame de confirmação negativo, sem infração', notas: ['Termina o procedimento.'] }); return; }
    if (r.econf !== 'positivo' && r.econf !== 'sem_seguranca') {
      add({ tipo: 'aviso', tit: 'Estupefacientes: rastreio positivo, aguarda o exame de confirmação', passos, info: [IMP48],
        notas: ['A infração depende do resultado do exame de confirmação. Quando chegar, faça de novo o cálculo.'] });
      return;
    }
    if (r.econf === 'sem_seguranca') {
      add({ tipo: 'crime', tit: 'Condução sob influência de estupefacientes, sem condições de conduzir com segurança (crime)', curto: 'condução sob influência de estupefacientes ou substâncias psicotrópicas',
        violado: 'Art.º 81.º n.º 1 do Código da Estrada', punido: 'Código Penal, art.º 292.º n.º 2',
        penaTxt: 'Prisão até 1 ano ou multa até 120 dias. Pena acessória de proibição de conduzir de 3 meses a 3 anos (Código Penal, art.º 69.º n.º 1 a). Subtração de 6 pontos com a condenação (art.º 148.º n.º 2).',
        passos, info: [IMP48], notas: ['É crime quando não está em condições de conduzir com segurança por estar sob influência das substâncias (Código Penal, art.º 292.º n.º 2). Os documentos do dono tratam todo o relatório positivo como crime: a confirmar.' + CONF, CRIME_NOTA] });
      return;
    }
    add({ tipo: 'co', tit: 'Condução sob influência de substâncias psicotrópicas', curto: 'condução sob influência de substâncias psicotrópicas', violado: 'Art.º 81.º n.º 1 (com o n.º 5)',
      punido: 'Art.º 81.º n.º 6 b)', min: 500, max: 2500, grav: 'mg', gravTxt: 'Art.º 146.º m)', resp: 'condutor', pontosMais: true, passos, info: [IMP48],
      notas: ['Considerado sob influência em relatório médico ou pericial (art.º 81.º n.º 5).', 'Se o relatório disser que não estava em condições de conduzir com segurança, é crime (Código Penal, art.º 292.º n.º 2).',
        'Os documentos do dono indicam o art.º 146.º j); no texto atual a alínea das substâncias psicotrópicas é a m) (a j) é a do álcool).' + CONF] });
  }

  // Sinais, semáforos e agentes (RST e art.º 4.º do Código da Estrada)
  function anSinais(r, add) {
    const S = Array.isArray(r.snl) ? SINAIS.filter(s => r.snl.includes(s.v)) : [];
    S.forEach(s => {
      if (s.v === 'C1' && r.sc1exc === 'sim') s = Object.assign({}, s, { t: 'Sentido proibido com painel adicional «exceto…» (sinal C1)', vi: 'Art.º 24.º do RST (sinal C1 com painel adicional)', g: 'leve', gt: null, ae: null, cod: '1.89.024.01.02', nota: 'Com painel adicional de exceção, para quem não está na exceção: leve.' + DONO });
      let grav = s.g, gravTxt = s.gt;
      if (s.ae && (r.sae === 'ae' || (s.ae === 'mg2' && r.sae === 'vias2'))) { grav = 'mg'; gravTxt = s.ae === 'mg2' ? 'Art.º 146.º g)' : 'Art.º 146.º h)'; }
      add({ tipo: 'co', tit: s.t, curto: s.t, violado: s.vi, punido: s.pu, min: s.min, max: s.max, grav, gravTxt, resp: 'condutor', pontosMais: false, cod: s.cod,
        notas: s.nota ? [s.nota] : [] });
    });
  }

  // Detetor de radar (art.º 84.º n.º 3 e n.º 5)
  function anDetetor(r, add) {
    if (!r.drem) return;
    const fazer = [{ t: 'Auto de apreensão do aparelho (detetor ou perturbador)', d: r.drem === 'sim' ? 'Retirar e apreender de imediato (art.º 84.º n.º 5). Perda do objeto a favor do Estado; destino dos objetos: OP 1427/2004.' + ORI : 'Quando for retirado (art.º 84.º n.º 5).' }];
    if (r.drem === 'nao') fazer.unshift({ t: 'Auto de apreensão do documento do veículo (DIV), até à remoção e apreensão do aparelho', d: 'Art.º 84.º n.º 5; com o DIV apreendem-se os outros documentos do veículo (art.º 161.º n.º 2).' },
      { t: 'Guia de substituição do DIV: para os percursos necessários a retirar o aparelho', d: 'Art.º 161.º n.º 5 (aplicável pelo art.º 84.º n.º 5).' });
    add({ tipo: 'co', tit: 'Detetor ou perturbador de radar instalado ou em uso', curto: 'detetor de radar', violado: 'Art.º 84.º n.º 3', punido: 'Art.º 84.º n.º 5',
      min: 500, max: 2500, grav: 'leve', resp: 'condutor', fazer,
      info: ['O aparelho é apreendido e perdido a favor do Estado (art.º 84.º n.º 5).' + (r.drem === 'nao' ? ' O documento do veículo fica apreendido até o aparelho ser retirado; a guia serve só para os percursos necessários.' : '')],
      notas: ['Responde o condutor (art.º 135.º n.º 3 a); se a instalação for do dono, a confirmar.' + CONF] });
  }

  // Capacete (art.º 82.º n.º 3, n.º 4 e n.º 7)
  function anCapacete(r, add) {
    if (!['motociclo', 'ciclomotor', 'triquadri'].includes(r.veic)) { add({ tipo: 'nada', tit: 'Capacete: não é obrigatório neste veículo', notas: ['O capacete é obrigatório em ciclomotores, motociclos, triciclos e quadriciclos (art.º 82.º n.º 3). Nas trotinetas e velocípedes com motor deixou de ser obrigatório (o antigo n.º 5 foi revogado).'] }); return; }
    if (r.kexc === 'sim') { add({ tipo: 'nada', tit: 'Capacete: sem infração (exceção do art.º 82.º n.º 4)', notas: ['Veículo com caixa rígida, ou com estrutura de proteção rígida e cintos de segurança.'] }); return; }
    const Q = Array.isArray(r.kquem) ? r.kquem : [];
    const base = { tipo: 'co', violado: 'Art.º 82.º n.º 3', punido: 'Art.º 82.º n.º 7', min: 120, max: 600 };
    if (Q.includes('condutor')) add(Object.assign({}, base, { tit: 'Condutor sem capacete (ou mal ajustado ou desapertado)', curto: 'condutor sem capacete', grav: 'leve', resp: 'condutor' }));
    if (Q.includes('adulto')) add(Object.assign({}, base, { tit: 'Passageiro adulto sem capacete', curto: 'passageiro adulto sem capacete', grav: 'leve', resp: 'passageiro', nAutos: 1, cada: 'passageiro',
      notas: ['O passageiro adulto responde pela sua infração (art.º 135.º n.º 1).'] }));
    if (Q.includes('menor')) add(Object.assign({}, base, { tit: 'Passageiro menor ou inimputável sem capacete', curto: 'passageiro menor sem capacete', grav: 'grave', gravTxt: 'Art.º 145.º n.º 1 p)', resp: 'condutor', pontosMais: false,
      notas: ['Responde o condutor (art.º 135.º n.º 7 d).'] }));
  }

  // Veículo sem os cintos com que foi aprovado (art.º 114.º n.º 5 e n.º 6)
  function anCintosInst(r, add, A) {
    A.veiculo.push({ motivo: 'veículo sem os cintos de segurança com que foi aprovado, até ser aprovado em inspeção extraordinária', art: '114.º n.º 6 e art.º 162.º n.º 1 j)', fiel: true });
    add({ tipo: 'co', tit: 'Veículo sem os cintos de segurança instalados (ou que não funcionam)', curto: 'veículo sem cintos instalados', violado: 'Art.º 114.º n.º 5', punido: 'Art.º 114.º n.º 6',
      min: 250, max: 1250, grav: 'leve', resp: 'titular',
      info: ['O veículo fica apreendido até ser aprovado numa inspeção extraordinária (art.º 114.º n.º 6 e art.º 116.º n.º 2).'],
      notas: ['Um sistema que não funciona conta como falta (art.º 114.º n.º 2), salvo avaria ocasional e imprevisível devidamente justificada.',
        'Também art.º 5.º do DL 170-A/2014 (documentos do dono). Responde o titular do documento do veículo, porque respeita às condições de admissão do veículo ao trânsito (art.º 135.º n.º 3 b): a confirmar.' + CONF] });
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
    if (Q.includes('condutor')) add({ tipo: 'co', tit: 'Condutor sem cinto de segurança', curto: 'condutor sem cinto', violado: 'Art.º 82.º n.º 1', punido: 'Art.º 82.º n.º 7', min: 120, max: 600, grav: 'leve', resp: 'condutor' });
    if (Q.includes('adulto')) {
      const n = Math.max(1, Math.round(r.cadn || 1));
      add({ tipo: 'co', tit: n > 1 ? `${n} passageiros adultos sem cinto de segurança` : 'Passageiro adulto sem cinto de segurança', curto: n > 1 ? 'passageiros adultos sem cinto' : 'passageiro adulto sem cinto',
        violado: 'Art.º 82.º n.º 1', punido: 'Art.º 82.º n.º 7', min: 120, max: 600, grav: 'leve', resp: 'passageiro', nAutos: n, cada: 'passageiro',
        notas: ['Responde o próprio passageiro (art.º 135.º n.º 1): um auto por cada passageiro, em nome dele.'] });
    }
    if (Q.includes('menor')) {
      const n = Math.max(1, Math.round(r.cmenn || 1));
      add({ tipo: 'co', tit: n > 1 ? `${n} passageiros menores (ou inimputáveis) sem cinto de segurança` : 'Passageiro menor (ou inimputável) sem cinto de segurança', curto: n > 1 ? 'passageiros menores sem cinto' : 'passageiro menor sem cinto',
        violado: 'Art.º 82.º n.º 1', punido: 'Art.º 82.º n.º 7', min: 120, max: 600, grav: 'grave', gravTxt: 'Art.º 145.º n.º 1 p)', resp: 'condutor', pontosMais: false, nAutos: n, cada: 'passageiro menor',
        notas: ['Responde o condutor que permitiu (art.º 135.º n.º 7 d).'].concat(n > 1 ? ['Um auto por cada passageiro menor.' + DONO] : []) });
    }
    if (!Q.includes('crianca')) return;
    const n = Math.max(1, Math.round(r.cnumn || 1));
    const n5 = ['taxi', 'tvde', 'publico', 'doentes'].includes(r.uso);
    const base = { min: 120, max: 600, nAutos: n, cada: 'criança', resp: 'condutor', punido: 'Art.º 55.º n.º 6', curto: n > 1 ? 'transporte de crianças' : 'transporte de criança',
      notas: ['Responde o condutor (art.º 135.º n.º 7 d).', 'A coima é por cada criança (art.º 55.º n.º 6): um auto por cada criança.' + DONO] };
    const notaLeve = 'Leve: não está nas listas das graves nem das muito graves (art.º 145.º e 146.º); o Resumo LSR também a dá como leve.' + ORI;
    const comLeve = (o) => Object.assign({}, base, o, { grav: 'leve', notas: base.notas.concat([notaLeve]) });
    if (n5) {
      if (r.cprob === 'frente') add(Object.assign({}, base, { tipo: 'co', tit: 'Criança no banco da frente, em transporte público, táxi, TVDE ou de doentes', violado: 'Art.º 55.º n.º 5', grav: null,
        notas: base.notas.concat(['Gravidade a confirmar: o Resumo LSR dá-a como grave (art.º 145.º n.º 1 p); a alínea p) fala de não usar os acessórios de segurança, e aqui o problema é o lugar.' + CONF]) }));
      else add({ tipo: 'nada', tit: 'Crianças: sem infração (exceção do art.º 55.º n.º 5)', notas: ['Nestes veículos as crianças podem ser transportadas sem cumprir os n.os 1 a 4, desde que não vão nos bancos da frente.'] });
      return;
    }
    if (r.cprob === 'sem_sistema') { add(Object.assign({}, base, { tipo: 'co', tit: n > 1 ? `${n} crianças sem sistema de retenção homologado e adequado` : 'Criança sem sistema de retenção homologado e adequado', violado: 'Art.º 55.º n.º 1', grav: 'grave', gravTxt: 'Art.º 145.º n.º 1 p)', pontosMais: false,
      notas: base.notas.concat(['Exceção: criança com deficiência grave, em assento prescrito por médico da especialidade (art.º 55.º n.º 4).']) })); return; }
    if (r.cprob === 'frente') {
      if (r.cfrente === 'a' || r.cfrente === 'b') { add({ tipo: 'nada', tit: `Crianças: sem infração no lugar da frente (exceção do art.º 55.º n.º 2 ${r.cfrente})`, notas: ['Continua obrigatório o sistema de retenção homologado e adequado (art.º 55.º n.º 1).'] }); return; }
      if (r.cfrente === 'nenhuma') add(comLeve({ tipo: 'co', tit: n > 1 ? `${n} crianças no banco da frente, sem exceção aplicável` : 'Criança no banco da frente, sem exceção aplicável', violado: 'Art.º 55.º n.º 2' }));
      return;
    }
    if (r.cprob === 'menos3_semcintos') add(comLeve({ tipo: 'co', tit: n > 1 ? `${n} crianças com menos de 3 anos em automóvel sem cintos` : 'Criança com menos de 3 anos em automóvel sem cintos', violado: 'Art.º 55.º n.º 3' }));
  }

  function anSeguro(r, add, A) {
    if (r.sseg === 'nao_existe') {
      const am = automovelOuMoto(r.veic);
      add({ tipo: 'co', tit: 'Circulação sem seguro de responsabilidade civil', curto: 'circulação sem seguro', violado: 'Art.º 150.º n.º 1', punido: 'Art.º 150.º n.º 2',
        min: am ? 500 : 250, max: am ? 2500 : 1250, grav: 'grave', gravTxt: 'Art.º 145.º n.º 2 a)', resp: 'titular',
        sancao: 'Inibição de conduzir de 1 mês a 1 ano, ou apreensão do veículo pelo mesmo tempo se o responsável não tiver carta ou for uma empresa (art.º 145.º n.º 2 a) e art.º 147.º n.º 2 e n.º 3)',
        pontos: 'Pontos: a confirmar (o responsável é o titular do documento do veículo)',
        notas: ['Também é sem seguro se o seguro que existe é do dono anterior, depois do dia da venda (o contrato não passa para o novo dono: DL 291/2007, art.º 21.º n.º 1).' + ORI,
          'Se o condutor tiver de estar coberto por seguro de garagista e o veículo não for dele, não há apreensão do veículo.' + ORI,
          'Se houve acidente, a apreensão do veículo mantém-se até estarem pagas as indemnizações ou prestada caução no valor mínimo do seguro obrigatório (art.º 162.º n.º 6), salvo se pagas pelo Fundo de Garantia Automóvel (n.º 7).'] });
      A.veiculo.push({ motivo: 'circulação sem seguro', art: '162.º n.º 1 f)', fiel: true });
      return;
    }
    if (r.sseg === 'nao_traz') A.docsFalta.push({ doc: 'seguro' });
    else if (r.sseg === 'eletronico_falhou') {
      A.aviso.push({ doc: 'seguro', motivo: 'comprovar que o seguro é válido (art.º 85.º n.º 5; DL 291/2007, art.º 29.º n.º 12)', tipo: 'verif' });
      add({ tipo: 'aviso', tit: 'Seguro: não foi possível verificar no local', notas: ['Não há auto agora: passa-se aviso de apresentação de 5 dias para comprovar que o seguro é válido.' + DONO,
        'Se não comprovar em 5 dias: auto de €60 a €300 (art.º 85.º n.º 8). Se depois se verificar que não há seguro: auto pelo art.º 150.º.' + ORI] });
    } else if (r.sseg === 'copia') add({ tipo: 'nada', tit: 'Seguro: cópia do certificado', notas: ['A cópia pode ser aceite. Uma cópia em folha branca não permite confirmar que é original: confirmar no portal da ASF.' + ORI] });
  }

  function anInspecao(r, add, A) {
    if (semInspecao(r.veic)) {
      add({ tipo: 'nada', tit: 'Inspeção: este veículo não tem inspeção periódica', notas: ['Motociclos, triciclos e quadriciclos deixaram de ter inspeção periódica (Lei 25/2025, que revogou os pontos 10 a 12 do anexo I do DL 144/2012). Ciclomotores e tratores não estão no anexo I.',
        'A confirmar: se continuam sujeitos a inspeção extraordinária quando o documento ou o veículo é apreendido.' + CONF] });
      return;
    }
    if (r.isit === 'fora_prazo') {
      add({ tipo: 'co', tit: 'Circulação sem inspeção periódica', curto: 'falta de inspeção periódica', violado: 'Art.º 116.º n.º 1 d)', punido: 'Art.º 116.º n.º 3',
        min: 250, max: 1250, grav: 'leve', resp: 'titular', tabelaIPO: true,
        notas: ['No DL 144/2012 a mesma falta está no art.º 7.º (periodicidade) e é punida pelo art.º 14.º n.º 2 a), com a mesma coima. No auto usa-se o Código da Estrada.' + DONO, 'A inspeção pode fazer-se nos 3 meses antes da data-limite (art.º 7.º n.º 3).',
          'Um veículo estacionado na via pública também tem de ter a inspeção em dia (Ofício ANSR 45699/2013).' + ORI] });
    } else if (r.isit === 'sem_ficha') {
      A.docsFalta.push({ doc: 'ficha' });
    } else if (r.isit === 'reinsp') {
      add({ tipo: 'co', tit: 'Circulação sem reinspeção no prazo fixado', curto: 'falta de reinspeção', violado: 'Art.º 116.º n.º 1 d)', punido: 'Art.º 116.º n.º 3',
        min: 250, max: 1250, grav: 'leve', resp: 'titular',
        notas: ['No auto escrever: «… sem ter sido submetido a inspeção para confirmar a correção de anomalias verificadas em anterior inspeção, em que reprovou, no prazo que lhe foi fixado».' + ORI] });
      A.veiculo.push({ motivo: 'não foi à reinspeção no prazo fixado, depois de reprovar', art: '162.º n.º 1 h)', fiel: true });
    } else if (r.isit === 'extra') {
      add({ tipo: 'co', tit: 'Falta à inspeção extraordinária determinada', curto: 'falta à inspeção extraordinária', violado: 'Art.º 116.º n.º 2', punido: 'Art.º 116.º n.º 3',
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
      else if (e === 'app_falhou') A.aviso.push({ doc: d, motivo: 'verificar os dados da aplicação (art.º 85.º n.º 5)', tipo: 'verif' });
      else if (e === 'aceite') ok.push(d === 'dua' && r.dfoto_dua === 'livrete'
        ? `${nome}: a fotocópia autenticada do livrete é aceite (Acórdão do STJ n.º 4/96), e a do título de registo de propriedade também (Circular OP 2282/2006). Pode exigir-se que o original seja mostrado em 8 dias.` + ORI
        : d === 'seguro' ? `${nome}: a cópia pode ser aceite. Uma cópia em folha branca não permite confirmar que é original: confirmar no portal da ASF.` + ORI
          : `${nome}: a cópia é aceite (aluguer sem condutor).` + ORI);
      else if (e === 'conf') add({ tipo: 'aviso', tit: 'Fotocópia da ficha de inspeção: a confirmar', notas: ['Os dois ecrãs de orientação não batem certo: um diz que a ficha pode ser cópia, outro diz que não. Confirmar antes de autuar.' + CONF] });
      else if (e === 'falta') {
        const s = r['dsit_' + d];
        A.docsFalta.push({ doc: d, nota: s === 'foto' ? `${nome}: a fotocópia não substitui este documento. Não podem ser fotocópia: título de condução, documento de identificação e certificado de matrícula (DUA).` + ORI
          : s === 'app_sem' ? `${nome}: diz que o tem na aplicação, mas não o mostra (ex.: sem bateria ou sem Internet). Conta como não trazer: auto logo, sem aviso.` + DONO : '' });
      }
    });
    if (ok.length) add({ tipo: 'nada', tit: 'Documentos sem infração', notas: ok });
  }

  // ---------- depósito, sanções antigas e apreensões ----------
  const coimasDe = (A) => A.itens.filter(x => x.tipo === 'co');
  // Coimas exigíveis agora ao condutor: as dele e, se for o dono, as do dono. Passageiros e dono ausente: não (Instrução Técnica ANSR 2/2008, ponto 4; Ofício DGV 8811/2005)
  const exigiveis = (A, r) => coimasDe(A).filter(x => x.resp === 'condutor' || (x.resp === 'titular' && r.dono === 'sim'));
  // No ato é sempre depósito (art.º 173.º n.º 1): soma dos mínimos de todos os autos
  const depositoTotal = (A, r) => exigiveis(A, r).reduce((s, x) => s + x.min * (x.nAutos || 1), 0);
  const porPagar = (L) => L.includes('173') || L.includes('174');

  // O que se apreende, e porquê
  function necessidades(r) {
    const A = analisar(r);
    const cs = exigiveis(A, r);
    const dono = r.dono === 'sim';
    const N = { cartaMotivos: [], divMotivos: [], veiculo: A.veiculo.slice(), s173: null, s174: null, inib: false };
    if (r.hab === 'caducada') N.cartaMotivos.push('159');
    if (r.hab === 'falsa' || r.hab === 'ilegivel') N.cartaMotivos.push('159g');   // apreensão preventiva com guia de condução (art.º 159.º n.º 2)   // apreensão preventiva do título caducado (art.º 159.º n.º 1 b)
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
    // Já traz uma guia de 15 dias (coimas antigas) e volta a não pagar: o veículo é apreendido (indicação do dono)
    // Só se as coimas antigas forem do dono (guia do DIV) ou se o condutor for o dono (indicação do dono, 12-12-2026)
    const g15 = (porPagar(N.cartaMotivos) && r.hab !== 'sem' && r.dono === 'sim' && (presenca(r, 'carta') || r.apfis_carta) === 'guia15')
      || (porPagar(N.divMotivos) && (presenca(r, 'dua') || r.apfis_div) === 'guia15');
    if (g15) N.veiculo.push({ motivo: 'já trazia uma guia de substituição de 15 dias, de coimas antigas por pagar', art: '174.º n.º 5 e art.º 162.º n.º 1 l)', fiel: false, dono: true });
    if (N.veiculo.length) N.divMotivos.push('161');   // com o veículo apreendido, apreende-se o DIV (art.º 161.º n.º 1 e)
    N.semCarta = N.cartaMotivos.length > 0 && (HAB_SEM_CARTA.includes(r.hab) || (r.hab === 'estrangeira' && r.habest5 === 'invalida'));
    N.estrNR = N.cartaMotivos.length > 0 && residente(r) === false;   // carta estrangeira de quem não reside: não se apreende (indicação do dono)
    N.carta = N.cartaMotivos.length > 0 && !N.semCarta && !N.estrNR;
    N.div = N.divMotivos.length > 0;
    N.titularAusente = coimasDe(A).some(x => x.resp === 'titular') && !dono;
    return N;
  }
  // Onde está o documento a apreender: 'fisico' | 'app' | 'guia6' | 'guia15' | 'ausente' (null = é preciso perguntar)
  function presenca(r, d) {
    if (tem(r, 'documentos') && Array.isArray(r.docs) && r.docs.includes(d) && docsPossiveis(r).includes(d)) {
      const s = r['dsit_' + d];
      if (s === 'app_ok' || s === 'app_falhou') return 'app';
      if (s === 'nao_traz' || s === 'foto' || s === 'app_sem') return 'ausente';
    }
    if (d === 'carta' && r.hab === 'revogada') return 'ausente';
    if (d === 'carta' && (r.hab === 'falsa' || r.hab === 'ilegivel')) return 'fisico';   // a carta suspeita ou ilegível está ali   // traz só a carta revogada: a válida não está presente
    return null;
  }

  // Apreensão de um documento (carta ou DIV) por falta de depósito, coimas antigas, inibição ou caducidade.
  // Acrescenta ao plano: auto de apreensão + guia, ou aviso para entregar e, na entrega, auto + guia.
  function apreenderDoc(o, P) {
    const { F, extra, AP, aviso, depois } = P;
    const { doc, nome, m, motivo, pres } = o;          // doc: 'carta' | 'div'
    const guia = (m.includes('159') || m.includes('inib')) ? null : m.includes('159g') ? 'cond' : m.includes('174') ? '15d' : '6m';
    const dDoc = doc === 'carta' ? 'da carta' : 'do DIV';
    const sobre174 = m.includes('173') && m.includes('174') ? ' A coima antiga sobrepõe-se: não se passa a guia de 6 meses.' + DONO : '';
    const guiaF = (novo) => guia === 'cond'
      ? { t: 'Guia de condução (em vez da carta): válida pelo tempo julgado necessário', d: 'Art.º 159.º n.º 2, renovável quando houver motivo justificado. Os documentos do dono indicam 30 dias.' + CONF + (m.includes('173') || m.includes('174') ? ' Com a carta apreendida também por falta de depósito ou coimas antigas: que guia se passa, a confirmar.' + CONF : '') }
      : guia === '15d'
      ? { t: `Guia de substituição ${dDoc}: 15 dias seguidos`, d: 'Art.º 174.º n.º 3. Não é renovável.' + (novo ? ' Apreende-se a guia de 6 meses que trazia e passa-se a de 15 dias.' + DONO : sobre174) }
      : novo ? { t: `Nova guia de substituição ${dDoc}: 6 meses, com referência a todos os autos`, d: 'Art.º 173.º n.º 6 (Instrução Técnica ANSR 2/2008 e OP 13520/2007).' + ORI }
        : { t: `Guia de substituição ${dDoc}: 6 meses`, d: 'A contar da data da infração; renovável até ao fim do processo; só válida em Portugal (art.º 173.º n.º 6).' + (doc === 'carta' ? ' Atenção ao prazo de validade da própria carta.' : '') + ORI };
    const semGuia = m.includes('159') ? 'Não se passa guia de substituição da carta: a carta caducada não habilita a conduzir (art.º 130.º n.º 5), e a guia do art.º 159.º n.º 2 é só para as alíneas a) e c).' + ORI
      : 'Não se passa guia de substituição da carta: fica apreendida para cumprir a inibição (art.º 174.º n.º 6).';
    if (pres === 'fisico') {
      F.push({ t: `Auto de ${m.includes('159') || m.includes('159g') ? 'apreensão preventiva' : 'apreensão'} ${nome}`, d: motivo + '.' });
      if (guia) F.push(guiaF(false)); else extra.push(semGuia);
      AP.push({ doc, guia, pres });
    } else if (pres === 'guia6') {
      F.push({ t: `Auto de apreensão da guia de substituição de 6 meses que o condutor traz (${doc === 'carta' ? 'carta' : 'DIV'})`, d: `${motivo}. O documento já estava apreendido noutro processo (art.º 173.º).` + ORI + ' A guia apreendida é sempre enviada para o local onde estão os documentos apreendidos e fica junto deles.' + DONO });
      if (guia) F.push(guiaF(true)); else extra.push('Apreende-se a guia de 6 meses que trazia e não se passa outra: ' + (m.includes('159') ? 'a carta está caducada' : 'tem uma inibição por cumprir') + ', não pode conduzir.' + DONO);
      AP.push({ doc, guia, pres });
    } else if (pres === 'guia15' && o.semVeiculo) {
      // guia de 15 dias da carta, coimas só do condutor, que não é o dono: o carro fica; apreende-se a guia e passa-se outra
      F.push({ t: 'Auto de apreensão da guia de substituição de 15 dias que o condutor traz (carta)', d: `${motivo}. As coimas antigas são só do condutor e o veículo é de outra pessoa: o veículo não é apreendido.` + DONO + ' A guia apreendida é sempre enviada para o local onde estão os documentos apreendidos e fica junto deles.' + DONO });
      if (guia) F.push(guiaF(false)); else extra.push('Apreende-se a guia de 15 dias que trazia e não se passa outra: não pode conduzir.' + DONO);
      AP.push({ doc, guia, pres });
    } else if (pres === 'guia15') {
      F.push({ t: `Auto de apreensão da guia de substituição de 15 dias que o condutor traz (${doc === 'carta' ? 'carta' : 'DIV'})`, d: `${motivo}. Já trazia uma guia de 15 dias, de coimas antigas por pagar: o veículo é apreendido.` + DONO + ' A guia apreendida é sempre enviada para o local onde estão os documentos apreendidos e fica junto deles.' + DONO });
      extra.push(`Guia de 15 dias ${dDoc}: se se passa nova guia, e qual, fica a confirmar.` + CONF);
      AP.push({ doc, guia: null, pres });
    } else if (pres === 'app' || pres === 'ausente') {
      const cond = porPagar(m) ? (m.includes('173') ? 'prestar o depósito ou pagar' : 'pagar as coimas antigas') : '';
      aviso.push({ doc: doc === 'carta' ? 'carta de condução' : 'documento do veículo (DIV) e título de registo', motivo: 'entregar o documento físico, para ser apreendido' + (cond ? `, a não ser que entretanto vá ${cond}` : ''), tipo: 'apre', app: pres === 'app', garantia: porPagar(m) });
      // No local não se apreende nem se passa guia: só o aviso (indicação do dono). O resto fica numa nota, para quando entregar.
      depois.push({ t: `Se vier entregar ${doc === 'carta' ? 'a carta' : 'o DIV'}${cond ? ` sem ${m.includes('173') ? 'ter prestado o depósito nem pago' : 'ter pago as coimas antigas'}` : ''}: nessa altura, auto de ${m.includes('159') ? 'apreensão preventiva' : 'apreensão'}${guia ? ` e guia de substituição de ${guia === '15d' ? '15 dias seguidos' : '6 meses'}` : ''}`,
        d: `${motivo}. ${pres === 'app' ? 'No local está só na aplicação (id.gov): não se apreende o telemóvel nem se passa guia; fica o aviso para entregar o documento físico (art.º 85.º n.º 6 b).' : (doc === 'carta' ? 'No local não a traz: fica o aviso para a entregar.' : 'No local não o traz: fica o aviso para o entregar.') + DONO}`
          + (cond ? ` Se entretanto ${m.includes('173') ? 'prestar o depósito ou pagar' : 'pagar as coimas antigas'}, não se apreende (art.º 173.º n.º 5).` : '') + (guia ? '' : ' ' + semGuia) });
      AP.push({ doc, guia, pres, depois: true });
    }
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
    const AP = [];           // documentos apreendidos: { doc: 'carta'|'div', guia: '6m'|'15d'|'destino'|null, pres, depois }
    const aviso = A.aviso.map(a => ({ doc: DOCS[a.doc].curto, motivo: a.motivo, tipo: a.tipo || 'verif' }));
    const depois = [];       // o que se faz só se vier entregar o documento (nota no fim)
    const P = { F, extra, AP, aviso, depois };

    // 1) Autos de notícia
    cos.forEach(x => {
      const n = x.nAutos || 1;
      F.push({ t: `Auto de notícia por contraordenação${n > 1 ? ` (× ${n}, um por cada ${x.cada || 'passageiro'})` : ''}`,
        d: `${maiuscula(x.curto || x.tit)} — infringido: ${doCE(x.violado)}; pune: ${doCE(x.punido)}; coima de ${eur(x.min)} a ${eur(x.max)}${n > 1 ? ' cada' : ''}${x.cod ? `; código ${x.cod}` : ''}.` });
    });
    crimes.forEach(x => F.push({ t: 'Auto de notícia por crime', d: `${maiuscula(x.curto || x.tit)} — infringido: ${x.violado}; pune: ${x.punido}. A pena dos crimes não está no Código da Estrada.` }));
    if (crimes.length) F.push({ t: 'Auto de detenção (flagrante delito)', d: 'Constituir arguido e ler os direitos e deveres processuais (Código de Processo Penal, art.º 58.º e art.º 61.º). Fora do horário do tribunal: termo de identidade e residência (TIR), libertação e notificação para comparecer no dia designado.' + ORI + ' Seguir os procedimentos oficiais em vigor.' });
    if (A.notifAlcool) F.push({ t: 'Notificação do resultado do teste de álcool', d: 'Resultado, sanções, direito à contraprova e despesas (art.º 153.º n.º 2).' });
    if (A.colheita) F.push({ t: 'Pedido de colheita de sangue ou de exame médico', d: 'Anexo I e bolsa (kit de recolha), entregues no estabelecimento oficial de saúde (art.º 153.º n.º 8). Se for exame médico: Anexo III.' + ORI });
    if (A.psico) F.push({ t: 'Notificação dos exames de substâncias psicotrópicas e do impedimento de conduzir por 48 horas', d: 'Art.º 157.º n.º 3 a) e b). Para o hospital: Anexo IV (confirmação) e bolsa (kit de recolha); se for exame médico, Anexo VII (Portaria 902-B/2007, n.º 15).' + ORI });
    A.itens.forEach(x => (x.fazer || []).forEach(f => F.push(f)));
    if (A.impedimento) F.push({ t: 'Notificação do impedimento de conduzir por 12 horas', d: 'Sob pena de crime de desobediência qualificada (art.º 154.º n.º 1 a 3).' });

    // 2) Veículo
    const pDiv = presenca(r, 'dua') || r.apfis_div || null;
    const pCarta = presenca(r, 'carta') || r.apfis_carta || null;
    if (N.veiculo.length) {
      const fiel = N.veiculo.some(v => v.fiel);
      F.push({ t: 'Auto de apreensão do veículo', d: `${maiuscula(juntar(N.veiculo.map(v => `${v.motivo} (art.º ${v.art})`)))}.${N.veiculo.some(v => v.dono) ? DONO : ''} Notificar o titular do documento do veículo, mesmo que não seja o condutor: se não regularizar a situação em 90 dias, por negligência, perde o veículo a favor do Estado (art.º 162.º n.º 2 e n.º 3).`
        + (fiel ? ' O titular pode ser nomeado fiel depositário (art.º 162.º n.º 5).' : '') });
    }

    // 3) Carta de condução
    if (N.carta) {
      const m = N.cartaMotivos;
      const porque = [];
      if (m.includes('159')) porque.push('a carta está caducada: apreensão preventiva (art.º 159.º n.º 1 b)');
      if (m.includes('159g')) porque.push(r.hab === 'falsa' ? 'suspeita de contrafação ou viciação: apreensão preventiva (art.º 159.º n.º 1 a)' : 'a carta está ilegível: apreensão preventiva (art.º 159.º n.º 1 c)');
      if (m.includes('inib')) porque.push('para cumprir a inibição de conduzir (art.º 174.º n.º 6)');
      if (m.includes('174')) porque.push(`coimas antigas por pagar (art.º 174.º n.º 2 ${N.s174})`);
      if (m.includes('173')) porque.push(`não prestou o depósito (art.º 173.º n.º 4 ${N.s173})`);
      apreenderDoc({ doc: 'carta', nome: 'da carta de condução', m, motivo: maiuscula(juntar(porque)), pres: pCarta, semVeiculo: r.dono !== 'sim' }, P);
      if (r.hab === 'estrangeira') extra.push('Carta estrangeira de quem reside em Portugal: apreende-se como a portuguesa (a guia só é válida em Portugal).' + DONO);
    }
    if (N.estrNR) extra.push('Carta estrangeira de quem não reside em Portugal: leva só o auto, a carta não é apreendida.' + DONO);
    if (r.hab === 'revogada') extra.push('Carta revogada que traz: provavelmente é apreendida; a confirmar.' + CONF);
    if (N.semCarta) extra.push(r.hab === 'sem' ? 'O condutor não tem carta (é crime): não há título de condução para apreender.'
      : r.hab === 'inibido' ? 'Está a cumprir a inibição ou a proibição: a carta já devia estar entregue; não há título de condução válido para apreender.' + CONF
      : r.hab === 'cassada' ? 'Carta cassada: não há título de condução válido para apreender pela falta de depósito; se a traz, se se apreende, a confirmar.' + CONF
      : r.hab === 'aprendizagem' ? 'Só tem licença de aprendizagem: não há carta para apreender; se se apreende a licença, a confirmar.' + CONF
      : 'A carta estrangeira não é válida: não há título de condução válido para apreender.' + CONF);

    // 4) Documento do veículo (DIV)
    if (N.div) {
      const m = N.divMotivos;
      const nome = 'do documento do veículo (DIV) e do título de registo';
      if (m.includes('161')) {
        // O veículo é apreendido: a apreensão mais grave sobrepõe-se (indicação do dono)
        const porque = 'O veículo foi apreendido (art.º 161.º n.º 1 e); com o DIV apreendem-se todos os documentos do veículo (n.º 2)';
        const sobre = porPagar(m) ? ' Não se passa guia de substituição de 6 meses nem de 15 dias: a apreensão do veículo é a mais grave e sobrepõe-se.' + DONO : '';
        if (pDiv === 'app') {
          aviso.push({ doc: 'documento do veículo (DIV) e título de registo', motivo: 'entregar o documento físico, para ser apreendido com o veículo', tipo: 'apre', app: true });
          depois.push({ t: 'Se vier entregar o DIV: nessa altura, auto de apreensão do DIV e do título de registo', d: porque + '. No local está só na aplicação (id.gov): não se apreende; fica o aviso para entregar o documento físico (art.º 85.º n.º 6 b).' + sobre });
          AP.push({ doc: 'div', guia: null, pres: pDiv, depois: true });
        } else if (pDiv === 'ausente') {
          extra.push('O condutor não traz o documento do veículo: escrever no auto de apreensão do veículo que o DIV não foi apreendido por não estar presente.' + ORI);
        } else if (pDiv) {
          F.push({ t: pDiv === 'fisico' ? 'Auto de apreensão ' + nome : `Auto de apreensão da guia de substituição de ${pDiv === 'guia15' ? '15 dias' : '6 meses'} que o condutor traz (DIV)`,
            d: porque + '.' + (pDiv === 'fisico' ? ' O DUA junta os dois.' : ' O DIV já estava apreendido noutro processo.' + ORI + ' A guia apreendida é sempre enviada para o local onde estão os documentos apreendidos e fica junto deles.' + DONO) + sobre });
          F.push({ t: 'Guia de substituição do DIV: só para o percurso até ao local de destino do veículo', d: 'Art.º 161.º n.º 4 (OP 4651/2002 e OP 9965/2005).' + ORI });
          AP.push({ doc: 'div', guia: 'destino', pres: pDiv });
        }
      } else {
        const porque = [];
        if (m.includes('174')) porque.push(`coimas antigas por pagar (art.º 174.º n.º 2 ${N.s174})`);
        if (m.includes('173')) porque.push(`não prestou o depósito (art.º 173.º n.º 4 ${N.s173})`);
        apreenderDoc({ doc: 'div', nome, m, motivo: maiuscula(juntar(porque)) + (pDiv === 'fisico' ? '. O DUA junta os dois' : ''), pres: pDiv }, P);
      }
    }

    // 5) Aviso de apresentação (um só, com todos os documentos)
    if (aviso.length) {
      // Um só aviso para todos os documentos (indicação do dono): cada documento aparece uma vez; os motivos vêm agrupados
      const chave = (d) => /^documento do veículo/.test(d) ? 'div' : d;
      const docsA = [], porMotivo = [];
      aviso.forEach(a => {
        const j = docsA.find(x => x.k === chave(a.doc));
        if (!j) docsA.push({ k: chave(a.doc), nome: a.doc }); else if (a.doc.length > j.nome.length) j.nome = a.doc;
        const m = porMotivo.find(x => x.motivo === a.motivo);
        if (!m) porMotivo.push({ motivo: a.motivo, ks: [chave(a.doc)] }); else if (!m.ks.includes(chave(a.doc))) m.ks.push(chave(a.doc));
      });
      const nomeK = (k) => docsA.find(x => x.k === k).nome;
      const verif = aviso.some(a => a.tipo === 'verif'), apre = aviso.filter(a => a.tipo === 'apre');
      F.push({ t: 'Aviso de apresentação de documentos: 5 dias (um só aviso)', d: (docsA.length > 1 ? `Um só aviso, com todos os documentos: ${juntar(docsA.map(x => x.nome))}. ` : `Documento: ${docsA[0].nome}. `)
        + porMotivo.map(m => docsA.length > 1 && porMotivo.length > 1 ? `Para ${m.motivo}: ${juntar(m.ks.map(nomeK))}.` : `Para ${m.motivo}.`).join(' ')
        + (verif ? ' Para verificar: apresentar os documentos físicos à autoridade indicada no aviso, ou enviar por meios eletrónicos o documento retirado da aplicação (art.º 85.º n.º 5). Se cumprir, não há auto; se não, auto de €60 a €300 (art.º 85.º n.º 8).' : '')
        + (apre.length ? ' Para apreensão: entregar os documentos físicos à autoridade indicada no aviso.' : '')
        + (apre.some(a => a.garantia) ? ' Escrever no aviso: «Para garantia de cumprimento do auto n.º …».' : '')
        + (apre.some(a => a.app) ? ' Documento da aplicação que não seja entregue em 5 dias: auto de €60 a €300 (art.º 85.º n.º 6 b) e n.º 8).' : '')
        + (apre.some(a => !a.app) ? ' Documento que não trazia e não entrega em 5 dias: auto de falta de documento, €60 a €300 (art.º 85.º n.º 7).' + DONO : '') });
    }

    // 6) Dinheiro: no ato é sempre depósito, nunca pagamento da coima (indicação do dono; art.º 173.º n.º 1)
    const D = [];
    if (ex.length) {
      const soma = ex.length > 1 || ex.some(x => (x.nAutos || 1) > 1) ? ' (soma dos mínimos)' : '';
      if (r.paga === 'deposita') D.push(`Receber o depósito: <b>${eur(dep)}</b>${soma} (art.º 173.º n.º 1).`);
      else if (r.paga === 'nao') D.push(`Não prestou o depósito de <b>${eur(dep)}</b>${soma}.`);
    }
    const pass = cos.find(x => x.resp === 'passageiro');
    if (pass) D.push(`${(pass.nAutos || 1) > 1 ? 'Passageiros adultos: cada um pode pagar' : 'Passageiro adulto: pode pagar'} pelo mínimo (${eur(pass.min)}). Não se exige depósito nem há apreensão (Ofício DGV 8811/2005).` + ORI);
    if (N.titularAusente) D.push('Infrações do dono (que não conduz): não se exige depósito ao condutor nem se apreende (Instrução Técnica ANSR 2/2008, ponto 4).' + ORI + ' O dono pode ser notificado na pessoa do condutor (art.º 176.º n.º 10).');
    if (contem(r, 'antigas', 'coimas')) D.push(r.antpaga === 'sim' ? 'Receber o pagamento das coimas antigas (art.º 174.º n.º 1).' : 'Coimas antigas: não pagou (art.º 174.º n.º 2).');

    return { A, N, F, D, extra, AP, AV: aviso, dep, ex, pCarta, pDiv, depois };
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
      <button type="button" class="btn btn-neutral" style="width:100%;margin-top:8px;" onclick="trConsulta()">🔎 Consultar infrações e dúvidas</button>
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

  // Escreve «do Código da Estrada» a seguir ao artigo, quando o artigo é do Código (os do DL 2/98 e do Código Penal ficam como estão)
  const doCE = (s) => !s || /Código|DL |Lei |RHLC|RST/.test(s) || !/^Art\.º/.test(s) ? s : s.replace(/^(Art\.º [^(]*?)(\s*\(|$)/, '$1 do Código da Estrada$2');
  function linha(a, b) { return b ? `<tr><td>${a}</td><td>${b}</td></tr>` : ''; }
  const GRAV = { leve: 'Leve', grave: 'Grave', mg: 'Muito grave' };
  const RESP = { condutor: 'O condutor (art.º 135.º n.º 3 a)', titular: 'O titular do documento do veículo (art.º 135.º n.º 3 b)', passageiro: 'O próprio passageiro (art.º 135.º n.º 1)' };

  function cartaoInfracao(x) {
    const cls = x.tipo === 'co' ? (x.grav || 'aviso') : x.tipo;
    let h = `<div class="tr-sec tr-inf ${cls}"><h4>${x.tipo === 'crime' ? '⛔ ' : x.tipo === 'nada' ? '✅ ' : x.tipo === 'aviso' ? '⚠️ ' : '📄 '}${esc(x.tit)}</h4>`;
    if (x.tipo === 'co' || x.tipo === 'crime') {
      h += '<table class="tr-tab">' + linha('Artigo violado', esc(doCE(x.violado))) + linha('Artigo que pune', esc(doCE(x.punido)));
      if (x.tipo === 'co') {
        h += linha('Coima', `${eur(x.min)} a ${eur(x.max)}${x.nAutos > 1 ? ` cada (${x.nAutos} autos, um por cada ${x.cada || 'passageiro'})` : ''}`)
          + linha('Gravidade', x.grav ? GRAV[x.grav] + (x.gravTxt ? ` (${esc(x.gravTxt)})` : '') : 'A confirmar' + CONF)
          + linha('Sanção acessória', x.grav ? esc(x.sancao) : 'A confirmar' + CONF)
          + linha('Pontos', x.grav ? esc(x.pontos) : 'A confirmar' + CONF)
          + linha('Responsável', RESP[x.resp]);
      } else h += linha('Pena', esc(x.penaTxt));
      h += linha('Código da infração', x.cod ? esc(x.cod) + DONO : 'A confirmar' + CONF) + '</table>';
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

    // 6) Notas: o que só se faz se vier entregar o documento (fora do «O que preencher», para não confundir)
    if (P.depois.length) h += `<div class="tr-sec tr-notas"><h4>📝 Notas — não é para fazer no local</h4><div class="tr-notas-aviso">No local passa-se só o aviso de apresentação. O que está aqui é só para quando vier entregar o documento ao abrigo do aviso.</div><ul>${P.depois.map(f => `<li>${esc(f.t)}.<small>${f.d}</small></li>`).join('')}</ul></div>`;

    // 7) Respostas dadas
    h += `<div class="tr-sec tr-resp"><h4>📝 As suas respostas</h4><ul>${resumoRespostas().map(s => `<li>${s}</li>`).join('')}</ul></div>`;
    h += `<div class="tr-barra"><button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Alterar a última resposta</button><button type="button" class="btn btn-primary" onclick="trRecomecar()">🔄 Novo cálculo</button></div>
      <div class="tr-barra"><button type="button" class="btn btn-neutral" onclick="trCopiar()">📋 Copiar resumo</button></div>`;
    return h;
  }

  // O que dizer ao infrator: primeiro, por cada infração, só o que vale para ela; depois, uma só vez, o que é comum
  function infoInfrator(P) {
    const { A, N, AV, dep, ex } = P;
    const AP = P.AP.filter(x => !x.depois);   // apreendidos já no local
    const cos = coimasDe(A);
    const temSancao = ex.some(x => x.grav === 'grave' || x.grav === 'mg');
    const varias = ex.length > 1 || ex.some(x => (x.nAutos || 1) > 1);
    // 1) Por cada infração
    const B = A.itens.filter(x => x.tipo === 'co' || x.tipo === 'crime' || (x.tipo === 'aviso' && (x.info || []).length)).map(x => {
      const L = [];
      if (x.tipo === 'aviso') { (x.info || []).forEach(s => L.push(s)); return { t: maiuscula(x.curto || x.tit), L }; }
      if (x.tipo === 'crime') { L.push(`É crime: ${x.penaTxt}.`); (x.info || []).forEach(s => L.push(s)); return { t: maiuscula(x.curto || x.tit), L }; }
      const n = x.nAutos || 1;
      L.push(`Coima de <b>${eur(x.min)} a ${eur(x.max)}</b>${n > 1 ? ` por cada auto (${n} autos, um por cada ${x.cada || 'passageiro'})` : ''}. Mínimo: <b>${eur(x.min * n)}</b>${n > 1 ? ' ao todo' : ''}.`);
      if (x.grav === 'leve') L.push('Contraordenação <b>leve</b>: só coima, sem inibição de conduzir nem perda de pontos. Se pagar pelo mínimo, o processo é arquivado (art.º 172.º n.º 4).');
      else if (x.grav === 'grave' || x.grav === 'mg') L.push(`Contraordenação <b>${x.grav === 'grave' ? 'grave' : 'muito grave'}</b>: ${x.sancao.charAt(0).toLowerCase() + x.sancao.slice(1)}; ${x.pontos.charAt(0).toLowerCase() + x.pontos.slice(1)}. Mesmo que pague, o processo continua para decidir a inibição (art.º 172.º n.º 4). Na defesa pode pedir ${x.grav === 'grave' ? 'a suspensão da inibição' : 'a atenuação especial da inibição'} (art.º 175.º n.º 2).`);
      else L.push('Gravidade a confirmar.' + CONF);
      if (x.resp === 'passageiro') L.push(`O auto é em nome ${n > 1 ? 'de cada passageiro' : 'do passageiro'}: paga${n > 1 ? ' cada um' : ''} pelo mínimo em 15 dias úteis (art.º 172.º); não há depósito nem apreensão (Ofício DGV 8811/2005).` + ORI);
      else if (x.resp === 'titular') L.push(R.dono === 'sim' ? 'Responde o titular do documento do veículo, que é o próprio condutor (art.º 135.º n.º 3 b).' : 'Responde o dono do veículo: é notificado ao dono (pode ser na pessoa do condutor, art.º 176.º n.º 10). Não se exige depósito ao condutor.');
      (x.info || []).forEach(s => L.push(s));
      if (R.prob === 'sim' && (x.grav === 'grave' || x.grav === 'mg')) L.push(`Carta em regime probatório: ${x.grav === 'mg' ? 'a condenação por esta infração' : 'uma segunda condenação por infração grave'} faz a carta caducar (art.º 130.º n.º 1 c).`);
      return { t: maiuscula(x.curto || x.tit), L };
    });
    // 2) O que é comum
    const I = [];
    if (ex.length) {
      if (R.paga === 'deposita') I.push(`Prestou o depósito de ${eur(dep)}${varias ? ' (a soma dos mínimos)' : ''}. Se apresentar defesa e a decisão lhe for favorável, o depósito é devolvido (art.º 173.º n.º 3). Se não apresentar defesa no prazo, o depósito passa a pagamento da coima pelo mínimo (n.º 7)`
        + (temSancao ? ', e o processo continua só para decidir a inibição (art.º 172.º n.º 4).' : '.'));
      else {
        I.push(`Ainda pode prestar o depósito de <b>${eur(dep)}</b>${varias ? ' (a soma dos mínimos)' : ''} no prazo máximo de <b>48 horas</b> (art.º 173.º n.º 1). Esse depósito é devolvido se a decisão lhe for favorável (n.º 3).`
          + (AP.length ? ' Com o depósito, os documentos apreendidos são devolvidos (n.º 6).' : ''));
        I.push('Depois das 48 horas já não é depósito: pode pagar a coima <b>pelo mínimo</b>, sem agravantes, no prazo de <b>15 dias úteis</b> a contar da notificação (art.º 172.º n.º 2). Esse pagamento não é devolvido, mesmo que a decisão lhe seja favorável.' + DONO);
        I.push('Formas de pagamento: Multibanco ou terminal de pagamento; dinheiro (ninguém é obrigado a aceitar mais de 50 moedas, DL 246/2007, art.º 7.º n.º 2); cheque nacional cruzado à ordem do IGCP, com os dados no verso. Cheques estrangeiros não se aceitam.' + ORI);
      }
    }
    if (cos.length) {
      I.push('No prazo de <b>15 dias úteis</b> pode apresentar <b>defesa</b> por escrito, com até 3 testemunhas (art.º 175.º n.º 2). Onde: Portal de Contraordenações da ANSR, carta ao Presidente da ANSR, ou presencialmente na SCOR (PSP) ou no GAC (GNR).' + ORI);
      const caras = cos.filter(x => x.min >= 204 && x.resp !== 'passageiro');
      if (R.paga !== 'deposita' && caras.length) I.push(`Pode pedir pagamento em <b>prestações</b> ${caras.length === cos.length ? '' : `da coima de ${juntar(caras.map(x => x.curto || x.tit))} `}(mínimo de 2 UC, €204, ou mais): pelo menos €50 por mês, no máximo 12 meses; se falhar uma, vencem todas (art.º 183.º).`);
    }
    // Avisos de apresentação
    const verif = AV.filter(a => a.tipo === 'verif'), apre = AV.filter(a => a.tipo === 'apre');
    const comArtigo = (L) => juntar([...new Set(L.map(a => a.doc))].map(d => (/^(carta|ficha)/.test(d) ? 'a ' : 'o ') + d));
    if (verif.length) I.push(`<b>Aviso de apresentação:</b> tem <b>5 dias</b> para apresentar ${comArtigo(verif)} (documento físico) na autoridade indicada no aviso, ou enviar por meios eletrónicos o documento retirado da aplicação. Se cumprir, não há auto; se não, auto de €60 a €300 (art.º 85.º n.º 5 e n.º 8).`);
    if (apre.length) I.push(`<b>Aviso para apreensão:</b> tem <b>5 dias</b> para entregar ${comArtigo(apre)} na autoridade indicada no aviso${apre.some(a => a.garantia) ? ', a não ser que entretanto preste o depósito ou pague' : ''}.`
      + (apre.some(a => a.garantia) ? ' Se entregar o documento sem ter prestado o depósito nem pago, o documento fica apreendido e recebe uma guia de substituição.' : '')
      + (apre.some(a => a.app) ? ' Se não entregar o documento da aplicação: auto de €60 a €300 (art.º 85.º n.º 6 b) e n.º 8).' : '')
      + (apre.some(a => !a.app) ? ' Se não entregar o documento que não trazia: auto de falta de documento, €60 a €300 (art.º 85.º n.º 7).' : ''));
    // Documentos apreendidos: só os que foram apreendidos, com a guia certa
    const nomeDoc = (d) => d === 'carta' ? 'a carta' : 'o documento do veículo';
    const fem = (L) => L.every(x => x.doc === 'carta');
    const g6 = AP.filter(x => x.guia === '6m'), g15 = AP.filter(x => x.guia === '15d');
    if (g6.length) {
      const pl = g6.length > 1, o = maiuscula(juntar(g6.map(x => nomeDoc(x.doc)))), a = fem(g6) ? 'a' : 'o';
      const depois = g6.every(x => x.depois) ? ' (quando entregar)' : '';
      I.push(`<b>${o} ${pl ? 'ficam apreendidos' : 'fica apreendid' + a}${depois}</b>. ${pl ? 'As guias de substituição valem' : 'A guia de substituição vale'} 6 meses a contar da data da infração, ${pl ? 'são renováveis' : 'é renovável'} até ao fim do processo e só ${pl ? 'são válidas' : 'é válida'} em Portugal. ${pl ? 'São devolvidos' : 'É devolvid' + a} se prestar o depósito ou pagar (art.º 173.º n.º 6).`);
      I.push(`Onde ${pl ? 'levantá-los' : 'levantá-l' + a}: até ao 5.º dia útil, na esquadra ou posto do agente, com o comprovativo de pagamento ou depósito e a guia; no 6.º dia útil ${pl ? 'seguem' : 'segue'} para a SCOR (PSP) ou o GAC (GNR) da área de residência ou da área escolhida; a partir do 8.º dia útil ${pl ? 'levantam-se' : 'levanta-se'} lá, e lá se ${pl ? 'renovam as guias' : 'renova a guia'}.` + ORI);
    }
    if (g15.length) {
      const pl = g15.length > 1, o = maiuscula(juntar(g15.map(x => nomeDoc(x.doc)))), a = fem(g15) ? 'a' : 'o';
      I.push(`<b>Coimas antigas:</b> tem <b>15 dias seguidos</b> para as pagar. ${o} ${pl ? 'ficam apreendidos' : 'fica apreendid' + a} e ${pl ? 'aguardam' : 'aguarda'} 15 dias na esquadra ou posto; ${pl ? 'são devolvidos' : 'é devolvid' + a} se fizer prova do pagamento nesse prazo, com a guia (art.º 174.º n.º 3 e n.º 4). Se não pagar, ${pl ? 'seguem' : 'segue'} para a SCOR (PSP) ou o GAC (GNR) da área onde foi feita a fiscalização, e o veículo é apreendido: a apreensão só se torna efetiva depois dos 15 dias (n.º 5).` + DONO);
    } else if (contem(R, 'antigas', 'coimas') && R.antpaga === 'nao') {
      I.push('<b>Coimas antigas:</b> tem 15 dias seguidos para as pagar. Se não pagar nesse prazo, o veículo é apreendido: a apreensão só se torna efetiva depois dos 15 dias (art.º 174.º n.º 3 e n.º 5).' + DONO);
    }
    if (N.inib) I.push('Tem uma inibição de conduzir por cumprir: a carta fica apreendida para a cumprir (art.º 174.º n.º 6).');
    if (N.cartaMotivos.includes('159g') && AP.some(x => x.guia === 'cond')) I.push('A carta fica apreendida (apreensão preventiva). Recebe uma <b>guia de condução</b>, que a substitui pelo tempo indicado na guia e se pode renovar com motivo justificado (art.º 159.º n.º 2).');
    if (N.cartaMotivos.includes('159') && !N.semCarta) I.push('A carta está caducada: fica apreendida e não pode continuar a conduzir, porque não está habilitado (art.º 130.º n.º 5 e art.º 159.º n.º 1 b).' + ORI);
    if (N.veiculo.length) I.push('O veículo fica apreendido.' + (AP.some(x => x.guia === 'destino') ? ' A guia do documento do veículo só serve para o levar até ao local de destino (art.º 161.º n.º 4).' : '') + ' Se o dono não regularizar a situação em 90 dias, por negligência, perde o veículo a favor do Estado (art.º 162.º n.º 2). O dono paga as despesas da apreensão (n.º 8).');
    if (!I.length && !B.length) return '';
    return `<div class="tr-sec"><h4>🗣️ Informar o infrator</h4>`
      + B.map(b => `<div class="tr-info-inf"><b>📄 ${b.t}</b><ul>${b.L.map(s => `<li>${s}</li>`).join('')}</ul></div>`).join('')
      + (I.length ? `${B.length ? '<div class="tr-info-inf"><b>📌 Em geral</b></div>' : ''}<ul>${I.map(s => `<li>${s}</li>`).join('')}</ul>` : '') + '</div>';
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
    if (consulta) { el.innerHTML = ecraConsulta(); return; }
    if (inicio) { el.innerHTML = ecraInicio(); return; }
    const p = passoAtual();
    if (p && p.multi && marcados.id !== p.id) marcados = { id: p.id, v: (Array.isArray(memoria[p.id]) ? memoria[p.id] : []).filter(v => p.ops.some(o => o.v === v)) };
    el.innerHTML = p ? ecraPergunta(p) : ecraResultado();
    const c = el.querySelector('input'); if (c && !('ontouchstart' in window)) try { c.focus(); } catch (_) {}
    const top = el.getBoundingClientRect().top + window.scrollY - 70;
    if (window.scrollY > top) window.scrollTo(0, Math.max(0, top));
  }
  function guardar(keys) { H.push(keys); marcados = { id: null, v: [] }; desenhar(); }


  // ---------- 🔎 Consulta: todas as infrações da calculadora + «Dúvidas rápidas» ----------
  // Cada infração da consulta é calculada pelo mesmo motor da calculadora (analisar), para nunca haver duas versões.
  const BASE_C = { veic: 'ligeiro_pass', hab: 'valida', prob: 'nao', dono: 'sim', uso: 'nenhum', paga: 'deposita', antigas: ['nenhuma'] };
  function entradasCatalogo() {
    const E = [];
    const ent = (grupo, t, r, extra) => E.push(Object.assign({ grupo, t, r: Object.assign({}, BASE_C, r) }, extra || {}));
    // Velocidade (escalões do art.º 27.º n.º 2)
    const vel = (veic, vloc, lim, faixas, quem) => faixas.forEach(([exc, txt]) => ent('🏎️ Velocidade', `Velocidade: ${quem}, ${vloc === 'dentro' ? 'dentro da localidade' : 'fora das localidades'}, ${txt} acima do limite`,
      { infs: ['velocidade'], veic, vloc, vlim: 'via', vcoex: 'nao', vlimite: lim, vreg: lim + exc, vmar: 'outra', vmarn: 0 }, { semNotas: true }));
    vel('ligeiro_pass', 'dentro', 50, [[10, 'até 20 km/h'], [30, 'mais de 20 e até 40 km/h'], [50, 'mais de 40 e até 60 km/h'], [70, 'mais de 60 km/h']], 'ligeiro ou motociclo');
    vel('ligeiro_pass', 'fora', 90, [[20, 'até 30 km/h'], [50, 'mais de 30 e até 60 km/h'], [70, 'mais de 60 e até 80 km/h'], [90, 'mais de 80 km/h']], 'ligeiro ou motociclo');
    vel('pesado_merc', 'dentro', 50, [[5, 'até 10 km/h'], [15, 'mais de 10 e até 20 km/h'], [30, 'mais de 20 e até 40 km/h'], [50, 'mais de 40 km/h']], 'pesado e outros veículos');
    vel('pesado_merc', 'fora', 80, [[10, 'até 20 km/h'], [30, 'mais de 20 e até 40 km/h'], [50, 'mais de 40 e até 60 km/h'], [70, 'mais de 60 km/h']], 'pesado e outros veículos');
    // Álcool e estupefacientes
    const alc = (t, prob, v) => ent('🍺 Álcool', t, { infs: ['alcool'], prob, ateste: 'fez', aunid: 'gl', avaln: v }, { semNotas: true });
    alc('Álcool: 0,5 g/l a menos de 0,8 g/l (limites gerais)', 'nao', 0.6);
    alc('Álcool: 0,8 g/l a menos de 1,2 g/l (limites gerais)', 'nao', 1.0);
    alc('Álcool: 0,2 g/l a menos de 0,5 g/l (regime probatório, profissionais e pesados)', 'sim', 0.3);
    alc('Álcool: 0,5 g/l a menos de 1,2 g/l (regime probatório, profissionais e pesados)', 'sim', 0.7);
    alc('Álcool: 1,2 g/l ou mais (crime)', 'nao', 1.3);
    ent('🍺 Álcool', 'Álcool: recusa dos testes (crime de desobediência)', { infs: ['alcool'], ateste: 'recusou' });
    ent('🍺 Álcool', 'Álcool: considerado influenciado em relatório médico', { infs: ['alcool'], ateste: 'naopode', acolh: 'med_sim' });
    ent('💊 Estupefacientes', 'Estupefacientes: sob influência de substâncias psicotrópicas', { infs: ['estupefacientes'], erast: 'positivo', econf: 'positivo' });
    ent('💊 Estupefacientes', 'Estupefacientes: sem condições de conduzir com segurança (crime)', { infs: ['estupefacientes'], erast: 'positivo', econf: 'sem_seguranca' });
    ent('💊 Estupefacientes', 'Estupefacientes: recusa dos exames (crime de desobediência)', { infs: ['estupefacientes'], erast: 'recusou' });
    // Telemóvel e aparelhos
    ent('📱 Telemóvel e aparelhos', 'Telemóvel na mão ou manuseado durante a marcha', { infs: ['telemovel'], tmarcha: 'sim', tmodo: 'mao' });
    ent('📱 Telemóvel e aparelhos', 'Condução com auscultadores', { infs: ['telemovel'], tmarcha: 'sim', tmodo: 'auscultadores' });
    ent('📱 Telemóvel e aparelhos', 'Detetor ou perturbador de radar', { infs: ['detetor'], drem: 'sim' });
    // Cinto, crianças e capacete
    ent('🪢 Cinto, crianças e capacete', 'Condutor sem cinto de segurança', { infs: ['cinto'], cquem: ['condutor'] });
    ent('🪢 Cinto, crianças e capacete', 'Passageiro adulto sem cinto de segurança', { infs: ['cinto'], cquem: ['adulto'], cadn: 1 });
    ent('🪢 Cinto, crianças e capacete', 'Passageiro menor ou inimputável sem cinto', { infs: ['cinto'], cquem: ['menor'], cmenn: 1 });
    ent('🪢 Cinto, crianças e capacete', 'Criança sem sistema de retenção (cadeirinha)', { infs: ['cinto'], cquem: ['crianca'], cprob: 'sem_sistema', cnumn: 1 });
    ent('🪢 Cinto, crianças e capacete', 'Criança no banco da frente (sem exceção)', { infs: ['cinto'], cquem: ['crianca'], cprob: 'frente', cfrente: 'nenhuma', cnumn: 1 });
    ent('🪢 Cinto, crianças e capacete', 'Criança com menos de 3 anos em automóvel sem cintos', { infs: ['cinto'], cquem: ['crianca'], cprob: 'menos3_semcintos', cnumn: 1 });
    ent('🪢 Cinto, crianças e capacete', 'Condutor sem capacete (motociclo, ciclomotor, triciclo, quadriciclo)', { infs: ['capacete'], veic: 'motociclo', kexc: 'nao', kquem: ['condutor'] });
    ent('🪢 Cinto, crianças e capacete', 'Passageiro adulto sem capacete', { infs: ['capacete'], veic: 'motociclo', kexc: 'nao', kquem: ['adulto'] });
    ent('🪢 Cinto, crianças e capacete', 'Passageiro menor sem capacete', { infs: ['capacete'], veic: 'motociclo', kexc: 'nao', kquem: ['menor'] });
    ent('🪢 Cinto, crianças e capacete', 'Veículo sem os cintos de segurança instalados', { infs: ['cintos_inst'] });
    // Seguro, inspeção e documentos
    ent('🛡️ Seguro, inspeção e documentos', 'Sem seguro (automóvel ou motociclo)', { infs: ['seguro'], sseg: 'nao_existe' });
    ent('🛡️ Seguro, inspeção e documentos', 'Sem seguro (outro veículo a motor, ex.: trator)', { infs: ['seguro'], veic: 'trator', sseg: 'nao_existe' });
    ent('🛡️ Seguro, inspeção e documentos', 'Inspeção periódica fora do prazo', { infs: ['inspecao'], isit: 'fora_prazo' });
    ent('🛡️ Seguro, inspeção e documentos', 'Reprovou na inspeção e não foi à reinspeção no prazo', { infs: ['inspecao'], isit: 'reinsp' });
    ent('🛡️ Seguro, inspeção e documentos', 'Não foi à inspeção extraordinária (sem justificação)', { infs: ['inspecao'], isit: 'extra', iextra_just: 'nao' });
    ent('🛡️ Seguro, inspeção e documentos', 'Falta de documentos (identificação, carta, seguro, NIF, DIV, ficha de inspeção)', { infs: ['documentos'], docs: ['id'], dsit_id: 'nao_traz' });
    // Habilitação
    const hab = (t, r) => ent('📜 Carta (habilitação legal)', t, Object.assign({ infs: ['habilitacao'] }, r));
    hab('Sem carta de condução (crime)', { hab: 'sem' });
    hab('Só com carta da categoria T, a conduzir outra categoria', { hab: 'outra_cat', habcat: 'T' });
    hab('Só com carta AM ou A1, a conduzir outra categoria', { hab: 'outra_cat', habcat: 'AM_A1' });
    hab('Carta B num motociclo, sem as condições da equivalência', { hab: 'outra_cat', habcat: 'B_moto', veic: 'motociclo' });
    hab('Carta de outra categoria (não habilita este veículo)', { hab: 'outra_cat', habcat: 'outra' });
    hab('Carta caducada', { hab: 'caducada' });
    hab('Carta cassada', { hab: 'cassada' });
    hab('A conduzir durante a inibição de conduzir (decisão da ANSR)', { hab: 'inibido', habinib: 'admin' });
    hab('A conduzir durante a proibição de conduzir (sentença)', { hab: 'inibido', habinib: 'judicial' });
    hab('Só com licença de aprendizagem, fora de aula ou exame', { hab: 'aprendizagem', habapr: 'sozinho' });
    hab('Carta estrangeira: não residente há mais de 185 dias em Portugal', { hab: 'estrangeira', habest: 'outro', habest5: 'ok', habres: 'nr_mais185' });
    hab('Carta estrangeira: residente que não trocou a carta em 90 dias', { hab: 'estrangeira', habest: 'outro', habest5: 'ok', habres: 'res_mais90' });
    hab('Carta estrangeira sem a idade mínima exigida em Portugal', { hab: 'estrangeira', habest: 'ue', habest5: 'idade' });
    hab('Carta estrangeira caducada, apreendida, suspensa ou cassada', { hab: 'estrangeira', habest: 'ue', habest5: 'invalida' });
    // Sinais (RST)
    SINAIS.forEach(s => {
      ent('🛑 Sinais, semáforos e agente (RST)', s.t, { infs: ['sinais'], snl: [s.v], sae: 'outra', sc1exc: 'nao' });
      if (s.ae) ent('🛑 Sinais, semáforos e agente (RST)', s.t + ' — em autoestrada ou via equiparada', { infs: ['sinais'], snl: [s.v], sae: 'ae', sc1exc: 'nao' });
    });
    ent('🛑 Sinais, semáforos e agente (RST)', 'Sentido proibido com painel adicional «exceto…» (sinal C1)', { infs: ['sinais'], snl: ['C1'], sc1exc: 'sim' });
    return E;
  }
  let CAT = null;
  function catalogo() {
    if (CAT) return CAT;
    CAT = entradasCatalogo().map((e, i) => {
      const it = analisar(e.r).itens.find(x => x.tipo === 'co' || x.tipo === 'crime') || null;
      const texto = [e.t, e.grupo, it && it.tit, it && it.violado, it && it.punido, it && it.cod].filter(Boolean).join(' ');
      return Object.assign(e, { id: 'c' + i, it, busca: normal(texto) });
    }).filter(e => e.it);
    return CAT;
  }
  // «Dúvidas rápidas»: só aparecem as que o dono confirmou (ok: true)
  const DUVIDAS = [
    { q: 'Criança no banco da frente: pode?', chaves: 'crianca frente banco cadeirinha', ok: false,
      r: 'Crianças com menos de 12 anos e menos de 135 cm vão no banco de trás (art.º 55.º n.º 2). Exceções: menos de 3 anos em cadeirinha virada para trás, com o airbag do passageiro desligado; 3 anos ou mais, se o automóvel não tiver banco de trás ou cintos atrás. Coima de €120 a €600 por cada criança (art.º 55.º n.º 6).' },
    { q: 'Carta B dá para conduzir mota de 125?', chaves: 'carta b mota moto motociclo 125 a1 equivalencia', ok: false,
      r: 'Só se o condutor tiver mais de 25 anos, ou se também tiver categoria AM ou licença de ciclomotor; e só motociclo até 125 cm³ e 11 kW (RHLC, art.º 3.º n.º 4). Sem isso: coima de €500 a €2500, muito grave (art.º 123.º n.º 3 c) e art.º 146.º p).' },
    { q: 'Fotocópias de documentos valem?', chaves: 'fotocopia copia documento livrete dua cartao cidadao carta', ok: false,
      r: 'Do documento de identificação e da carta, não: conta como não trazer (auto de €60 a €300, art.º 85.º n.º 7). Do título de registo ou do livrete (modelo antigo), vale a fotocópia autenticada (Circular OP 2282/2006). Do certificado de matrícula (DUA), não vale. Aluguer sem condutor: vale a cópia autenticada pela ARAC.' },
    { q: 'Documentos na aplicação (id.gov) valem?', chaves: 'app aplicacao id gov digital telemovel documentos', ok: false,
      r: 'Sim, se os dados forem verificados no local (art.º 85.º n.º 4 a). Se não for possível verificar por falha da aplicação ou do sistema, passa-se aviso para apresentar em 5 dias (art.º 85.º n.º 5). Sem bateria ou sem Internet conta como não trazer o documento (auto de €60 a €300).' },
    { q: 'O infrator pode pagar a coima no local?', chaves: 'pagar pagamento local deposito dinheiro', ok: false,
      r: 'Não. No local só presta o depósito do valor mínimo (art.º 173.º n.º 1). Pode ainda depositar nas 48 horas seguintes. Depois disso, pode pagar a coima pelo mínimo nos 15 dias úteis a contar da notificação (art.º 172.º n.º 2).' },
    { q: 'E se não prestar o depósito?', chaves: 'deposito nao paga apreensao carta guia', ok: false,
      r: 'Apreende-se a carta (infração do condutor) e/ou o documento do veículo (infração do dono), com guia de substituição de 6 meses, renovável até ao fim do processo (art.º 173.º n.º 4 e n.º 6). São devolvidos se depositar ou pagar.' },
    { q: 'Tem coimas antigas por pagar: o que acontece?', chaves: 'coimas antigas divida sancoes pagar 174', ok: false,
      r: 'Pode pagá-las no ato (art.º 174.º n.º 1). Se não pagar, apreende-se a carta e/ou o DIV, com guia de 15 dias seguidos, não renovável (art.º 174.º n.º 2 e n.º 3). Se não pagar nesse prazo, o veículo é apreendido (n.º 5).' },
    { q: 'Telemóvel com um só auricular ou em alta voz é proibido?', chaves: 'telemovel auricular alta voz bluetooth mãos livres', ok: false,
      r: 'Não, se não houver manuseamento continuado (art.º 84.º n.º 2 a). Com o telemóvel na mão, ou com auscultadores: €250 a €1250, grave, menos 3 pontos (art.º 84.º n.º 4, art.º 145.º n.º 1 n).' },
    { q: 'O GPS é proibido?', chaves: 'gps navegador', ok: false,
      r: 'Não é proibido usar GPS (OP 7284/09). É proibido o detetor de radar: €500 a €2500 e perda do aparelho (art.º 84.º n.º 3 e n.º 5).' },
    { q: 'Quais são os limites de álcool?', chaves: 'alcool limite taxa bebado probatorio profissional', ok: false,
      r: 'Limite geral: 0,5 g/l. Regime probatório, socorro, transporte de crianças, táxi, TVDE, pesados e mercadorias perigosas: 0,2 g/l (art.º 81.º n.º 2 e n.º 3). 1,2 g/l ou mais é crime (Código Penal, art.º 292.º). Ar expirado: mg/l × 2,3 = g/l (art.º 81.º n.º 4).' },
    { q: 'O condutor pode pedir contraprova do álcool?', chaves: 'contraprova alcool sangue teste', ok: false,
      r: 'Sim, de imediato: novo teste em aparelho aprovado ou análise ao sangue. A contraprova prevalece e, se der positivo, paga as despesas (art.º 153.º n.º 2 a 6).' },
    { q: 'Quanto tempo fica sem poder conduzir?', chaves: 'impedimento conduzir horas alcool drogas 12 48', ok: false,
      r: 'Álcool: 12 horas, a não ser que prove antes que já não está influenciado (art.º 154.º). Estupefacientes: 48 horas depois do rastreio positivo, a não ser que faça novo rastreio negativo (art.º 157.º n.º 3 b). Se conduzir, é crime de desobediência qualificada.' },
    { q: 'Recusa fazer o teste do álcool ou das drogas?', chaves: 'recusa teste soprar alcool drogas desobediencia', ok: false,
      r: 'É crime de desobediência (art.º 152.º n.º 3; Código Penal, art.º 348.º), com auto de detenção.' },
    { q: 'Capacete é obrigatório na trotineta?', chaves: 'capacete trotineta bicicleta velocipede', ok: false,
      r: 'Não: deixou de ser obrigatório nas trotinetas e velocípedes com motor (o antigo n.º 5 do art.º 82.º foi revogado). É obrigatório em ciclomotores, motociclos, triciclos e quadriciclos (art.º 82.º n.º 3), salvo com caixa rígida (n.º 4).' },
    { q: 'Passageiro adulto sem cinto: quem paga?', chaves: 'passageiro cinto adulto quem paga', ok: false,
      r: 'O próprio passageiro (art.º 135.º n.º 1): um auto por cada um, €120 a €600, leve. Pode pagar pelo mínimo; não se exige depósito nem há apreensão (Ofício DGV 8811/2005).' },
    { q: 'Sem seguro: o que se faz?', chaves: 'seguro sem seguro asf apreensao veiculo', ok: false,
      r: 'Confirmar no portal da ASF. Automóvel ou motociclo: €500 a €2500; outros veículos a motor: €250 a €1250 (art.º 150.º n.º 2). Grave (art.º 145.º n.º 2 a). Apreensão do veículo (art.º 162.º n.º 1 f).' },
    { q: 'Inspeção fora do prazo?', chaves: 'inspecao ipo fora prazo ficha', ok: false,
      r: '€250 a €1250, responde o dono (art.º 116.º n.º 1 d) e n.º 3). Se reprovou e não foi à reinspeção no prazo, o veículo é apreendido (art.º 162.º n.º 1 h).' },
    { q: 'Carta estrangeira: pode conduzir?', chaves: 'carta estrangeira brasil ue internacional 185 dias', ok: false,
      r: 'União Europeia: sim. OCDE ou CPLP: se cumprir as condições do art.º 125.º n.º 1 c). Outros países: só nos primeiros 185 dias, se não residir em Portugal. Quem fixa residência tem 90 dias para trocar a carta. Fora disto: €300 a €1500 (art.º 125.º n.º 8).' },
    { q: 'Carta caducada?', chaves: 'carta caducada validade expirada', ok: false,
      r: '€120 a €600 (art.º 130.º n.º 7) e apreensão preventiva da carta (art.º 159.º n.º 1 b), sem guia: a carta caducada não habilita a conduzir (art.º 130.º n.º 5).' },
    { q: 'Sem carta de condução?', chaves: 'sem carta habilitacao crime', ok: false,
      r: 'É crime (DL 2/98, art.º 3.º): motociclo ou automóvel, prisão até 2 anos ou multa até 240 dias. Também responde quem lhe facultou o veículo (art.º 135.º n.º 7 e).' },
    { q: 'Que margem de erro se desconta na velocidade?', chaves: 'velocidade margem erro radar desconto', ok: false,
      r: 'Até 100 km/h desconta-se o valor em km/h; acima de 100 km/h, a percentagem: 5 (radar fixo, perseguição, vídeo), 7 (radar em movimento) ou 10 (aeronave) (Portaria 352/2023). No auto: valor registado e valor apurado (art.º 170.º n.º 1 b).' },
    { q: 'Pisar ou passar a linha contínua?', chaves: 'linha continua pisar passar traco risco', ok: false,
      r: 'Linha contínua ou mista a separar os sentidos: só pisar é leve (€120 a €600, art.º 65.º a) do RST); passar para o outro lado é muito grave (art.º 146.º o).' },
    { q: 'Luz amarela: pode passar?', chaves: 'semaforo amarelo amarela', ok: false,
      r: 'Só se já estiver muito perto e não puder parar em segurança (art.º 69.º n.º 1 b) do RST). Senão: €60 a €300, leve (art.º 76.º b) do RST).' }
  ];
  const SINON = { mota: 'motociclo', moto: 'motociclo', motorizada: 'ciclomotor', carro: 'automovel', droga: 'estupefacientes', drogas: 'estupefacientes', psicotropicas: 'estupefacientes',
    bebado: 'alcool', alcoolizado: 'alcool', copos: 'alcool', cadeirinha: 'retencao', cadeira: 'retencao', semaforo: 'luz', vermelho: 'vermelha', amarelo: 'amarela', traco: 'linha', risco: 'linha',
    ipo: 'inspecao', livrete: 'documento', bi: 'identificacao', cc: 'identificacao', telefone: 'telemovel', auriculares: 'auscultadores', excesso: 'velocidade', stop: 'stop', policia: 'agente' };
  function normal(s) { return String(s || '').replace(/<[^>]+>/g, ' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function procurar(q) {
    const T = normal(q).split(/[^a-z0-9.]+/).filter(w => w.length > 1);
    const bate = (txt) => T.every(w => txt.includes(w) || (SINON[w] && txt.includes(SINON[w])));
    const D = DUVIDAS.map((d, i) => Object.assign({ id: 'd' + i }, d)).filter(d => d.ok && (!T.length || bate(normal(d.q + ' ' + d.r + ' ' + d.chaves))));
    const C = catalogo().filter(e => !T.length || bate(e.busca));
    return { D, C };
  }
  let consulta = null;   // { q, sel } quando a consulta está aberta
  function linhaCat(e) {
    const x = e.it;
    const g = x.tipo === 'crime' ? 'Crime' : GRAV[x.grav] || '';
    return `<button type="button" class="tr-op" onclick="trVer('${e.id}')">${esc(e.t)}<small>${x.tipo === 'crime' ? 'Crime' : `${eur(x.min)} a ${eur(x.max)} · ${g}`} · ${esc(doCE(x.violado))}</small></button>`;
  }
  function resultadosConsulta(q) {
    const { D, C } = procurar(q);
    if (!D.length && !C.length) return '<div class="tr-ajuda">Nada encontrado. Experimente outra palavra (ex.: «stop», «cinto», «mota», «seguro»).</div>';
    let h = '';
    if (D.length) h += `<div class="tr-gcat">❓ Dúvidas rápidas</div><div class="tr-ops">${D.map(d => `<button type="button" class="tr-op" onclick="trVer('${d.id}')">${esc(d.q)}</button>`).join('')}</div>`;
    const grupos = [...new Set(C.map(e => e.grupo))];
    grupos.forEach(g => { h += `<div class="tr-gcat">${esc(g)}</div><div class="tr-ops">${C.filter(e => e.grupo === g).map(linhaCat).join('')}</div>`; });
    return h;
  }
  function ecraConsulta() {
    const s = consulta.sel;
    if (s && s[0] === 'd') {
      const d = DUVIDAS[+s.slice(1)];
      return `<div class="card-title" style="margin:0 0 4px 0;">❓ ${esc(d.q)}</div><div class="tr-sec"><div style="font-size:.95rem;line-height:1.5;">${d.r}</div></div>
        <div class="tr-aviso">⚠️ Apoio à decisão. Confirme sempre com a lei em vigor e os procedimentos oficiais.</div>
        <div class="tr-barra"><button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Voltar à lista</button></div>`;
    }
    if (s) {
      const e = catalogo().find(x => x.id === s);
      const x = Object.assign({}, e.it, { tit: e.t, notas: e.semNotas ? [] : e.it.notas });
      return `<div class="card-title" style="margin:0 0 4px 0;">🔎 Consulta</div>${cartaoInfracao(x)}
        <div class="tr-aviso">⚠️ Apoio à decisão. Confirme sempre com a lei em vigor e os procedimentos oficiais.</div>
        <div class="tr-barra"><button type="button" class="btn btn-primary" onclick="trCalcularDe('${e.id}')">▶️ Calcular o procedimento</button><button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Voltar à lista</button></div>`;
    }
    return `<div class="card-title" style="margin:0 0 4px 0;">🔎 Consultar infrações e dúvidas</div>
      <div class="admin-sub">Escreva uma ou mais palavras (ex.: «stop», «criança frente», «mota capacete», «sem seguro»). Funciona sem Internet.</div>
      <input id="trPesq" class="tr-pesq" type="search" placeholder="🔎 Pesquisar…" value="${esc(consulta.q)}" oninput="trPesquisar(this.value)" autocomplete="off">
      <div id="trRes">${resultadosConsulta(consulta.q)}</div>
      <div class="tr-barra"><button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Voltar</button></div>`;
  }

  // ---------- ações (globais, chamadas pelos botões e pelo index.html) ----------
  window.trConsulta = function () { consulta = { q: '', sel: null }; desenhar(); };
  window.trPesquisar = function (v) { if (!consulta) return; consulta.q = v; const el = document.getElementById('trRes'); if (el) el.innerHTML = resultadosConsulta(v); };
  window.trVer = function (id) { if (!consulta) return; consulta.sel = id; desenhar(); };
  window.trCalcularDe = function (id) {
    const e = catalogo().find(x => x.id === id); if (!e) return;
    consulta = null; inicio = false; R = { infs: e.r.infs.slice() }; H = [['infs']]; memoria = {}; marcados = { id: null, v: [] }; desenhar();
  };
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
    if (consulta) { if (consulta.sel) consulta.sel = null; else { consulta = null; inicio = true; } desenhar(); return true; }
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
  window.trPlano = function (r) { const P = planear(r); return { F: P.F.map(f => semTags(f.t + ' | ' + f.d)), D: P.D.map(semTags), extra: P.extra.map(semTags), dep: P.dep, AP: P.AP, AV: P.AV, depois: P.depois.map(f => semTags(f.t + ' | ' + f.d)), info: semTags(infoInfrator(P)) }; };
  window.trPerguntas = function (r) { return construirPassos(r).map(p => p.id); };
  window.trOpcoes = function (r, id) { const p = construirPassos(r).find(x => x.id === id); return p && p.ops ? p.ops.map(o => o.v) : null; };
  window.trCatalogo = function () { return catalogo().map(e => ({ id: e.id, t: e.t, tipo: e.it.tipo, min: e.it.min, grav: e.it.grav, violado: e.it.violado, cod: e.it.cod })); };
  window.trProcurar = function (q) { const r = procurar(q); return { D: r.D.map(d => d.q), C: r.C.map(e => e.t) }; };
  window.trDuvidas = function () { return DUVIDAS.map(d => ({ q: d.q, ok: d.ok })); };
  window.trEstado = function () { return { R: JSON.parse(JSON.stringify(R)), H: H.slice(), inicio, passo: (passoAtual() || {}).id || null }; };
})();
