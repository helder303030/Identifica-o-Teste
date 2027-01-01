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
  // v376 (a pedido do dono): não se mostra de onde veio cada informação (só se citam diplomas oficiais no próprio texto)
  const ORI = '';
  const DONO = '';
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
  #panelTransito .tr-oco { border: 1px solid #cbd5e1; border-radius: 14px; padding: 10px 12px; margin: 8px 0; background: #fff; }
  #panelTransito .tr-oco-t { font-weight: 700; font-size: .92rem; color: #0f172a; line-height: 1.3; }
  #panelTransito .tr-oco-s { font-size: .8rem; color: #475569; margin-top: 2px; }
  #panelTransito .tr-oco-b { display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
  #panelTransito .tr-oco-b button { flex: 1 1 0; min-width: 40px; font-size: 1.05rem; padding: 7px 0; border: 1px solid #cbd5e1; border-radius: 10px; background: #f8fafc; cursor: pointer; }
  #panelTransito .tr-oco-b button.perigo { border-color: #fca5a5; background: #fef2f2; }
  #panelTransito .tr-vazio { font-size: .88rem; color: #64748b; padding: 14px 4px; }
  #panelTransito .tr-dois { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0 8px; }
  #panelTransito .tr-dois .tr-campo, #panelTransito .tr-dois input { min-width: 0; width: 100%; max-width: 100%; box-sizing: border-box; }
  #panelTransito .tr-campo textarea, #panelTransito .tr-campo select { width: 100%; box-sizing: border-box; margin-top: 4px; font: inherit; }
  #panelTransito .tr-campo select { margin-top: 6px; }
  #panelTransito .tr-sgrupos { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 8px; }
  #panelTransito .tr-sgrupos button { font: inherit; font-size: .78rem; border: 1px solid #cbd5e1; background: #fff; border-radius: 99px; padding: 5px 10px; color: #0f172a; cursor: pointer; }
  #panelTransito .tr-sgrelha { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin-bottom: 6px; }
  #panelTransito .tr-sinal { position: relative; display: flex; flex-direction: column; align-items: center; gap: 3px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; padding: 8px 4px 7px; font: inherit; color: #0f172a; cursor: pointer; text-align: center; }
  #panelTransito .tr-sinal svg { width: 52px; height: 52px; }
  #panelTransito .tr-sinal b { font-size: .72rem; font-weight: 600; line-height: 1.2; }
  #panelTransito .tr-sinal small { font-size: .66rem; color: #64748b; }
  #panelTransito .tr-sinal.sel { background: #dbeafe; border: 2px solid #2563eb; padding: 7px 3px 6px; }
  #panelTransito .tr-sinal.sel::after { content: '✓'; position: absolute; top: 4px; right: 7px; font-weight: 800; color: #1d4ed8; }
  #panelTransito .tr-sfixo { position: sticky; bottom: 8px; z-index: 2; padding-top: 6px; }
  html.barra-baixo #panelTransito .tr-sfixo { bottom: 84px; }
  #panelTransito .tr-cons-sinal { display: flex; gap: 10px; align-items: center; }
  #panelTransito .tr-cons-sinal svg { flex: 0 0 auto; width: 40px; height: 40px; }
  #panelTransito .tr-rev { display: inline-block; font-size: .7rem; font-weight: 700; color: #92400e; background: #fef3c7; border-radius: 6px; padding: 1px 6px; margin-left: 4px; }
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
  #panelTransito .tr-inf.coe { border-left-color: #7c3aed; }
  #panelTransito .tr-tab { width: 100%; border-collapse: collapse; font-size: .86rem; }
  #panelTransito .tr-tab td { padding: 5px 4px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
  #panelTransito .tr-tab td:first-child { color: #64748b; width: 42%; }
  #panelTransito .tr-auto { margin-top: 8px; padding: 8px 10px; border: 1px dashed #94a3b8; border-radius: 8px; background: rgba(148,163,184,.08); }
  #panelTransito .tr-auto-t { font-size: .8rem; font-weight: 700; color: #334155; margin-bottom: 4px; }
  #panelTransito .tr-auto-x { font-size: .9rem; line-height: 1.4; user-select: text; -webkit-user-select: text; }
  #panelTransito .tr-auto-a { font-size: .74rem; color: #64748b; margin-top: 4px; }
  #panelTransito .tr-auto-b { margin-top: 6px; padding: 5px 12px; border: 1px solid #cbd5e1; border-radius: 6px; background: #fff; color: #0f172a; font-size: .82rem; cursor: pointer; }
  #panelTransito .tr-tab td:last-child { color: #0f172a; font-weight: 600; }
  #panelTransito .tr-tag { display: inline-block; font-size: .68rem; font-weight: 700; padding: 1px 6px; border-radius: 999px; vertical-align: 1px; }
  #panelTransito .tr-tag.ori { background: #e0e7ff; color: #3730a3; }
  #panelTransito .tr-tag.conf { background: #fef3c7; color: #92400e; }
  #panelTransito .tr-tag.cg.leve { background: #dcfce7; color: #166534; }
  #panelTransito .tr-tag.cg.grave { background: #ffedd5; color: #9a3412; }
  #panelTransito .tr-tag.cg.mg { background: #fee2e2; color: #991b1b; }
  #panelTransito .tr-codn { font-family: ui-monospace, Menlo, Consolas, monospace; letter-spacing: .02em; }
  #panelTransito .tr-codd { display: block; font-size: .86rem; color: #334155; margin-top: 4px; line-height: 1.4; }
  #panelTransito .tr-codver { font: inherit; font-size: .74rem; font-weight: 700; color: #1d4ed8; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 999px; padding: 1px 8px; cursor: pointer; }
  #panelTransito .tr-resp li { font-size: .82rem; color: #475569; }
  #panelTransito .tr-info-inf { margin: 6px 0 4px; font-size: .9rem; color: #0f172a; }
  #panelTransito .tr-pesq { display: block; width: 100%; box-sizing: border-box; margin: 8px 0 4px; font: inherit; font-size: 1.05rem; padding: 10px 12px; border: 1px solid #94a3b8; border-radius: 12px; }
  #panelTransito .tr-qop { position: relative; text-align: left; background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 14px; padding: 11px 13px; font: inherit; font-size: .95rem; color: #0f172a; cursor: pointer; line-height: 1.3; }
  #panelTransito .tr-qop small { display: block; color: #64748b; font-size: .76rem; margin-top: 3px; }
  #panelTransito .tr-qop.lei { background: #f5f3ff; border-color: #ddd6fe; }
  #panelTransito .tr-qop:active { transform: scale(.99); }
  #panelTransito .tr-temas { display: flex; flex-wrap: wrap; gap: 6px; }
  #panelTransito .tr-tema { font: inherit; font-size: .84rem; background: #eef2ff; color: #1e3a8a; border: 1px solid #c7d2fe; border-radius: 999px; padding: 6px 11px; cursor: pointer; }
  #panelTransito .tr-tema small { color: #64748b; }
  #panelTransito .tr-resp { font-size: .95rem; line-height: 1.55; }
  #panelTransito .tr-resp mark, #panelTransito .tr-qop mark { background: #fef08a; color: inherit; border-radius: 3px; padding: 0 1px; }
  #panelTransito .tr-fonte { font-size: .78rem; color: #475569; margin-top: 8px; }
  #panelTransito .tr-dif { font-size: .84rem; color: #7c2d12; background: #fff7ed; border: 1px solid #fdba74; border-radius: 10px; padding: 9px 11px; line-height: 1.45; margin: 8px 0; }
  #panelTransito .tr-art { font-size: .9rem; line-height: 1.55; white-space: pre-wrap; }
  #panelTransito .tr-gcat { font-size: .82rem; font-weight: 800; color: #1e3a8a; margin: 14px 0 6px; }
  #panelTransito .tr-lista-inf { font-size: .84rem; color: #475569; margin: 8px 0 0; line-height: 1.5; }
  #panelTransito .ce-barra { position: sticky; bottom: 8px; z-index: 3; background: #fff; border: 1px solid #94a3b8; border-radius: 14px; padding: 6px; box-shadow: 0 4px 16px rgba(15,23,42,.18); margin-top: 10px; }
  html.barra-baixo #panelTransito .ce-barra { bottom: calc(84px + env(safe-area-inset-bottom)); }
  #panelTransito .ce-barra input { display: block; width: 100%; box-sizing: border-box; font: inherit; font-size: 1rem; padding: 9px 11px; border: 1px solid #cbd5e1; border-radius: 10px; }
  #panelTransito .ce-nav { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
  #panelTransito .ce-nav .ce-n { flex: 1; font-size: .86rem; color: #334155; font-weight: 700; }
  #panelTransito .ce-nav button { font: inherit; font-size: 1rem; min-width: 44px; padding: 7px 10px; border-radius: 10px; border: 1px solid #94a3b8; background: #f1f5f9; cursor: pointer; }
  #panelTransito .ce-nav button:disabled { opacity: .4; cursor: default; }
  #panelTransito .ce-nav .ce-irart { min-width: 0; font-size: .84rem; background: #eef2ff; border-color: #c7d2fe; color: #1e3a8a; }
  #panelTransito .ce-texto { font-size: .92rem; line-height: 1.55; color: #0f172a; }
  #panelTransito .ce-texto p { margin: 0 0 6px; }
  #panelTransito .ce-cab { text-align: center; margin: 18px 0 8px; }
  #panelTransito .ce-c1 { font-weight: 800; color: #1e3a8a; font-size: .9rem; }
  #panelTransito .ce-c2 { font-weight: 700; color: #1e3a8a; }
  #panelTransito .ce-art { margin: 14px 0 4px; scroll-margin-top: 80px; }
  #panelTransito .ce-an { font-weight: 800; }
  #panelTransito .ce-at { font-weight: 700; font-style: italic; margin-bottom: 4px; }
  #panelTransito .ce-hist { font-size: .78rem; color: #475569; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 5px 9px; margin: 4px 0 8px; }
  #panelTransito .ce-hist summary { cursor: pointer; }
  #panelTransito .ce-hist ul { margin: 2px 0 6px; padding-left: 18px; }
  #panelTransito .ce-pre { font-size: .85rem; color: #334155; }
  #panelTransito .ce-texto mark { background: #fef08a; color: inherit; border-radius: 3px; padding: 0 1px; }
  #panelTransito .ce-texto mark.ce-cur { background: #fb923c; color: #000; box-shadow: 0 0 0 2px #ea580c; }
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
    { v: 'matricula', ic: '🌍', t: 'Matrícula estrangeira e chapas de matrícula' },
    { v: 'habilitacao', ic: '📜', t: 'Carta (habilitação legal para conduzir)' },
    { v: 'estacionamento', ic: '🅿️', t: 'Paragem e estacionamento' },
    { v: 'passageiros', ic: '🧍', t: 'Passageiros, portas e carga' },
    { v: 'pesos', ic: '⚖️', t: 'Pesos, dimensões e transportes especiais' },
    { v: 'acidente', ic: '💥', t: 'Acidente, triângulo e colete' },
    { v: 'manobras', ic: '↩️', t: 'Manobras: marcha-atrás, inversão, rotundas, piscas, início e marcha lenta' },
    { v: 'cedencia', ic: '🚦', t: 'Cedência de passagem' },
    { v: 'ultrapassagem', ic: '🚗', t: 'Ultrapassagem' },
    { v: 'posicao', ic: '🛣️', t: 'Posição de marcha e vias de trânsito' },
    { v: 'direcao', ic: '↪️', t: 'Mudança de direção' },
    { v: 'agricola', ic: '🚜', t: 'Tratores e máquinas agrícolas' },
    { v: 'moto', ic: '🏍️', t: 'Motociclos e ciclomotores (condução, passageiros, carga e luzes)' },
    { v: 'tacografo', ic: '⏱️', t: 'Tacógrafo' },
    { v: 'taxis', ic: '🚕', t: 'Táxi (licença, motorista, taxímetro, tabaco, extintor)' },
    { v: 'tvde', ic: '📲', t: 'TVDE (dístico, certificado, veículo, extintor)' }
  ];
  // Acidente (art.º 89.º) e pré-sinalização de perigo (art.º 88.º)
  const GRUPOS_ACID = [['ac', '💥 Acidente (art.º 89.º)'], ['eq', '⚠️ Triângulo e colete (art.º 88.º)']];
  const ACID = [
    { v: 'a89_id', grp: 'ac', t: 'Não deu aos outros intervenientes a sua identificação, a do proprietário do veículo, a da seguradora ou o número da apólice', vi: 'Art.º 89.º n.º 1', pu: 'Art.º 89.º n.º 3', min: 120, max: 600 },
    { v: 'a89_doc', grp: 'ac', t: 'Não mostrou aos outros intervenientes, quando lhe pediram, os documentos que comprovam esses dados', vi: 'Art.º 89.º n.º 1', pu: 'Art.º 89.º n.º 3', min: 120, max: 600 },
    { v: 'a89_app', grp: 'ac', t: 'Não mostrou aos outros intervenientes os dados dos documentos na aplicação móvel (id.gov), tendo a aplicação', vi: 'Art.º 89.º n.º 1 (com o art.º 4.º-A n.º 1 da Lei 37/2014)', pu: 'Art.º 89.º n.º 3', min: 120, max: 600 },
    { v: 'a89_2', grp: 'ac', t: 'Acidente com mortos ou feridos: saiu do local antes de chegar a autoridade', vi: 'Art.º 89.º n.º 2', pu: 'Art.º 89.º n.º 4', min: 500, max: 2500, g: 'mg', gt: 'Art.º 146.º q)' },
    { v: 'a88_tri', grp: 'eq', t: 'Não tem o triângulo (sinal de pré-sinalização de perigo)', vi: 'Art.º 88.º n.º 1', pu: 'Art.º 88.º n.º 6', min: 60, max: 300, equip: true },
    { v: 'a88_col', grp: 'eq', t: 'Não tem o colete retrorrefletor', vi: 'Art.º 88.º n.º 1', pu: 'Art.º 88.º n.º 6', min: 60, max: 300, equip: true },
    { v: 'a88_2', grp: 'eq', t: 'Veículo imobilizado na faixa ou na berma (ou carga caída) e não colocou o triângulo', vi: 'Art.º 88.º n.º 2', pu: 'Art.º 88.º n.º 7', min: 120, max: 600, ae: true, g: 'grave', gt: 'Art.º 145.º n.º 1 m)' },
    { v: 'a88_3', grp: 'eq', t: 'Colocou o triângulo mal (a menos de 30 m, ou sem se ver a 100 m)', vi: 'Art.º 88.º n.º 3', pu: 'Art.º 88.º n.º 7', min: 120, max: 600,
      nota: 'Em autoestrada, se for o mesmo que não sinalizar o veículo, pode ser muito grave (art.º 146.º c): a confirmar.' + CONF },
    { v: 'a88_4m', grp: 'eq', t: 'Usou um colete sem a marca de conformidade prevista, ao colocar o triângulo, reparar o veículo ou remover o veículo ou a carga', vi: 'Art.º 88.º n.º 4', pu: 'Art.º 88.º n.º 7 (com o art.º 3.º da Portaria 311-D/2005)', min: 120, max: 600 },
    { v: 'a88_4', grp: 'eq', t: 'Não usou o colete ao colocar o triângulo, reparar o veículo ou remover o veículo ou a carga', vi: 'Art.º 88.º n.º 4', pu: 'Art.º 88.º n.º 7', min: 120, max: 600,
      nota: 'A lei fala em «quem proceder» à colocação, reparação ou remoção: se foi outra pessoa (ex.: um passageiro), quem responde fica a confirmar.' + CONF }
  ];
  // Passageiros, portas e carga (art.os 53.º, 54.º e 56.º). quem: 'passageiro' | 'condutor'; cont: campo com o número de pessoas (um auto por pessoa)
  const QUEM_TRANSP = 'A pessoa singular ou coletiva que faz o transporte';
  const GRUPOS_PASS = [['portas', '🚪 Entrar, sair e abrir as portas (art.os 53.º e 54.º)'], ['pess', '👥 Transporte de pessoas (art.º 54.º)'], ['carga', '📦 Carga (art.º 56.º)']];
  const PASS = [
    { v: 'p53_1', grp: 'portas', t: 'Entrou, saiu ou abriu as portas sem o veículo estar completamente parado', vi: 'Art.º 53.º n.º 1', pu: 'Art.º 53.º n.º 3', min: 30, max: 150, quem: 'passageiro',
      nota: 'Responde o passageiro que o fez.' + DONO + ' Se foi o condutor, responde o condutor: a confirmar.' + CONF },
    { v: 'p53_1c', grp: 'portas', t: 'Carregou ou descarregou sem o veículo estar completamente parado', vi: 'Art.º 53.º n.º 1', pu: 'Art.º 53.º n.º 3', min: 30, max: 150, quem: 'condutor',
      nota: 'Quem responde (condutor ou quem fez a carga ou descarga): a confirmar.' + CONF },
    { v: 'p53_2a', grp: 'portas', t: 'Com o veículo bem estacionado, entrou ou saiu ocupando a faixa de rodagem ou causando perigo ou embaraço', vi: 'Art.º 53.º n.º 2', pu: 'Art.º 53.º n.º 3', min: 30, max: 150, quem: 'passageiro' },
    { v: 'p53_2b', grp: 'portas', t: 'Com o veículo não estacionado (ex.: parado na faixa), entrou ou saiu sem ser o mais rapidamente possível, ou causando perigo ou embaraço', vi: 'Art.º 53.º n.º 2', pu: 'Art.º 53.º n.º 3', min: 30, max: 150, quem: 'passageiro' },
    { v: 'p53_2c', grp: 'portas', t: 'Carga ou descarga sem ser o mais rapidamente possível, ou causando perigo ou embaraço', vi: 'Art.º 53.º n.º 2', pu: 'Art.º 53.º n.º 3', min: 30, max: 150, quem: 'condutor',
      nota: 'Quem responde (condutor ou quem fez a carga ou descarga): a confirmar.' + CONF },
    { v: 'p54_1', grp: 'portas', t: 'Entrou ou saiu pelo lado contrário àquele em que o veículo está parado ou estacionado', vi: 'Art.º 54.º n.º 1', pu: 'Art.º 54.º n.º 5', min: 30, max: 150, quem: 'passageiro',
      nota: 'Exceções (n.º 2): o condutor, quando o volante está do lado oposto ao da paragem; o passageiro do banco da frente, quando o volante está do lado da paragem; os casos dos regulamentos locais para o transporte coletivo.' },
    { v: 'p54_3l', grp: 'pess', t: 'Transportou pessoas a mais do que a lotação do veículo', vi: 'Art.º 54.º n.º 3', pu: 'Art.º 54.º n.º 6', min: 60, max: 300, quem: 'condutor', cont: 'pn_lot', cada: 'pessoa a mais', imob: true },
    { v: 'p54_3s', grp: 'pess', t: 'Transportou pessoas de modo a comprometer a sua segurança ou a segurança da condução', vi: 'Art.º 54.º n.º 3', pu: 'Art.º 54.º n.º 6', min: 60, max: 300, quem: 'condutor', cont: 'pn_seg', cada: 'pessoa transportada indevidamente', imob: true },
    { v: 'p54_4', grp: 'pess', t: 'Passageiro transportado fora dos assentos', vi: 'Art.º 54.º n.º 4', pu: 'Art.º 54.º n.º 6', min: 60, max: 300, quem: 'passageiro', cont: 'pn_ass', cada: 'passageiro', imob: true,
      nota: 'Responde o passageiro, um auto por cada um.' + DONO + ' Salvo legislação especial ou condições excecionais do regulamento (n.º 4).' },
    { v: 'c56_1', grp: 'carga', t: 'Carga ou descarga sem ser pela retaguarda ou pelo lado junto ao limite da faixa onde está parado ou estacionado', vi: 'Art.º 56.º n.º 1', pu: 'Art.º 56.º n.º 5', min: 60, max: 300, cod: '1.86.056.01.01', quem: 'condutor' },
    { v: 'c56_2', grp: 'carga', t: 'Veículo carregado de forma a constituir perigo ou embaraço, ou a poder danificar o pavimento, obras ou imóveis', vi: 'Art.º 56.º n.º 2', pu: 'Art.º 56.º n.º 5', min: 60, max: 300, cod: '1.86.056.02.01', quem: 'condutor' },
    { v: 'c56_3a', grp: 'carga', t: 'Carga que não assegura o equilíbrio do veículo', vi: 'Art.º 56.º n.º 3 a)', pu: 'Art.º 56.º n.º 6', min: 120, max: 600, quem: 'condutor', imob56: true },
    { v: 'c56_3b', grp: 'carga', t: 'Carga que pode cair ou oscilar, ou que projeta detritos na via', vi: 'Art.º 56.º n.º 3 b)', pu: 'Art.º 56.º n.º 6', min: 120, max: 600, quem: 'condutor', imob56: true },
    { v: 'c56_3c', grp: 'carga', t: 'Carga que reduz a visibilidade do condutor', vi: 'Art.º 56.º n.º 3 c)', pu: 'Art.º 56.º n.º 6', min: 120, max: 600, quem: 'condutor', imob56: true },
    { v: 'c56_3d', grp: 'carga', t: 'Carga que arrasta pelo pavimento', vi: 'Art.º 56.º n.º 3 d)', pu: 'Art.º 56.º n.º 6', min: 120, max: 600, quem: 'condutor', imob56: true },
    { v: 'c56_3f', grp: 'carga', t: 'Carga a mais de 4 m de altura, contados do solo', vi: 'Art.º 56.º n.º 3 f)', pu: 'Art.º 56.º n.º 6', min: 120, max: 600, quem: 'condutor', imob56: true,
      nota: 'Os veículos que, pelo regulamento, podem ter mais altura (ex.: porta-automóveis e contentores ISO até 4,60 m) tratam-se na infração «Pesos, dimensões e transportes especiais»: a confirmar.' + CONF },
    { v: 'c56_3g', grp: 'carga', t: 'Veículo de passageiros: a carga tapa luzes, sinalização ou matrícula, ou sai dos contornos do veículo', vi: 'Art.º 56.º n.º 3 g)', pu: 'Art.º 56.º n.º 6', min: 120, max: 600, quem: 'condutor', imob56: true },
    { v: 'c56_3h', grp: 'carga', t: 'Veículo de mercadorias: a carga sai da caixa em comprimento ou largura', vi: 'Art.º 56.º n.º 3 h)', pu: 'Art.º 56.º n.º 6', min: 120, max: 600, quem: 'condutor', imob56: true,
      nota: 'Salvo condições excecionais do regulamento (ex.: objeto indivisível com autorização especial, art.º 58.º).' },
    { v: 'c56_3i', grp: 'carga', t: 'Mercadoria a granel acima do bordo dos taipais', vi: 'Art.º 56.º n.º 3 i)', pu: 'Art.º 56.º n.º 6', min: 120, max: 600, quem: 'condutor', imob56: true },
    { v: 'c56_3j', grp: 'carga', t: 'Carga indivisível em plataforma aberta sem cintas de retenção (ou dispositivo parecido)', vi: 'Art.º 56.º n.º 3 j)', pu: 'Art.º 56.º n.º 6', min: 120, max: 600, quem: 'condutor', imob56: true }
  ];
  // Pesos e dimensões (art.º 57.º, DL 132/2017) e autorização especial (art.º 58.º, Portaria 472/2007). quem: 'proprietario' | 'transportador'
  const GRUPOS_PESOS = [['pd', '⚖️ Pesos e dimensões (art.º 57.º)'], ['ae', '📄 Autorização especial e transportes especiais (art.º 58.º)']];
  const PESOS = [
    { v: 'w57_pb', grp: 'pd', t: 'Excede o peso bruto máximo', vi: 'Art.º 57.º n.º 1', pu: 'Art.º 57.º n.º 2', min: 600, max: 3000, quem: 'proprietario' },
    { v: 'w57_eixo', grp: 'pd', t: 'Excede o peso máximo por eixo (documento do veículo ou regulamento)', vi: 'Art.º 57.º n.º 1', pu: 'Art.º 57.º n.º 2', min: 600, max: 3000, quem: 'proprietario' },
    { v: 'w57_reb', grp: 'pd', t: 'Excede o peso bruto rebocável (documento do veículo ou regulamento)', vi: 'Art.º 57.º n.º 1', pu: 'Art.º 57.º n.º 2', min: 600, max: 3000, quem: 'proprietario' },
    { v: 'w57_comp', grp: 'pd', t: 'Excede o comprimento máximo', vi: 'Art.º 57.º n.º 1 (DL 132/2017, anexo, art.º 3.º n.º 2)', pu: 'Art.º 57.º n.º 2', min: 600, max: 3000, quem: 'transportador' },
    { v: 'w57_larg', grp: 'pd', t: 'Excede a largura máxima', vi: 'Art.º 57.º n.º 1 (DL 132/2017, anexo, art.º 3.º n.º 3)', pu: 'Art.º 57.º n.º 2', min: 600, max: 3000, quem: 'proprietario' },
    { v: 'w57_alt', grp: 'pd', t: 'Excede a altura máxima, incluindo a carga', vi: 'Art.º 57.º n.º 1 (DL 132/2017, anexo, art.º 3.º n.º 4)', pu: 'Art.º 57.º n.º 2', min: 600, max: 3000, quem: 'proprietario' },
    { v: 'w57_atp', grp: 'pd', t: 'Temperatura controlada (alimentos perecíveis) com mais de 2,55 m de largura, sem certificado ATP válido', vi: 'Art.º 57.º n.º 1 (DL 132/2017, anexo, art.º 3.º n.º 3 b)', pu: 'Art.º 57.º n.º 2', min: 600, max: 3000, quem: 'proprietario',
      nota: 'Os 2,60 m só valem para veículos de transporte condicionado (paredes com pelo menos 45 mm). Sem certificado ATP válido conta o limite geral de 2,55 m.' + DONO },
    { v: 'w58_5', grp: 'ae', t: 'Não mostrou a autorização especial de trânsito (quando é exigida)', vi: 'Art.º 58.º n.º 5', pu: 'Art.º 58.º n.º 5', min: 600, max: 3000, quem: 'transportador',
      nota: 'Se a apresentar no prazo de 8 dias à autoridade indicada pelo agente, a coima passa a €60 a €300 (art.º 58.º n.º 5). Indicar no auto a autoridade e o prazo.' },
    { v: 'w58_6', grp: 'ae', t: 'Não cumpre o peso, as dimensões ou o percurso fixados no regulamento ou na autorização especial', vi: 'Art.º 58.º n.º 2', pu: 'Art.º 58.º n.º 6', min: 600, max: 3000, quem: 'transportador', imob58: true },
    { v: 'w58_7', grp: 'ae', t: 'Não cumpre outras condições do regulamento ou da autorização especial', vi: 'Art.º 58.º n.º 2', pu: 'Art.º 58.º n.º 7', min: 120, max: 600, quem: 'transportador', imob58: true },
    { v: 'w58_p2', grp: 'ae', t: 'Carga que sai à frente ou atrás dos pontos extremos do veículo, sem o painel P2', vi: 'Art.º 58.º n.º 2 (com o art.º 16.º n.º 3 do Regulamento aprovado pela Portaria 472/2007)', pu: 'Art.º 58.º n.º 7', min: 120, max: 600, quem: 'transportador', imob58: true },
    { v: 'w58_dados', grp: 'ae', t: 'Autorização ocasional sem os dados da responsabilidade do transportador', vi: 'Art.º 58.º n.º 2 (com o art.º 9.º n.º 4 do Regulamento aprovado pela Portaria 472/2007)', pu: 'Art.º 58.º n.º 7', min: 120, max: 600, quem: 'transportador', imob58: true }
  ];
  const AJUDA_PESOS = 'Limites gerais (DL 132/2017, anexo, art.º 3.º): <b>largura</b> 2,55 m (temperatura controlada 2,60 m; máquinas 3,00 m); <b>altura</b>, com a carga, 4,00 m (passageiros classe I 4,20 m; porta-automóveis e contentores ISO 4,60 m; máquinas e pronto-socorro 4,50 m); <b>comprimento</b> 12,00 m (pesados de passageiros: 2 eixos 13,50 m, 3 ou mais eixos 15,00 m, articulados 18,75 m; trator com semirreboque 16,50 m; automóvel com reboque 18,75 m). Os pesos estão no documento do veículo e no regulamento. A calculadora não mede: escolha o que verificou. Texto de 2017; alterações posteriores a confirmar.' + CONF;
  // Paragem e estacionamento (Código da Estrada, texto atual). vi: violado; pu: pune; g: gravidade; gt: artigo da gravidade; rem: alínea do art.º 164.º que permite a remoção
  const GRUPOS_EST = [['geral', '📏 Regras gerais (art.º 48.º)'], ['p49', '⛔ Proibido parar ou estacionar (art.º 49.º n.º 1)'], ['fora', '🌳 Fora das localidades (art.º 49.º n.º 2)'],
    ['ae', '🛣️ Autoestrada ou via equiparada (art.º 72.º)'], ['e50', '🚫 Proibido estacionar (art.º 50.º)'], ['parque', '🅿️ Parques e zonas de estacionamento (art.os 70.º e 71.º)'],
    ['coex', '🚸 Zona de coexistência (art.º 78.º-A)'], ['auto', '🚐 Autocaravanas (art.os 48.º e 50.º-A)'], ['bloq', '🔒 Bloqueamento']];
  const ESTAC = [
    { v: 'e48_4', grp: 'geral', t: 'Dentro da localidade: parou ou estacionou fora dos locais destinados, ou não junto ao limite direito, paralelo e no sentido da marcha', vi: 'Art.º 48.º n.º 4', pu: 'Art.º 48.º n.º 8', min: 30, max: 150 },
    { v: 'e48_5', grp: 'geral', t: 'Estacionou sem deixar os intervalos para os outros saírem ou para o acesso aos prédios, ou sem as precauções para o veículo não se mover', vi: 'Art.º 48.º n.º 5', pu: 'Art.º 48.º n.º 8', min: 30, max: 150 },
    { v: 'e49a', grp: 'p49', t: 'Em rotunda, ponte, túnel, passagem de nível, passagem inferior ou superior, ou lugar de visibilidade insuficiente', vi: 'Art.º 49.º n.º 1 a)', pu: 'Art.º 49.º n.º 3', min: 30, max: 150 },
    { v: 'e49b', grp: 'p49', t: 'A menos de 5 m de um cruzamento, entroncamento ou rotunda', vi: 'Art.º 49.º n.º 1 b)', pu: 'Art.º 49.º n.º 3', min: 30, max: 150 },
    { v: 'e49c', grp: 'p49', t: 'Junto à paragem de transporte coletivo (menos de 5 m para a frente e 25 m para trás; 6 m para trás se for sobre carris)', vi: 'Art.º 49.º n.º 1 c)', pu: 'Art.º 49.º n.º 3', min: 30, max: 150, rem: 'b)',
      nota: 'Se no local só houver o sinal C16 (paragem e estacionamento proibidos) com painel adicional (ex.: «exceto…»), a infração é ao sinal C16, que não está sujeita a remoção nem a bloqueamento (OP 4603, de 01-06-2006).' + ORI },
    { v: 'e49d_nas', grp: 'p49', t: 'Na passagem assinalada para peões (passadeira), impedindo a passagem de peões', vi: 'Art.º 49.º n.º 1 d)', pu: 'Art.º 49.º n.º 3', min: 60, max: 300, g: 'grave', gt: 'Art.º 145.º n.º 1 o)', rem: 'c)' },
    { v: 'e49d_nasl', grp: 'p49', t: 'Na passagem assinalada para peões (passadeira), sem impedir a passagem de peões', vi: 'Art.º 49.º n.º 1 d)', pu: 'Art.º 49.º n.º 3', min: 30, max: 150, g: 'grave', gt: 'Art.º 145.º n.º 1 o)', rem: 'c)' },
    { v: 'e49d_vel', grp: 'p49', t: 'Na passagem assinalada para velocípedes', vi: 'Art.º 49.º n.º 1 d)', pu: 'Art.º 49.º n.º 3', min: 30, max: 150, g: 'grave', gt: 'Art.º 145.º n.º 1 o)', rem: 'c)' },
    { v: 'e49d_antes', grp: 'p49', t: 'A menos de 5 m antes da passagem para peões ou velocípedes (sem estar em cima dela)', vi: 'Art.º 49.º n.º 1 d)', pu: 'Art.º 49.º n.º 3', min: 30, max: 150,
      nota: 'Leve: a gravidade (art.º 145.º n.º 1 o) é só para quem está em cima da passagem.' + DONO },
    { v: 'e49e', grp: 'p49', t: 'A menos de 20 m antes de um sinal vertical ou luminoso, tapando-o com a altura do veículo ou da carga', vi: 'Art.º 49.º n.º 1 e)', pu: 'Art.º 49.º n.º 3', min: 30, max: 150 },
    { v: 'e49f_imp', grp: 'p49', t: 'No passeio (ou noutro local de peões), impedindo a passagem de peões', vi: 'Art.º 49.º n.º 1 f)', pu: 'Art.º 49.º n.º 3', min: 60, max: 300, rem: 'd)' },
    { v: 'e49f_pas', grp: 'p49', t: 'No passeio (ou noutro local de peões), sem impedir a passagem de peões', vi: 'Art.º 49.º n.º 1 f)', pu: 'Art.º 49.º n.º 3', min: 30, max: 150, rem: 'd)' },
    { v: 'e49f_vel', grp: 'p49', t: 'Na pista de velocípedes (ciclovia)', vi: 'Art.º 49.º n.º 1 f)', pu: 'Art.º 49.º n.º 3', min: 30, max: 150, rem: 'd)' },
    { v: 'e49f_ilh', grp: 'p49', t: 'Num ilhéu direcional ou na placa central de uma rotunda', vi: 'Art.º 49.º n.º 1 f)', pu: 'Art.º 49.º n.º 3', min: 30, max: 150 },
    { v: 'e49g', grp: 'p49', t: 'Na faixa com linha contínua, a menos de 3 m dela', vi: 'Art.º 49.º n.º 1 g)', pu: 'Art.º 49.º n.º 3', min: 30, max: 150 },
    { v: 'e49_2a_fx', grp: 'fora', t: 'Na faixa de rodagem, a menos de 50 m de cruzamento, entroncamento, rotunda, curva ou lomba de visibilidade reduzida', vi: 'Art.º 49.º n.º 2 a)', pu: 'Art.º 49.º n.º 4', min: 60, max: 300, g: 'mg', gt: 'Art.º 146.º a)' },
    { v: 'e49_2a_bm', grp: 'fora', t: 'Fora da faixa (ex.: na berma), a menos de 50 m de cruzamento, entroncamento, rotunda, curva ou lomba de visibilidade reduzida', vi: 'Art.º 49.º n.º 2 a)', pu: 'Art.º 49.º n.º 4', min: 60, max: 300 },
    { v: 'e49_2b', grp: 'fora', t: 'Estacionou na faixa de rodagem, de dia', vi: 'Art.º 49.º n.º 2 b)', pu: 'Art.º 49.º n.º 4', min: 60, max: 300 },
    { v: 'e49_2bn', grp: 'fora', t: 'Estacionou na faixa de rodagem, de noite', vi: 'Art.º 49.º n.º 2 b)', pu: 'Art.º 49.º n.º 4', min: 250, max: 1250, cod: '3.90.049.02.175', g: 'mg', gt: 'Art.º 146.º b)', rem: 'm)' },
    { v: 'e49_2c', grp: 'fora', t: 'Parou na faixa de rodagem, quando era possível parar fora dela', vi: 'Art.º 49.º n.º 2 c) (com o art.º 48.º n.º 3)', pu: 'Art.º 49.º n.º 4', min: 60, max: 300 },
    { v: 'eae_bm', grp: 'ae', t: 'Parou ou estacionou fora da faixa (ex.: na berma), sem ser nos locais destinados', vi: 'Art.º 72.º n.º 2 b)', pu: 'Art.º 72.º n.º 3', min: 120, max: 600, cod: '2.86.072.02.08', g: 'grave', gt: 'Art.º 145.º n.º 1 g)', rem: 'n.º 1 b)',
      nota: 'Não se aplica à imobilização forçada por avaria ou acidente, com o veículo sinalizado (art.º 87.º e art.º 164.º n.º 2 m).' },
    { v: 'eae_fx', grp: 'ae', t: 'Parou ou estacionou na faixa de rodagem', vi: 'Art.º 72.º n.º 2 b)', pu: 'Art.º 72.º n.º 3', min: 250, max: 1250, cod: '3.86.072.02.09', g: 'mg', gt: 'Art.º 146.º a)', rem: 'n)',
      nota: 'Não se aplica à imobilização forçada por avaria ou acidente, com o veículo sinalizado (art.º 87.º).' },
    { v: 'e50a', grp: 'e50', t: 'Impedindo o trânsito de veículos, ou obrigando a usar a parte da faixa do sentido contrário', vi: 'Art.º 50.º n.º 1 a)', pu: 'Art.º 50.º n.º 2', min: 30, max: 150, rem: 'i)' },
    { v: 'e50b_fila', grp: 'e50', t: 'Em segunda fila', vi: 'Art.º 50.º n.º 1 b)', pu: 'Art.º 50.º n.º 2', min: 30, max: 150, rem: 'j)' },
    { v: 'e50b_ac', grp: 'e50', t: 'Impedindo o acesso ou a saída de veículos estacionados, ou a ocupação de lugares vagos', vi: 'Art.º 50.º n.º 1 b)', pu: 'Art.º 50.º n.º 2', min: 30, max: 150, rem: 'l)',
      nota: 'A remoção (art.º 164.º n.º 2 l) é para quando impede o acesso ou a saída de outros veículos; só por ocupar lugares vagos, a confirmar.' + CONF },
    { v: 'e50c', grp: 'e50', t: 'No acesso de pessoas ou veículos a propriedades, garagens, parques ou lugares de estacionamento', vi: 'Art.º 50.º n.º 1 c)', pu: 'Art.º 50.º n.º 2', min: 60, max: 300, rem: 'f)' },
    { v: 'e50d', grp: 'e50', t: 'A menos de 10 m de uma passagem de nível', vi: 'Art.º 50.º n.º 1 d)', pu: 'Art.º 50.º n.º 2', min: 30, max: 150 },
    { v: 'e50e', grp: 'e50', t: 'A menos de 5 m de um posto de abastecimento de combustível', vi: 'Art.º 50.º n.º 1 e)', pu: 'Art.º 50.º n.º 2', min: 30, max: 150 },
    { v: 'e50f_def', grp: 'e50', t: 'Em lugar reservado a pessoa com deficiência, sem estar autorizado', vi: 'Art.º 50.º n.º 1 f)', pu: 'Art.º 50.º n.º 2', min: 60, max: 300, cod: '2.90.050.01.107', g: 'grave', gt: 'Art.º 145.º n.º 1 q)', rem: 'g)',
      nota: 'O lugar é sempre de uso universal: não pode ser reservado a uma matrícula, e o cartão vale no veículo que transporta a pessoa com deficiência, seja ou não dela (Ofício 166/DTRS/CE/2019; DL 307/2003, art.º 9.º n.º 1).' + ORI },
    { v: 'e50f_res', grp: 'e50', t: 'Em lugar reservado, por sinalização, a determinados veículos (ex.: polícia, táxis, motociclos, cargas e descargas)', vi: 'Art.º 50.º n.º 1 f)', pu: 'Art.º 50.º n.º 2', min: 60, max: 300, rem: 'g) ou h)' },
    { v: 'e50f_el', grp: 'e50', t: 'Em lugar reservado a veículos elétricos (painel com o veículo elétrico, sem «em carga»), sem ser elétrico', vi: 'Art.º 50.º n.º 1 f) (DL 93/2025, art.º 20.º n.os 7 e 8)', pu: 'Art.º 50.º n.º 2', min: 60, max: 300, rem: 'g)',
      nota: 'Sem a indicação «em carga», um veículo elétrico pode estar lá estacionado, mesmo sem carregar.' + DONO + ' Num parque ou zona de estacionamento, o artigo é o 71.º n.º 1 c), com a mesma coima (DL 93/2025, art.º 20.º n.º 8).' },
    { v: 'e50f_elc', grp: 'e50', t: 'Em lugar de veículos elétricos «em carga» (painel «EM CARGA»), sem estar a carregar, mesmo sendo elétrico', vi: 'Art.º 50.º n.º 1 f) (DL 93/2025, art.º 20.º n.os 7 e 8)', pu: 'Art.º 50.º n.º 2', min: 60, max: 300, rem: 'g)',
      nota: 'Com o painel «EM CARGA», o lugar é só para veículos elétricos enquanto carregam: o elétrico que não está a carregar também leva auto.' + DONO + ' Num parque ou zona de estacionamento, o artigo é o 71.º n.º 1 c), com a mesma coima (DL 93/2025, art.º 20.º n.º 8).' },
    { v: 'e50g', grp: 'e50', t: 'Veículo agrícola, máquina industrial, reboque ou semirreboque não atrelado, fora dos parques destinados', vi: 'Art.º 50.º n.º 1 g)', pu: 'Art.º 50.º n.º 2', min: 30, max: 150 },
    { v: 'e50h', grp: 'e50', t: 'Em zona de estacionamento de duração limitada, sem cumprir o regulamento', vi: 'Art.º 50.º n.º 1 h)', pu: 'Art.º 50.º n.º 2', min: 30, max: 150 },
    { v: 'e50i', grp: 'e50', t: 'Em parque de estacionamento, com informação de venda do veículo (ex.: «vende-se»)', vi: 'Art.º 50.º n.º 1 i)', pu: 'Art.º 50.º n.º 2', min: 60, max: 300 },
    { v: 'e70', grp: 'parque', t: 'Num local de estacionamento assinalado, transitou ou atravessou as linhas de demarcação para outro fim que não estacionar', vi: 'Art.º 70.º n.º 1', pu: 'Art.º 70.º n.º 5', min: 30, max: 150, cod: '1.86.070.01.01' },
    { v: 'e71a', grp: 'parque', t: 'Estacionou veículo destinado à venda de artigos ou a publicidade', vi: 'Art.º 71.º n.º 1 a)', pu: 'Art.º 71.º n.º 2 b)', min: 60, max: 300, cod: '1.86.071.01.01' },
    { v: 'e71b', grp: 'parque', t: 'Estacionou automóvel pesado de transporte público, fora de serviço', vi: 'Art.º 71.º n.º 1 b)', pu: 'Art.º 71.º n.º 2 a)', min: 30, max: 150, nota: 'Salvo as exceções dos regulamentos locais.' },
    { v: 'e71c', grp: 'parque', t: 'Estacionou num parque, zona ou lugar afeto a outra categoria de veículos (ex.: lugar de motociclos)', vi: 'Art.º 71.º n.º 1 c)', pu: 'Art.º 71.º n.º 2 b)', min: 60, max: 300, cod: '1.86.071.01.04' },
    { v: 'e71d', grp: 'parque', t: 'Passou do tempo permitido ou não pagou a taxa', vi: 'Art.º 71.º n.º 1 d)', pu: 'Art.º 71.º n.º 2 a)', min: 30, max: 150,
      nota: 'Pode ser removido se for estacionamento indevido ou abusivo: em zona paga, sem pagar ou mais de 2 horas além do tempo pago; em parque, 5 dias de taxas por pagar (art.º 163.º n.º 1 b) a d) e art.º 164.º n.º 1 a).' },
    { v: 'e78a', grp: 'coex', t: 'Estacionou numa zona de coexistência, fora dos locais autorizados por sinalização', vi: 'Art.º 78.º-A n.º 1 e)', pu: 'Art.º 78.º-A n.º 3', min: 60, max: 300 },
    { v: 'e48_6', grp: 'auto', t: 'Autocaravana estacionada na Rede Natura 2000, em paisagem protegida ou na orla costeira (POOC), fora dos locais autorizados', vi: 'Art.º 48.º n.º 6', pu: 'Art.º 48.º n.º 9', min: 60, max: 300,
      nota: 'Estacionamento nestas áreas: art.º 48.º n.º 6.' + DONO + ' Se for pernoita (com ocupantes, das 22:00 às 7:00) ou aparcamento (a ocupar mais do que o perímetro do veículo), veja a opção do art.º 50.º-A (€120 a €600). Numa codificação aparece €30 a €150 para «similar a autocaravana» na Rede Natura; o art.º 48.º n.º 9 diz €60 a €300: a confirmar.' + CONF },
    { v: 'e48_7', grp: 'auto', t: 'Autocaravana: campismo na via pública, despejo de resíduos ou águas fora dos locais próprios, ou ocupação maior do que o perímetro do veículo', vi: 'Art.º 48.º n.º 7 a), b) ou c)', pu: 'Art.º 48.º n.º 8', min: 30, max: 150 },
    { v: 'e50A_1', grp: 'auto', t: 'Autocaravana: pernoita ou aparcamento na Rede Natura 2000, em área protegida ou na orla costeira (POOC), fora dos locais autorizados', vi: 'Art.º 50.º-A n.º 1', pu: 'Art.º 50.º-A n.º 4', min: 120, max: 600,
      nota: 'Pernoita: permanência com ocupantes entre as 22:00 e as 7:00. Aparcamento: ocupar mais espaço do que o perímetro do veículo (art.º 50.º-A n.º 3). O agravamento de 50 % do n.º 9 (registo na plataforma eletrónica) fica a confirmar, porque depende de a plataforma existir.' + CONF },
    { v: 'e50A_2', grp: 'auto', t: 'Autocaravana: pernoita por mais de 48 horas no mesmo município (onde não há regulamento municipal), fora dos locais autorizados', vi: 'Art.º 50.º-A n.º 2', pu: 'Art.º 50.º-A n.º 4', min: 60, max: 300,
      nota: 'Só vale onde não houver regulamento municipal para a pernoita; nos locais expressamente autorizados não há limite (art.º 50.º-A n.º 2).' },
    { v: 'e164', grp: 'bloq', t: 'Desbloqueou o veículo sem ser pelas autoridades', vi: 'Art.º 164.º n.º 5', pu: 'Art.º 164.º n.º 5', min: 300, max: 1500, cod: '1.86.164.05.01', quem: true,
      nota: 'Responde quem fez o desbloqueamento (art.º 164.º n.º 5). Se estragar o bloqueador, comete também o crime de dano (Código Penal, art.º 212.º).' + DONO }
  ];
  // Sinais (RST). vi: infringido; pu: pune; g: gravidade fora de autoestrada; ae: muda em autoestrada ('mg') ou também com mais de uma via em cada sentido ('mg2')
  const SINAIS = [
    { v: 'B2', t: 'STOP (sinal B2): não parou', vi: 'Art.º 21.º do RST (sinal B2)', pu: 'Art.º 23.º a) do RST', min: 120, max: 600, g: 'mg', cod: '3.89.021.01.04', gt: 'Art.º 146.º n)' },
    { v: 'B1', t: 'Cedência de passagem (sinal B1): não cedeu a passagem', vi: 'Art.º 21.º do RST (sinal B1)', pu: 'Art.º 23.º a) do RST', min: 120, max: 600, g: 'grave', cod: '2.89.021.01.01', codAe: '3.89.021.01.02 (autoestrada) / 3.89.021.01.03 (via equiparada)', gt: 'Art.º 145.º n.º 1 f)', ae: 'mg' },
    { v: 'B5', t: 'Estreitamento (sinal B5): não cedeu a passagem a quem vinha em sentido contrário', vi: 'Art.º 21.º do RST (sinal B5)', pu: 'Art.º 23.º b) do RST', min: 60, max: 300, g: 'grave', cod: '2.89.021.01.05', gt: 'Art.º 145.º n.º 1 f)', ae: 'mg' },
    { v: 'C1', t: 'Sentido proibido (sinal C1)', vi: 'Art.º 24.º do RST (sinal C1)', pu: 'Art.º 26.º n.º 1 do RST', min: 60, max: 300, g: 'grave', cod: '2.89.024.01.01', gt: 'Art.º 145.º n.º 1 a)', ae: 'mg2',
      nota: 'Trânsito em sentido oposto ao estabelecido (art.º 145.º n.º 1 a): grave.' + DONO + ' Com painel adicional «exceto…» é leve.' },
    { v: 'C2', t: 'Trânsito proibido nos dois sentidos (sinal C2)', vi: 'Art.º 24.º do RST (sinal C2)', pu: 'Art.º 26.º n.º 1 do RST', min: 60, max: 300, g: 'leve', cod: '1.89.024.01.03' },
    { v: 'C11a', t: 'Proibido virar à direita (sinal C11a)', vi: 'Art.º 24.º do RST (sinal C11a)', pu: 'Art.º 26.º n.º 1 do RST', min: 60, max: 300, g: 'grave', cod: '2.89.024.01.37', codAe: '3.89.024.01.39 (autoestrada) / 3.89.024.01.40 (via equiparada)', gt: 'Art.º 145.º n.º 1 f)', ae: 'mg',
      nota: 'Desrespeito dos sinais relativos à mudança de direção (art.º 145.º n.º 1 f).' + DONO },
    { v: 'C11b', t: 'Proibido virar à esquerda (sinal C11b)', vi: 'Art.º 24.º do RST (sinal C11b)', pu: 'Art.º 26.º n.º 1 do RST', min: 60, max: 300, g: 'grave', gt: 'Art.º 145.º n.º 1 f)', ae: 'mg', cod: '2.89.024.01.38',
      nota: 'Desrespeito dos sinais relativos à mudança de direção (art.º 145.º n.º 1 f).' + DONO },
    { v: 'C12', t: 'Proibida a inversão do sentido de marcha (sinal C12)', vi: 'Art.º 24.º do RST (sinal C12)', pu: 'Art.º 26.º n.º 1 do RST', min: 60, max: 300, g: 'grave', gt: 'Art.º 145.º n.º 1 f)', ae: 'mg', cod: '2.89.024.01.41', nota: 'Grave.' + DONO },
    { v: 'C14', t: 'Proibição de ultrapassar (sinal C14a)', vi: 'Art.º 24.º do RST (sinal C14a)', pu: 'Art.º 26.º n.º 1 do RST', min: 60, max: 300, g: 'grave', cod: '2.89.024.01.42', codAe: '3.89.024.01.45 (autoestrada) / 3.89.024.01.48 (via equiparada)', gt: 'Art.º 145.º n.º 1 f)', ae: 'mg',
      nota: 'Não proíbe ultrapassar velocípedes, ciclomotores de duas rodas e motociclos de duas rodas sem carro lateral.' },
    { v: 'M1t', t: 'Linha contínua a separar os sentidos (M1): passou para o outro lado ou circulou em desrespeito', vi: 'Art.º 60.º n.º 1 do RST (marca M1)', pu: 'Art.º 65.º a) do RST', min: 120, max: 600, g: 'mg', cod: '3.89.060.01.04 (M1) / 3.89.060.01.10 (M3)', gt: 'Art.º 146.º o)',
      nota: 'Também a linha mista com o mesmo significado (M3) e as duas linhas contínuas (art.º 60.º n.º 2).' },
    { v: 'M1p', t: 'Linha contínua a separar os sentidos (M1): só pisou a linha', vi: 'Art.º 60.º n.º 1 do RST (marca M1)', pu: 'Art.º 65.º a) do RST', min: 120, max: 600, g: 'leve', cod: '1.89.060.01.03', nota: 'Só pisar é leve.' + DONO },
    { v: 'M3p', t: 'Linha mista a separar os sentidos (M3), com a contínua do lado do condutor: só pisou a linha', vi: 'Art.º 60.º n.º 1 do RST (marca M3)', pu: 'Art.º 65.º a) do RST', min: 120, max: 600, g: 'leve', cod: '1.89.060.01.09', nota: 'Só pisar é leve.' + DONO },
    { v: 'M1v', t: 'Linha contínua entre vias do mesmo sentido (M1): pisou ou passou', vi: 'Art.º 60.º n.º 1 do RST (marca M1)', pu: 'Art.º 65.º b) do RST', min: 60, max: 300, g: 'leve', cod: '1.89.060.01.01 (pisou) / 1.89.060.01.02 (transpôs)' },
    { v: 'S1v', t: 'Semáforo: passou com luz vermelha', vi: 'Art.º 69.º n.º 1 a) do RST', pu: 'Art.º 76.º a) i) do RST', min: 120, max: 600, g: 'mg', cod: '3.89.069.01.01', gt: 'Art.º 146.º l)',
      nota: 'Seta vermelha (sinal S2): art.º 69.º n.º 2 a), mesma coima.' },
    { v: 'S1a', t: 'Semáforo: entrou com luz amarela, podendo parar em segurança', vi: 'Art.º 69.º n.º 1 b) do RST', pu: 'Art.º 76.º b) i) do RST', min: 60, max: 300, g: 'leve', cod: '1.89.069.01.02' },
    { v: 'AGp', t: 'Agente a regular o trânsito: não parou ao sinal de paragem', vi: 'Art.º 103.º a), b) ou c) do RST', pu: 'Art.º 4.º n.º 3 do Código da Estrada (por remissão do art.º 104.º do RST)', min: 500, max: 2500, g: 'mg', cod: '3.89.103.01.01 (de frente) / 3.89.103.01.02 (da retaguarda) / 3.89.103.01.03 (de frente e da retaguarda)', gt: 'Art.º 146.º l)',
      nota: 'O art.º 104.º do RST manda aplicar o n.º 2 do art.º 4.º (€120 a €600); o n.º 3 do art.º 4.º e as orientações dão €500 a €2500 para o sinal de paragem, e o art.º 146.º l) dá muito grave.' + CONF },
    { v: 'AGa', t: 'Agente a regular o trânsito: desrespeitou o gesto para avançar', vi: 'Art.º 4.º n.º 1 do Código da Estrada (art.º 103.º d), e) ou f) do RST)', pu: 'Art.º 4.º n.º 2 do Código da Estrada', min: 120, max: 600, g: 'leve' },
    { v: 'AGf', t: 'Fiscalização: não parou ao sinal de paragem do agente', vi: 'Art.º 4.º n.º 1 do Código da Estrada', pu: 'Art.º 4.º n.º 3 do Código da Estrada', min: 500, max: 2500, g: 'mg', gt: 'Art.º 146.º l)' }
  ];
  // v355: os restantes sinais do RST (texto atual do RST no Diário da República: art.os 24.º, 26.º, 27.º, 29.º, 60.º a 65.º, 69.º a 76.º)
  // e as proibições de estacionamento sinalizadas do Código da Estrada (art.os 49.º e 50.º). O que não está certo fica «a confirmar».
  const P26 = 'Art.º 26.º n.º 1 do RST', P29 = 'Art.º 29.º n.º 1 do RST';
  const proib = (v, t, extra) => Object.assign({ v, t, vi: `Art.º 24.º do RST (sinal ${v})`, pu: P26, min: 60, max: 300, g: 'leve' }, extra || {});
  const obrig = (v, t, extra) => Object.assign({ v, t, vi: `Art.º 27.º do RST (sinal ${v})`, pu: P29, min: 60, max: 300, g: 'leve' }, extra || {});
  // Setas (D1, D2, D3, M15, S2 e S4): leves, como na codificação (decisão do dono, v424)
  const NOTA_SETA = 'Leve, como na codificação. Há orientações que a consideram grave (art.º 145.º n.º 1 f), sinais relativos à mudança de direção ou à posição de marcha).';
  SINAIS.push(
    proib('C3a', 'Trânsito proibido a automóveis e motociclos com carro (sinal C3a)', { cod: '1.89.024.01.04' }),
    proib('C3b', 'Trânsito proibido a automóveis pesados (sinal C3b)', { cod: '1.89.024.01.05' }),
    proib('C3c', 'Trânsito proibido a automóveis de mercadorias (sinal C3c)', { cod: '1.89.024.01.06' }),
    proib('C3d', 'Trânsito proibido a automóveis de mercadorias de peso total superior ao indicado (sinal C3d)', { cod: '1.89.024.01.07' }),
    proib('C3e', 'Trânsito proibido a motociclos simples (sinal C3e)', { cod: '1.89.024.01.08' }),
    proib('C3f', 'Trânsito proibido a ciclomotores e quadriciclos ligeiros (sinal C3f)', { cod: '1.89.024.01.09' }),
    proib('C3g', 'Trânsito proibido a velocípedes (sinal C3g)', { cod: '1.89.024.01.10' }),
    proib('C3h', 'Trânsito proibido a veículos agrícolas (sinal C3h)', { cod: '1.89.024.01.11' }),
    proib('C3i', 'Trânsito proibido a veículos de tração animal (sinal C3i)', { cod: '1.89.024.01.12' }),
    proib('C3j', 'Trânsito proibido a carros de mão (sinal C3j)', { cod: '1.89.024.01.13', pu: 'Art.º 26.º n.º 2 do RST', min: 10, max: 50,
      nota: 'Quem conduz um carro de mão é equiparado a peão (art.º 104.º a) do Código da Estrada): coima dos peões (art.º 26.º n.º 2 do RST).' }),
    proib('C3m', 'Trânsito proibido a cavaleiros (sinal C3m)', { cod: '1.89.024.01.15' }),
    proib('C3n', 'Trânsito proibido a veículos com reboque (sinal C3n)', { cod: '1.89.024.01.16' }),
    proib('C3o', 'Trânsito proibido a veículos com reboque de dois ou mais eixos (sinal C3o)', { cod: '1.89.024.01.17' }),
    proib('C3p', 'Trânsito proibido a veículos que transportam mercadorias perigosas (sinal C3p)', { cod: '1.89.024.01.18' }),
    proib('C3q', 'Trânsito proibido a veículos que transportam produtos facilmente inflamáveis ou explosivos (sinal C3q)', { cod: '1.89.024.01.19' }),
    proib('C3r', 'Trânsito proibido a veículos que transportam produtos que podem poluir as águas (sinal C3r)', { cod: '1.89.024.01.20' }),
    proib('C4a', 'Trânsito proibido a automóveis e motociclos (sinal C4a)', { cod: '1.89.024.01.21' }),
    proib('C4b', 'Trânsito proibido a automóveis de mercadorias e a veículos a motor com reboque (sinal C4b)', { cod: '1.89.024.01.22' }),
    proib('C4c', 'Trânsito proibido a automóveis, motociclos e veículos de tração animal (sinal C4c)', { cod: '1.89.024.01.23' }),
    proib('C4d', 'Trânsito proibido a automóveis de mercadorias e a veículos de tração animal (sinal C4d)', { cod: '1.89.024.01.24' }),
    proib('C4e', 'Trânsito proibido a peões, animais e veículos que não sejam automóveis ou motociclos (sinal C4e)', { cod: '1.89.024.01.27 (veículos) / 1.89.024.01.26 (animais)', nota: 'Peão: €10 a €50 (art.º 26.º n.º 2 do RST), código 1.89.024.01.25. Também ciclomotores, motociclos e triciclos até 50 cm³, quadriciclos, veículos agrícolas e veículos que não atinjam mais de 60 km/h (art.º 24.º do RST).' }),
    proib('C4f', 'Trânsito proibido a veículos de duas rodas (sinal C4f)', { cod: '1.89.024.01.28' }),
    proib('C5', 'Trânsito proibido a veículos de peso por eixo superior ao indicado (sinal C5)', { cod: '1.89.024.01.29' }),
    proib('C6', 'Trânsito proibido a veículos de peso total superior ao indicado (sinal C6)', { cod: '1.89.024.01.30' }),
    proib('C7', 'Trânsito proibido a veículos de comprimento superior ao indicado (sinal C7)', { cod: '1.89.024.01.31' }),
    proib('C8', 'Trânsito proibido a veículos de largura superior à indicada (sinal C8)', { cod: '1.89.024.01.32' }),
    proib('C9', 'Trânsito proibido a veículos de altura superior à indicada (sinal C9)', { cod: '1.89.024.01.33' }),
    { v: 'C10', t: 'Transitou a menos da distância indicada do veículo da frente (sinal C10)', vi: 'Art.º 24.º do RST (sinal C10) e art.º 18.º n.º 1', pu: 'Art.º 18.º n.º 4', min: 60, max: 300, g: 'grave', cod: '2.89.024.01.34', codAe: '3.89.024.01.35 (autoestrada) / 3.89.024.01.36 (via equiparada)', gt: 'Art.º 145.º n.º 1 f)', ae: 'mg',
      nota: 'Distância entre veículos: o Código da Estrada tem sanção própria (art.º 18.º n.º 4), que se aplica em vez da do RST (art.º 26.º n.º 1 do RST: «se outra sanção não estiver prevista»).' },
    proib('C14b', 'Ultrapassagem por automóvel pesado, proibida pelo sinal C14b', { cod: '2.89.024.01.43', codAe: '3.89.024.01.46 (autoestrada) / 3.89.024.01.49 (via equiparada)', g: 'grave', gt: 'Art.º 145.º n.º 1 f)', ae: 'mg' }),
    proib('C14c', 'Ultrapassagem por motociclo ou ciclomotor, proibida pelo sinal C14c', { cod: '2.89.024.01.44', codAe: '3.89.024.01.47 (autoestrada) / 3.89.024.01.50 (via equiparada)', g: 'grave', gt: 'Art.º 145.º n.º 1 f)', ae: 'mg', nota: 'O sinal C14c vale para motociclos, ciclomotores, triciclos, quadriciclos e velocípedes.' }),
    proib('C17', 'Usou sinais sonoros onde são proibidos (sinal C17)', { cod: '1.89.024.01.53' }),
    proib('C18', 'Não parou no posto da alfândega (sinal C18)', { cod: '1.89.024.01.54' }),
    proib('C19', 'Não parou na paragem obrigatória indicada no sinal (portagem ou controlo de acesso, sinal C19)', { cod: '1.89.024.01.55', nota: 'Gravidade: não é o STOP dos cruzamentos (art.º 146.º n), por isso fica leve.' + CONF }),
    proib('C15', 'Estacionou onde o estacionamento é proibido (sinal C15)', { cod: '1.89.024.01.51', min: 30, max: 150, nota: 'Se o local também for proibido pelo Código da Estrada (ex.: passeio, passadeira, lugar reservado), aplica-se o artigo do Código.' }),
    proib('C16', 'Parou ou estacionou onde a paragem e o estacionamento são proibidos (sinal C16)', { cod: '1.89.024.01.52', min: 30, max: 150, nota: 'Se o local também for proibido pelo Código da Estrada (ex.: passeio, passadeira, lugar reservado), aplica-se o artigo do Código.' }),
    { v: 'Pdef', t: 'Parou ou estacionou em lugar reservado a pessoa com deficiência, sem estar autorizado', vi: 'Art.º 50.º n.º 1 f)', pu: 'Art.º 50.º n.º 2', min: 60, max: 300, g: 'grave', gt: 'Art.º 145.º n.º 1 q)',
      nota: 'Lugar sinalizado com o símbolo de acessibilidade (DL 307/2003).' },
    { v: 'Pres', t: 'Estacionou em lugar reservado, por sinalização, a determinados veículos (ex.: polícia, táxis, motociclos, cargas e descargas)', vi: 'Art.º 50.º n.º 1 f)', pu: 'Art.º 50.º n.º 2', min: 60, max: 300, g: 'leve',
      nota: 'Lugares de carregamento de veículos elétricos: se há regime próprio, a confirmar.' + CONF },
    { v: 'Pbus', t: 'Parou ou estacionou junto à paragem de transporte coletivo (a menos de 5 m para a frente e 25 m para trás; 6 m para trás se for elétrico)', vi: 'Art.º 49.º n.º 1 c)', pu: 'Art.º 49.º n.º 3', min: 30, max: 150, g: 'leve' },
    obrig('D1', 'Não seguiu o sentido obrigatório (sinais D1a a D1e)', { cod: '1.89.027.01.01 (D1a) / 1.89.027.01.02 (D1b) / 1.89.027.01.03 (D1c) / 1.89.027.01.04 (D1d) / 1.89.027.01.05 (D1e)', nota: NOTA_SETA }),
    obrig('D2', 'Não seguiu um dos sentidos obrigatórios possíveis (sinais D2a a D2c)', { cod: '1.89.027.01.06 (D2a) / 1.89.027.01.07 (D2b) / 1.89.027.01.08 (D2c)', nota: NOTA_SETA }),
    obrig('D3', 'Não contornou a placa ou o obstáculo pelo lado indicado (sinais D3a e D3b)', { cod: '1.89.027.01.09 (D3a, placa) / 1.89.027.01.10 (D3a, obstáculo) / 1.89.027.01.11 (D3b, placa) / 1.89.027.01.12 (D3b, obstáculo)', nota: NOTA_SETA }),
    obrig('D4', 'Rotunda: não circulou no sentido giratório (sinal D4)', { g: 'grave', gt: 'Art.º 145.º n.º 1 a)', ae: 'mg2', nota: 'Circular na rotunda ao contrário é trânsito em sentido oposto ao estabelecido (art.º 145.º n.º 1 a).' + CONF }),
    obrig('D5a', 'Automóvel de mercadorias fora da via obrigatória (sinal D5a)', { cod: '1.89.027.01.13' }),
    obrig('D5b', 'Automóvel pesado fora da via obrigatória (sinal D5b)', { cod: '1.89.027.01.14' }),
    obrig('D5c', 'Motociclo fora da via obrigatória (sinal D5c)', { cod: '1.89.027.01.15' }),
    obrig('D6', 'Circulou na via reservada a transportes públicos (BUS) sem poder (sinal D6)', { cod: '1.89.027.01.16', min: 120, max: 600, nota: 'Podem usar a via BUS: transporte público regular de passageiros, táxis, veículos em socorro ou serviço urgente assinalando a marcha e veículos em missão de polícia (art.º 27.º do RST). O Código também permite motociclos e triciclos (art.º 77.º n.º 3) e a entrada, na extensão estritamente necessária, para garagens, propriedades e estacionamento (n.º 2).' }),
    obrig('D6a', 'Circulou na via reservada a veículos com duas ou mais pessoas, só com o condutor (sinal D6a)', { cod: '1.89.027.01.17', min: 120, max: 600 }),
    obrig('D8', 'Circulou abaixo da velocidade mínima obrigatória (sinal D8)', { cod: '1.89.027.01.26' }),
    obrig('D9', 'Circulou sem correntes de neve onde são obrigatórias (sinal D9)', { cod: '1.89.027.01.27' }),
    obrig('D10', 'Circulou sem os médios acesos onde são obrigatórios (sinal D10)', { cod: '1.89.027.01.28' }),
    { v: 'M2', t: 'Linha descontínua (M2): circulou sobre a linha ou transpô-la sem ser para fazer uma manobra', vi: 'Art.º 60.º n.º 1 do RST (marca M2)', pu: 'Art.º 65.º c) do RST', min: 30, max: 150, g: 'leve', cod: '1.89.060.01.05 (pisou) / 1.89.060.01.06 (transpôs)' },
    { v: 'M7', t: 'Corredor BUS delimitado por linha contínua larga (M7): pisou ou transpôs a linha', vi: 'Art.º 60.º n.º 1 do RST (marca M7)', pu: 'Art.º 65.º b) do RST', min: 60, max: 300, g: 'leve', cod: '1.89.060.01.19 (pisou) / 1.89.060.01.20 (transpôs)', nota: 'Se a linha também separa sentidos de trânsito: €120 a €600 (art.º 65.º a).' },
    { v: 'M8', t: 'Linha de paragem (M8 ou M8a «STOP»): não parou antes da linha', vi: 'Art.º 61.º do RST (marca M8)', pu: 'Art.º 65.º b) do RST', min: 60, max: 300, g: 'leve', cod: '1.89.061.01.01 (M8) / 1.89.061.01.02 (M8a)', nota: 'Se não parou de todo no STOP do cruzamento, é o sinal B2 (muito grave).' },
    { v: 'M9', t: 'Linha de cedência de passagem (M9): não parou antes da linha, quando tinha de ceder', vi: 'Art.º 61.º do RST (marca M9)', pu: 'Art.º 65.º c) do RST', min: 30, max: 150, g: 'leve', cod: '1.89.061.01.03 (M9) / 1.89.061.01.04 (M9a)', nota: 'Se não cedeu a passagem, é o sinal B1.' },
    { v: 'M11', t: 'Parou ou estacionou na passagem assinalada para peões ou velocípedes, sem impedir a passagem de peões', vi: 'Art.º 49.º n.º 1 d)', pu: 'Art.º 49.º n.º 3', min: 30, max: 150, g: 'grave', gt: 'Art.º 145.º n.º 1 o)',
      nota: 'Na passagem para peões, impedindo a passagem de peões: €60 a €300, grave. A menos de 5 m antes da passagem: €30 a €150, leve. Estes casos estão separados na infração «🅿️ Paragem e estacionamento».' + DONO },
    { v: 'M12', t: 'Linha amarela contínua junto ao limite da faixa ou no passeio (M12): parou ou estacionou', vi: 'Art.º 62.º n.º 1 do RST (marca M12)', pu: 'Art.º 65.º do RST', min: 30, max: 150, g: 'leve', nota: 'O art.º 65.º do RST não refere a marca M12: a coima fica a confirmar.' + CONF },
    { v: 'M13', t: 'Linha amarela descontínua (M13): estacionou', vi: 'Art.º 62.º n.º 1 do RST (marca M13)', pu: 'Art.º 65.º c) do RST', min: 30, max: 150, g: 'leve', cod: '1.89.062.01.01 (M13) / 1.89.062.01.02 (M13a)' },
    { v: 'M14', t: 'Linha amarela em ziguezague (M14): estacionou', vi: 'Art.º 62.º n.º 1 do RST (marca M14)', pu: 'Art.º 65.º c) do RST', min: 30, max: 150, g: 'leve', cod: '1.89.062.01.03' },
    { v: 'M14a', t: 'Lugar de cargas e descargas (M14a): parou ou estacionou sem estar a carregar ou descarregar', vi: 'Art.º 62.º n.º 1 do RST (marca M14a)', pu: 'Art.º 65.º c) do RST', min: 30, max: 150, g: 'leve', cod: '1.89.062.01.04 (paragem) / 1.89.062.01.05 (estacionamento)' },
    { v: 'M15', t: 'Setas de seleção (M15), em via delimitada por linhas contínuas: não seguiu o sentido indicado', vi: 'Art.º 63.º n.º 1 do RST (marca M15)', pu: 'Art.º 65.º c) do RST', min: 30, max: 150, g: 'leve', cod: '1.89.063.01.01', nota: NOTA_SETA },
    { v: 'M17', t: 'Raias oblíquas delimitadas por linha contínua (M17): entrou na área', vi: 'Art.º 64.º n.º 1 do RST (marca M17)', pu: 'Art.º 65.º b) do RST', min: 60, max: 300, g: 'leve', cod: '1.89.064.01.01',
      nota: 'Em via de trânsito delimitada por linhas contínuas: €60 a €300 (art.º 65.º b); a codificação diz €30 a €150, mas a lei põe esta marca na alínea b). Fora dessas vias: €30 a €150 (art.º 65.º c), sem código próprio na codificação.' },
    { v: 'M17b', t: 'Cruzamento facilmente congestionável (quadrícula amarela, M17b): entrou e ficou parado dentro da área', vi: 'Art.º 64.º n.º 1 do RST (marca M17b)', pu: 'Art.º 65.º b) do RST', min: 60, max: 300, g: 'leve', cod: '1.89.064.01.02' },
    { v: 'S2v', t: 'Semáforo com seta: passou com a seta vermelha (sinal S2)', vi: 'Art.º 69.º n.º 2 a) do RST', pu: 'Art.º 76.º a) i) do RST', min: 120, max: 600, g: 'mg', cod: '3.89.069.02.01 (seta negra em fundo vermelho) / 3.89.069.02.04 (seta vermelha em fundo negro)', gt: 'Art.º 146.º l)' },
    { v: 'S2a', t: 'Semáforo com seta: entrou com a seta amarela, podendo parar em segurança (sinal S2)', vi: 'Art.º 69.º n.º 2 b) do RST', pu: 'Art.º 76.º b) i) do RST', min: 60, max: 300, g: 'leve', cod: '1.89.069.02.02 (seta negra em fundo amarelo) / 1.89.069.02.05 (seta amarela em fundo negro)' },
    { v: 'S2d', t: 'Semáforo com seta verde (S2 ou S4): não seguiu a direção da seta', vi: 'Art.º 69.º n.º 2 c) e art.º 70.º n.º 1 do RST', pu: 'Art.º 76.º a) ii) do RST', min: 120, max: 600, g: 'leve',
      cod: '1.89.069.02.03 ou 1.89.069.02.06 (S2) / 1.89.070.01.01 a 1.89.070.01.04 (S4)', nota: NOTA_SETA },
    { v: 'S5', t: 'Luz amarela intermitente (S5, S6 ou S7): passou sem especial prudência', vi: 'Art.º 71.º n.º 1 do RST', pu: 'Art.º 76.º b) ii) do RST', min: 60, max: 300, g: 'leve', cod: '1.89.071.01.01 (S5) / 1.89.071.01.02 ou 1.89.071.01.03 (S6) / 1.89.071.01.04 (S7)' },
    { v: 'S8', t: 'Luz vermelha intermitente (S8: passagem de nível, ponte móvel, bombeiros ou ambulâncias): não parou', vi: 'Art.º 71.º n.º 2 e n.º 3 do RST', pu: 'Art.º 76.º a) iii) do RST', min: 120, max: 600, g: 'mg', gt: 'Art.º 146.º l)',
      nota: 'Muito grave por ser luz vermelha de regulação do trânsito (art.º 146.º l).' + CONF },
    { v: 'S16', t: 'Sinal para transportes coletivos (S16): o autocarro passou com a barra horizontal (passagem proibida)', vi: 'Art.º 73.º n.º 1 b) do RST', pu: 'Art.º 76.º a) iv) do RST', min: 120, max: 600, g: 'leve', cod: '1.89.073.01.01' }
  );

  // Grelha dos sinais: grupo, nome curto e desenho de cada um
  const GRUPOS_SINAIS = [['ced', '🔻 Cedência de passagem'], ['proib', '⛔ Proibição'], ['obr', '🔵 Obrigação'], ['estac', '🅿️ Estacionamento e paragem'], ['marcas', '🛣️ Marcas na estrada'], ['luz', '🚦 Semáforos'], ['agente', '👮 Agente']];
  const VIS = {
    B1: ['ced', 'Cedência de passagem', 'ced'], B2: ['ced', 'STOP', 'stop'], B5: ['ced', 'Estreitamento: ceder', 'B5'],
    C1: ['proib', 'Sentido proibido', 'C1'], C2: ['proib', 'Trânsito proibido', 'C2'], C3a: ['proib', 'Automóveis e motos c/ carro', 'p:car'],
    C3b: ['proib', 'Pesados', 'p:truck'], C3c: ['proib', 'Mercadorias', 'p:van'], C3d: ['proib', 'Mercadorias > …t', 'p:truck:3,5t'], C3e: ['proib', 'Motociclos', 'p:moto'],
    C3f: ['proib', 'Ciclomotores', 'p:ciclo'], C3g: ['proib', 'Velocípedes', 'p:bike'], C3h: ['proib', 'Agrícolas', 'p:trator'], C3i: ['proib', 'Tração animal', 'p:e:🐴'],
    C3j: ['proib', 'Carros de mão', 'p:e:🛒'], C3m: ['proib', 'Cavaleiros', 'p:e:🏇'], C3n: ['proib', 'Com reboque', 'p:reboque'], C3o: ['proib', 'Reboque 2+ eixos', 'p:reboque2'],
    C3p: ['proib', 'Mercadorias perigosas', 'p:perig'], C3q: ['proib', 'Inflamáveis / explosivos', 'p:e:🔥'], C3r: ['proib', 'Poluentes das águas', 'p:e:💧'],
    C4a: ['proib', 'Automóveis e motociclos', 'p2:car:moto'], C4b: ['proib', 'Mercadorias e reboques', 'p2:truck:reboque'], C4c: ['proib', 'Autom., motos e tração animal', 'p2:car:e🐴'],
    C4d: ['proib', 'Mercadorias e tração animal', 'p2:truck:e🐴'], C4e: ['proib', 'Peões, animais e lentos', 'p2:pessoa:bike'], C4f: ['proib', 'Duas rodas', 'p2:bike:moto'],
    C5: ['proib', 'Peso por eixo', 't:2,4t'], C6: ['proib', 'Peso total', 't:5,5t'], C7: ['proib', 'Comprimento', 't:↔10 m'], C8: ['proib', 'Largura', 't:▸2 m◂'], C9: ['proib', 'Altura', 't:3,5 m'],
    C10: ['proib', 'Distância mínima', 'C10'], C11a: ['proib', 'Proibido virar à direita', 'C11a'], C11b: ['proib', 'Proibido virar à esquerda', 'C11b'], C12: ['proib', 'Proibido inverter', 'C12'],
    C14: ['proib', 'Proibido ultrapassar', 'u:car'], C14b: ['proib', 'Pesados: proibido ultrapassar', 'u:truck'], C14c: ['proib', 'Motos: proibido ultrapassar', 'u:moto'],
    C17: ['proib', 'Sinais sonoros', 'C17'], C18: ['proib', 'Alfândega', 'tb:ALFÂNDEGA'], C19: ['proib', 'Portagem / controlo', 'tb:PORTAGEM'],
    C15: ['estac', 'Estacionamento proibido', 'C15'], C16: ['estac', 'Paragem e estacionamento proibidos', 'C16'], Pdef: ['estac', 'Lugar de deficientes', 'P:♿'],
    Pres: ['estac', 'Lugar reservado', 'P:POLÍCIA'], Pbus: ['estac', 'Paragem de autocarro', 'Hbus'], M11: ['estac', 'Na passadeira', 'm:M11'],
    M12: ['estac', 'Linha amarela contínua', 'm:M12'], M13: ['estac', 'Linha amarela descontínua', 'm:M13'], M14: ['estac', 'Ziguezague', 'm:M14'], M14a: ['estac', 'Cargas e descargas', 'm:M14a'],
    D1: ['obr', 'Sentido obrigatório', 'o:dir'], D2: ['obr', 'Sentidos possíveis', 'o:d2'], D3: ['obr', 'Contornar a placa', 'o:d3'], D4: ['obr', 'Rotunda', 'o:rot'],
    D5a: ['obr', 'Via de mercadorias', 'o:truck'], D5b: ['obr', 'Via de pesados', 'o:truck'], D5c: ['obr', 'Via de motociclos', 'o:moto'], D6: ['obr', 'Via BUS', 'o:bus'],
    D6a: ['obr', 'Via 2+ ocupantes', 'o:t:2+'], D8: ['obr', 'Velocidade mínima', 'o:t:30'], D9: ['obr', 'Correntes de neve', 'o:e:❄️'], D10: ['obr', 'Médios acesos', 'o:farol'],
    M1t: ['marcas', 'Linha contínua: transpôs', 'm:M1'], M1p: ['marcas', 'Linha contínua: pisou', 'm:M1p'], M3p: ['marcas', 'Linha mista: pisou', 'm:M3'], M1v: ['marcas', 'Contínua entre vias', 'm:M1v'],
    M2: ['marcas', 'Linha descontínua', 'm:M2'], M7: ['marcas', 'Corredor BUS', 'm:M7'], M8: ['marcas', 'Linha de paragem', 'm:M8'], M9: ['marcas', 'Linha de cedência', 'm:M9'],
    M15: ['marcas', 'Setas de seleção', 'm:M15'], M17: ['marcas', 'Raias oblíquas', 'm:M17'], M17b: ['marcas', 'Quadrícula amarela', 'm:M17b'],
    S1v: ['luz', 'Luz vermelha', 'l:v'], S1a: ['luz', 'Luz amarela', 'l:a'], S2v: ['luz', 'Seta vermelha', 'l:sv'], S2a: ['luz', 'Seta amarela', 'l:sa'], S2d: ['luz', 'Direção da seta verde', 'l:sd'],
    S5: ['luz', 'Amarela intermitente', 'l:i'], S8: ['luz', 'Vermelha intermitente', 'l:vv'], S16: ['luz', 'Sinal BUS', 'l:bus'],
    AGp: ['agente', 'Não parou ao agente (trânsito)', 'a:p'], AGa: ['agente', 'Gesto para avançar', 'a:a'], AGf: ['agente', 'Não parou na fiscalização', 'a:f']
  };
  SINAIS.forEach(s => { const x = VIS[s.v]; if (x) { s.grp = x[0]; s.n = x[1]; s.d = x[2]; } });

  // Desenhos dos sinais (feitos aqui, com o aspeto do RST; sem imagens de fora)
  const PIC = {
    car: '<path d="M20 60 L25 47 Q27 41 33 41 L63 41 Q69 41 72 47 L77 54 Q82 55 82 60 L82 64 L18 64 L18 61Z"/><path d="M31 49 L34 45 L47 45 L47 53 L29 53Z M51 45 L62 45 L67 53 L51 53Z" fill="#fff"/><circle cx="32" cy="65" r="6"/><circle cx="68" cy="65" r="6"/>',
    truck: '<rect x="16" y="34" width="46" height="28"/><path d="M64 42 L74 42 L84 54 L84 62 L64 62Z"/><path d="M67 45 L73 45 L80 53 L67 53Z" fill="#fff"/><circle cx="29" cy="65" r="6"/><circle cx="73" cy="65" r="6"/>',
    van: '<path d="M18 40 L60 40 L60 62 L18 62Z M62 46 L72 46 L82 56 L82 62 L62 62Z"/><circle cx="30" cy="65" r="6"/><circle cx="71" cy="65" r="6"/>',
    moto: '<g fill="none" stroke="#000" stroke-width="5"><circle cx="29" cy="63" r="10"/><circle cx="72" cy="63" r="10"/><path d="M29 63 L45 48 L64 48 L72 63 M58 48 L64 38"/></g><circle cx="47" cy="30" r="6"/><path d="M45 36 L40 50 L56 47Z"/>',
    ciclo: '<g fill="none" stroke="#000" stroke-width="4"><circle cx="30" cy="63" r="10"/><circle cx="70" cy="63" r="10"/><path d="M30 63 L46 50 L62 50 L70 63 M60 50 L64 40 L70 40"/></g><rect x="40" y="52" width="14" height="9"/>',
    bike: '<g fill="none" stroke="#000" stroke-width="4"><circle cx="29" cy="62" r="12"/><circle cx="71" cy="62" r="12"/><path d="M29 62 L44 44 L62 44 L71 62 M44 44 L52 62 L62 44 M40 38 L48 38 M62 44 L60 36 L67 36"/></g>',
    pessoa: '<circle cx="50" cy="24" r="8"/><path d="M50 34 L50 58 M50 40 L37 52 M50 40 L63 52 M50 58 L40 78 M50 58 L60 78" stroke="#000" stroke-width="7" stroke-linecap="round" fill="none"/>',
    trator: '<circle cx="64" cy="60" r="14"/><circle cx="64" cy="60" r="5" fill="#fff"/><circle cx="28" cy="66" r="8"/><path d="M22 58 L22 46 L46 46 L50 34 L64 34 L64 46 L54 46 L50 58Z"/>',
    reboque: '<rect x="38" y="38" width="42" height="22"/><circle cx="59" cy="64" r="6"/><path d="M38 55 L18 55" stroke="#000" stroke-width="4"/>',
    reboque2: '<rect x="34" y="38" width="48" height="22"/><circle cx="48" cy="64" r="6"/><circle cx="68" cy="64" r="6"/><path d="M34 55 L16 55" stroke="#000" stroke-width="4"/>',
    perig: '<rect x="26" y="26" width="48" height="40" fill="#f97316" stroke="#000" stroke-width="3"/><rect x="30" y="66" width="40" height="8"/>',
    bus: '<rect x="16" y="34" width="68" height="28" rx="4"/><path d="M21 39 H33 V48 H21Z M36 39 H48 V48 H36Z M51 39 H63 V48 H51Z M66 39 H79 V48 H66Z" fill="#fff"/><circle cx="30" cy="64" r="6"/><circle cx="70" cy="64" r="6"/>',
    farol: '<path d="M54 28 Q80 30 80 50 Q80 70 54 72Z"/><path d="M20 36 L46 32 M20 46 L46 42 M20 56 L46 52 M20 66 L46 62" stroke-width="6" stroke-linecap="round"/>'
  };
  const SETA = 'M44 82 L44 40 L30 40 L50 16 L70 40 L56 40 L56 82Z';
  const VIRA = 'M36 84 L36 50 Q36 38 48 38 L60 38 L60 26 L80 44 L60 62 L60 50 L48 50 L48 84Z';
  const anel = (cor, fundo) => `<circle cx="50" cy="50" r="44" fill="${fundo || '#fff'}" stroke="${cor || '#d11'}" stroke-width="10"/>`;
  const risco = '<path d="M20 20 L80 80" stroke="#d11" stroke-width="9"/>';
  const pic = (k, s, x, y, cor) => {
    if (!k) return '';
    const corpo = k.startsWith('e') ? `<text x="50" y="64" font-size="40" text-anchor="middle">${k.replace(/^e:?/, '')}</text>` : (PIC[k] || '');
    return `<g transform="translate(${x || 0} ${y || 0}) translate(50 50) scale(${s || 0.72}) translate(-50 -50)" fill="${cor || '#000'}" stroke="${cor || '#000'}" stroke-width="0">${corpo.replace(/stroke="#000"/g, `stroke="${cor || '#000'}"`)}</g>`;
  };
  const txt = (t, y, tam, cor, peso) => `<text x="50" y="${y}" font-size="${tam}" font-weight="${peso || 800}" fill="${cor || '#000'}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif">${t}</text>`;
  const estrada = (dentro) => `<rect x="8" y="4" width="84" height="92" rx="6" fill="#8b919a"/>${dentro}`;
  // Código do sinal, como está no RST (só para mostrar)
  function codSinal(v) {
    const X = { C14: 'C14a', M1t: 'M1', M1p: 'M1', M1v: 'M1', M3p: 'M3', S1v: 'S1', S1a: 'S1', S2v: 'S2', S2a: 'S2', S2d: 'S2 / S4', S5: 'S5 a S7', D1: 'D1a a D1e', D2: 'D2a a D2c', D3: 'D3a, D3b', M8: 'M8, M8a', M11: 'M11', B2: 'B2', AGp: 'RST 103.º', AGa: 'RST 103.º', AGf: 'CE 4.º', Pdef: 'CE 50.º', Pres: 'CE 50.º', Pbus: 'CE 49.º' };
    return X[v] || v;
  }
  function svgSinal(d) {
    let c = '';
    const [k, a, b] = String(d || '').split(':');
    if (k === 'ced') c = '<path d="M8 14 L92 14 L50 90Z" fill="#fff" stroke="#d11" stroke-width="9" stroke-linejoin="round"/>';
    else if (k === 'stop') c = '<path d="M33 6 L67 6 L94 33 L94 67 L67 94 L33 94 L6 67 L6 33Z" fill="#d11" stroke="#fff" stroke-width="3"/>' + txt('STOP', 61, 29, '#fff');
    else if (k === 'B5') c = anel() + `<path d="M33 22 L33 70 L25 70 L37 84 L49 70 L41 70 L41 22Z"/><path d="M59 78 L59 30 L51 30 L63 16 L75 30 L67 30 L67 78Z" fill="#d11"/>`;
    else if (k === 'C1') c = '<circle cx="50" cy="50" r="46" fill="#d11"/><rect x="18" y="42" width="64" height="16" fill="#fff"/>';
    else if (k === 'C2') c = anel();
    else if (k === 'p') c = anel() + pic(a === 'e' ? 'e:' + b : a, 0.86) + (b && a !== 'e' ? txt(b, 82, 15) : '');
    else if (k === 'p2') c = anel() + pic(a, 0.5, 0, -15) + pic(b, 0.5, 0, 17) + risco;
    else if (k === 't') c = anel() + txt(a, 60, a.length > 4 ? 22 : 28);
    else if (k === 'tb') c = anel() + '<rect x="20" y="45" width="60" height="10" rx="5"/>' + txt(a, 38, a.length > 8 ? 10 : 11);
    else if (k === 'C10') c = anel() + pic('car', 0.3, -24, 8) + pic('car', 0.3, 24, 8) + txt('70 m', 44, 18);
    else if (k === 'C11a') c = anel() + `<path d="${VIRA}" transform="translate(50 50) scale(.7) translate(-50 -50)"/>` + risco;
    else if (k === 'C11b') c = anel() + `<path d="${VIRA}" transform="translate(50 50) scale(-.7 .7) translate(-50 -50)"/>` + risco;
    else if (k === 'C12') c = anel() + '<path d="M62 78 L62 42 Q62 26 48 26 Q34 26 34 42 L34 62 L26 62 L38 76 L50 62 L42 62 L42 42 Q42 34 48 34 Q54 34 54 42 L54 78Z" transform="translate(50 50) scale(-.85 .85) translate(-50 -50)"/>' + risco;
    else if (k === 'u') c = anel() + pic(a, 0.44, -18, 0, '#d11') + pic('car', 0.44, 18, 0);
    else if (k === 'C17') c = anel() + '<path d="M22 44 L44 44 L70 30 L70 70 L44 56 L22 56Z"/>' + risco;
    else if (k === 'C15') c = anel('#d11', '#1d4ed8') + risco;
    else if (k === 'C16') c = anel('#d11', '#1d4ed8') + risco + '<path d="M80 20 L20 80" stroke="#d11" stroke-width="9"/>';
    else if (k === 'P') c = '<rect x="12" y="4" width="76" height="62" rx="6" fill="#1d4ed8"/>' + txt('P', 56, 52, '#fff') + '<rect x="18" y="68" width="64" height="28" rx="4" fill="#fff" stroke="#000" stroke-width="2"/>' + txt(a, a.length > 2 ? 87 : 91, a.length > 2 ? 13 : 24);
    else if (k === 'Hbus') c = '<rect x="12" y="4" width="76" height="92" rx="6" fill="#1d4ed8"/><rect x="22" y="26" width="56" height="48" fill="#fff"/>' + pic('bus', 0.55);
    else if (k === 'o') {
      c = anel('#fff', '#1d4ed8').replace('stroke-width="10"', 'stroke-width="4"');
      if (a === 'dir') c += `<path d="${SETA}" fill="#fff" transform="rotate(90 50 50) translate(50 50) scale(.75) translate(-50 -50)"/>`;
      else if (a === 'd2') c += `<path d="${SETA}" fill="#fff" transform="translate(-8 0) translate(50 50) scale(.7) translate(-50 -50)"/><path d="${VIRA}" fill="#fff" transform="translate(8 6) translate(50 50) scale(.55) translate(-50 -50)"/>`;
      else if (a === 'd3') c += `<path d="${SETA}" fill="#fff" transform="rotate(135 50 50) translate(50 50) scale(.75) translate(-50 -50)"/>`;
      else if (a === 'rot') c += '<g fill="none" stroke="#fff" stroke-width="8"><path d="M50 22 A28 28 0 0 1 76 58"/><path d="M70 72 A28 28 0 0 1 26 64"/><path d="M24 52 A28 28 0 0 1 40 24"/></g><path d="M80 52 L74 66 L64 56Z M24 70 L22 56 L34 62Z M44 16 L42 30 L32 22Z" fill="#fff"/>';
      else if (a === 't') c += txt(b, 62, b.length > 2 ? 30 : 34, '#fff');
      else if (a === 'e') c += `<text x="50" y="64" font-size="40" text-anchor="middle">${b}</text>`;
      else c += pic(a, 0.8, 0, 0, '#fff');
    }
    else if (k === 'm') {
      const L = { M1: '<rect x="47" y="4" width="6" height="92" fill="#fff"/>', M1p: '<rect x="47" y="4" width="6" height="92" fill="#fff"/><rect x="38" y="40" width="24" height="34" rx="6" fill="#facc15" opacity=".9"/>',
        M3: '<rect x="44" y="4" width="5" height="92" fill="#fff"/><path d="M53 8 V26 M53 40 V58 M53 72 V90" stroke="#fff" stroke-width="5"/>',
        M1v: '<path d="M30 8 V26 M30 40 V58 M30 72 V90" stroke="#fff" stroke-width="4"/><rect x="62" y="4" width="5" height="92" fill="#fff"/>' + txt('↑', 40, 22, '#fff') + '<text x="80" y="40" font-size="22" fill="#fff" text-anchor="middle">↑</text>',
        M2: '<path d="M50 8 V26 M50 40 V58 M50 72 V90" stroke="#fff" stroke-width="5"/>',
        M7: '<rect x="56" y="4" width="9" height="92" fill="#fff"/><text x="78" y="60" font-size="12" font-weight="800" fill="#fff" text-anchor="middle" transform="rotate(-90 78 56)">BUS</text>',
        M8: '<rect x="8" y="56" width="84" height="7" fill="#fff"/>' + txt('STOP', 46, 18, '#fff'), M9: '<path d="M10 60 H22 M30 60 H42 M50 60 H62 M70 60 H82" stroke="#fff" stroke-width="6"/><path d="M38 30 L62 30 L50 48Z" fill="#fff"/>',
        M11: '<path d="M24 34 V66 M36 34 V66 M48 34 V66 M60 34 V66 M72 34 V66" stroke="#fff" stroke-width="7"/>',
        M12: '<rect x="80" y="4" width="5" height="92" fill="#facc15"/>', M13: '<path d="M82 8 V24 M82 36 V52 M82 64 V80" stroke="#facc15" stroke-width="5"/>',
        M14: '<path d="M82 6 L66 18 L82 30 L66 42 L82 54 L66 66 L82 78 L66 90" stroke="#facc15" stroke-width="4" fill="none"/>', M14a: '<rect x="56" y="18" width="26" height="64" fill="none" stroke="#facc15" stroke-width="4"/><path d="M56 18 L82 82 M82 18 L56 82" stroke="#facc15" stroke-width="3"/>',
        M15: '<path d="M44 90 L44 46 Q44 36 34 36 L30 36 L30 28 L16 40 L30 52 L30 44 L36 44 L36 90Z" fill="#fff" transform="translate(16 0)"/><rect x="10" y="4" width="4" height="92" fill="#fff"/><rect x="86" y="4" width="4" height="92" fill="#fff"/>',
        M17: '<path d="M30 6 L50 96 L70 6Z" fill="none" stroke="#fff" stroke-width="4"/><path d="M40 20 L60 34 M38 40 L62 56 M42 62 L58 74" stroke="#fff" stroke-width="5"/>',
        M17b: '<rect x="24" y="24" width="52" height="52" fill="none" stroke="#facc15" stroke-width="4"/><path d="M24 24 L76 76 M76 24 L24 76 M24 50 L50 24 L76 50 L50 76Z" stroke="#facc15" stroke-width="3" fill="none"/>' };
      c = estrada(L[a] || '');
    }
    else if (k === 'l') {
      const cx = (cor, y) => `<circle cx="50" cy="${y}" r="11" fill="${cor}"/>`;
      const apag = ['#3b1212', '#3b2e0d', '#0f2d17'];
      const caixa = '<rect x="32" y="4" width="36" height="92" rx="8" fill="#111"/>';
      const seta = (y, cor) => `<path d="M47 ${y + 8} V${y - 2} H42 L50 ${y - 10} L58 ${y - 2} H53 V${y + 8}Z" fill="${cor}"/>`;
      if (a === 'v') c = caixa + cx('#ef4444', 22) + cx(apag[1], 50) + cx(apag[2], 78);
      else if (a === 'a') c = caixa + cx(apag[0], 22) + cx('#facc15', 50) + cx(apag[2], 78);
      else if (a === 'sv') c = caixa + cx('#ef4444', 22) + seta(22, '#111') + cx(apag[1], 50) + cx(apag[2], 78);
      else if (a === 'sa') c = caixa + cx(apag[0], 22) + cx('#facc15', 50) + seta(50, '#111') + cx(apag[2], 78);
      else if (a === 'sd') c = caixa + cx(apag[0], 22) + cx(apag[1], 50) + cx('#22c55e', 78) + `<path d="M44 74 H54 V69 L62 78 L54 87 V82 H44Z" fill="#111"/>`;
      else if (a === 'i') c = '<rect x="30" y="30" width="40" height="40" rx="8" fill="#111"/>' + cx('#facc15', 50) + '<path d="M20 30 L26 36 M80 30 L74 36 M20 70 L26 64 M80 70 L74 64" stroke="#facc15" stroke-width="4"/>';
      else if (a === 'vv') c = '<rect x="8" y="32" width="84" height="36" rx="8" fill="#111"/><circle cx="30" cy="50" r="12" fill="#ef4444"/><circle cx="70" cy="50" r="12" fill="#ef4444"/>';
      else if (a === 'bus') c = '<rect x="30" y="30" width="40" height="40" rx="8" fill="#111"/><rect x="38" y="46" width="24" height="7" fill="#fff"/>' + txt('BUS', 90, 14);
    }
    else if (k === 'a') {
      const cor = '#1e293b';
      const corpo = `<circle cx="50" cy="20" r="8" fill="#fff" stroke="${cor}" stroke-width="3"/><path d="M40 13 H60" stroke="${cor}" stroke-width="4"/><path d="M50 30 V60 M50 60 L42 88 M50 60 L58 88" stroke="${cor}" stroke-width="8" stroke-linecap="round"/>`;
      if (a === 'p') c = corpo + `<path d="M50 36 L62 10 M50 36 L40 52" stroke="${cor}" stroke-width="7" stroke-linecap="round"/><circle cx="63" cy="8" r="4" fill="#fff" stroke="${cor}" stroke-width="2"/>`;
      else if (a === 'a') c = corpo + `<path d="M50 36 L22 36 M50 36 L60 52" stroke="${cor}" stroke-width="7" stroke-linecap="round"/><path d="M14 22 Q30 12 40 22" stroke="#16a34a" stroke-width="4" fill="none"/><path d="M40 22 L32 18 L36 28Z" fill="#16a34a"/>`;
      else c = corpo + `<path d="M50 36 L72 30 M50 36 L40 52" stroke="${cor}" stroke-width="7" stroke-linecap="round"/><path d="M70 14 L84 14 L90 20 L90 34 L84 40 L70 40 L64 34 L64 20Z" fill="#d11"/>` + '<text x="77" y="31" font-size="8" font-weight="800" fill="#fff" text-anchor="middle">STOP</text>';
    }
    return `<svg viewBox="0 0 100 100" width="56" height="56" aria-hidden="true">${c}</svg>`;
  }

  // Situações da habilitação em que não há carta válida para apreender (a carta não se pede na lista de documentos)
  const HAB_SEM_CARTA = ['sem', 'inibido', 'cassada', 'aprendizagem'];
  const NOME_INF = Object.fromEntries(INFRACOES.map(i => [i.v, i.ic + ' ' + i.t]));

  // ---------- v426: infrações de leis especiais (tacógrafo, táxi, TVDE) ----------
  /* FORA-DO-CE */ // até «FIM FORA-DO-CE» os artigos são de outras leis: não contam no aviso do Painel → 📖 Código
  // Não são contraordenações do Código da Estrada: não há depósito do art.º 173.º, inibição de conduzir nem pontos.
  // Cada uma dá um «Auto de notícia por contraordenação» que segue para a entidade que decide (IMT, AMT, autoridade de transportes, ACT, ASAE).
  // Tipo de item: 'coe' (as contas do Código da Estrada, que usam 'co', ficam iguais).
  const cSC = (a, b, c, d) => `${eur(a)} a ${eur(b)} (pessoa singular) ou ${eur(c)} a ${eur(d)} (pessoa coletiva)`;
  // --- ⏱️ Tacógrafo: DL 84/2026, art.º 16.º (processo do IMT, art.º 14.º n.º 1) ---
  const TACO_N = {
    2: { g: 'Máxima gravidade', c: cSC(1500, 4500, 1500, 7500), min: 1500, max: 7500, q: 'emp' },
    3: { g: 'Muito grave', c: cSC(1200, 3600, 1200, 6000), min: 1200, max: 6000, q: 'emp' },
    4: { g: 'Máxima gravidade', c: '€750 a €2250', min: 750, max: 2250, q: 'cond' },
    5: { g: 'Muito grave', c: '€600 a €1800', min: 600, max: 1800, q: 'cond' },
    6: { g: 'Grave', c: cSC(400, 1200, 400, 2000), min: 400, max: 2000, q: 'emp' },
    7: { g: 'Grave', c: '€200 a €600', min: 200, max: 600, q: 'cond' },
    8: { g: 'Leve', c: '€100 a €300', min: 100, max: 300 }
  };
  const TACO_EMP = 'A empresa que efetua o transporte (DL 84/2026, art.º 16.º)';
  const TACO_COND = 'O condutor (DL 84/2026, art.º 16.º)';
  const GRUPOS_TACO = [['emp', '🏢 Da empresa que faz o transporte'], ['cond', '👤 Do condutor']];
  const APR_CARTAO = { t: 'Auto de apreensão do cartão tacográfico', d: 'DL 84/2026, art.º 61.º n.º 1.' };
  const TACO = [
    [2, 'a', 'Veículo de transporte de passageiros ou de mercadorias sem tacógrafo, sendo obrigatório', 'Art.º 3.º n.º 1 do Regulamento (UE) 165/2014'],
    [2, 'b', 'Tacógrafo manipulado, ou com dispositivo instalado que falseia os dados ou altera o funcionamento', 'Art.º 32.º n.º 3 do Regulamento (UE) 165/2014', { crime: true,
      fazer: [{ t: 'Auto de apreensão dos documentos do veículo', d: 'DL 84/2026, art.º 61.º n.º 2, com as regras do Código da Estrada sobre a apreensão dos documentos de identificação do veículo.' }] }],
    [2, 'c', 'Destruição ou supressão de dados registados no tacógrafo ou no cartão do condutor', 'Art.º 32.º n.º 3 do Regulamento (UE) 165/2014'],
    [2, 'd', 'Tacógrafo (analógico ou digital) não homologado, não verificado ou não ativado', 'Art.º 13.º n.º 1 do DL 84/2026'],
    [3, 'a', 'Tacógrafo sem a marca do instalador nas selagens, sem selagem, sem documento da selagem ou sem chapa de instalação, ou selagens abertas sem justificação', 'Art.º 13.º n.º 1 a) do DL 84/2026'],
    [3, 'b', 'Veículo com o tacógrafo avariado ou a funcionar mal', 'Art.º 37.º n.º 1 do Regulamento (UE) 165/2014'],
    [3, 'c', 'Tacógrafo instalado, inspecionado ou reparado por entidade não reconhecida', 'Art.º 13.º n.º 1 b) do DL 84/2026'],
    [3, 'd', 'Tacógrafo sem a inspeção (inicial ou periódica, no máximo de 2 em 2 anos)', 'Art.º 13.º n.º 2 do DL 84/2026'],
    [3, 'e', 'Tacógrafo analógico em veículo que tem de ter tacógrafo digital', 'Art.º 16.º n.º 3 e) do DL 84/2026'],
    [6, 'a', 'Folha de registo que não é do modelo homologado', 'Art.º 16.º n.º 6 a) do DL 84/2026'],
    [6, 'b', 'Falta de folhas de registo (tacógrafo analógico)', 'Art.º 16.º n.º 6 b) do DL 84/2026'],
    [8, 'a', 'Sem papel de impressão suficiente (tacógrafo digital)', 'Art.º 16.º n.º 8 a) do DL 84/2026', { q: 'emp' }],
    [4, 'a', 'Sem cartão de condutor, ou com o cartão caducado (tacógrafo digital), em qualquer membro da tripulação que conduza', 'Art.º 16.º n.º 4 a) do DL 84/2026'],
    [4, 'b', 'Usa o cartão de condutor de outra pessoa', 'Art.º 16.º n.º 4 b) do DL 84/2026', { crime: true, fazer: [APR_CARTAO] }],
    [4, 'c', 'Usa um cartão de condutor falsificado ou obtido com falsas declarações', 'Art.º 16.º n.º 4 c) do DL 84/2026', { crime: true, fazer: [APR_CARTAO] }],
    [4, 'd', 'Manipulou o cartão de condutor ou as folhas de registo (falseou nome, data ou km, ou alterou o funcionamento)', 'Art.º 16.º n.º 4 d) do DL 84/2026', { crime: true }],
    [5, 'a', 'Recusou sujeitar-se ao controlo', 'Art.º 16.º n.º 5 a) do DL 84/2026'],
    [5, 'b', 'Não apresentou o cartão de condutor, sendo titular', 'Art.º 16.º n.º 5 b) do DL 84/2026'],
    [5, 'c', 'Usa o cartão de condutor antigo, depois de ter sido substituído', 'Art.º 16.º n.º 5 c) do DL 84/2026', { fazer: [APR_CARTAO] }],
    [5, 'd', 'Conduz sem a folha de registo (analógico) ou sem o cartão de condutor (digital ou inteligente) inserido', 'Art.º 34.º n.º 1 do Regulamento (UE) 165/2014'],
    [5, 'e', 'Cartão de condutor ou folha de registo sujo ou danificado, com dados ilegíveis', 'Art.º 34.º n.º 2 do Regulamento (UE) 165/2014'],
    [5, 'f', 'Usou de forma incorreta as folhas de registo, o cartão de condutor ou o tacógrafo', 'Art.º 32.º n.º 1 do Regulamento (UE) 165/2014'],
    [5, 'g', 'Com o tacógrafo avariado, não anotou a identificação do condutor (com assinatura) nem os períodos que não ficaram registados, na folha de registo ou numa folha à parte', 'Art.º 37.º n.º 2 do Regulamento (UE) 165/2014'],
    [5, 'h', 'Usou a folha de registo ou o cartão por um período mais longo do que o previsto, com perda de dados', 'Art.º 34.º n.º 1 do Regulamento (UE) 165/2014'],
    [5, 'i', 'Retirou sem autorização a folha de registo ou o cartão, com impacto no registo de dados importantes', 'Art.º 34.º n.º 1 do Regulamento (UE) 165/2014'],
    [7, 'a', 'Usa o cartão tacográfico depois de os seus dados terem mudado, sem ter pedido a substituição em 30 dias', 'Art.º 16.º n.º 7 a) do DL 84/2026'],
    [7, 'b', 'Cartão de condutor na ranhura errada (tripulação múltipla)', 'Art.º 16.º n.º 7 b) do DL 84/2026'],
    [7, 'c', 'Não usou a folha de registo correta ou o símbolo «transbordador (ferry)/comboio»', 'Art.º 16.º n.º 7 c) do DL 84/2026'],
    [7, 'd', 'Não indicou nos registos os símbolos dos países onde começou e acabou o período de trabalho diário', 'Art.º 16.º n.º 7 d) do DL 84/2026'],
    [8, 'b', 'Cartão de condutor ou folhas de registo sujos ou danificados, mas com os dados legíveis', 'Art.º 16.º n.º 8 b) do DL 84/2026', { q: 'cond' }],
    [8, 'c', 'Não comunicou formalmente a perda, o furto ou o roubo do cartão de condutor', 'Art.º 16.º n.º 8 c) do DL 84/2026', { q: 'cond' }]
  ].map(([n, al, t, vi, o]) => {
    o = o || {};
    const N = TACO_N[n], q = o.q || N.q;
    return { v: `t16_${n}${al}`, grp: q, t, vi, pu: `Art.º 16.º n.º ${n} ${al}) do DL 84/2026`, coima: N.c, min: N.min, max: N.max,
      grav: `${N.g} (DL 84/2026, art.º 16.º n.º ${n})`, resp: q === 'emp' ? TACO_EMP : TACO_COND, ent: 'IMT, I. P. (DL 84/2026, art.º 14.º n.º 1)',
      nota: o.crime ? 'Sem prejuízo da responsabilidade criminal (ex.: falsificação): se houver indícios de crime, segue também o procedimento do crime.' : '', fazer: o.fazer || [] };
  });


  // --- ⏱️ Tacógrafo: tempos de condução, pausas e repouso e registos (DL 84/2026, art.os 35.º a 60.º; processo da ACT) ---
  // Coima em UC, por gravidade e grau de culpa (art.º 38.º); agravamentos do art.º 39.º. A gravidade sai das horas (faixas).
  const UC = 102;
  const UC_G = { L: { n: [2, 9], d: [6, 15], nm: 'Leve', a: 2 }, G: { n: [6, 40], d: [13, 95], nm: 'Grave', a: 3 }, MG: { n: [20, 300], d: [45, 600], nm: 'Muito grave', a: 4 } };
  const ucN = (x) => Number(x.toFixed(2)).toLocaleString('pt-PT', { maximumFractionDigits: 2 });
  const ucTxt = (g, f) => { const G = UC_G[g], p = (a) => `${ucN(a[0] * f)} UC a ${ucN(a[1] * f)} UC (${eur(Math.round(a[0] * f * UC * 100) / 100)} a ${eur(Math.round(a[1] * f * UC * 100) / 100)})`;
    return `${p(G.n)} por negligência, ou ${p(G.d)} por dolo (DL 84/2026, art.º 38.º n.º ${G.a})`; };
  // Organização do tempo de trabalho (capítulo IV): coimas do Código do Trabalho, art.os 554.º e 555.º (DL 84/2026, art.º 37.º), conforme o volume de negócios
  const CT_G = {
    L: { n: 2, esc: [['menos de €10 000 000', [2, 5], [6, 9]], ['€10 000 000 ou mais', [6, 9], [10, 15]]], s: [[1, 2], [2, 3.5]] },
    G: { n: 3, esc: [['menos de €500 000', [6, 12], [13, 26]], ['de €500 000 a menos de €2 500 000', [7, 14], [15, 40]], ['de €2 500 000 a menos de €5 000 000', [10, 20], [21, 45]],
      ['de €5 000 000 a menos de €10 000 000', [12, 25], [26, 50]], ['€10 000 000 ou mais', [15, 40], [55, 95]]], s: [[3, 7], [7, 14]] },
    MG: { n: 4, esc: [['menos de €500 000', [20, 40], [45, 95]], ['de €500 000 a menos de €2 500 000', [32, 80], [85, 190]], ['de €2 500 000 a menos de €5 000 000', [42, 120], [120, 280]],
      ['de €5 000 000 a menos de €10 000 000', [55, 140], [145, 400]], ['€10 000 000 ou mais', [90, 300], [300, 600]]], s: [[10, 25], [25, 50]] }
  };
  const ctTxt = (g, f) => { const G = CT_G[g], u = (a) => `${ucN(a[0] * f)} a ${ucN(a[1] * f)} UC`;
    return `Conforme o volume de negócios da empresa no ano anterior (Código do Trabalho, art.º 554.º n.º ${G.n}): ` + G.esc.map(([t, n, d]) => `${t}: ${u(n)} por negligência, ${u(d)} por dolo`).join('; ')
      + `. Sem trabalhadores ao serviço: ${u(G.s[0])} por negligência, ${u(G.s[1])} por dolo (art.º 555.º). 1 UC = ${eur(UC)}.`; };
  const ctMin = (g, f) => Math.round(CT_G[g].esc[0][1][0] * f * UC * 100) / 100, ctMax = (g, f) => Math.round(CT_G[g].esc[CT_G[g].esc.length - 1][2][1] * f * UC * 100) / 100;
  const ACT_ENT = 'ACT (DL 84/2026, art.º 35.º n.º 2), pelo processo das contraordenações laborais (Lei 107/2009)';
  const ACT_EMP = 'O empregador (a empresa), mesmo pelo que o condutor fizer (DL 84/2026, art.º 36.º n.º 1). Responde o condutor se a empresa provar que organizou o trabalho de modo a ele poder cumprir (art.º 36.º n.os 2 e 3)';
  const ACT_COND = 'O condutor (DL 84/2026, art.º 36.º n.º 3)';
  const R561 = (n) => `Art.º ${n} do Regulamento (CE) 561/2006`;
  const IMOB = { t: 'Impedir o condutor de continuar a conduzir e imobilizar o veículo', d: 'DL 84/2026, art.º 61.º n.os 3 a 6: não se imobiliza se outro condutor assegurar a condução. A imobilização acaba logo que a coima seja paga ou garantida; o impedimento do condutor acaba quando cumprir o repouso ou a pausa em falta. Para controlar, apreendem-se temporariamente os documentos do veículo e do condutor.' };
  const FOLHAS = { t: 'Apreender as folhas de registo, impressões ou outros registos que mostram a infração e juntá-los ao auto', d: 'DL 84/2026, art.º 41.º: entrega-se ao condutor o documento comprovativo da apreensão.' };
  const GRUPOS_ACT = [['tc', '⏰ Tempos de condução, pausas e repouso (ACT)'], ['tr', '📄 Registos, cartão, escala e idade (ACT)'], ['ds', '🌍 Destacamento e AETR (ACT)'], ['ot', '🕘 Tempo de trabalho e registo dos tempos (ACT, Código do Trabalho)']];
  // Destacamento (DL 84/2026, art.os 28.º a 32.º): não se aplica a quem tem tacógrafo inteligente e só atravessa o país, faz transporte bilateral ou transporte combinado (art.º 28.º n.º 5)
  const DEST_N = 'O regime do destacamento só se aplica ao condutor destacado em Portugal; não se aplica a condutores com tacógrafo inteligente que só atravessam o país, fazem transporte bilateral (com as atividades adicionais permitidas) ou a viagem inicial ou final de transporte combinado (DL 84/2026, art.º 28.º n.º 5).';
  // [v, grp, texto, violado, artigo que pune (sem a alínea), pergunta das horas, faixas [v, texto, gravidade, agravamento 20 %?] ou gravidade fixa, opções]
  const ACT_L = [
    ['a43_1', 'tc', 'Excedeu o tempo de condução diário (máximo de 9 horas)', R561('6.º n.º 1'), 'Art.º 43.º n.º 1', 'Quanto tempo conduziu nesse dia?',
      [['a', 'Mais de 9 h e menos de 10 h', 'L'], ['b', 'De 10 h a menos de 11 h', 'G'], ['c', 'De 11 h a menos de 13 h 30 min', 'MG'], ['d', '13 h 30 min ou mais', 'MG', 1]]],
    ['a43_2', 'tc', 'Excedeu o tempo de condução diário alargado (máximo de 10 horas, até 2 vezes por semana)', R561('6.º n.º 1'), 'Art.º 43.º n.º 2', 'Quanto tempo conduziu nesse dia?',
      [['a', 'Mais de 10 h e menos de 11 h', 'L'], ['b', 'De 11 h a menos de 12 h', 'G'], ['c', 'De 12 h a menos de 15 h', 'MG'], ['d', '15 h ou mais', 'MG', 1]]],
    ['a44_1', 'tc', 'Excedeu o tempo de condução semanal (máximo de 56 horas)', R561('6.º n.º 2'), 'Art.º 44.º n.º 1', 'Quanto tempo conduziu nessa semana?',
      [['a', 'Mais de 56 h e menos de 60 h', 'L'], ['b', 'De 60 h a menos de 65 h', 'G'], ['c', 'De 65 h a menos de 70 h', 'MG'], ['d', '70 h ou mais', 'MG', 1]]],
    ['a44_2', 'tc', 'Excedeu o tempo de condução em duas semanas seguidas (máximo de 90 horas)', R561('6.º n.º 3'), 'Art.º 44.º n.º 2', 'Quanto tempo conduziu nas duas semanas?',
      [['a', 'Mais de 90 h e menos de 100 h', 'L'], ['b', 'De 100 h a menos de 105 h', 'G'], ['c', 'De 105 h a menos de 112 h 30 min', 'MG'], ['d', '112 h 30 min ou mais', 'MG', 1]]],
    ['a45', 'tc', 'Não fez as pausas (45 minutos, ou 15 + 30 minutos, depois de 4 h 30 min de condução)', R561('7.º'), 'Art.º 45.º', 'Quanto tempo conduziu sem a pausa?',
      [['a', 'Menos de 5 h', 'L'], ['b', 'De 5 h a menos de 6 h', 'G'], ['c', '6 h ou mais', 'MG']]],
    ['a46_1', 'tc', 'Repouso diário normal mais curto do que o mínimo (11 horas)', R561('8.º n.º 1'), 'Art.º 46.º n.º 1', 'Quanto tempo repousou?',
      [['a', 'De 10 h a menos de 11 h', 'L'], ['b', 'De 8 h 30 min a menos de 10 h', 'G'], ['c', 'Menos de 8 h 30 min', 'MG']]],
    ['a46_2', 'tc', 'Repouso diário reduzido mais curto do que o mínimo (9 horas)', R561('8.º n.º 2'), 'Art.º 46.º n.º 2', 'Quanto tempo repousou?',
      [['a', 'De 8 h a menos de 9 h', 'L'], ['b', 'De 7 h a menos de 8 h', 'G'], ['c', 'Menos de 7 h', 'MG']]],
    ['a46_3', 'tc', 'Repouso diário em dois períodos, com o segundo mais curto do que o mínimo (3 h + 9 h)', R561('8.º n.º 1'), 'Art.º 46.º n.º 3', 'Quanto tempo faltou no segundo período?',
      [['a', 'Uma hora ou menos', 'L'], ['b', 'Mais de 1 h e até 2 h', 'G'], ['c', 'Mais de 2 h', 'MG']]],
    ['a46_4', 'tc', 'Tripulação múltipla: não fez o repouso diário de 9 horas nas 30 horas seguintes ao repouso anterior', R561('8.º n.º 5'), 'Art.º 46.º n.º 4 e n.º 2', 'Quanto tempo repousou?',
      [['a', 'De 8 h a menos de 9 h', 'L'], ['b', 'De 7 h a menos de 8 h', 'G'], ['c', 'Menos de 7 h', 'MG']], { nota: 'Há orientações que indicam como norma violada o art.º 8.º n.º 2 do Regulamento (CE) 561/2006.' + CONF }],
    ['a47_1', 'tc', 'Repouso semanal normal mais curto do que o mínimo (45 horas)', R561('8.º n.º 1'), 'Art.º 47.º n.º 1', 'Quanto tempo repousou?',
      [['a', 'De 42 h a menos de 45 h', 'L'], ['b', 'De 36 h a menos de 42 h', 'G'], ['c', 'Menos de 36 h', 'MG']]],
    ['a47_2', 'tc', 'Repouso semanal reduzido mais curto do que o mínimo (24 horas)', R561('8.º n.º 1 e n.º 6'), 'Art.º 47.º n.º 2', 'Quanto tempo repousou?',
      [['a', 'De 22 h a menos de 24 h', 'L'], ['b', 'De 20 h a menos de 22 h', 'G'], ['c', 'Menos de 20 h', 'MG']]],
    ['a47_3', 'tc', 'Começou o repouso semanal depois de seis períodos de 24 horas após o repouso semanal anterior', R561('8.º n.º 6'), 'Art.º 47.º n.º 3', 'Quanto tempo começou atrasado?',
      [['a', 'Menos de 3 h', 'L'], ['b', 'De 3 h a menos de 12 h', 'G'], ['c', '12 h ou mais', 'MG']]],
    ['a47_4', 'tc', 'Transporte internacional de mercadorias: dois repousos semanais reduzidos seguidos, sem nenhuma compensação', R561('8.º n.º 6-B'), 'Art.º 47.º n.º 4', '', 'MG', { semImob: true }],
    ['a48_1', 'tc', 'Serviço ocasional único de passageiros (derrogação dos 12 dias): repouso semanal mais curto do que o mínimo (69 horas)', R561('8.º n.º 6-A'), 'Art.º 48.º n.º 1', 'Quanto tempo repousou?',
      [['a', 'Mais de 67 h e menos de 69 h', 'L'], ['b', 'Mais de 65 h e até 67 h', 'G'], ['c', '65 h ou menos', 'MG']]],
    ['a48_2', 'tc', 'Serviço ocasional único de passageiros: começou o repouso semanal depois de 12 períodos de 24 horas', R561('8.º n.º 6-A b) ii)'), 'Art.º 48.º n.º 2', 'Quanto tempo começou atrasado?',
      [['a', 'Menos de 3 h', 'L'], ['b', 'De 3 h a menos de 12 h', 'G'], ['c', '12 h ou mais', 'MG']]],
    ['a48_3', 'tc', 'Repouso semanal adiado (derrogação dos 12 dias): conduziu entre as 22 h e as 6 h sem outro condutor', R561('8.º n.º 6-A d)'), 'Art.º 48.º n.º 3', 'Quanto tempo conduziu entre as 22 h e as 6 h?',
      [['a', 'Mais de 3 h e menos de 4 h 30 min', 'G'], ['b', '4 h 30 min ou mais', 'MG']], { nota: 'Até 3 horas de condução nesse período não há esta contraordenação (art.º 48.º n.º 3).' }],
    ['a49_1', 'tc', 'Fez o repouso semanal no veículo por mais de 45 horas', R561('8.º n.º 8'), 'Art.º 49.º n.º 1', '', 'MG', { semImob: true }],
    ['a42', 'tr', 'Condutor ou ajudante de condutor sem a idade mínima (18 anos)', 'Art.º 42.º do DL 84/2026 (art.º 5.º do Regulamento (CE) 561/2006)', 'Art.º 42.º', '', 'G', { semImob: true, semFolhas: true }],
    ['a53_1', 'tr', 'Registo de condução no tacógrafo sem identificação do condutor (sem cartão)', 'Art.º 53.º n.º 1 do DL 84/2026', 'Art.º 53.º n.º 1', '', 'MG', { semImob: true }],
    ['a53_2', 'tr', 'Registos «OUT» (fora do âmbito) sem estar numa das situações em que a lei o admite', 'Art.º 53.º n.º 2 do DL 84/2026', 'Art.º 53.º n.º 2', '', 'MG', { semImob: true }],
    ['a55_2a', 'tr', 'Na estrada, não apresentou as folhas de registo, os registos manuais ou as impressões do período exigido', 'Art.º 36.º n.os 1 e 2 do Regulamento (UE) 165/2014', 'Art.º 55.º n.º 2 a)', '', 'MG', { semImob: true, semFolhas: true,
      nota: 'Há uma situação parecida no art.º 16.º n.º 6 b) (falta de folhas de registo, processo do IMT): qual se aplica, ou se se aplicam as duas, fica a confirmar.' + CONF }],
    ['a55_2b', 'tr', 'Na estrada, não apresentou o cartão de condutor, sendo titular', 'Art.º 36.º n.os 1 e 2 do Regulamento (UE) 165/2014', 'Art.º 55.º n.º 2 b)', '', 'MG', { semImob: true, semFolhas: true,
      nota: 'A mesma conduta também está no art.º 16.º n.º 5 b) (processo do IMT, €600 a €1800): qual se aplica, ou se se aplicam as duas, fica a confirmar.' + CONF }],
    ['a55_2c', 'tr', 'Na estrada, não apresentou a escala de serviço', 'Art.º 36.º n.os 1 e 2 do Regulamento (UE) 165/2014', 'Art.º 55.º n.º 2 c)', '', 'MG', { semImob: true, semFolhas: true }],
    ['a55_3', 'tr', 'Não apresentou documento que justifique a falta de registos (ex.: faltam as entradas manuais no tacógrafo digital ou inteligente)', 'Art.º 34.º n.º 3 b) do Regulamento (UE) 165/2014', 'Art.º 55.º n.º 3', '', 'MG', { semImob: true, semFolhas: true }],
    ['a59', 'tr', 'Acionou de forma incorreta o dispositivo de comutação (grupos de tempo: condução, outro trabalho, disponibilidade, repouso)', 'Art.º 59.º n.º 2 do DL 84/2026', 'Art.º 59.º n.º 2', '', 'G', { semImob: true }],
    ['a60', 'tr', 'Não indicou nos registos os símbolos dos países cujas fronteiras atravessou durante o período de trabalho diário', 'Art.º 34.º n.º 7 do Regulamento (UE) 165/2014 e art.º 60.º do DL 84/2026', 'Art.º 60.º', '', 'G', { semImob: true }],
    ['a52', 'tr', 'Transporte regular de passageiros sem tacógrafo (não obrigatório): o condutor não tem o horário e a escala de serviço', R561('16.º n.º 2'), 'Art.º 52.º', '', 'G', { semImob: true, semFolhas: true }],
    // 🌍 AETR (país terceiro) e destacamento
    ['a27', 'ds', 'Veículo pesado de país fora da União Europeia, do Reino Unido e do AETR, sem tacógrafo conforme: o condutor não registou à mão, em folha diária, os tempos de condução, outras atividades, pausas e repouso', 'Art.º 27.º n.º 1 do DL 84/2026', 'Art.º 27.º n.º 2', '', 'MG', { semImob: true, semFolhas: true }],
    ['a28_8r', 'ds', 'Faltam os registos das cargas e descargas de mercadorias, ou da tomada e largada de passageiros, em transporte internacional ou cabotagem', 'Art.º 28.º n.º 8 do DL 84/2026', 'Art.º 28.º n.º 8', '', 'MG', { semImob: true, semFolhas: true, nota: DEST_N }],
    ['a28_1', 'ds', 'Condutor destacado sem as condições de trabalho a que tem direito (art.º 7.º do Código do Trabalho)', 'Art.º 28.º n.º 1 do DL 84/2026', 'Art.º 28.º n.º 8', '', 'MG', { semImob: true, semFolhas: true, nota: DEST_N + ' Verifica-se normalmente nos documentos da empresa, e não na estrada.' }],
    ['a29', 'ds', 'O empregador não deu formação nem informação aos condutores sobre os direitos e obrigações do destacamento', 'Art.º 29.º n.º 2 do DL 84/2026', 'Art.º 29.º n.º 3', '', 'G', { semImob: true, semFolhas: true, nota: DEST_N }],
    ['a30_5a', 'ds', 'Declaração de destacamento com informação incompleta ou incorreta (empresa, contacto, condutor, contrato, datas, matrículas ou tipo de transporte)', 'Art.º 30.º n.º 2 a) a g) do DL 84/2026', 'Art.º 30.º n.º 5 a)', '', 'G', { semImob: true, semFolhas: true, nota: DEST_N }],
    ['a30_5b', 'ds', 'A empresa não atualizou a declaração de destacamento no sistema IMI depois de uma alteração', 'Art.º 30.º n.º 3 do DL 84/2026', 'Art.º 30.º n.º 5 b)', '', 'G', { semImob: true, semFolhas: true, nota: DEST_N }],
    ['a30_6a', 'ds', 'Declaração de destacamento falsificada', 'Art.º 30.º n.º 6 a) do DL 84/2026', 'Art.º 30.º n.º 6 a)', '', 'MG', { semImob: true, semFolhas: true, nota: DEST_N }],
    ['a30_6b', 'ds', 'A empresa não apresentou a declaração de destacamento até ao início do destacamento', 'Art.º 30.º n.º 1 do DL 84/2026', 'Art.º 30.º n.º 6 b)', '', 'MG', { semImob: true, semFolhas: true,
      nota: DEST_N + ' A empresa deve submeter a declaração nas 48 horas seguintes à fiscalização; se não o fizer, a coima é agravada em 20 % (art.º 32.º n.º 2). Convém indicar no auto a data e a hora da fiscalização.' }],
    ['a30_6c', 'ds', 'O condutor não tem uma declaração de destacamento válida para apresentar (em papel ou eletrónica), ou a empresa não lha disponibilizou', 'Art.º 30.º n.º 6 c) e art.º 32.º n.º 1 a) do DL 84/2026', 'Art.º 30.º n.º 6 c)', '', 'MG', { semImob: true, semFolhas: true,
      nota: DEST_N + ' A mesma conduta também está no art.º 32.º n.º 5 a): fica um só auto pelo art.º 30.º n.º 6 c), a confirmar.' + CONF }],
    ['a30_6d', 'ds', 'A empresa não conservou durante 24 meses, no sistema IMI, as informações das declarações de destacamento', 'Art.º 30.º n.º 4 do DL 84/2026', 'Art.º 30.º n.º 6 d)', '', 'MG', { semImob: true, semFolhas: true, nota: DEST_N + ' Verifica-se pelas autoridades competentes, e não na estrada.' }],
    ['a32_5b', 'ds', 'Depois do destacamento, a empresa não enviou pelo sistema IMI, em 8 semanas, os documentos pedidos (operações, registos, recibos, contrato, tempos de trabalho)', 'Art.º 32.º n.os 3 e 4 do DL 84/2026', 'Art.º 32.º n.º 5 b)', '', 'MG', { semImob: true, semFolhas: true, nota: DEST_N + ' Verifica-se pelas autoridades competentes, e não na estrada.' }],
    // 🕘 Organização do tempo de trabalho dos trabalhadores móveis (DL 84/2026, art.os 18.º a 25.º; coimas do Código do Trabalho)
    ['o21', 'ot', 'Excedeu a duração do trabalho semanal (máximo de 60 horas numa semana, ou de 48 horas em média em 4 meses), incluindo trabalho suplementar', 'Art.º 21.º n.º 1 do DL 84/2026', 'Art.º 21.º n.º 6', 'Quanto trabalhou?',
      [['a', 'Mais de 60 h e menos de 65 h numa semana (ou média de mais de 48 h e menos de 56 h em 4 meses)', 'L'], ['b', 'De 65 h a menos de 70 h numa semana (ou média de 56 h a menos de 60 h)', 'G'], ['c', '70 h ou mais numa semana (ou média de 60 h ou mais)', 'MG']], { ct: true, semImob: true }],
    ['o22', 'ot', 'Trabalho noturno (entre as 0 h e as 5 h): mais de 10 horas de trabalho em 24 horas', 'Art.º 22.º n.º 1 do DL 84/2026', 'Art.º 22.º n.º 4', 'Quanto trabalhou nessas 24 horas (sem o tempo de disponibilidade)?',
      [['a', 'Mais de 10 h e menos de 11 h', 'L'], ['b', 'De 11 h a menos de 13 h', 'G'], ['c', '13 h ou mais', 'MG']], { ct: true, semImob: true }],
    ['o23a', 'ot', 'Trabalhou de 6 a 9 horas sem o intervalo de descanso de 30 minutos (pode ser dividido em períodos de 15 minutos)', 'Art.º 23.º n.os 1 a 3 do DL 84/2026', 'Art.º 23.º n.º 5', 'Quanto tempo de intervalo fez?',
      [['a', 'Mais de 20 min e menos de 30 min', 'L'], ['b', 'Mais de 10 min e até 20 min', 'G'], ['c', '10 min ou menos', 'MG']], { ct: true, semImob: true }],
    ['o23b', 'ot', 'Trabalhou mais de 9 horas sem o intervalo de descanso de 45 minutos (pode ser dividido em períodos de 15 minutos)', 'Art.º 23.º n.os 1 a 3 do DL 84/2026', 'Art.º 23.º n.º 5', 'Quanto tempo de intervalo fez?',
      [['a', 'Mais de 30 min e menos de 45 min', 'L'], ['b', 'Mais de 20 min e até 30 min', 'G'], ['c', '20 min ou menos', 'MG']], { ct: true, semImob: true }],
    ['o19_6a', 'ot', 'Trabalhador móvel sem tacógrafo: não usa o suporte de registo dos tempos de trabalho (ou usa o tacógrafo sem cumprir as regras de instalação e utilização)', 'Art.º 19.º n.os 1, 2 e 8 do DL 84/2026', 'Art.º 19.º n.º 6 a)', '', 'MG', { ct: true, semImob: true, semFolhas: true }],
    ['o19_6d', 'ot', 'Não apresentou o suporte de registo do dia e dos 56 dias anteriores', 'Art.º 19.º n.º 6 d) do DL 84/2026', 'Art.º 19.º n.º 6 d)', '', 'MG', { ct: true, semImob: true, semFolhas: true }],
    ['o19_6c', 'ot', 'Alterou as indicações ou os registos do suporte de registo', 'Art.º 19.º n.º 6 c) do DL 84/2026', 'Art.º 19.º n.º 6 c)', '', 'MG', { ct: true, semImob: true }],
    ['o19_6b', 'ot', 'Usou o suporte de registo por mais tempo do que aquele para que foi feito, e os registos ficaram ilegíveis', 'Art.º 19.º n.º 6 b) do DL 84/2026', 'Art.º 19.º n.º 6 b)', '', 'MG', { ct: true, semImob: true }],
    ['o19_4', 'ot', 'Usou o suporte de registo por mais tempo do que aquele para que foi feito, mas os registos ainda se leem', 'Art.º 19.º n.º 4 do DL 84/2026', 'Art.º 19.º n.º 4', '', 'L', { ct: true, semImob: true }],
    ['o19_5a', 'ot', 'Usa um suporte de registo que não cumpre os requisitos legais', 'Art.º 19.º n.º 5 a) do DL 84/2026', 'Art.º 19.º n.º 5 a)', '', 'G', { ct: true, semImob: true }],
    ['o19_5b', 'ot', 'Registo incompleto, ou sem discriminar os períodos de tempo que têm de ser registados', 'Art.º 19.º n.º 5 b) do DL 84/2026', 'Art.º 19.º n.º 5 b)', '', 'G', { ct: true, semImob: true }],
    ['o19_5c', 'ot', 'Faltam (ou estão incompletas) as indicações do início e do fim do período no suporte de registo', 'Art.º 19.º n.º 5 c) do DL 84/2026', 'Art.º 19.º n.º 5 c)', '', 'G', { ct: true, semImob: true }],
    ['o18', 'ot', 'O empregador não informou o trabalhador móvel dos limites da duração do trabalho, dos intervalos de descanso e dos repousos', 'Art.º 18.º n.º 1 do DL 84/2026', 'Art.º 18.º n.º 2', '', 'G', { ct: true, semImob: true, semFolhas: true, nota: 'Verifica-se normalmente na empresa, e não na estrada.' }],
    ['o21_7', 'ot', 'Na admissão, o empregador não pediu por escrito ao trabalhador os períodos de trabalho prestados a outros empregadores', 'Art.º 21.º n.º 4 a) do DL 84/2026', 'Art.º 21.º n.º 7', '', 'G', { ct: true, semImob: true, semFolhas: true, nota: 'Verifica-se normalmente na empresa, e não na estrada.' }],
    ['o19_5d', 'ot', 'O empregador não entregou ao trabalhador, em 10 dias úteis, a cópia dos registos que ele pediu', 'Art.º 19.º n.º 3 b) do DL 84/2026', 'Art.º 19.º n.º 5 d)', '', 'G', { ct: true, semImob: true, semFolhas: true, nota: 'Verifica-se normalmente na empresa, e não na estrada.' }],
    ['o19_6e', 'ot', 'O empregador não conservou os suportes de registo durante 5 anos, legíveis, à disposição da fiscalização', 'Art.º 19.º n.º 3 a) do DL 84/2026', 'Art.º 19.º n.º 6 e)', '', 'MG', { ct: true, semImob: true, semFolhas: true, nota: 'Verifica-se normalmente na empresa, e não na estrada.' }]
  ].map(([v, grp, t, vi, pu, pq, fx, o]) => {
    o = o || {};
    const fixa = typeof fx === 'string';
    const fazer = [o.semImob ? null : IMOB, o.semFolhas ? null : FOLHAS].filter(Boolean);
    const base = { v, grp, t, vi, pu0: pu, pu: `${pu} do DL 84/2026`, resp: ACT_EMP, ent: ACT_ENT, act: true, ct: !!o.ct, nota: o.nota || '', fazer };
    if (fixa) return Object.assign(base, { g: fx, coima: o.ct ? ctTxt(fx, 1) : ucTxt(fx, 1), min: o.ct ? ctMin(fx, 1) : UC_G[fx].n[0] * UC, max: o.ct ? ctMax(fx, 1) : UC_G[fx].d[1] * UC,
      grav: `${UC_G[fx].nm} (DL 84/2026, ${pu.replace('Art.º', 'art.º')})` });
    return Object.assign(base, { pq, fx: fx.map(([fv, ft, g, ag]) => ({ v: fv, t: ft, g, ag: !!ag })),
      coima: 'Depende das horas: leve, grave ou muito grave (DL 84/2026, art.º 38.º)', min: UC_G[fx[0][2]].n[0] * UC, max: UC_G.MG.d[1] * UC * 1.2, grav: 'Depende das horas' });
  });
  // Coima e gravidade de uma infração da ACT, com as respostas (faixa das horas e agravamento do art.º 39.º)
  function calcAct(e, r) {
    let g = e.g, ag20 = false, pu = e.pu;
    if (e.fx) {
      const f = e.fx.find(x => x.v === r['tt_' + e.v]);
      if (!f) return null;
      g = f.g; ag20 = f.ag;
      pu = `${e.pu0} ${f.v === 'd' ? 'c' : f.v}) do DL 84/2026`;
    }
    const ag30 = r.tagr === 'sim' || r.veic === 'pesado_pass';
    const f = (ag30 ? 1.3 : 1) * (ag20 ? 1.2 : 1);
    const notas = [];
    if (ag30) notas.push('Limites da coima agravados em 30 % (transporte de mercadorias perigosas ou transporte pesado de passageiros, art.º 39.º n.º 1).');
    if (ag20) notas.push('Limites da coima agravados em 20 % (art.º 39.º n.º 2).');
    if (ag30 && ag20) notas.push('Os dois agravamentos foram aplicados um a seguir ao outro (30 % e depois 20 %): a forma de os juntar fica a confirmar.' + CONF);
    notas.push(`A ACT decide se houve negligência ou dolo; no auto descreve-se o que se verificou. 1 UC = ${eur(UC)} (Regulamento das Custas Processuais).` + CONF);
    if (e.v === 'a42') notas.push('Responde o empregador (art.º 36.º n.º 1).');
    if (e.ct) notas.push('Coima do Código do Trabalho (DL 84/2026, art.º 37.º): o escalão depende do volume de negócios da empresa no ano anterior (art.º 554.º n.º 5), que a ACT apura. Aplica-se também aos trabalhadores independentes, com as adaptações necessárias (DL 84/2026, art.º 25.º).');
    return { coima: e.ct ? ctTxt(g, f) : ucTxt(g, f), min: e.ct ? ctMin(g, f) : Math.round(UC_G[g].n[0] * f * UC * 100) / 100, max: e.ct ? ctMax(g, f) : Math.round(UC_G[g].d[1] * f * UC * 100) / 100,
      grav: `${UC_G[g].nm} (DL 84/2026, ${pu.replace(' do DL 84/2026', '').replace('Art.º', 'art.º')})`, pu, notas };
  }
  // --- 🚕 Táxi: DL 101/2023 (art.º 35.º a 39.º), Lei 6/2013 (motorista, art.º 20.º a 26.º) e Lei 37/2007 (tabaco) ---
  const TX_C = cSC(250, 3740, 5000, 15000);
  const TX_ALV = 'A entidade detentora do alvará, o operador de táxi (DL 101/2023, art.º 38.º n.º 3)';
  const TX_MOT = 'O motorista de táxi (DL 101/2023, art.º 38.º n.º 1)';
  const TX_IMT = 'IMT, I. P. (DL 101/2023, art.º 37.º n.º 1 a)', TX_AUT = 'Autoridade de transportes (município ou área metropolitana) (DL 101/2023, art.º 37.º n.º 1 b)', TX_AMT = 'AMT (DL 101/2023, art.º 37.º n.º 1 c)';
  const TX_SUSP = 'Pode ser decretada a sanção acessória de suspensão da licença do veículo ou do alvará, até 2 anos (DL 101/2023, art.º 39.º n.º 2 e n.º 4).';
  const MT_IMT = 'IMT, I. P. (Lei 6/2013, art.º 27.º)', MT_MOT = 'O motorista de táxi (Lei 6/2013, art.º 2.º)';
  const MT_DUP = (al) => `A mesma conduta também está no DL 101/2023 (art.º 35.º n.º 1 ${al}), com outra coima: qual se aplica fica a confirmar.` + CONF;
  const GRUPOS_TX = [['tx', '🚕 Táxi: licença, veículo, taxímetro e serviço (DL 101/2023)'], ['mt', '🧑‍✈️ Motorista de táxi (Lei 6/2013)'], ['tb', '🚭 Tabaco no táxi (Lei 37/2007)'], ['ex', '🧯 Extintor (Regulamento do Código da Estrada)']];
  // --- 🧯 Extintor no táxi e no TVDE: Regulamento do Código da Estrada (Decreto 39987), art.º 30.º n.º 1 b) (alíneas a) e c) revogadas pela Portaria 56/2014);
  // características: Despacho (DGV) n.º 15680/2002. Multa de 1000$ a 5000$ (art.º 30.º n.º 12), coima de igual valor pela Lei 30/2006, art.º 35.º n.º 2 (€1 = 200,482$).
  const EXT_VI = 'Art.º 30.º n.º 1 b) do Regulamento do Código da Estrada (Decreto 39987)';
  const EXT_NOTA = 'Contravenção convertida em contraordenação, com coima igual à multa (Lei 30/2006, art.º 35.º n.os 1 e 2): 1000$ a 5000$. O texto atual do art.º 30.º (redação da Portaria 464/82) não foi conferido no Diário da República.' + CONF;
  const extintores = (pre, tvde) => [
    ['sem', 'Não tem extintor de incêndio a bordo', EXT_VI],
    ['kg', 'Tem extintor, mas com capacidade inferior a 2 kg (ou não adequado para fogos das classes A, B e C)', EXT_VI + ' e n.º 11 do Despacho 15680/2002'],
    ['loc', 'Tem extintor, mas num local de difícil acesso (deve estar no habitáculo, em local facilmente acessível, ou na bagageira se no habitáculo for um risco)', EXT_VI + ' e Despacho 15680/2002'],
    ['est', 'Tem extintor, mas descarregado, fora do prazo, danificado ou sem condições de imediato funcionamento', EXT_VI + ' e Despacho 15680/2002']
  ].map(([k, t, vi]) => ({ v: pre + k, grp: 'ex', t: `Extintor: ${t.charAt(0).toLowerCase() + t.slice(1)}`, vi, pu: 'Art.º 30.º n.º 12 do Regulamento do Código da Estrada e art.º 35.º n.º 2 da Lei 30/2006',
    coima: `${eur(4.99)} a ${eur(24.94)} (1000$ a 5000$)`, min: 4.99, max: 24.94, grav: 'Sem classificação de gravidade (Lei 30/2006, art.º 35.º)',
    resp: 'A confirmar (o regulamento não diz quem responde)', ent: 'A confirmar: o serviço designado nos termos do art.º 34.º n.º 2 do RGCO (Lei 30/2006, art.º 35.º n.º 5)',
    nota: EXT_NOTA + ' Quem responde e a entidade que decide ficam a confirmar.' + CONF + (tvde ? ' No TVDE: há orientações que o consideram transporte público de passageiros e, por isso, obrigado a ter extintor; a lei do TVDE não o diz expressamente.' + CONF : ''), fazer: [] }));
  const txE = (v, t, vi, al, resp, ent, o) => Object.assign({ v, grp: 'tx', t, vi: vi + ' do DL 101/2023', pu: `Art.º 35.º n.º 1 ${al}) do DL 101/2023`, coima: TX_C, min: 250, max: 15000,
    grav: 'Sem classificação de gravidade (DL 101/2023, art.º 35.º)', resp, ent, nota: '', fazer: [] }, o || {});
  const mtE = (v, t, al, n, o) => Object.assign({ v, grp: 'mt', t, vi: `Art.º 2.º ${al}) da Lei 6/2013`, pu: `Art.º 23.º n.º ${n} da Lei 6/2013`,
    coima: { 1: '€250 a €750', 2: '€50 a €150', 3: '€25 a €75' }[n], min: { 1: 250, 2: 50, 3: 25 }[n], max: { 1: 750, 2: 150, 3: 75 }[n],
    grav: 'Sem classificação de gravidade (Lei 6/2013, art.º 23.º)', resp: MT_MOT, ent: MT_IMT, nota: '', fazer: [] }, o || {});
  const TAXIS = [
    txE('tx35a', 'Exerce a atividade de táxi sem o alvará de operador de táxi', 'Art.º 4.º n.º 1', 'a', TX_MOT, TX_IMT),
    txE('tx35g', 'Veículo sem a licença de táxi da autoridade de transportes (veículo não licenciado)', 'Art.º 14.º n.º 1', 'g', TX_ALV, TX_IMT, { nota: TX_SUSP }),
    txE('tx35h', 'Não tem a bordo a licença de táxi (em papel ou digital)', 'Art.º 14.º n.º 3', 'h', TX_ALV, TX_AUT, {
      coima: `${eur(100)} a ${eur(250)} se apresentar a licença no prazo de 8 dias (DL 101/2023, art.º 36.º n.º 3); se não a apresentar: ${TX_C} (art.º 36.º n.º 2)`, min: 100,
      nota: 'Se não apresentar a licença no prazo, a coima é a do art.º 35.º n.º 1 h) e pode ser decretada a suspensão da licença ou do alvará (art.º 39.º n.º 2).',
      fazer: [{ t: 'Notificação do motorista para apresentar a licença de táxi no prazo de 8 dias', d: 'DL 101/2023, art.º 36.º n.º 1.' }] }),
    txE('tx35e', 'Veículo sem as normas de identificação ou as características dos táxis (ex.: cor, distintivos, luminoso)', 'Art.º 9.º', 'e', TX_ALV, TX_IMT, { nota: TX_SUSP + ' As normas estão na portaria do art.º 9.º n.º 2.' }),
    txE('tx35f', 'Sem taxímetro homologado e aferido, taxímetro fora do sítio previsto, ou sem faturação eletrónica ligada ao taxímetro', 'Art.º 11.º', 'f', TX_ALV, TX_IMT),
    txE('tx35l', 'Sem o tarifário afixado no veículo, em local visível', 'Art.º 20.º n.º 4', 'l', TX_ALV, TX_AMT),
    txE('tx35k', 'Não respeita o regime de tarifas', 'Art.º 20.º n.º 2', 'k', TX_ALV, TX_AUT),
    txE('tx35p', 'Não cumpre as regras do livro de reclamações (físico ou eletrónico, e as indicações visíveis no veículo)', 'Art.º 23.º', 'p', TX_ALV, TX_AMT),
    txE('tx35j', 'Não cumpre o regime de estacionamento fixado (livre, condicionado, fixo ou escala)', 'Art.º 19.º n.º 1', 'j', TX_MOT, TX_AUT),
    txE('tx35q', 'Recusou um serviço, estando à disposição do público', 'Art.º 24.º n.º 3', 'q', TX_MOT, TX_IMT, {
      nota: 'Pode recusar: vias manifestamente intransitáveis ou locais de notório perigo, e pessoas com comportamento suspeito de perigosidade (art.º 24.º n.º 4).' }),
    txE('tx35w', 'Recusou sem justificação o transporte de bagagens ou de animais', 'Art.º 30.º', 'w', TX_MOT, TX_IMT, {
      nota: 'As bagagens só podem ser recusadas se prejudicarem a conservação do veículo ou a segurança rodoviária; os cães de assistência, os carrinhos de crianças e, nos veículos para mobilidade reduzida, as cadeiras de rodas são obrigatórios (art.º 30.º).' }),
    { v: 'mt21_1', grp: 'mt', t: 'Conduz o táxi em serviço sem certificado de motorista de táxi (CMT), CMT provisório ou comprovativo válido', vi: 'Art.º 3.º da Lei 6/2013', pu: 'Art.º 21.º n.º 1 da Lei 6/2013',
      coima: '€625 a €1875', min: 625, max: 1875, grav: 'Sem classificação de gravidade (Lei 6/2013, art.º 21.º)', resp: 'O condutor do táxi (Lei 6/2013, art.º 21.º n.º 1)', ent: MT_IMT,
      nota: 'Também pode responder quem o contratou sem CMT válido: €625 a €1875 (pessoa singular) ou €1250 a €3750 (pessoa coletiva) (art.º 21.º n.º 2). Esse auto é a quem contratou, não ao motorista.', fazer: [] },
    { v: 'mt22', grp: 'mt', t: 'Não tem o CMT (ou o CMT provisório ou o comprovativo) colocado no lado superior direito do para-brisas, bem visível', vi: 'Art.º 2.º f) da Lei 6/2013', pu: 'Art.º 22.º da Lei 6/2013',
      coima: '€50 a €150 se o apresentar no momento ou no prazo de 8 dias úteis à autoridade indicada; se não: €625 a €1875 (art.º 22.º, com o art.º 21.º n.º 1)', min: 50, max: 1875,
      grav: 'Sem classificação de gravidade (Lei 6/2013, art.º 22.º)', resp: MT_MOT, ent: MT_IMT, nota: '',
      fazer: [{ t: 'Indicar ao motorista onde e em que prazo apresenta o CMT (8 dias úteis)', d: 'Lei 6/2013, art.º 22.º. Se o mostrar no momento, a coima é de €50 a €150.' }] },
    mtE('mt2e', 'Não acionou o taxímetro no início do serviço, ou o mostrador não está visível', 'e', 1),
    mtE('mt2g', 'Não cumpre o regime de preços', 'g', 1, { nota: 'O operador também pode responder pelo regime de tarifas (DL 101/2023, art.º 35.º n.º 1 k)).' }),
    mtE('mt2i', 'Não cumpre as condições do serviço contratado, sem causa justificativa', 'i', 1),
    mtE('mt2m', 'Não emitiu e assinou o recibo do serviço, no pagamento', 'm', 1),
    mtE('mt2a', 'Recusou um serviço de transporte que lhe foi pedido (motorista)', 'a', 2, { nota: MT_DUP('q') }),
    mtE('mt2b', 'Estando livre, não parou ao sinal de um potencial cliente', 'b', 2),
    mtE('mt2c', 'Faltou à correção e à urbanidade com os passageiros ou com terceiros', 'c', 2),
    mtE('mt2d', 'Não ajudou a entrar ou a sair um passageiro com mobilidade reduzida', 'd', 2),
    mtE('mt2h', 'Não seguiu o itinerário ou a velocidade pedidos pelo passageiro (dentro dos limites), ou não fez o percurso mais curto', 'h', 2),
    mtE('mt2j', 'Não transportou as bagagens pessoais, ou não fez a carga e descarga (incluindo cadeiras de rodas)', 'j', 2, { nota: MT_DUP('w') }),
    mtE('mt2k', 'Não transportou gratuitamente o cão de assistência de um passageiro com deficiência', 'k', 2, { nota: MT_DUP('w') }),
    mtE('mt2l', 'Recusou, sem motivo atendível, o transporte de um animal de companhia acompanhado e acondicionado', 'l', 2, { nota: MT_DUP('w') }),
    mtE('mt2n', 'Abordou os transeuntes para aceitarem os seus serviços', 'n', 2),
    mtE('mt2p', 'Não entregou diligentemente à autoridade policial objetos deixados no veículo', 'p', 2),
    mtE('mt2s', 'Fazia-se acompanhar por pessoas estranhas ao serviço', 's', 2),
    mtE('mt2t', 'Não informou o passageiro da mudança de tarifa, em trajeto com várias tarifas', 't', 2),
    mtE('mt2o', 'Não tem troco até €20 para facilitar o pagamento', 'o', 3),
    mtE('mt2q', 'Não cuida da apresentação pessoal', 'q', 3),
    mtE('mt2r', 'Não cuida do asseio interior e exterior do veículo', 'r', 3),
    { v: 'tb_fumar', grp: 'tb', t: 'Condutor ou passageiro a fumar dentro do táxi (inclui tabaco aquecido e cigarro eletrónico com nicotina)', vi: 'Art.º 4.º n.º 2 e n.º 3 da Lei 37/2007', pu: 'Art.º 25.º n.º 1 a) da Lei 37/2007 (com o art.º 18.º a) i) do DL 9/2021)',
      coima: '€150 a €500 (pessoa singular)', min: 150, max: 500, grav: 'Contraordenação económica leve (Lei 37/2007, art.º 25.º n.º 1)', resp: 'Quem fumou (condutor ou passageiro)',
      ent: 'ASAE, a quem se envia o auto (Lei 37/2007, art.º 28.º n.º 2)', nota: 'A negligência também é punível (Lei 37/2007, art.º 25.º n.º 4).', fazer: [] },
    { v: 'tb_distico', grp: 'tb', t: 'Táxi sem o dístico de proibição de fumar (fundo vermelho, modelo A)', vi: 'Art.º 6.º n.º 1 da Lei 37/2007', pu: 'Art.º 25.º n.º 2 a) da Lei 37/2007 (com o art.º 18.º b) do DL 9/2021)',
      coima: '€650 a €1500 (pessoa singular); empresas: micro €1700 a €3000, pequena €4000 a €8000, média €8000 a €16 000, grande €12 000 a €24 000', min: 650, max: 24000,
      grav: 'Contraordenação económica grave (Lei 37/2007, art.º 25.º n.º 2)', resp: 'O proprietário do táxi, o operador (Lei 37/2007, art.º 25.º n.º 2 a))',
      ent: 'ASAE, a quem se envia o auto (Lei 37/2007, art.º 28.º n.º 2)', nota: 'Se não se souber o tamanho da empresa, aplica-se a coima das médias empresas (DL 9/2021, art.º 19.º n.º 3).', fazer: [] }
  ].concat(extintores('txex_', false));

  // --- 📲 TVDE: Lei 45/2018, art.º 25.º n.º 2 (com a Lei 59/2026) ---
  const TV_C = cSC(250, 4500, 5000, 44000);
  const TV_MO = 'O motorista de TVDE e/ou o operador de TVDE, a quem o facto for imputável (Lei 45/2018, art.º 25.º-B n.os 1 e 2)';
  const TV_M = 'O motorista de TVDE, quando o facto lhe for imputável (Lei 45/2018, art.º 25.º-B n.º 1)';
  const TV_IMT = 'IMT, I. P. (Lei 45/2018, art.º 25.º-A n.º 1 a)', TV_AMT = 'AMT (Lei 45/2018, art.º 25.º-A n.º 1 b)', TV_ACT = 'ACT (Lei 45/2018, art.º 25.º-A n.º 1 c)';
  const GRUPOS_TV = [['vd', '📲 Dístico, veículo e motorista'], ['sv', '🧾 Serviço'], ['ex', '🧯 Extintor (Regulamento do Código da Estrada)']];
  const tvE = (v, grp, t, vi, al, resp, ent, o) => Object.assign({ v, grp, t, vi: vi + ' da Lei 45/2018', pu: `Art.º 25.º n.º 2 ${al}) da Lei 45/2018`, coima: TV_C, min: 250, max: 44000,
    grav: 'Sem classificação de gravidade (Lei 45/2018, art.º 25.º)', resp, ent, fazer: [] }, o || {},
    { nota: [(o || {}).nota, 'Pode ser decretada a sanção acessória de interdição do exercício da atividade, até 2 anos (Lei 45/2018, art.º 26.º).'].filter(Boolean).join(' ') });
  const TV_VEIC = 'Art.º 12.º';
  const TVDE_L = [
    tvE('tv25o', 'vd', 'Veículo sem o dístico identificador TVDE, ou com o dístico mal afixado, não visível do exterior ou inválido', 'Art.º 12.º n.os 10 e 13 a 15', 'o',
      'O motorista, o operador de TVDE e/ou o gestor da plataforma, a quem o facto for imputável (Lei 45/2018, art.º 25.º-B n.os 1 a 3)', TV_IMT, {
        nota: 'O dístico novo (inamovível, com elementos de segurança e código QR, emitido pelo IMT) depende de portaria (art.º 12.º n.º 15), ainda não publicada. Até lá continua obrigatório o dístico atual emitido pelo IMT (Deliberação n.º 1205-A/2018; CPA, art.º 145.º n.º 2), nos veículos novos e nos que já estão na atividade.' + CONF }),
    tvE('tv25m', 'vd', 'O motorista não tem consigo o certificado de motorista de TVDE, a guia do IMT ou o certificado de motorista de táxi', 'Art.º 10.º n.º 15', 'm', TV_M, TV_IMT),
    tvE('tv25l', 'vd', 'Motorista sem certificado de motorista de TVDE (ou de táxi), ou não inscrito na plataforma eletrónica', 'Art.º 10.º n.º 1', 'l', TV_MO, TV_IMT),
    tvE('tv25n1', 'vd', 'Veículo não registado no IMT ou não inscrito na plataforma pelo operador', 'Art.º 12.º n.º 1', 'n', TV_MO, TV_IMT),
    tvE('tv25n6', 'vd', 'Veículo que não é ligeiro de passageiros, ou sem matrícula nacional, ou com mais de 9 lugares (com o condutor)', 'Art.º 12.º n.º 6', 'n', TV_MO, TV_IMT),
    tvE('tv25n7', 'vd', 'Veículo com 10 anos ou mais desde a primeira matrícula (12 anos ou mais, se for exclusivamente elétrico)', 'Art.º 12.º n.º 7', 'n', TV_MO, TV_IMT),
    tvE('tv25n8', 'vd', 'Veículo sem a inspeção anual (a primeira um ano depois da primeira matrícula)', 'Art.º 12.º n.º 8', 'n', TV_MO, TV_IMT, {
      nota: 'A falta de inspeção periódica é também infração ao Código da Estrada (escolha também a infração «🔧 Inspeção»): se se levantam os dois autos, a confirmar.' + CONF }),
    tvE('tv25n9', 'vd', 'Veículo sem seguro de responsabilidade civil que inclua os passageiros transportados', 'Art.º 12.º n.º 9', 'n', TV_MO, TV_IMT, {
      nota: 'Se não tiver nenhum seguro válido, é também circulação sem seguro (escolha também a infração «🛡️ Seguro»).' }),
    tvE('tv25p', 'vd', 'Publicidade no veículo fora das regras (as mesmas dos táxis)', 'Art.º 12.º n.º 11', 'p', TV_MO, TV_IMT),
    tvE('tv25a', 'sv', 'Presta o serviço TVDE fora da plataforma eletrónica', 'Art.º 25.º n.º 2 a)', 'a', TV_MO, TV_IMT, { vi: 'Art.º 5.º n.º 1 da Lei 45/2018' }),
    tvE('tv25f', 'sv', 'Recolheu passageiros na via pública a pedido no local, ou em praças de táxis ou de outros veículos', 'Art.º 5.º n.º 6', 'f', TV_M, TV_IMT),
    tvE('tv25i', 'sv', 'Recusou um serviço fora dos casos permitidos', 'Art.º 8.º n.º 1', 'i', TV_M, TV_AMT, {
      nota: 'Só pode recusar: vias manifestamente intransitáveis ou locais de notório perigo, pessoas com comportamento suspeito de perigosidade, ou pedidos feitos de forma incompatível com a lei (art.º 8.º n.º 1).' }),
    tvE('tv25j', 'sv', 'Recusou sem motivo o transporte de um animal de companhia acompanhado e acondicionado', 'Art.º 8.º n.º 3', 'j', TV_M, TV_AMT),
    tvE('tv25q', 'sv', 'O motorista operou veículos TVDE mais de 10 horas em 24 horas', 'Art.º 13.º n.º 1', 'q', TV_MO, TV_ACT)
  ].concat(extintores('tvex_', true));
  const ESP = {
    tacografo: { id: 'tsit', L: TACO.concat(ACT_L), gr: GRUPOS_TACO.concat(GRUPOS_ACT), lei: 'DL 84/2026 (tacógrafos)',
      ajuda: 'Uso e instalação do tacógrafo (DL 84/2026, art.º 16.º; Regulamento (UE) 165/2014): processo do IMT. Tempos de condução, pausas, repouso, registos, escala e idade (DL 84/2026, art.os 42.º a 60.º; Regulamento (CE) 561/2006), destacamento e AETR (art.os 27.º a 32.º) e organização do tempo de trabalho (art.os 18.º a 25.º, coimas do Código do Trabalho): processo da ACT, com a gravidade conforme as horas.' },
    taxis: { id: 'xsit', L: TAXIS, gr: GRUPOS_TX, lei: 'táxi',
      ajuda: 'Licença e veículo (DL 101/2023), deveres do motorista (Lei 6/2013) e tabaco (Lei 37/2007). Cada uma segue para a entidade que decide, indicada no resultado.' },
    tvde: { id: 'vsit', L: TVDE_L, gr: GRUPOS_TV, lei: 'Lei 45/2018 (TVDE)',
      ajuda: 'TVDE (Lei 45/2018, com a Lei 59/2026). Os veículos TVDE não podem usar as vias BUS (art.º 12.º n.º 12): isso trata-se na infração «🛑 Sinais» (sinal D6).' }
  };
  /* FIM FORA-DO-CE */
  // Manobras: marcha-atrás (46.º, 47.º), inversão do sentido de marcha (45.º), perigo ou embaraço (35.º), autoestrada (72.º, 75.º), início de marcha (12.º), marcha lenta (26.º)
  const GRUPOS_MAN = [['ma', '⏪ Marcha-atrás'], ['inv', '🔄 Inversão do sentido de marcha'], ['ini', '🚦 Início e retoma da marcha'], ['rot', '⭕ Rotundas'], ['sin', '💡 Sinalização das manobras (piscas)'], ['len', '🐢 Marcha lenta']];
  const GV = 'Art.º 145.º n.º 1 f)';
  const MAN = [
    { v: 'm46', grp: 'ma', t: 'Marcha-atrás sem ser como manobra auxiliar ou de recurso (ou não feita lentamente, ou não no menor trajeto possível)', vi: 'Art.º 46.º n.º 1', pu: 'Art.º 46.º n.º 2', min: 30, max: 150, g: 'grave', gt: GV, cod: '2.86.046.01.01' },
    { v: 'm47a', grp: 'ma', t: 'Marcha-atrás numa lomba', vi: 'Art.º 47.º n.º 1 a)', pu: 'Art.º 47.º n.º 2', min: 120, max: 600, g: 'grave', gt: GV, cod: '2.86.047.01.01' },
    { v: 'm47b', grp: 'ma', t: 'Marcha-atrás numa curva, rotunda, cruzamento ou entroncamento de visibilidade reduzida', vi: 'Art.º 47.º n.º 1 b)', pu: 'Art.º 47.º n.º 2', min: 120, max: 600, g: 'grave', gt: GV, cod: '2.86.047.01.02' },
    { v: 'm47c', grp: 'ma', t: 'Marcha-atrás numa ponte, passagem de nível ou túnel', vi: 'Art.º 47.º n.º 1 c)', pu: 'Art.º 47.º n.º 2', min: 120, max: 600, g: 'grave', gt: GV, cod: '2.86.047.01.03' },
    { v: 'm47d', grp: 'ma', t: 'Marcha-atrás com visibilidade insuficiente, ou numa via que pela largura ou outras características não é apropriada', vi: 'Art.º 47.º n.º 1 d)', pu: 'Art.º 47.º n.º 2', min: 120, max: 600, g: 'grave', gt: GV, cod: '2.86.047.01.04' },
    { v: 'm47e', grp: 'ma', t: 'Marcha-atrás com grande intensidade de trânsito', vi: 'Art.º 47.º n.º 1 e)', pu: 'Art.º 47.º n.º 2', min: 120, max: 600, g: 'grave', gt: GV, cod: '2.86.047.01.05' },
    { v: 'm35', grp: 'ma', t: 'Marcha-atrás num local ou de forma que causou perigo ou embaraço para o trânsito', vi: 'Art.º 35.º n.º 1', pu: 'Art.º 35.º n.º 2', min: 120, max: 600, g: 'grave', gt: GV, cod: '2.86.035.01.01' },
    { v: 'm72', grp: 'ma', t: 'Marcha-atrás em autoestrada (ou no seu acesso, devidamente sinalizado)', vi: 'Art.º 72.º n.º 2 d)', pu: 'Art.º 72.º n.º 4', min: 500, max: 2500, g: 'mg', gt: 'Art.º 146.º h)', cod: '3.86.072.02.11' },
    { v: 'm75', grp: 'ma', t: 'Marcha-atrás em via reservada a automóveis e motociclos (ou no seu acesso, devidamente sinalizado)', vi: 'Art.º 75.º (com o art.º 72.º n.º 2 d)', pu: 'Art.º 75.º e art.º 72.º n.º 4', min: 500, max: 2500, g: 'mg', gt: 'Art.º 146.º h)', cod: '3.86.075.01.13' },
    { v: 'i45a', grp: 'inv', t: 'Inversão do sentido de marcha numa lomba', vi: 'Art.º 45.º n.º 1 a)', pu: 'Art.º 45.º n.º 2', min: 120, max: 600, g: 'grave', gt: GV, cod: '2.86.045.01.01' },
    { v: 'i45b', grp: 'inv', t: 'Inversão do sentido de marcha numa curva, cruzamento ou entroncamento de visibilidade reduzida', vi: 'Art.º 45.º n.º 1 b)', pu: 'Art.º 45.º n.º 2', min: 120, max: 600, g: 'grave', gt: GV, cod: '2.86.045.01.03' },
    { v: 'i45c', grp: 'inv', t: 'Inversão do sentido de marcha numa ponte, passagem de nível ou túnel', vi: 'Art.º 45.º n.º 1 c)', pu: 'Art.º 45.º n.º 2', min: 120, max: 600, g: 'grave', gt: GV, cod: '2.86.045.01.05' },
    { v: 'i45d', grp: 'inv', t: 'Inversão do sentido de marcha com visibilidade insuficiente, ou numa via que pela largura ou outras características não é apropriada', vi: 'Art.º 45.º n.º 1 d)', pu: 'Art.º 45.º n.º 2', min: 120, max: 600, g: 'grave', gt: GV, cod: '2.86.045.01.07' },
    { v: 'i45e', grp: 'inv', t: 'Inversão do sentido de marcha com grande intensidade de trânsito', vi: 'Art.º 45.º n.º 1 e)', pu: 'Art.º 45.º n.º 2', min: 120, max: 600, g: 'grave', gt: GV, cod: '2.86.045.01.09' },
    { v: 'i35', grp: 'inv', t: 'Inversão do sentido de marcha num local ou de forma que causou perigo ou embaraço para o trânsito', vi: 'Art.º 35.º n.º 1', pu: 'Art.º 35.º n.º 2', min: 120, max: 600, g: 'grave', gt: GV, cod: '2.86.035.01.01' },
    { v: 'iC12', grp: 'inv', sinal: 'C12', nota: 'Em autoestrada ou via reservada a automóveis e motociclos, escolha a opção desse local (art.º 72.º ou 75.º).' },
    { v: 'i72', grp: 'inv', t: 'Inversão do sentido de marcha em autoestrada (ou no seu acesso, devidamente sinalizado)', vi: 'Art.º 72.º n.º 2 c)', pu: 'Art.º 72.º n.º 4', min: 500, max: 2500, g: 'mg', gt: 'Art.º 146.º h)', cod: '3.86.072.02.10' },
    { v: 'i75', grp: 'inv', t: 'Inversão do sentido de marcha em via reservada a automóveis e motociclos (ou no seu acesso, devidamente sinalizado)', vi: 'Art.º 75.º (com o art.º 72.º n.º 2 c)', pu: 'Art.º 75.º e art.º 72.º n.º 4', min: 500, max: 2500, g: 'mg', gt: 'Art.º 146.º h)', cod: '3.86.075.01.12' },
    { v: 'n12i', grp: 'ini', t: 'Início de marcha sem assinalar com antecedência (ou sem as precauções necessárias para evitar acidentes)', vi: 'Art.º 12.º n.º 1', pu: 'Art.º 12.º n.º 2', min: 60, max: 300, g: 'grave', gt: GV, cod: '2.86.012.01.01' },
    { v: 'n12r', grp: 'ini', t: 'Retoma da marcha sem assinalar com antecedência (ou sem as precauções necessárias para evitar acidentes)', vi: 'Art.º 12.º n.º 1', pu: 'Art.º 12.º n.º 2', min: 60, max: 300, cod: '1.86.012.01.03',
      nota: 'Retomar a marcha (ex.: depois de parar no trânsito) é leve; iniciar a marcha é grave (art.º 145.º n.º 1 f) fala só em «início de marcha»).' + DONO },
    { v: 'r14b', grp: 'rot', t: 'Rotunda: saiu na primeira saída sem ocupar a via da direita', vi: 'Art.º 14.º-A n.º 1 b)', pu: 'Art.º 14.º-A n.º 3', min: 60, max: 300, g: 'grave', gt: GV, cod: '2.86.014.05.01' },
    { v: 'r14c1', grp: 'rot', t: 'Rotunda: ocupou a via mais à direita antes de passar a saída imediatamente anterior àquela por onde ia sair', vi: 'Art.º 14.º-A n.º 1 c)', pu: 'Art.º 14.º-A n.º 3', min: 60, max: 300, g: 'grave', gt: GV, cod: '2.86.014.05.02' },
    { v: 'r14c2', grp: 'rot', t: 'Rotunda: saiu sem se aproximar progressivamente da via mais à direita (ou sem as devidas precauções)', vi: 'Art.º 14.º-A n.º 1 c)', pu: 'Art.º 14.º-A n.º 3', min: 60, max: 300, g: 'grave', gt: GV, cod: '2.86.014.05.03' },
    { v: 'r14d', grp: 'rot', t: 'Rotunda: não usou a via de trânsito mais conveniente ao seu destino', vi: 'Art.º 14.º-A n.º 1 d)', pu: 'Art.º 14.º-A n.º 3', min: 60, max: 300, g: 'grave', gt: GV, cod: '2.86.014.05.04' },
    { v: 'r14_2', grp: 'rot', t: 'Rotunda: pesado, velocípede ou veículo de tração animal na via da direita, sem facultar a saída aos outros condutores', vi: 'Art.º 14.º-A n.º 2', pu: 'Art.º 14.º-A n.º 3', min: 60, max: 300, g: 'leve', cod: '1.86.014.06.03',
      nota: 'Leve: não está na lista das graves do art.º 145.º (a lei deixa estes veículos andar na via da direita; a falta é não facultar a saída). Há orientações que a consideram grave (art.º 145.º n.º 1 f), «posição de marcha»); confirmar.' + CONF },
    { v: 's21_1', grp: 'sin', t: 'Não assinalou com antecedência que ia reduzir a velocidade, parar, estacionar, mudar de direção ou de via, iniciar uma ultrapassagem ou inverter o sentido de marcha', vi: 'Art.º 21.º n.º 1', pu: 'Art.º 21.º n.º 3', min: 60, max: 300, cod: '1.86.021.01.01' },
    { v: 's21_2a', grp: 'sin', t: 'Não manteve o sinal enquanto fazia a manobra (mudança de direção ou de via, ultrapassagem ou inversão)', vi: 'Art.º 21.º n.º 2', pu: 'Art.º 21.º n.º 3', min: 60, max: 300, cod: '1.86.021.02.01' },
    { v: 's21_2b', grp: 'sin', t: 'Manteve o sinal (pisca) ligado depois de acabar a manobra', vi: 'Art.º 21.º n.º 2', pu: 'Art.º 21.º n.º 3', min: 60, max: 300, cod: '1.86.021.02.02' },
    { v: 'l26', grp: 'len', t: 'Marcha tão lenta que causou embaraço injustificado aos outros utentes da via', vi: 'Art.º 26.º n.º 1', pu: 'Art.º 26.º n.º 2', min: 60, max: 300, cod: '1.86.026.01.01',
      nota: 'A coima aplica-se «se sanção mais grave não for aplicável por força de outra disposição legal» (art.º 26.º n.º 2).' }
  ];

  // v421 — 🚦 Cedência de passagem (art.os 29.º a 34.º) e 🚗 Ultrapassagem (art.os 36.º a 41.º).
  // Cada opção: cod (condutor de veículo), cv (condutor de velocípede: coima a metade, art.º 96.º), ae (código em autoestrada
  // ou via equiparada, muito grave pelo art.º 146.º h); sem ele, o código fica «a confirmar»). soVel / naoVel: só para velocípedes / nunca para eles.
  // Sub-perguntas: sub = id da pergunta; subs = { resposta: [código, código do velocípede, violado, texto, auto] }.
  const GR_ULT = 'Art.º 145.º n.º 1 f)';
  const GRUPOS_CED = [['ger', '🚦 Regras gerais'], ['loc', '📍 Parques, autoestradas, rotundas e passagens de nível'], ['vei', '🚋 Certos veículos'], ['cru', '↔️ Via estreita ou obstruída e veículos grandes']];
  const CED = [
    { v: 'c29_1', grp: 'ger', t: 'Tinha de ceder a passagem e não o fez da forma devida: o outro condutor teve de mudar a velocidade ou a direção', vi: 'Art.º 29.º n.º 1', pu: 'Art.º 29.º n.º 3', min: 120, max: 600, g: 'grave', gt: GR_ULT,
      sub: 'c29q', subs: { abr: ['2.86.029.01.01', '2.86.029.01.02', '', 'não abrandou nem parou'], rec: ['2.86.029.01.03', '', '', 'no cruzamento de veículos, não recuou'] },
      nota: 'Princípio geral da cedência de passagem. Quando o caso está noutra opção (pela direita, rotunda, parque, via estreita…), escolha essa.' },
    { v: 'c29_2', grp: 'ger', t: 'Tinha prioridade, mas não teve as cautelas necessárias à segurança do trânsito', vi: 'Art.º 29.º n.º 2', pu: 'Art.º 29.º n.º 3', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '1.86.029.02.01', cv: '1.86.029.02.02',
      nota: 'Grave pela lei: o art.º 145.º n.º 1 f) abrange o desrespeito das «regras… relativos a… cedência de passagem», e o art.º 29.º está na secção «Cedência de passagem» do Código; a lei não separa quem cede de quem tem prioridade. A codificação diz leve (código começado por 1).' },
    { v: 'c30', grp: 'ger', t: 'Cruzamento ou entroncamento: não cedeu a passagem a quem vinha pela direita', vi: 'Art.º 30.º n.º 1', pu: 'Art.º 30.º n.º 2', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.030.01.01', cv: '2.86.030.01.02' },
    { v: 'c31a', grp: 'loc', t: 'Saiu de um parque de estacionamento, posto de abastecimento de combustível, prédio ou caminho particular sem ceder a passagem', vi: 'Art.º 31.º n.º 1 a)', pu: 'Art.º 31.º n.º 3', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.031.01.01', cv: '2.86.031.01.02' },
    { v: 'c31b', grp: 'loc', naoVel: true, t: 'Entrou em autoestrada ou em via reservada a automóveis e motociclos, pelo ramal de acesso, sem ceder a passagem', vi: 'Art.º 31.º n.º 1 b)', pu: 'Art.º 31.º n.º 3', min: 250, max: 1250, g: 'mg', gt: 'Art.º 146.º h)', cod: '3.86.031.01.03',
      nota: 'Muito grave: é desrespeito da cedência de passagem praticado na autoestrada ou via equiparada (art.º 146.º h), com o art.º 145.º n.º 1 f). A coima é a do art.º 31.º n.º 3 para a alínea b): €250 a €1250.' },
    { v: 'c31c', grp: 'loc', t: 'Entrou numa rotunda sem ceder a passagem a quem nela circulava', vi: 'Art.º 31.º n.º 1 c)', pu: 'Art.º 31.º n.º 3', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.031.01.04', cv: '2.86.031.01.05' },
    { v: 'c31_2', grp: 'loc', t: 'Não cedeu a passagem a um veículo que saía de uma passagem de nível', vi: 'Art.º 31.º n.º 2', pu: 'Art.º 31.º n.º 4', min: 250, max: 1250, g: 'grave', gt: GR_ULT, cod: '2.86.031.02.01', cv: '2.86.031.02.02' },
    { v: 'c32_1', grp: 'vei', t: 'Não cedeu a passagem a uma coluna militar ou militarizada, ou a uma escolta policial', vi: 'Art.º 32.º n.º 1', pu: 'Art.º 32.º n.º 7', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.032.01.01', cv: '2.86.032.01.02' },
    { v: 'c32_2', grp: 'vei', t: 'Cruzamento ou entroncamento: não cedeu a passagem a um veículo sobre carris (ex.: elétrico)', vi: 'Art.º 32.º n.º 2', pu: 'Art.º 32.º n.º 7', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.032.02.01', cv: '2.86.032.02.02' },
    { v: 'c32_3', grp: 'vei', t: 'Não cedeu a passagem a um velocípede que atravessava a faixa na passagem assinalada', vi: 'Art.º 32.º n.º 3', pu: 'Art.º 32.º n.º 7', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.032.03.01', cv: '2.86.032.03.02' },
    { v: 'c32_5', grp: 'vei', soVel: true, t: 'Velocípede: atravessou a faixa na passagem assinalada sem se certificar de que o podia fazer sem perigo de acidente', vi: 'Art.º 32.º n.º 5', pu: 'Art.º 32.º n.º 7', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.032.05.01', cv: '2.86.032.05.01' },
    { v: 'c32_4c', grp: 'vei', naoVel: true, t: 'Coluna militar ou militarizada, ou escolta policial, com prioridade: não tomou as precauções para não embaraçar o trânsito e evitar acidentes', vi: 'Art.º 32.º n.º 4', pu: 'Art.º 32.º n.º 7', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '1.86.032.04.01',
      nota: 'Grave pela lei: o art.º 145.º n.º 1 f) abrange o desrespeito das «regras… relativos a… cedência de passagem», e o art.º 32.º está na secção «Cedência de passagem» do Código; a lei não separa quem cede de quem tem prioridade. A codificação diz leve (código começado por 1).' },
    { v: 'c32_4e', grp: 'vei', naoVel: true, t: 'Veículo sobre carris, com prioridade: não tomou as precauções para não embaraçar o trânsito e evitar acidentes', vi: 'Art.º 32.º n.º 4', pu: 'Art.º 32.º n.º 7', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '1.86.032.04.02',
      nota: 'Grave pela lei: o art.º 145.º n.º 1 f) abrange o desrespeito das «regras… relativos a… cedência de passagem», e o art.º 32.º está na secção «Cedência de passagem» do Código; a lei não separa quem cede de quem tem prioridade. A codificação diz leve (código começado por 1).' },
    { v: 'c32_6', grp: 'vei', naoVel: true, t: 'Condutor de veículo de tração animal ou de animais: não cedeu a passagem a um veículo a motor', vi: 'Art.º 32.º n.º 6', pu: 'Art.º 32.º n.º 7', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.032.06.01',
      nota: 'Não tem de ceder quando o veículo a motor sai de um parque, posto de combustível, prédio ou caminho particular, ou entra numa rotunda (art.º 32.º n.º 6, com o art.º 31.º n.º 1 a) e c).' },
    { v: 'c33_1', grp: 'cru', t: 'Os dois veículos não conseguiam cruzar-se e não cedeu a passagem, quando era ele que tinha de ceder', pu: 'Art.º 33.º n.º 3', min: 60, max: 300, g: 'grave', gt: GR_ULT,
      sub: 'c33q', subs: { obst: ['2.86.033.01.01', '2.86.033.01.02', 'Art.º 33.º n.º 1 a)'], cheg: ['2.86.033.01.03', '2.86.033.01.04', 'Art.º 33.º n.º 1 b)'], desc: ['2.86.033.01.05', '2.86.033.01.06', 'Art.º 33.º n.º 1 b)'] } },
    { v: 'c33_2', grp: 'cru', t: 'Os dois veículos não conseguiam cruzar-se e não fez marcha-atrás, quando era ele que tinha de recuar', pu: 'Art.º 33.º n.º 3', min: 60, max: 300, g: 'grave', gt: GR_ULT,
      sub: 'c33r', subs: { perto: ['2.86.033.02.01', '', 'Art.º 33.º n.º 2'], lig: ['2.86.033.02.02', '', 'Art.º 33.º n.º 2 a)'], merc: ['2.86.033.02.03', '', 'Art.º 33.º n.º 2 b)'],
        conj: ['2.86.033.02.04', '', 'Art.º 33.º n.º 2 c)'], sobe: ['2.86.033.02.05', '', 'Art.º 33.º n.º 2 d)'], desce: ['2.86.033.02.06', '', 'Art.º 33.º n.º 2 d)'] } },
    { v: 'c34', grp: 'cru', naoVel: true, t: 'Veículo com mais de 2 m de largura ou mais de 8 m de comprimento (com a carga): não abrandou nem parou para facilitar o cruzamento, quando a largura, o perfil ou o estado da via não deixavam cruzar com segurança', vi: 'Art.º 34.º n.º 1', pu: 'Art.º 34.º n.º 2', min: 60, max: 300, g: 'grave', gt: GR_ULT, cod: '2.86.034.01.01' }
  ];
  const SUB_CED = {
    c29q: { p: 'Como tinha de ceder a passagem?', ops: [{ v: 'abr', t: 'Abrandar ou, se preciso, parar' }, { v: 'rec', t: 'Recuar (cruzamento de veículos em sentidos opostos)' }] },
    c33q: { p: 'Porque era ele que tinha de ceder a passagem?', ops: [
      { v: 'obst', t: 'A faixa estava em parte obstruída e era ele que tinha de usar a parte esquerda para contornar o obstáculo' },
      { v: 'cheg', t: 'A faixa era demasiado estreita (ou obstruída dos dois lados) e ele chegou depois ao troço' },
      { v: 'desc', t: 'A faixa era demasiado estreita (ou obstruída dos dois lados), com forte inclinação, e ele ia a descer' }] },
    c33r: { p: 'Porque era ele que tinha de fazer marcha-atrás?', ops: [
      { v: 'perto', t: 'Estava mais perto do sítio onde era possível cruzar' },
      { v: 'lig', t: 'À mesma distância: ligeiro perante um pesado' },
      { v: 'merc', t: 'À mesma distância: pesado de mercadorias perante um pesado de passageiros' },
      { v: 'conj', t: 'À mesma distância: um veículo perante um conjunto de veículos' },
      { v: 'sobe', t: 'À mesma distância, veículos da mesma categoria: ia a subir' },
      { v: 'desce', t: 'À mesma distância, veículos da mesma categoria: ia a descer e era-lhe manifestamente mais fácil recuar' }] }
  };
  const GRUPOS_ULT = [['lado', '↔️ Lado da ultrapassagem'], ['man', '🚗 Como fez a ultrapassagem'], ['proib', '🚫 Ultrapassagens proibidas'], ['fac', '🤝 Quem é ultrapassado']];
  const ULT = [
    { v: 'u36', grp: 'lado', t: 'Ultrapassou pela direita (fora dos casos em que a lei o permite)', vi: 'Art.º 36.º n.º 1', pu: 'Art.º 36.º n.º 2', min: 250, max: 1250, g: 'grave', gt: GR_ULT, cod: '2.86.036.01.01', cv: '2.86.036.01.02', ae: '3.86.036.01.03',
      nota: 'Pela direita é obrigatório quando o da frente assinalou que ia virar à esquerda (ou, em via de sentido único, parar ou estacionar à esquerda) e deixou livre a parte da direita (art.º 37.º n.º 1); e pode fazer-se a veículos sobre carris nas condições do art.º 37.º n.º 2.' },
    { v: 'u37a', grp: 'lado', t: 'Ultrapassou pela esquerda quem tinha assinalado que ia virar à esquerda e deixado livre a parte da direita', vi: 'Art.º 37.º n.º 1', pu: 'Art.º 37.º n.º 3', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.037.01.01', cv: '2.86.037.01.02' },
    { v: 'u37b', grp: 'lado', t: 'Via de sentido único: ultrapassou pela esquerda quem tinha assinalado que ia parar ou estacionar à esquerda e deixado livre a parte da direita', vi: 'Art.º 37.º n.º 1', pu: 'Art.º 37.º n.º 3', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.037.01.03', cv: '2.86.037.01.04' },
    { v: 'u35', grp: 'man', t: 'Ultrapassou num local ou de forma que causou perigo ou embaraço para o trânsito', vi: 'Art.º 35.º n.º 1', pu: 'Art.º 35.º n.º 2', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.035.01.01', cv: '2.86.035.01.02' },
    { v: 'u38_1', grp: 'man', t: 'Começou a ultrapassar sem se certificar de que o podia fazer sem perigo de colidir com quem seguia no mesmo sentido ou em sentido contrário', vi: 'Art.º 38.º n.º 1', pu: 'Art.º 38.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.038.01.01', cv: '2.86.038.01.02', ae: '3.86.038.01.03' },
    { v: 'u38a', grp: 'man', t: 'Começou a ultrapassar sem se certificar de que a faixa estava livre na extensão e na largura necessárias', vi: 'Art.º 38.º n.º 2 a)', pu: 'Art.º 38.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.038.02.01', cv: '2.86.038.02.02', ae: '3.86.038.02.03' },
    { v: 'u38b', grp: 'man', t: 'Começou a ultrapassar sem se certificar de que podia voltar à direita sem perigo para quem lá seguia', vi: 'Art.º 38.º n.º 2 b)', pu: 'Art.º 38.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.038.02.04', cv: '2.86.038.02.05', ae: '3.86.038.02.06' },
    { v: 'u38c', grp: 'man', t: 'Começou a ultrapassar sem se certificar de que ninguém (na mesma via ou na da esquerda) já o estava a começar a ultrapassar', vi: 'Art.º 38.º n.º 2 c)', pu: 'Art.º 38.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.038.02.07', cv: '2.86.038.02.08', ae: '3.86.038.02.09' },
    { v: 'u38d', grp: 'man', t: 'Começou a ultrapassar sem se certificar de que o da frente não tinha assinalado que ia ultrapassar outro ou contornar um obstáculo', vi: 'Art.º 38.º n.º 2 d)', pu: 'Art.º 38.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.038.02.10', cv: '2.86.038.02.11', ae: '3.86.038.02.12' },
    { v: 'u38e', grp: 'man', t: 'Ultrapassou um velocípede, ou passou por um peão na berma, sem abrandar ou sem deixar pelo menos 1,5 m de distância lateral', vi: 'Art.º 38.º n.º 2 e)', pu: 'Art.º 38.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.038.02.13' },
    { v: 'u38_3', grp: 'man', t: 'Ultrapassou sem ocupar o lado da faixa do sentido contrário (ou, havendo mais de uma via no mesmo sentido, a via à esquerda do ultrapassado)', vi: 'Art.º 38.º n.º 3', pu: 'Art.º 38.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.038.03.01', cv: '2.86.038.03.02', ae: '3.86.038.03.03' },
    { v: 'u38_4n', grp: 'man', t: 'Acabou a ultrapassagem e não voltou à direita, podendo fazê-lo sem perigo', vi: 'Art.º 38.º n.º 4', pu: 'Art.º 38.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.038.04.01', cv: '2.86.038.04.02', ae: '3.86.038.04.03' },
    { v: 'u38_4p', grp: 'man', t: 'Acabou a ultrapassagem e voltou à direita causando perigo a quem lá seguia', vi: 'Art.º 38.º n.º 4', pu: 'Art.º 38.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.038.04.04', cv: '2.86.038.04.05', ae: '3.86.038.04.06' },
    { v: 'u41a', grp: 'proib', f41: true, t: 'Ultrapassou numa lomba', vi: 'Art.º 41.º n.º 1 a)', pu: 'Art.º 41.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.041.01.01', cv: '2.86.041.01.02' },
    { v: 'u41b', grp: 'proib', f41: true, t: 'Ultrapassou imediatamente antes ou numa passagem de nível', vi: 'Art.º 41.º n.º 1 b)', pu: 'Art.º 41.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.041.01.03', cv: '2.86.041.01.04' },
    { v: 'u41c', grp: 'proib', t: 'Ultrapassou imediatamente antes ou num cruzamento ou entroncamento', vi: 'Art.º 41.º n.º 1 c)', pu: 'Art.º 41.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT,
      sub: 'u41cq', subs: { uma: ['2.86.041.01.07', '2.86.041.01.08'], duas: ['2.86.041.01.05', '2.86.041.01.06'] },
      nota: 'Não há infração se ultrapassou pela direita quem ia virar à esquerda (art.º 41.º n.º 4, com o art.º 37.º n.º 1).' },
    { v: 'u41d', grp: 'proib', t: 'Ultrapassou imediatamente antes ou numa passagem assinalada para peões e velocípedes', vi: 'Art.º 41.º n.º 1 d)', pu: 'Art.º 41.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.041.01.09', cv: '2.86.041.01.10',
      nota: 'Esta proibição vale mesmo com duas ou mais filas no mesmo sentido (o art.º 41.º n.º 3 não fala da alínea d).' },
    { v: 'u41e', grp: 'proib', f41: true, t: 'Ultrapassou numa curva de visibilidade reduzida', vi: 'Art.º 41.º n.º 1 e)', pu: 'Art.º 41.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.041.01.11', cv: '2.86.041.01.12' },
    { v: 'u41f', grp: 'proib', t: 'Ultrapassou num local de visibilidade insuficiente', vi: 'Art.º 41.º n.º 1 f)', pu: 'Art.º 41.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.041.01.13', cv: '2.86.041.01.14' },
    { v: 'u41g', grp: 'proib', t: 'Ultrapassou com a faixa de rodagem sem largura suficiente', vi: 'Art.º 41.º n.º 1 g)', pu: 'Art.º 41.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.041.01.15', cv: '2.86.041.01.16' },
    { v: 'u41_2', grp: 'proib', f41: true, t: 'Ultrapassou um veículo que estava a ultrapassar outro', vi: 'Art.º 41.º n.º 2', pu: 'Art.º 41.º n.º 5', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.041.02.01', cv: '2.86.041.02.02' },
    { v: 'u39d', grp: 'fac', t: 'Ia ser ultrapassado e não se desviou o mais possível para a direita, sem nada que o impedisse', vi: 'Art.º 39.º n.º 1', pu: 'Art.º 39.º n.º 2', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.039.01.01', cv: '2.86.039.01.02', ae: '3.86.039.01.03' },
    { v: 'u39e', grp: 'fac', t: 'Ia ser ultrapassado pela direita (ia virar à esquerda, ou parar ou estacionar à esquerda) e não se desviou o mais possível para a esquerda, sem nada que o impedisse', vi: 'Art.º 39.º n.º 1', pu: 'Art.º 39.º n.º 2', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.039.01.04', cv: '2.86.039.01.05' },
    { v: 'u39v', grp: 'fac', t: 'Aumentou a velocidade enquanto o estavam a ultrapassar', vi: 'Art.º 39.º n.º 1', pu: 'Art.º 39.º n.º 2', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.039.01.06', cv: '2.86.039.01.07', ae: '3.86.039.01.08' },
    { v: 'u40_1', grp: 'fac', naoVel: true, t: 'Pesado, veículo agrícola, máquina industrial, tração animal ou outro em marcha lenta: fora das localidades, numa via com uma só via de trânsito em cada sentido, seguia a menos de 50 m do veículo da frente', vi: 'Art.º 40.º n.º 1', pu: 'Art.º 40.º n.º 4', min: 60, max: 300, g: 'grave', gt: GR_ULT, cod: '2.86.040.01.01',
      nota: 'Não se aplica quando se preparava para ultrapassar e o assinalou devidamente (art.º 40.º n.º 2). Não se aplica a velocípedes (art.º 40.º n.º 1).' },
    { v: 'u40_3', grp: 'fac', naoVel: true, t: 'Pesado, veículo agrícola, máquina industrial, tração animal ou outro em marcha lenta: não abrandou nem parou para facilitar a ultrapassagem, quando a largura, o perfil ou o estado da via não a deixavam fazer em segurança', vi: 'Art.º 40.º n.º 3', pu: 'Art.º 40.º n.º 4', min: 60, max: 300, g: 'grave', gt: GR_ULT, cod: '2.86.040.03.01' }
  ];
  ULT.forEach(e => { e.qae = true; });
  const SUB_ULT = {
    u41cq: { p: 'Como era a faixa de rodagem, no sentido em que seguia?', ops: [
      { v: 'uma', t: 'Só dava uma fila de trânsito nesse sentido' },
      { v: 'duas', t: 'Dava duas ou mais filas nesse sentido, mas ultrapassou pela parte do sentido contrário' }],
      ajuda: 'Com duas ou mais filas no mesmo sentido, sem usar a parte da faixa do sentido contrário, não há infração (art.º 41.º n.º 3).' }
  };
  const F41 = ', [só sendo possível uma fila de trânsito no mesmo sentido / utilizando a parte da faixa de rodagem destinada ao trânsito em sentido oposto]';

  // v423 — 🛣️ Posição de marcha e vias de trânsito (art.os 13.º a 17.º) e ↪️ Mudança de direção (art.os 43.º, 44.º, 35.º e 103.º n.º 3).
  // Mesmos campos da cedência e da ultrapassagem; qae: pergunta-se se foi em autoestrada; aeG: alínea do art.º 146.º (por defeito h);
  // v2: também muito grave em via com mais de uma via de trânsito em cada sentido (art.º 146.º g); aev: código do velocípede nesse caso.
  const GRUPOS_POS = [['lado', '➡️ Lado da faixa e sentido de trânsito'], ['vias', '🛣️ Vias de trânsito'], ['obs', '🔵 Placas, ilhéus, bermas e passeios']];
  const POS = [
    { v: 'p13_1d', grp: 'lado', qae: true, t: 'Seguia pela direita, mas sem guardar da berma ou do passeio a distância suficiente para evitar acidentes', vi: 'Art.º 13.º n.º 1', pu: 'Art.º 13.º n.º 4', min: 60, max: 300, g: 'grave', gt: GR_ULT, cod: '2.86.013.01.01' },
    { v: 'p13_1e', grp: 'lado', qae: true, t: 'Não seguia pelo lado direito da faixa de rodagem (sem ser para ultrapassar ou mudar de direção)', vi: 'Art.º 13.º n.º 1 (com o n.º 2)', pu: 'Art.º 13.º n.º 4', min: 60, max: 300, g: 'grave', gt: GR_ULT,
      cod: '2.86.013.01.01 (a confirmar)', nota: 'A codificação só tem, para o n.º 1, o código de quem segue pela direita sem guardar a distância da berma ou do passeio (2.86.013.01.01).' + CONF + ' Circular em sentido contrário ao estabelecido (contramão) é a opção «sentido oposto» (n.º 5).' },
    { v: 'p13_5', grp: 'lado', qae: true, v2: true, t: 'Circulou em sentido oposto ao estabelecido (contramão)', vi: 'Art.º 13.º n.º 5', pu: 'Art.º 13.º n.º 5', min: 250, max: 1250, g: 'grave', gt: 'Art.º 145.º n.º 1 a)',
      cod: '2.86.013.05.01', cv: '2.86.013.05.02', ae: '3.86.013.05.03', aev: '3.86.013.05.04', aeG: 'Art.º 146.º g)',
      nota: 'Entrar contra o sinal de sentido proibido (C1) ou rodar ao contrário na rotunda (D4): veja também a infração «🛑 Sinais».' },
    { v: 'p13_3', grp: 'vias', qae: true, t: 'Havendo duas ou mais vias no mesmo sentido, não seguia pela via mais à direita, havendo lugar nela (sem ser para ultrapassar ou mudar de direção)', vi: 'Art.º 13.º n.º 3', pu: 'Art.º 13.º n.º 4', min: 60, max: 300, g: 'grave', gt: GR_ULT,
      cod: '2.86.013.03.01', cv: '2.86.013.03.02', ae: '3.86.013.03.03',
      nota: 'Dentro das localidades vale a regra da via mais conveniente ao destino (art.º 14.º n.º 2).' },
    { v: 'p14a', grp: 'vias', t: 'Dentro da localidade: não usou a via de trânsito mais conveniente ao seu destino', vi: 'Art.º 14.º n.º 2', pu: 'Art.º 14.º n.º 4', min: 60, max: 300, g: 'grave', gt: GR_ULT, cod: '2.86.014.02.01', cv: '2.86.014.02.02' },
    { v: 'p14b', grp: 'vias', t: 'Dentro da localidade: mudou de via de trânsito sem ser para mudar de direção, ultrapassar, parar ou estacionar', vi: 'Art.º 14.º n.º 2', pu: 'Art.º 14.º n.º 4', min: 60, max: 300, g: 'grave', gt: GR_ULT, cod: '2.86.014.02.03', cv: '2.86.014.02.04' },
    { v: 'p15', grp: 'vias', qae: true, t: 'Trânsito em filas paralelas (as filas ocupam toda a largura e cada um segue ao ritmo da sua fila): saiu da sua fila para uma mais à direita, sem ser para mudar de direção, parar ou estacionar', vi: 'Art.º 15.º n.º 1', pu: 'Art.º 15.º n.º 2', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.015.01.01', cv: '2.86.015.01.02' },
    { v: 'p16_1', grp: 'obs', t: 'Cruzamento, entroncamento ou rotunda: não deu a esquerda à parte central (ou à placa, poste ou ilhéu no eixo da faixa de onde vinha)', vi: 'Art.º 16.º n.º 1', pu: 'Art.º 16.º n.º 3', min: 60, max: 300, g: 'leve', cod: '1.86.016.01.01', cv: '1.86.016.01.02' },
    { v: 'p16_2', grp: 'obs', t: 'Placa, poste ou ilhéu numa faixa de dois sentidos: não lhe deu a esquerda', vi: 'Art.º 16.º n.º 2', pu: 'Art.º 16.º n.º 3', min: 60, max: 300, g: 'leve', cod: '1.86.016.02.01', cv: '1.86.016.02.02' },
    { v: 'p16_3', grp: 'obs', t: 'Placa, poste ou ilhéu em via de sentido único: passou pelo lado que não era o mais conveniente para o trânsito', vi: 'Art.º 16.º n.º 2', pu: 'Art.º 16.º n.º 3', min: 60, max: 300, g: 'leve', cod: '1.86.016.02.03', cv: '1.86.016.02.04',
      nota: 'Em via de sentido único (ou na parte da faixa de um só sentido) pode passar-se pela esquerda ou pela direita, conforme for mais conveniente (art.º 16.º n.º 2): só há infração se o lado escolhido não era o conveniente.' },
    { v: 'p17', grp: 'obs', qae: true, aeG: 'Art.º 146.º f)', t: 'Circulou na berma ou no passeio sem ser para aceder a um prédio', vi: 'Art.º 17.º n.º 1', pu: 'Art.º 17.º n.º 4', min: 60, max: 300, g: 'leve', cod: '1.86.017.01.01', cv: '1.86.017.01.02', ae: '3.86.017.01.03',
      nota: 'Velocípedes: podem circular nas bermas, desde que não ponham em perigo nem perturbem os peões (art.º 17.º n.º 2); os conduzidos por crianças até 10 anos também nos passeios (n.º 3). Em autoestrada, o trânsito nas bermas é muito grave (art.º 146.º f).' }
  ];
  const GRUPOS_DIR = [['dir', '➡️ Para a direita'], ['esq', '⬅️ Para a esquerda'], ['ger', '⚠️ Perigo e peões']];
  const MDIR = [
    { v: 'd43', grp: 'dir', t: 'Virou à direita sem se aproximar a tempo do limite direito da faixa (ou sem fazer a manobra no trajeto mais curto)', vi: 'Art.º 43.º n.º 1', pu: 'Art.º 43.º n.º 2', min: 60, max: 300, g: 'grave', gt: GR_ULT, cod: '2.86.043.01.01', cv: '2.86.043.01.02' },
    { v: 'd44a', grp: 'esq', t: 'Virou à esquerda sem se aproximar a tempo do limite esquerdo (via de sentido único) ou do eixo da faixa (via de dois sentidos)', vi: 'Art.º 44.º n.º 1', pu: 'Art.º 44.º n.º 3', min: 60, max: 300, g: 'grave', gt: GR_ULT,
      sub: 'd44q', subs: { unico: ['2.86.044.01.01', '2.86.044.01.02'], dois: ['2.86.044.01.03', '2.86.044.01.04'] } },
    { v: 'd44b', grp: 'esq', t: 'Virou à esquerda e entrou na outra via pelo lado que não é o do seu sentido de circulação', vi: 'Art.º 44.º n.º 1', pu: 'Art.º 44.º n.º 3', min: 60, max: 300, g: 'grave', gt: GR_ULT, cod: '2.86.044.01.05', cv: '2.86.044.01.06' },
    { v: 'd44_2', grp: 'esq', t: 'Entre duas vias de dois sentidos, virou à esquerda sem dar a esquerda ao centro do cruzamento (virou antes do centro, «cortando» a curva)', vi: 'Art.º 44.º n.º 2', pu: 'Art.º 44.º n.º 3', min: 60, max: 300, g: 'grave', gt: GR_ULT, cod: '2.86.044.02.01', cv: '2.86.044.02.02' },
    { v: 'd35', grp: 'ger', qae: true, t: 'Mudou de direção ou de via num local ou de forma que causou perigo ou embaraço para o trânsito', vi: 'Art.º 35.º n.º 1', pu: 'Art.º 35.º n.º 2', min: 120, max: 600, g: 'grave', gt: GR_ULT, cod: '2.86.035.01.01', cv: '2.86.035.01.02' },
    { v: 'd103', grp: 'ger', t: 'Ao mudar de direção, não abrandou (nem parou) para deixar passar peões ou velocípedes que atravessavam a via em que ia entrar', vi: 'Art.º 103.º n.º 3', pu: 'Art.º 103.º n.º 4', min: 120, max: 600,
      sub: 'd103q', subs: { dentro: ['2.86.103.03.03', '2.86.103.03.04', '', '', 'grave', 'Art.º 145.º n.º 1 i)'], fora: ['1.86.103.03.01', '1.86.103.03.02', '', '', 'leve', ''] },
      nota: 'Vale mesmo sem passagem assinalada (art.º 103.º n.º 3). Dentro das localidades é grave (art.º 145.º n.º 1 i); fora delas é leve.' }
  ];
  const SUB_DIR = {
    d44q: { p: 'Como era a via onde seguia?', ops: [{ v: 'unico', t: 'De sentido único (devia aproximar-se do limite esquerdo)' }, { v: 'dois', t: 'De dois sentidos (devia aproximar-se do eixo da faixa)' }] },
    d103q: { p: 'Foi dentro ou fora de uma localidade?', ops: [{ v: 'dentro', t: 'Dentro da localidade' }, { v: 'fora', t: 'Fora das localidades' }] }
  };

  // Tratores e máquinas agrícolas ou florestais (prints da codificação enviados pelo dono a 12-12-2026)
  const GRUPOS_AGR = [['circ', '🛣️ Circulação'], ['seg', '🦺 Segurança e equipamento'], ['mat', '🪪 Matrícula, licença e seguro']];
  const AGR = [
    { v: 'g40_1', grp: 'circ', t: 'Fora das localidades, em via com uma só via de trânsito em cada sentido, em marcha lenta a menos de 50 m do veículo da frente (não deixa ultrapassar em segurança)', vi: 'Art.º 40.º n.º 1', pu: 'Art.º 40.º n.º 4', min: 60, max: 300, g: 'grave', gt: GV, cod: '2.86.040.01.01' },
    { v: 'g40_3', grp: 'circ', t: 'Não reduziu a velocidade nem parou para facilitar a ultrapassagem, quando a largura, o perfil ou o estado da via não a permitiam em segurança', vi: 'Art.º 40.º n.º 3', pu: 'Art.º 40.º n.º 4', min: 60, max: 300, g: 'grave', gt: GV, cod: '2.86.040.03.01' },
    { v: 'g72', grp: 'circ', t: 'Trânsito em autoestrada (ou no seu acesso, devidamente sinalizado)', vi: 'Art.º 72.º n.º 1', pu: 'Art.º 72.º n.º 3', min: 120, max: 600, cod: '1.86.072.01.01' },
    { v: 'g75', grp: 'circ', t: 'Trânsito em via reservada a automóveis e motociclos (ou no seu acesso, devidamente sinalizado)', vi: 'Art.º 75.º (com o art.º 72.º n.º 1)', pu: 'Art.º 75.º e art.º 72.º n.º 3', min: 120, max: 600, cod: '1.86.075.01.01' },
    { v: 'g54', grp: 'circ', t: 'Transportou pessoas a mais do que a lotação do veículo agrícola', vi: 'Art.º 54.º n.º 3', pu: 'Art.º 54.º n.º 6', min: 60, max: 300, cod: '1.86.054.03.01', cont: 'gn_lot', cada: 'pessoa a mais', imob: true },
    { v: 'g50g', grp: 'circ', t: 'Estacionado fora dos parques de estacionamento destinados a veículos agrícolas', vi: 'Art.º 50.º n.º 1 g)', pu: 'Art.º 50.º n.º 2', min: 30, max: 150, cod: '1.88.050.01.19' },
    { v: 'g82_6p', grp: 'seg', t: 'Estrutura de proteção contra capotagem não montada no veículo (responde o proprietário)', vi: 'Art.º 82.º n.º 6', pu: 'Art.º 82.º n.º 7', min: 120, max: 600, tit: true, tipoV: true,
      nota: 'Estrutura não montada: responde o proprietário (art.º 135.º n.º 3 b), como na codificação. Montada mas baixada ou mal usada: responde o condutor (outra opção).' + DONO },
    { v: 'g82_6c', grp: 'seg', t: 'Estrutura de proteção contra capotagem montada, mas não erguida em posição de serviço ou mal utilizada (responde o condutor)', vi: 'Art.º 82.º n.º 6', pu: 'Art.º 82.º n.º 7', min: 120, max: 600, tipoV: true,
      nota: 'O condutor deve assegurar-se de que a estrutura amovível está instalada e de que a rebatível está erguida em posição de serviço (art.º 82.º n.º 6).' },
    { v: 'g82_1', grp: 'seg', t: 'Condutor do trator agrícola (homologado com cinto) sem cinto de segurança', vi: 'Art.º 82.º n.º 1', pu: 'Art.º 82.º n.º 7', min: 120, max: 600, cod: '1.90.082.01.01' },
    { v: 'g23f', grp: 'seg', t: 'Veículo sem avisador luminoso especial (ou com ele sem funcionar)', vi: 'Art.º 23.º n.º 4', pu: 'Art.º 23.º n.º 6', min: 60, max: 300, cod: '1.90.023.04.01', tit: true,
      nota: 'O avisador que não funciona ou funciona mal é equiparado à sua falta (art.º 23.º n.º 8).' },
    { v: 'g23u', grp: 'seg', t: 'Condutor não usou o avisador luminoso especial (em marcha lenta ou parado na via)', vi: 'Art.º 23.º n.º 4', pu: 'Art.º 23.º n.º 6', min: 60, max: 300, cod: '1.90.023.04.03' },
    { v: 'g59', grp: 'seg', t: 'Veículo sem os refletores obrigatórios', vi: 'Art.º 59.º n.º 1 (com o n.º 21.º da Portaria 851/94)', pu: 'Art.º 59.º n.º 4', min: 30, max: 150, cod: '1.86.059.01.02', tit: true },
    { v: 'g114', grp: 'seg', t: 'Trator sem os sistemas, componentes ou acessórios com que foi aprovado (ou com outros não aprovados)', vi: 'Art.º 114.º n.º 5', pu: 'Art.º 114.º n.º 6', min: 250, max: 1250, cod: '1.86.114.05.01', tit: true, apr114: true },
    { v: 'g88t', grp: 'seg', t: 'Veículo sem o triângulo (sinal de pré-sinalização de perigo)', vi: 'Art.º 88.º n.º 1', pu: 'Art.º 88.º n.º 6', min: 60, max: 300, cod: '1.86.088.01.01', tit: true, equip: true },
    { v: 'g88c', grp: 'seg', t: 'Veículo sem o colete retrorrefletor', vi: 'Art.º 88.º n.º 1', pu: 'Art.º 88.º n.º 6', min: 60, max: 300, cod: '1.86.088.01.02', tit: true, equip: true },
    { v: 'g117', grp: 'mat', t: 'Veículo agrícola em circulação sem estar matriculado', vi: 'Art.º 117.º n.º 1', pu: 'Art.º 117.º n.º 8', min: 300, max: 1500, cod: '1.86.117.01.02', tit: true, apr162: 'veículo agrícola não matriculado',
      nota: 'Os casos em que as máquinas agrícolas, os motocultivadores e os tratocarros estão sujeitos a matrícula estão no regulamento (art.º 117.º n.º 3).' },
    { v: 'g118s', grp: 'mat', t: 'Veículo agrícola matriculado sem chapa de matrícula', vi: 'Art.º 118.º n.º 8', pu: 'Art.º 118.º n.º 10', min: 120, max: 600, cod: '1.86.118.08.03', tit: true, apr162: 'transitava sem chapas de matrícula' },
    { v: 'g118e', grp: 'mat', t: 'Chapa de matrícula tapada, no todo ou em parte (pela carga ou por um elemento), sem se ler o número completo', vi: 'Art.º 118.º n.º 8 (com o art.º 7.º n.º 5 do Regulamento aprovado pelo DL 54/2005)', pu: 'Art.º 118.º n.º 10', min: 120, max: 600, cod: '1.86.118.08.01', tit: true },
    { v: 'g62_3', grp: 'mat', t: 'Conduziu com licença de condução de veículos agrícolas (das câmaras municipais) caducada', vi: 'RHLC, art.º 62.º n.º 3', pu: 'RHLC, art.º 62.º n.º 8', min: 120, max: 600, cod: '1.84.062.03.01',
      nota: 'Sem prova de ter pedido a troca: apreende-se a licença, envia-se ao IMT e passa-se guia de substituição, válida por 15 dias úteis (RHLC, art.º 62.º n.º 7). A coima aplica-se se pena mais grave não for aplicável (n.º 8).' },
    { v: 'g62_7', grp: 'mat', t: 'Conduziu com a guia de substituição da licença de condução caducada', vi: 'RHLC, art.º 62.º n.º 7', pu: 'RHLC, art.º 62.º n.º 8', min: 120, max: 600, cod: '1.84.062.07.01',
      nota: 'A coima aplica-se se pena mais grave não for aplicável (RHLC, art.º 62.º n.º 8).' },
    { v: 'gF', grp: 'mat', t: 'Conduziu um veículo agrícola só com carta da categoria F', nada: true }
  ];
  const TIPO_AGR = { trator: ['trator', '1', '4'], magr: ['máquina agrícola', '2', '5'], mflo: ['máquina florestal', '3', '6'] };

  // Motociclos, ciclomotores, triciclos e quadriciclos (art.os 90.º a 95.º, 62.º e 63.º; prints da codificação do dono, 12-12-2026)
  const GRUPOS_MOTO = [['cond', '🏍️ Condução'], ['pc', '🧍 Passageiros e carga'], ['luz', '💡 Luzes']];
  const MOTO = [
    { v: 'o90a', grp: 'cond', t: 'Conduziu com as mãos fora do guiador (sem ser para assinalar uma manobra)', vi: 'Art.º 90.º n.º 1 a)', pu: 'Art.º 90.º n.º 4', min: 60, max: 300, cod: '1.86.090.01.01' },
    { v: 'o90b', grp: 'cond', t: 'Seguiu com os pés fora dos pedais ou dos apoios', vi: 'Art.º 90.º n.º 1 b)', pu: 'Art.º 90.º n.º 4', min: 60, max: 300, cod: '1.86.090.01.02' },
    { v: 'o90c', grp: 'cond', t: 'Fez-se rebocar', vi: 'Art.º 90.º n.º 1 c)', pu: 'Art.º 90.º n.º 4', min: 60, max: 300, cod: '1.86.090.01.03' },
    { v: 'o90d', grp: 'cond', t: 'Levantou a roda da frente ou de trás, no arranque ou em circulação', vi: 'Art.º 90.º n.º 1 d)', pu: 'Art.º 90.º n.º 4', min: 60, max: 300, cod: '1.86.090.01.04' },
    { v: 'o90e', grp: 'cond', t: 'Seguiu a par com outro motociclo ou ciclomotor', vi: 'Art.º 90.º n.º 1 e)', pu: 'Art.º 90.º n.º 4', min: 60, max: 300 },
    { v: 'o91', grp: 'pc', t: 'Transportou passageiro com menos de 7 anos', vi: 'Art.º 91.º n.º 1', pu: 'Art.º 91.º n.º 4', min: 60, max: 300,
      nota: 'Só é permitido em veículo com caixa rígida que não seja destinada apenas ao transporte de carga (art.º 91.º n.º 1).' },
    { v: 'o92_1', grp: 'pc', t: 'Transportou carga fora do reboque ou da caixa de carga', vi: 'Art.º 92.º n.º 1', pu: 'Art.º 92.º n.º 3', min: 60, max: 300, cod: '1.86.092.01.01' },
    { v: 'o92_2', grp: 'pc', t: 'Condutor ou passageiro transportava objeto que prejudica a condução, é perigoso ou embaraça o trânsito', vi: 'Art.º 92.º n.º 2', pu: 'Art.º 92.º n.º 3', min: 60, max: 300, cod: '1.86.092.02.01' },
    { v: 'o93', grp: 'luz', t: 'Circulou sem as luzes de cruzamento (médios) à frente e de presença atrás acesas', vi: 'Art.º 93.º n.º 2', pu: 'Art.º 93.º n.º 4', min: 60, max: 300 },
    { v: 'o95', grp: 'luz', t: 'Não ligou as luzes avisadoras de perigo (4 piscas), tendo-as o veículo', vi: 'Art.º 95.º e art.º 63.º', pu: 'Art.º 95.º e art.º 63.º n.º 5', min: 60, max: 300 },
    { v: 'o95p', grp: 'luz', t: 'Não ligou as luzes de presença, quando não era possível usar os 4 piscas (imobilizado ou rebocado)', vi: 'Art.º 95.º e art.º 63.º n.º 4', pu: 'Art.º 95.º e art.º 63.º n.º 5', min: 60, max: 300 },
    { v: 'o62', grp: 'luz', t: 'Circulou com avaria nas luzes, quando era obrigatório usá-las (de noite ou com pouca visibilidade)', vi: 'Art.º 62.º n.º 1 (com o art.º 94.º n.º 1)', pu: 'Art.º 62.º n.º 4', min: 60, max: 300 }
  ];
  const S95 = { perigo: ['o veículo representava um perigo especial para os outros utentes da via', '63.º n.º 1', '01'], reducao: ['reduziu subitamente a velocidade por obstáculo imprevisto ou por condições meteorológicas ou ambientais especiais', '63.º n.º 2', '02'],
    imob: ['o veículo estava imobilizado por acidente ou avaria, representando perigo para os outros utentes da via', '63.º n.º 3 a)', '03'], reb: ['o veículo estava a ser rebocado', '63.º n.º 3 b)', '04'] };

  // Códigos das infrações (prints da codificação enviados pelo dono, confirmados por ele a 12-12-2026)
  const CODIGOS = {
    e49d_nas: '2.90.049.01.235', e49d_nasl: '2.90.049.01.223', e49d_vel: '2.90.049.01.247', e49d_antes: '1.90.049.01.199 (peões) ou 1.90.049.01.211 (velocípedes)',
    e50g: '1.88.050.01.19 (veículo agrícola)', e50f_el: '1.90.050.01.85', e50f_elc: '1.90.050.01.85', e48_6: '1.91.048.06.05',
    p53_1: '1.86.053.01.01 (entrada ou saída) ou 1.86.053.01.03 (abertura de portas)', p53_2a: '1.86.053.02.02', p53_2b: '1.86.053.02.01', p54_1: '1.86.054.01.01',
    p54_3l: '1.86.054.03.01', p54_3s: '1.86.054.03.02', p54_4: '1.86.054.04.01',
    w57_pb: '1.86.057.01.01', w57_eixo: '1.86.057.01.01', w57_reb: '1.86.057.01.01', w57_comp: '1.86.057.01.02', w57_larg: '1.86.057.01.02', w57_alt: '1.86.057.01.02', w57_atp: '1.86.057.01.02',
    w58_5: '1.86.058.01.02', w58_6: '1.86.058.02.01', w58_7: '1.86.058.02.02', w58_p2: '1.86.058.02.02', w58_dados: '1.86.058.02.02',
    a89_id: '1.90.089.01.01', a89_doc: '1.90.089.01.02', a89_app: '1.90.089.01.03', a89_2: '3.90.089.02.01',
    a88_tri: '1.86.088.01.01', a88_col: '1.86.088.01.02', a88_2: '2.86.088.02.01', a88_3: '1.86.088.03.01', a88_4: '1.86.088.04.01', a88_4m: '1.86.088.04.02'
  };
  [ESTAC, PASS, PESOS, ACID].forEach(L => L.forEach(e => { if (CODIGOS[e.v]) e.cod = CODIGOS[e.v]; }));

  // Descrição para o auto (texto próprio, com as palavras da lei). [a / b]: escolher a que se aplica; [__]: preencher.
  // {pe}: «parado» ou «estacionado» (pergunta epe); {n}: número indicado nas perguntas.
  const AUTO_TXT = {
    // Paragem e estacionamento
    e48_4: 'Dentro de localidade, o veículo encontrava-se {pe} [fora dos locais destinados a esse fim / sem ser junto ao limite direito da faixa de rodagem, paralelamente a este e no sentido da marcha].',
    e48_5: 'O veículo encontrava-se estacionado [sem deixar os intervalos indispensáveis à saída de outros veículos e à ocupação dos espaços vagos / sem deixar livre o acesso aos prédios / sem terem sido tomadas as precauções indispensáveis para evitar que o veículo se pusesse em movimento].',
    e49a: 'O veículo encontrava-se {pe} [numa rotunda / numa ponte / num túnel / numa passagem de nível / numa passagem inferior / numa passagem superior / num lugar de visibilidade insuficiente].',
    e49b: 'O veículo encontrava-se {pe} a menos de 5 metros [do cruzamento / do entroncamento / da rotunda].',
    e49c: 'O veículo encontrava-se {pe} a menos de [5 metros para a frente / 25 metros para trás / 6 metros para trás, por se tratar de paragem sobre carris] do sinal indicativo da paragem de veículos de transporte coletivo de passageiros.',
    e49d_nas: 'O veículo encontrava-se {pe} sobre a passagem assinalada para a travessia de peões, impedindo a passagem destes.',
    e49d_nasl: 'O veículo encontrava-se {pe} sobre a passagem assinalada para a travessia de peões.',
    e49d_vel: 'O veículo encontrava-se {pe} sobre a passagem assinalada para a travessia de velocípedes.',
    e49d_antes: 'O veículo encontrava-se {pe} a menos de 5 metros antes da passagem assinalada para a travessia de [peões / velocípedes].',
    e49e: 'O veículo encontrava-se {pe} a menos de 20 metros antes de [um sinal vertical / um sinal luminoso], encobrindo-o com a sua altura ou a da respetiva carga.',
    e49f_imp: 'O veículo encontrava-se {pe} [no passeio / em local destinado ao trânsito de peões], impedindo a passagem destes.',
    e49f_pas: 'O veículo encontrava-se {pe} [no passeio / em local destinado ao trânsito de peões].',
    e49f_vel: 'O veículo encontrava-se {pe} na pista destinada ao trânsito de velocípedes.',
    e49f_ilh: 'O veículo encontrava-se {pe} [num ilhéu direcional / na placa central de uma rotunda].',
    e49g: 'O veículo encontrava-se {pe} na faixa de rodagem, a menos de 3 metros da linha longitudinal contínua.',
    e49_2a_fx: 'Fora de localidade, o veículo encontrava-se {pe} na faixa de rodagem, a menos de 50 metros [do cruzamento / do entroncamento / da rotunda / da curva / da lomba] de visibilidade reduzida.',
    e49_2a_bm: 'Fora de localidade, o veículo encontrava-se {pe} fora da faixa de rodagem, a menos de 50 metros [do cruzamento / do entroncamento / da rotunda / da curva / da lomba] de visibilidade reduzida.',
    e49_2b: 'Fora de localidade, o veículo encontrava-se estacionado na faixa de rodagem, durante o dia.',
    e49_2bn: 'Fora de localidade, o veículo encontrava-se estacionado na faixa de rodagem, durante a noite.',
    e49_2c: 'Fora de localidade, o veículo encontrava-se parado na faixa de rodagem, sendo possível fazê-lo fora dela.',
    eae_bm: 'O veículo encontrava-se {pe} [na autoestrada / na via reservada a automóveis e motociclos], fora da faixa de rodagem e fora dos locais especialmente destinados a esse fim.',
    eae_fx: 'O veículo encontrava-se {pe} na faixa de rodagem [da autoestrada / da via reservada a automóveis e motociclos].',
    e50a: 'O veículo encontrava-se estacionado [impedindo o trânsito de veículos / obrigando à utilização da parte da faixa de rodagem destinada ao sentido contrário].',
    e50b_fila: 'O veículo encontrava-se estacionado em segunda fila.',
    e50b_ac: 'O veículo encontrava-se estacionado [impedindo o acesso a veículos devidamente estacionados / impedindo a saída de veículos devidamente estacionados / impedindo a ocupação de lugares vagos].',
    e50c: 'O veículo encontrava-se estacionado no acesso de [pessoas / veículos] a [propriedades / garagens / parques / lugares de estacionamento].',
    e50d: 'O veículo encontrava-se estacionado a menos de 10 metros de uma passagem de nível.',
    e50e: 'O veículo encontrava-se estacionado a menos de 5 metros de um posto de abastecimento de combustível.',
    e50f_def: 'O veículo encontrava-se estacionado em lugar reservado, por sinalização, a veículos de pessoas com deficiência, sem que o mesmo estivesse autorizado a nele estacionar.',
    e50f_res: 'O veículo encontrava-se estacionado em lugar reservado, por sinalização, a [veículos das forças de segurança / táxis / motociclos / operações de carga e descarga / __], não pertencendo a essa categoria.',
    e50f_el: 'O veículo encontrava-se estacionado em lugar reservado, por sinalização, a veículos elétricos, não se tratando de veículo elétrico.',
    e50f_elc: 'O veículo encontrava-se estacionado em lugar reservado, por sinalização, a veículos elétricos em carga, não se encontrando em carregamento.',
    e50g: 'Encontrava-se estacionado [um veículo agrícola / uma máquina industrial / um reboque não atrelado / um semirreboque não atrelado] fora dos parques de estacionamento destinados a esse fim.',
    e50h: 'O veículo encontrava-se estacionado em zona de estacionamento de duração limitada, sem cumprir o respetivo regulamento [por não exibir o título de estacionamento / por exceder o período permitido / __].',
    e50i: 'O veículo encontrava-se estacionado em parque de estacionamento, exibindo informação destinada à sua venda.',
    e70: 'O condutor, em local de estacionamento assinalado, [transitou / atravessou as linhas de demarcação] para fim diferente do estacionamento.',
    e71a: 'O veículo, destinado à venda de artigos ou à publicidade, encontrava-se estacionado em parque ou zona de estacionamento.',
    e71b: 'O automóvel pesado de transporte público de passageiros encontrava-se estacionado fora de serviço, em parque ou zona de estacionamento.',
    e71c: 'O veículo encontrava-se estacionado em [parque / zona / lugar] de estacionamento afeto a [__], categoria a que não pertence.',
    e71d: 'O veículo encontrava-se estacionado em parque ou zona de estacionamento [para além do tempo permitido / sem o pagamento da taxa devida].',
    e78a: 'O veículo encontrava-se estacionado em zona de coexistência, fora dos locais autorizados por sinalização.',
    e48_6: 'A autocaravana encontrava-se estacionada [em área da Rede Natura 2000 / em área protegida / em área abrangida por plano de ordenamento da orla costeira], fora dos locais expressamente autorizados para o efeito.',
    e48_7: 'A autocaravana encontrava-se estacionada [com ocupação da via pública para fins de campismo / com despejo de resíduos ou águas fora dos locais próprios / ocupando espaço superior ao perímetro do veículo].',
    e50A_1: 'A autocaravana encontrava-se em [pernoita / aparcamento] [em área da Rede Natura 2000 / em área protegida / em área abrangida por plano de ordenamento da orla costeira], fora dos locais expressamente autorizados para o efeito.',
    e50A_2: 'A autocaravana encontrava-se em pernoita no mesmo município por período superior a 48 horas, fora dos locais expressamente autorizados para o efeito.',
    e164: 'O veículo, que se encontrava bloqueado pelas autoridades, foi desbloqueado sem a intervenção destas.',
    // Passageiros, portas e carga
    p53_1: 'O passageiro [entrou no veículo / saiu do veículo / abriu as portas do veículo] sem que este se encontrasse completamente imobilizado.',
    p53_1c: 'O condutor efetuou [a carga / a descarga] do veículo sem que este se encontrasse completamente imobilizado.',
    p53_2a: 'Encontrando-se o veículo devidamente estacionado, o passageiro [entrou / saiu] [ocupando a faixa de rodagem / causando perigo ou embaraço para os outros utentes].',
    p53_2b: 'Não se encontrando o veículo devidamente estacionado, o passageiro [entrou / saiu] [sem o fazer o mais rapidamente possível / causando perigo ou embaraço para os outros utentes].',
    p53_2c: 'O condutor efetuou [a carga / a descarga] do veículo [sem o fazer o mais rapidamente possível / causando perigo ou embaraço para os outros utentes].',
    p54_1: 'O passageiro [entrou no veículo / saiu do veículo] pelo lado contrário àquele em que o mesmo se encontrava [parado / estacionado].',
    p54_3l: 'O condutor transportava {n} pessoa(s) em número superior à lotação do veículo.',
    p54_3s: 'O condutor transportava {n} pessoa(s) de modo a comprometer [a sua segurança / a segurança da condução].',
    p54_4: 'O passageiro era transportado fora dos assentos do veículo.',
    c56_1: 'O condutor efetuou [a carga / a descarga] do veículo sem ser pela retaguarda ou pelo lado junto ao limite da faixa de rodagem junto do qual se encontrava [parado / estacionado].',
    c56_2: 'O veículo transitava carregado de modo a [constituir perigo ou embaraço para os outros utentes / poder danificar o pavimento / poder danificar instalações, obras de arte ou imóveis marginais].',
    c56_3a: 'O veículo transitava com a carga disposta de forma a não assegurar o seu equilíbrio.',
    c56_3b: 'O veículo transitava com a carga disposta de forma a [poder cair sobre a via / oscilar / projetar detritos sobre a via].',
    c56_3c: 'O veículo transitava com a carga disposta de forma a reduzir a visibilidade do condutor.',
    c56_3d: 'O veículo transitava com a carga a arrastar pelo pavimento.',
    c56_3f: 'O veículo transitava com a carga a uma altura superior a 4 metros, contados a partir do solo.',
    c56_3g: 'O veículo de passageiros transitava com a carga [a encobrir as luzes / a encobrir a sinalização / a encobrir a chapa de matrícula / a exceder os contornos do veículo].',
    c56_3h: 'O veículo de mercadorias transitava com a carga a exceder [o comprimento / a largura] da respetiva caixa.',
    c56_3i: 'O veículo transitava com mercadoria a granel acima do bordo superior dos taipais.',
    c56_3j: 'O veículo transitava com carga indivisível em plataforma aberta, sem cintas de retenção ou outro dispositivo de fixação adequado.',
    // Pesos e dimensões
    w57_pb: 'O veículo transitava excedendo em [__] kg o peso bruto máximo permitido.',
    w57_eixo: 'O veículo transitava excedendo em [__] kg o peso máximo permitido por eixo, [constante do documento de identificação do veículo / fixado em regulamento].',
    w57_reb: 'O veículo transitava excedendo em [__] kg o peso bruto rebocável, [constante do documento de identificação do veículo / fixado em regulamento].',
    w57_comp: 'O veículo transitava excedendo em [__] m o comprimento máximo legalmente fixado.',
    w57_larg: 'O veículo transitava excedendo em [__] m a largura máxima legalmente fixada.',
    w57_alt: 'O veículo transitava excedendo em [__] m a altura máxima legalmente fixada, incluindo a carga.',
    w57_atp: 'O veículo, afeto ao transporte de produtos alimentares perecíveis a temperatura controlada, transitava com largura superior a 2,55 m sem certificado ATP válido.',
    w58_5: 'O veículo transitava com [peso / dimensões] superior(es) ao legalmente fixado, sem que o condutor exibisse a autorização especial de trânsito.',
    w58_6: 'O veículo transitava sem cumprir [o peso / as dimensões / o percurso] fixado(s) [no regulamento / na autorização especial de trânsito], excedendo-o(s) em [__].',
    w58_7: 'O veículo transitava sem cumprir as seguintes condições [do regulamento / da autorização especial de trânsito]: [__].',
    w58_p2: 'O veículo transitava com carga que excedia [à frente / à retaguarda] os pontos extremos do veículo, sem o painel P2.',
    w58_dados: 'O veículo transitava ao abrigo de autorização ocasional da qual não constavam os dados relativos à responsabilidade do transportador.',
    // Acidente, triângulo e colete
    a89_id: 'Interveniente em acidente de viação, o condutor não forneceu aos restantes intervenientes [a sua identificação / a identificação do proprietário do veículo / a identificação da seguradora / o número da apólice de seguro].',
    a89_doc: 'Interveniente em acidente de viação, o condutor não exibiu aos restantes intervenientes, quando solicitado, os documentos comprovativos [da sua identificação / da identificação do proprietário do veículo / do seguro].',
    a89_app: 'Interveniente em acidente de viação, o condutor não exibiu aos restantes intervenientes os dados dos documentos constantes da aplicação móvel de que dispunha.',
    a89_2: 'Interveniente em acidente de viação de que resultaram [mortos / feridos], o condutor abandonou o local antes da chegada da autoridade.',
    a88_tri: 'O veículo a motor transitava sem estar equipado com o sinal de pré-sinalização de perigo, de modelo aprovado.',
    a88_col: 'O veículo a motor transitava sem estar equipado com colete retrorrefletor, de modelo aprovado.',
    a88_2: 'Encontrando-se o veículo imobilizado [na faixa de rodagem / na berma] [ou tendo deixado cair a carga sobre a via], o condutor não utilizou o sinal de pré-sinalização de perigo.',
    a88_3: 'O condutor colocou o sinal de pré-sinalização de perigo [a menos de 30 metros da retaguarda do veículo ou da carga / de forma a não ser visível a pelo menos 100 metros / sem ser perpendicularmente ao pavimento e ao eixo da faixa de rodagem].',
    a88_4m: 'Ao proceder [à colocação do sinal de pré-sinalização de perigo / à reparação do veículo / à remoção do veículo ou da carga], utilizava colete retrorrefletor sem a marca de conformidade legalmente prevista.',
    a88_4: 'Ao proceder [à colocação do sinal de pré-sinalização de perigo / à reparação do veículo / à remoção do veículo ou da carga], não utilizava colete retrorrefletor de modelo aprovado.',
    // Manobras
    m46: 'O condutor efetuou a manobra de marcha-atrás [sem ser como manobra auxiliar ou de recurso / sem a efetuar lentamente / sem ser no menor trajeto possível].',
    m47a: 'O condutor efetuou a manobra de marcha-atrás numa lomba.',
    m47b: 'O condutor efetuou a manobra de marcha-atrás [numa curva / numa rotunda / num cruzamento / num entroncamento] de visibilidade reduzida.',
    m47c: 'O condutor efetuou a manobra de marcha-atrás [numa ponte / numa passagem de nível / num túnel].',
    m47d: 'O condutor efetuou a manobra de marcha-atrás [em local de visibilidade insuficiente / em via que, pela sua largura ou outras características, é inapropriada à realização da manobra].',
    m47e: 'O condutor efetuou a manobra de marcha-atrás em local com grande intensidade de trânsito.',
    m35: 'O condutor efetuou a manobra de marcha-atrás em local e de forma que da sua realização resultou [perigo / embaraço] para o trânsito.',
    m72: 'O condutor efetuou a manobra de marcha-atrás [na autoestrada / no acesso à autoestrada, devidamente sinalizado].',
    m75: 'O condutor efetuou a manobra de marcha-atrás [na via reservada a automóveis e motociclos / no acesso à via reservada a automóveis e motociclos, devidamente sinalizado].',
    i45a: 'O condutor efetuou a manobra de inversão do sentido de marcha numa lomba.',
    i45b: 'O condutor efetuou a manobra de inversão do sentido de marcha [numa curva / num cruzamento / num entroncamento] de visibilidade reduzida.',
    i45c: 'O condutor efetuou a manobra de inversão do sentido de marcha [numa ponte / numa passagem de nível / num túnel].',
    i45d: 'O condutor efetuou a manobra de inversão do sentido de marcha [em local de visibilidade insuficiente / em via que, pela sua largura ou outras características, é inapropriada à realização da manobra].',
    i45e: 'O condutor efetuou a manobra de inversão do sentido de marcha em local com grande intensidade de trânsito.',
    i35: 'O condutor efetuou a manobra de inversão do sentido de marcha em local e de forma que da sua realização resultou [perigo / embaraço] para o trânsito.',
    iC12: 'O condutor inverteu o sentido de marcha em local onde tal manobra é proibida pelo sinal C12.',
    i72: 'O condutor inverteu o sentido de marcha [na autoestrada / no acesso à autoestrada, devidamente sinalizado].',
    i75: 'O condutor inverteu o sentido de marcha [na via reservada a automóveis e motociclos / no acesso à via reservada a automóveis e motociclos, devidamente sinalizado].',
    n12i: 'O condutor iniciou a marcha [sem assinalar com a necessária antecedência a sua intenção / sem adotar as precauções necessárias para evitar qualquer acidente].',
    n12r: 'O condutor retomou a marcha [sem assinalar com a necessária antecedência a sua intenção / sem adotar as precauções necessárias para evitar qualquer acidente].',
    r14b: 'O condutor, pretendendo sair da rotunda na primeira via de saída, não ocupou a via de trânsito da direita.',
    r14c1: 'O condutor, pretendendo sair da rotunda por outra que não a primeira via de saída, ocupou a via de trânsito mais à direita antes de passar a via de saída imediatamente anterior àquela por onde pretendia sair.',
    r14c2: 'O condutor saiu da rotunda [sem se aproximar progressivamente da via de trânsito mais à direita / mudando de via sem tomar as devidas precauções].',
    r14d: 'O condutor, ao circular na rotunda, não utilizou a via de trânsito mais conveniente ao seu destino.',
    r14_2: 'O condutor de [automóvel pesado / velocípede / veículo de tração animal], ocupando a via de trânsito mais à direita da rotunda, não facultou a saída aos condutores que circulavam para a via de saída.',
    s21_1: 'O condutor não assinalou com a necessária antecedência a intenção de [reduzir a velocidade / parar / estacionar / mudar de direção / mudar de via de trânsito / iniciar uma ultrapassagem / inverter o sentido de marcha].',
    s21_2a: 'O condutor não manteve o sinal de [mudança de direção / mudança de via de trânsito / início de ultrapassagem / inversão do sentido de marcha] durante a realização da manobra.',
    s21_2b: 'O condutor manteve o sinal de [mudança de direção / mudança de via de trânsito / início de ultrapassagem / inversão do sentido de marcha] depois de concluída a manobra.',
    l26: 'O condutor transitava em marcha cuja lentidão causava embaraço injustificado aos restantes utentes da via.',
    g40_1: 'O condutor, fora de localidade e em faixa de rodagem com uma única via de trânsito afeta a cada sentido, transitava em marcha lenta com veículo agrícola, mantendo em relação ao veículo que o precedia uma distância inferior a 50 metros, não permitindo a sua ultrapassagem com segurança.',
    g40_3: 'O condutor, transitando em marcha lenta com veículo agrícola, não reduziu a velocidade nem parou para facilitar a ultrapassagem, quando [a largura livre da faixa de rodagem / o perfil da via / o estado de conservação da via] não permitia que esta se fizesse com a necessária segurança.',
    g72: 'O condutor transitava com veículo agrícola [em autoestrada / no acesso a autoestrada], devidamente sinalizado, onde o trânsito destes veículos é proibido.',
    g75: 'O condutor transitava com veículo agrícola [em via reservada a automóveis e motociclos / no acesso a via reservada a automóveis e motociclos], devidamente sinalizada, onde o trânsito destes veículos é proibido.',
    g54: 'O condutor transportava no veículo agrícola {n} pessoa(s) além da lotação fixada para o veículo.',
    g50g: 'Encontrava-se estacionado um veículo agrícola fora de parque de estacionamento especialmente destinado a esse efeito.',
    g82_6p: 'O veículo ({tv}) transitava sem ter instalada a estrutura de proteção em caso de capotagem.',
    g82_6c: 'O condutor do veículo ({tv}) não se assegurou de que a estrutura de proteção em caso de capotagem se encontrava [instalada / erguida em posição de serviço], conduzindo com a mesma [retirada / rebatida].',
    g82_1: 'O condutor conduzia trator agrícola, homologado com cinto de segurança, sem fazer uso do mesmo.',
    g23f: 'O veículo agrícola transitava sem estar equipado com avisador luminoso especial [/ com o avisador luminoso especial sem funcionar].',
    g23u: 'O condutor do veículo agrícola, [transitando em marcha lenta / parado na via pública], não fazia uso do avisador luminoso especial de que o veículo se encontrava equipado.',
    g59: 'O veículo agrícola transitava sem dispor [do refletor / dos refletores] [__] previsto(s) na regulamentação aplicável.',
    g114: 'O trator agrícola transitava sem dispor [do sistema / do componente / do acessório] [__] com que foi aprovado.',
    g88t: 'O veículo agrícola transitava sem estar equipado com o sinal de pré-sinalização de perigo, retrorrefletor e de modelo aprovado.',
    g88c: 'O veículo agrícola transitava sem estar equipado com o colete retrorrefletor de modelo aprovado.',
    g117: 'O veículo agrícola encontrava-se em circulação na via pública sem estar matriculado nos termos legais.',
    g118s: 'O veículo agrícola, matriculado, transitava sem estar provido das chapas com o respetivo número de matrícula.',
    g118e: 'O veículo agrícola transitava com a chapa de matrícula [total / parcialmente] encoberta por [carga transportada / elemento colocado no veículo], não permitindo a leitura completa do número de matrícula.',
    g62_3: 'O condutor conduzia veículo agrícola sendo titular de licença de condução de veículos agrícolas, emitida por câmara municipal, caducada, sem prova de ter requerido a sua troca.',
    g62_7: 'O condutor conduzia veículo agrícola sendo titular de guia de substituição da licença de condução caducada.'
  };
  Object.assign(AUTO_TXT, {
    o90a: 'O condutor conduzia o [motociclo / ciclomotor / triciclo / quadriciclo] com [a mão / as mãos] fora do guiador, sem que se encontrasse a assinalar qualquer manobra.',
    o90b: 'O condutor seguia no [motociclo / ciclomotor] com [o pé / os pés] fora dos [pedais / apoios].',
    o90c: 'O condutor do [motociclo / ciclomotor] fazia-se rebocar, segurando-se a [__].',
    o90d: 'O condutor do [motociclo / ciclomotor] levantou a roda [da frente / de trás] [no arranque / em circulação].',
    o91: 'O condutor transportava no [motociclo / ciclomotor / triciclo / quadriciclo], {cx}, um passageiro com idade inferior a 7 anos.',
    o92_1: 'O condutor transportava carga no [motociclo / ciclomotor / triciclo / quadriciclo] fora de reboque ou de caixa de carga, concretamente [__].',
    o92_2: 'O [condutor / passageiro] do [motociclo / ciclomotor / triciclo / quadriciclo] transportava [__], objeto suscetível de [prejudicar a condução / constituir perigo para a segurança das pessoas e das coisas / constituir embaraço para o trânsito].',
    o93: 'O condutor transitava com o [motociclo / ciclomotor / triciclo / quadriciclo]{ae} sem as luzes de cruzamento acesas à frente e de presença acesas à retaguarda, não sendo imposta a utilização de outras luzes.',
    o95: 'O condutor do [motociclo / ciclomotor / triciclo / quadriciclo], equipado com luzes de mudança de direção, não fez uso das luzes avisadoras de perigo quando {s95}{ae}.',
    o95p: 'O condutor do [motociclo / ciclomotor / triciclo / quadriciclo] não fez uso das luzes de presença, em condições de funcionamento, quando {s95}{ae}, não sendo possível a utilização das luzes avisadoras de perigo.',
    o62: 'O condutor transitava com o [motociclo / ciclomotor / triciclo / quadriciclo], [entre o anoitecer e o amanhecer / em condições de visibilidade insuficiente], com avaria [nas luzes de cruzamento / na luz de travagem / em __], sem dispor dos dispositivos mínimos que lhe permitissem circular.',
    // Cedência de passagem (v421)
    'c29_1:abr': 'O condutor, tendo o dever de ceder a passagem, não abrandou a marcha nem parou, obrigando o condutor do outro veículo a alterar [a velocidade / a direção].',
    'c29_1:rec': 'O condutor, tendo o dever de ceder a passagem no cruzamento com outro veículo que transitava em sentido oposto, não recuou de forma a permitir a passagem deste.',
    c29_2: 'O condutor, tendo prioridade de passagem, não observou as cautelas necessárias à segurança do trânsito, [descrever a situação].',
    c30: 'O condutor, [no cruzamento / no entroncamento], não cedeu a passagem ao veículo que se lhe apresentava pela direita.',
    c31a: 'O condutor, ao sair [de um parque de estacionamento / de uma zona de abastecimento de combustível / de um prédio / de um caminho particular], não cedeu a passagem ao veículo que transitava na via.',
    c31b: 'O condutor, ao entrar [na autoestrada / na via reservada a automóveis e motociclos] pelo respetivo ramal de acesso, não cedeu a passagem ao veículo que nela transitava.',
    c31c: 'O condutor, ao entrar na rotunda, não cedeu a passagem ao veículo que nela circulava.',
    c31_2: 'O condutor não cedeu a passagem ao veículo que saía da passagem de nível.',
    c32_1: 'O condutor não cedeu a passagem [à coluna militar / à coluna militarizada / à escolta policial].',
    c32_2: 'O condutor, [no cruzamento / no entroncamento], não cedeu a passagem ao veículo que se deslocava sobre carris.',
    c32_3: 'O condutor não cedeu a passagem ao velocípede que atravessava a faixa de rodagem na passagem assinalada para o efeito.',
    c32_5: 'O condutor do velocípede atravessou a faixa de rodagem na passagem assinalada sem se certificar previamente, tendo em conta a distância e a velocidade dos veículos que nela transitavam, de que o podia fazer sem perigo de acidente.',
    c32_4c: 'O condutor [da coluna militar / da coluna militarizada / da escolta policial], tendo prioridade de passagem, não tomou as precauções necessárias para não embaraçar o trânsito e para evitar acidentes.',
    c32_4e: 'O condutor do veículo que se deslocava sobre carris, tendo prioridade de passagem, não tomou as precauções necessárias para não embaraçar o trânsito e para evitar acidentes.',
    c32_6: 'O condutor [do veículo de tração animal / dos animais] não cedeu a passagem ao veículo a motor que transitava na via.',
    'c33_1:obst': 'Não sendo possível o cruzamento com o veículo que transitava em sentido oposto, por a faixa de rodagem se encontrar parcialmente obstruída, o condutor, que tinha de utilizar a parte esquerda da faixa para contornar o obstáculo, não cedeu a passagem.',
    'c33_1:cheg': 'Não sendo possível o cruzamento com o veículo que transitava em sentido oposto, por a faixa de rodagem ser demasiado estreita [/ se encontrar obstruída de ambos os lados], o condutor, que chegou ao troço depois do outro, não cedeu a passagem.',
    'c33_1:desc': 'Não sendo possível o cruzamento com o veículo que transitava em sentido oposto, em via de forte inclinação cuja faixa de rodagem era demasiado estreita [/ se encontrava obstruída de ambos os lados], o condutor, que seguia a descer, não cedeu a passagem ao veículo que subia.',
    c33_2: 'Não sendo possível o cruzamento com o veículo que transitava em sentido oposto e sendo necessária a manobra de marcha-atrás, o condutor não recuou, {r33}.',
    c34: 'O condutor do [veículo / conjunto de veículos], com [largura superior a 2 metros / comprimento, incluindo a carga, superior a 8 metros], não diminuiu a velocidade nem parou para facilitar o cruzamento, quando [a largura livre da faixa de rodagem / o perfil transversal da via / o estado de conservação da via] não permitia que este se fizesse com a necessária segurança.',
    // Ultrapassagem (v421)
    u36: 'O condutor efetuou a ultrapassagem do veículo que o precedia pela direita.',
    u37a: 'O condutor ultrapassou pela esquerda [o veículo / o animal] cujo condutor tinha assinalado a intenção de mudar de direção para a esquerda, deixando livre a parte mais à direita da faixa de rodagem.',
    u37b: 'Em via de sentido único, o condutor ultrapassou pela esquerda [o veículo / o animal] cujo condutor tinha assinalado a intenção de [parar / estacionar] à esquerda, deixando livre a parte mais à direita da faixa de rodagem.',
    u35: 'O condutor efetuou a ultrapassagem em local e de forma que da sua realização resultou [perigo / embaraço] para o trânsito.',
    u38_1: 'O condutor iniciou a ultrapassagem sem se certificar de que a podia realizar sem perigo de colidir com veículo que transitava [no mesmo sentido / em sentido contrário].',
    u38a: 'O condutor iniciou a ultrapassagem sem se certificar de que a faixa de rodagem se encontrava livre na extensão e na largura necessárias para a realizar com segurança.',
    u38b: 'O condutor iniciou a ultrapassagem sem se certificar de que podia retomar a direita sem perigo para quem aí transitava.',
    u38c: 'O condutor iniciou a ultrapassagem sem se certificar de que nenhum condutor que seguia [na mesma via / na via imediatamente à esquerda] tinha iniciado manobra para o ultrapassar.',
    u38d: 'O condutor iniciou a ultrapassagem sem se certificar de que o condutor que o antecedia na mesma via não tinha assinalado a intenção de [ultrapassar outro veículo / contornar um obstáculo].',
    u38e: 'O condutor, [ao ultrapassar o velocípede / ao passar pelo peão que se encontrava na berma], [não abrandou a velocidade / não guardou a distância lateral mínima de 1,5 metros].',
    u38_3: 'O condutor efetuou a ultrapassagem sem ocupar [o lado da faixa de rodagem destinado à circulação em sentido contrário / a via de trânsito à esquerda daquela em que circulava o veículo ultrapassado].',
    u38_4n: 'O condutor, concluída a ultrapassagem, não retomou a direita, podendo fazê-lo sem perigo.',
    u38_4p: 'O condutor, concluída a ultrapassagem, retomou a direita causando perigo para quem aí transitava.',
    u41a: 'O condutor efetuou uma ultrapassagem numa lomba{f41}.',
    u41b: 'O condutor efetuou uma ultrapassagem [imediatamente antes da / na] passagem de nível{f41}.',
    'u41c:uma': 'O condutor efetuou uma ultrapassagem [imediatamente antes do / no] [cruzamento / entroncamento], sendo possível só uma fila de trânsito no mesmo sentido.',
    'u41c:duas': 'O condutor efetuou uma ultrapassagem [imediatamente antes do / no] [cruzamento / entroncamento], utilizando a parte da faixa de rodagem destinada ao trânsito em sentido oposto.',
    u41d: 'O condutor efetuou uma ultrapassagem [imediatamente antes da / na] passagem assinalada para a travessia de [peões / velocípedes].',
    u41e: 'O condutor efetuou uma ultrapassagem numa curva de visibilidade reduzida{f41}.',
    u41f: 'O condutor efetuou uma ultrapassagem num local de visibilidade insuficiente.',
    u41g: 'O condutor efetuou uma ultrapassagem sendo insuficiente a largura da faixa de rodagem.',
    u41_2: 'O condutor ultrapassou um veículo que se encontrava a ultrapassar outro{f41}.',
    u39d: 'O condutor, ao ser ultrapassado, não se desviou o mais possível para a direita, não existindo obstáculo que o impedisse.',
    u39e: 'O condutor, ao ser ultrapassado pela direita depois de ter assinalado a intenção de [mudar de direção para a esquerda / parar ou estacionar à esquerda], não se desviou o mais possível para a esquerda, não existindo obstáculo que o impedisse.',
    u39v: 'O condutor aumentou a velocidade enquanto era ultrapassado.',
    u40_1: 'Fora de localidade, em faixa de rodagem com uma só via de trânsito afeta a cada sentido, o condutor [do automóvel pesado / do veículo agrícola / da máquina industrial / do veículo de tração animal / do veículo que transitava em marcha lenta] mantinha, em relação ao veículo que o precedia, uma distância inferior a 50 metros, não permitindo a sua ultrapassagem com segurança.',
    u40_3: 'O condutor [do automóvel pesado / do veículo agrícola / da máquina industrial / do veículo de tração animal / do veículo que transitava em marcha lenta] não reduziu a velocidade nem parou para facilitar a ultrapassagem, quando [a largura livre da faixa de rodagem / o perfil da via / o estado de conservação da via] não permitia que esta se fizesse com a necessária segurança.',
    // Posição de marcha e vias de trânsito (v423)
    p13_1d: 'O condutor transitava pelo lado direito da faixa de rodagem sem conservar [da berma / do passeio] uma distância suficiente para evitar acidentes.',
    p13_1e: 'O condutor não transitava pelo lado direito da faixa de rodagem, seguindo [pelo centro / pelo lado esquerdo] desta, sem que estivesse a ultrapassar ou a mudar de direção.',
    p13_5: 'O condutor transitava em sentido oposto ao estabelecido, [descrever a via e o sentido em que seguia].',
    p13_3: 'Existindo no mesmo sentido duas ou mais vias de trânsito, o condutor não transitava pela via mais à direita, havendo lugar nesta, sem que estivesse a ultrapassar ou a mudar de direção.',
    p14a: 'Dentro de localidade, o condutor não utilizava a via de trânsito mais conveniente ao seu destino, [descrever a situação].',
    p14b: 'Dentro de localidade, o condutor mudou de via de trânsito sem ser para mudar de direção, ultrapassar, parar ou estacionar.',
    p15: 'Existindo mais de uma via de trânsito no mesmo sentido e ocupando os veículos, devido à intensidade da circulação, toda a largura da faixa de rodagem destinada a esse sentido, o condutor saiu da respetiva fila para outra mais à direita sem ser para mudar de direção, parar ou estacionar.',
    p16_1: 'O condutor, [no cruzamento / no entroncamento / na rotunda], não deu a esquerda [à parte central / à placa / ao poste / ao ilhéu direcional] existente no eixo da faixa de rodagem de onde procedia.',
    p16_2: 'O condutor não deu a esquerda [à placa / ao poste / ao ilhéu direcional] existente na faixa de rodagem afeta aos dois sentidos de trânsito.',
    p16_3: 'Em via de sentido único, o condutor passou [pela esquerda / pela direita] [da placa / do poste / do ilhéu direcional], contra a conveniência do trânsito, [descrever a situação].',
    p17: 'O condutor circulava [na berma / no passeio] sem que o acesso a prédio o exigisse.',
    // Mudança de direção (v423)
    d43: 'O condutor, pretendendo mudar de direção para a direita, [não se aproximou com a necessária antecedência e quanto possível do limite direito da faixa de rodagem / não efetuou a manobra no trajeto mais curto].',
    'd44a:unico': 'O condutor, pretendendo mudar de direção para a esquerda em via afeta a um só sentido de trânsito, não se aproximou com a necessária antecedência e o mais possível do limite esquerdo da faixa de rodagem.',
    'd44a:dois': 'O condutor, pretendendo mudar de direção para a esquerda em via afeta aos dois sentidos de trânsito, não se aproximou com a necessária antecedência e o mais possível do eixo da faixa de rodagem.',
    d44b: 'O condutor, ao mudar de direção para a esquerda, entrou na via que pretendia tomar pelo lado não destinado ao seu sentido de circulação.',
    d44_2: 'O condutor, ao mudar de direção para a esquerda, processando-se o trânsito nos dois sentidos tanto na via que abandonou como naquela em que entrou, não deu a esquerda ao centro da intersecção das duas vias.',
    d35: 'O condutor efetuou a manobra de [mudança de direção / mudança de via de trânsito] em local e de forma que da sua realização resultou [perigo / embaraço] para o trânsito.',
    'd103:dentro': 'Dentro de localidade, o condutor, ao mudar de direção, não reduziu a velocidade nem parou para deixar passar [os peões / os velocípedes] que atravessavam a faixa de rodagem da via em que ia entrar.',
    'd103:fora': 'Fora de localidade, o condutor, ao mudar de direção, não reduziu a velocidade nem parou para deixar passar [os peões / os velocípedes] que atravessavam a faixa de rodagem da via em que ia entrar.',
  });
  [ESTAC, PASS, PESOS, ACID, MAN, AGR, MOTO, CED, ULT, POS, MDIR].forEach(L => L.forEach(e => { if (AUTO_TXT[e.v]) e.auto = AUTO_TXT[e.v]; }));
  // Texto final da descrição para o auto
  function textoAuto(e, r) {
    if (!e.auto) return '';
    const pe = r.epe === 'parado' ? 'parado' : r.epe === 'estacionado' ? 'estacionado' : '[parado / estacionado]';
    const n = e.cont && isFinite(r[e.cont]) ? String(r[e.cont]) : '[__]';
    return e.auto.replace(/\{pe\}/g, pe).replace(/\{n\} pessoa\(s\)/g, n === '[__]' ? '[__] pessoa(s)' : n + (n === '1' ? ' pessoa' : ' pessoas')).replace(/\{n\}/g, n);
  }

  const VEICULOS = [
    { v: 'ligeiro_pass', t: 'Automóvel ligeiro de passageiros' },
    { v: 'ligeiro_merc', t: 'Automóvel ligeiro de mercadorias' },
    { v: 'motociclo', t: 'Motociclo' },
    { v: 'ciclomotor', t: 'Ciclomotor' },
    { v: 'triquadri', t: 'Triciclo ou quadriciclo' },
    { v: 'pesado_pass', t: 'Automóvel pesado de passageiros' },
    { v: 'pesado_merc', t: 'Automóvel pesado de mercadorias' },
    { v: 'trator', t: 'Trator agrícola ou florestal' },
    { v: 'bicicleta', t: 'Bicicleta (velocípede sem motor)' },
    { v: 'bici_motor', t: 'Bicicleta com motor (elétrica)', d: 'Velocípede com motor auxiliar até 1 kW, que corta aos 25 km/h ou quando se deixa de pedalar (art.º 112.º n.º 2).' },
    { v: 'trotineta', t: 'Trotineta com motor, autoequilibrado ou similar', d: 'Ex.: trotineta elétrica, hoverboard, monociclo elétrico. Equiparados a velocípedes até 0,25 kW e 25 km/h (art.º 112.º n.º 3 b).' }
  ];
  // Velocípedes e veículos equiparados (art.º 112.º): coimas a metade (art.º 96.º), sem carta (art.º 121.º n.º 6), só o documento de identificação (art.º 85.º n.º 3)
  const ehVel = (v) => ['bicicleta', 'bici_motor', 'trotineta'].includes(v);
  const comMotorVel = (v) => v === 'bici_motor' || v === 'trotineta';
  // Só paragem e estacionamento, com o condutor ausente: o auto é levantado ao titular (art.º 171.º n.º 2)
  // v377: também com seguro e inspeção (verificáveis sem o condutor). Auto indireto ao titular, destacável na viatura, sem depósito nem apreensões (indicação do dono)
  const AUSOK = ['estacionamento', 'seguro', 'inspecao'];
  const soAusOk = (r) => Array.isArray(r.infs) && r.infs.length > 0 && r.infs.every(v => AUSOK.includes(v));
  const condAusente = (r) => r.epres === 'ausente' && soAusOk(r);
  // Infrações que não se aplicam a velocípedes (o capacete tem a sua própria nota)
  const NAO_VEL = {
    cinto: 'Cinto e crianças: não se aplica a velocípedes (o art.º 82.º n.º 1 e o art.º 55.º são para automóveis).',
    cintos_inst: 'Cintos instalados: não se aplica a velocípedes.',
    seguro: 'Seguro: os velocípedes (e os equiparados, até 0,25 kW e 25 km/h) não precisam de seguro obrigatório nem de certificado (art.º 85.º n.º 3 só pede o documento de identificação).',
    inspecao: 'Inspeção: os velocípedes não têm inspeção periódica.',
    matricula: 'Matrícula: os velocípedes e os equiparados não têm matrícula.'
  };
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
    if (ehVel(r.veic)) return ['id'];   // art.º 85.º n.º 3: só o documento de identificação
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
    // Paragem e estacionamento: o condutor pode não estar presente (o auto é levantado ao titular, art.º 171.º n.º 2)
    if (tem(R, 'estacionamento') || soAusOk(R)) add({ id: 'epres', grupo: tem(R, 'estacionamento') ? NOME_INF.estacionamento : '🚗 Veículo e condutor', p: 'O condutor está presente?', ops: [
      { v: 'sim', t: 'Sim, o condutor está no local' },
      { v: 'ausente', t: 'Não: o veículo está sozinho e não se sabe quem o conduzia' }],
      ajuda: 'Se não se puder identificar o condutor, o auto é levantado ao titular do documento do veículo (art.º 171.º n.º 2), que pode depois indicar quem conduzia (n.º 3). Com o condutor ausente: auto indireto por cada infração e destacável deixado na viatura; não há depósito nem apreensões.' });
    const aus = condAusente(R);

    // --- Veículo, uso, carta, dono ---
    add({ id: 'veic', grupo: GV, p: aus ? 'Que veículo é?' : 'Que veículo conduzia?', ops: VEICULOS,
      ajuda: 'Muda as coimas da velocidade e do seguro, os documentos obrigatórios e as inspeções. Nas bicicletas e trotinetas as coimas são a metade (art.º 96.º).' });
    const vel = ehVel(R.veic);
    if (comMotorVel(R.veic)) add({ id: 'vtec', grupo: GV, p: R.veic === 'trotineta' ? 'A trotineta (ou o autoequilibrado) respeita os limites?' : 'A bicicleta com motor respeita os limites?', ops: R.veic === 'trotineta' ? [
      { v: 'sim', t: 'Sim: motor até 0,25 kW e não passa dos 25 km/h' },
      { v: 'nao', t: 'Não: motor com mais de 0,25 kW, ou anda a mais de 25 km/h' }] : [
      { v: 'sim', t: 'Sim: motor até 1 kW, corta aos 25 km/h e quando se deixa de pedalar' },
      { v: 'nao', t: 'Não: mais de 1 kW, ou não corta ao deixar de pedalar, ou passa dos 25 km/h' }],
      ajuda: 'Fora destes limites deixa de ser equiparado a velocípede: coima de €60 a €300, grave, e apreensão imediata do veículo (art.º 112.º n.º 6 a 8).' });
    // v426: o tipo e o motivo escolhem o código da codificação (2.90.112.06.xx / 2.90.112.08.xx)
    if (comMotorVel(R.veic) && R.vtec === 'nao' && R.veic === 'trotineta') add({ id: 'vtipo', grupo: GV, p: 'Que veículo é, ao certo?', ops: [
      { v: 'trot', t: 'Trotineta com motor elétrico' },
      { v: 'autoeq', t: 'Dispositivo autoequilibrado e automotor', d: 'Ex.: hoverboard, monociclo elétrico.' },
      { v: 'analogo', t: 'Outro meio de circulação análogo com motor' }] });
    if (comMotorVel(R.veic) && R.vtec === 'nao') add({ id: 'vmot', grupo: GV, p: 'Qual é o limite que não respeita?', ops: R.veic === 'trotineta' ? [
      { v: 'pot', t: 'O motor tem mais de 0,25 kW' },
      { v: 'vel', t: 'Atinge mais de 25 km/h' }] : [
      { v: 'pot', t: 'O motor tem mais de 1 kW' },
      { v: 'ped', t: 'O motor não corta quando se deixa de pedalar' },
      { v: 'vel', t: 'Atinge mais de 25 km/h' }],
      ajuda: 'Se não respeitar mais do que um, escolha o que ficou comprovado. Serve para o código da infração.' });
    if (!vel && (tem(R, 'alcool') || tem(R, 'cinto'))) add({ id: 'uso', grupo: GV, p: 'O veículo estava num destes usos?', ops: USOS,
      ajuda: 'No álcool, estes condutores (e os de pesados) têm limites mais baixos (art.º 81.º n.º 3 e n.º 7). No táxi, TVDE, transporte público e de doentes as crianças têm regras próprias (art.º 55.º n.º 5).' });
    if (aus) { /* condutor ausente: não se pergunta pela carta nem pelo dono */ }
    else if (vel) add({ id: 'hab', grupo: GV, p: 'O condutor tem carta de condução?', ops: [
      { v: 'valida', t: 'Sim, tem carta (de qualquer categoria)', d: 'Nas infrações graves e muito graves leva inibição de conduzir e perde pontos.' },
      { v: 'nao_precisa', t: 'Não tem carta', d: 'Não precisa (art.º 121.º n.º 6). Nas graves e muito graves, a inibição é substituída por apreensão do veículo (art.º 147.º n.º 3).' }],
      ajuda: 'Os velocípedes e os equiparados não precisam de carta (art.º 121.º n.º 6). A pergunta serve para a sanção acessória e os pontos.' });
    else add({ id: 'hab', grupo: GV, p: 'O condutor está habilitado para conduzir este veículo?', ops: [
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
        { v: 'ue', t: 'União Europeia ou Espaço Económico Europeu', d: 'Alemanha, Áustria, Bélgica, Bulgária, Chipre, Croácia, Dinamarca, Eslováquia, Eslovénia, Espanha, Estónia, Finlândia, França, Grécia, Hungria, Irlanda, Itália, Letónia, Lituânia, Luxemburgo, Malta, Países Baixos, Polónia, República Checa, Roménia e Suécia; e ainda Islândia, Liechtenstein e Noruega.' },
        { v: 'ocde', t: 'País da OCDE ou da CPLP', d: 'OCDE (fora da UE e do EEE): Austrália, Canadá, Chile, Colômbia, Coreia do Sul, Costa Rica, Estados Unidos, Israel, Japão, México, Nova Zelândia, Reino Unido, Suíça e Turquia. CPLP: Angola, Brasil, Cabo Verde, Guiné-Bissau, Guiné Equatorial, Moçambique, São Tomé e Príncipe e Timor-Leste.' },
        { v: 'outro', t: 'Outro país (Convenção de Genebra ou de Viena, reciprocidade, ou licença internacional com a carta do país)', d: 'Todos os países que não estão nas duas respostas acima (ex.: Índia, Marrocos, Ucrânia, China).' }],
        ajuda: 'Listas de membros da OCDE e da CPLP a confirmar: a OCDE pode ter recebido novos países (há pedidos de adesão em curso).' });
      if (R.habest === 'ocde') add({ id: 'habocde', grupo: GV, p: 'A carta cumpre as três condições do art.º 125.º n.º 1 c)?', ops: [
        { v: 'sim', t: 'Sim, cumpre as três' }, { v: 'nao', t: 'Não cumpre alguma' }],
        ajuda: '1) O país assinou a Convenção de Genebra ou de Viena, ou tem acordo com Portugal; 2) não passaram mais de 15 anos desde a emissão ou a última renovação; 3) o titular tem menos de 60 anos.<br>Brasil: o acordo do Decreto n.º 4/2026 ainda não tem aviso de entrada em vigor (a confirmar). Usam-se as regras gerais.' });
      add({ id: 'habest5', grupo: GV, p: 'A carta estrangeira está nalguma destas situações?', ops: [
        { v: 'ok', t: 'Nenhuma: é válida e tem a idade mínima' },
        { v: 'idade', t: 'Não tem a idade mínima que a lei portuguesa exige para esta categoria' },
        { v: 'caducada', t: 'Está caducada (passou o prazo de validade)' },
        { v: 'invalida', t: 'Está apreendida, suspensa ou cassada (em Portugal ou no país que a emitiu)' }],
        ajuda: 'Art.º 125.º n.º 5.' });
      if (R.habest5 === 'caducada') add({ id: 'habcad', grupo: GV, p: 'Há quanto tempo caducou a carta estrangeira?', ops: [
        { v: 'menos10', t: 'Há menos de 10 anos, e o condutor tem menos de 60 anos' },
        { v: 'mais10', t: 'Há 10 anos ou mais' },
        { v: 'mais60', t: 'Há menos de 10 anos, mas o condutor tem 60 anos ou mais' }],
        ajuda: 'Acórdão do Supremo Tribunal de Justiça n.º 13/2025 (fixa jurisprudência): carta caducada há menos de 10 anos, condutor com menos de 60 anos → contraordenação (art.º 125.º n.os 5 e 8), não é crime.' });
      if (R.habest === 'outro' || R.habocde === 'nao') add({ id: 'habres', grupo: GV, p: 'O condutor reside em Portugal?', ops: [
        { v: 'nr_ate185', t: 'Não reside, e entrou em Portugal há 185 dias ou menos' },
        { v: 'nr_mais185', t: 'Não reside, e entrou em Portugal há mais de 185 dias' },
        { v: 'res_ate90', t: 'Reside, e fixou residência há 90 dias ou menos' },
        { v: 'res_mais90', t: 'Reside há mais de 90 dias e não trocou a carta' }],
        ajuda: 'Art.º 125.º n.º 3: quem não reside pode conduzir nos primeiros 185 dias depois de entrar. N.º 4: depois de fixar residência, tem 90 dias para trocar a carta.' });
    }
    if (R.hab === 'valida' && !vel) add({ id: 'prob', grupo: GV, p: 'A carta está em regime probatório?', ops: [
      { v: 'sim', t: 'Sim (carta com menos de 3 anos)' }, { v: 'nao', t: 'Não' }],
      ajuda: 'Regime probatório: os 3 primeiros anos da carta (art.º 122.º). Confirme no título ou no registo de condutores.' });
    if (!vel && !aus) add({ id: 'dono', grupo: GV, p: 'O condutor é o titular do documento do veículo (o dono)?', ops: [
      { v: 'sim', t: 'Sim, o condutor é o dono' }, { v: 'nao', t: 'Não, o dono é outra pessoa ou uma empresa' }],
      ajuda: 'Decide quem responde por cada infração e o que se apreende se não prestar o depósito (art.º 135.º e art.º 173.º n.º 4).' });

    // --- Velocidade ---
    if (tem(R, 'velocidade')) {
      const g = NOME_INF.velocidade;
      add({ id: 'vloc', grupo: g, p: 'Onde foi?', ops: [{ v: 'dentro', t: 'Dentro de uma localidade' }, { v: 'fora', t: 'Fora das localidades' }] });
      add({ id: 'vlim', grupo: g, p: 'Que limite foi ultrapassado?', ops: [
        { v: 'via', t: 'O limite geral', d: 'Art.º 27.º n.º 1: os limites do quadro da lei, sem sinal que os mude.' },
        { v: 'sinal', t: 'O limite do sinal', d: 'Art.º 28.º: limite imposto por sinalização (ex.: sinal C13).' },
        { v: 'especial', t: 'Um limite próprio do veículo ou do condutor', d: 'Art.º 27.º n.º 3: limite estabelecido para o condutor ou fixado especialmente para o veículo.' }] });
      add({ id: 'vmed', grupo: g, p: 'Como foi medida a velocidade?', ops: [
        { v: 'inst', t: 'Velocidade instantânea', d: 'Radar, lidar ou outro aparelho que mede a velocidade num ponto.' },
        { v: 'media', t: 'Velocidade média num percurso', d: 'Art.º 27.º n.º 4: radar de troço (a infração é no fim do percurso controlado).' }] });
      if (R.vloc === 'dentro') add({ id: 'vcoex', grupo: g, p: 'Foi numa zona de coexistência?', ops: [{ v: 'nao', t: 'Não' }, { v: 'sim', t: 'Sim' }],
        ajuda: 'Na zona de coexistência perde 3 pontos (grave) ou 5 (muito grave), em vez de 2 ou 4 (art.º 148.º), e o código da infração é outro.' });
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
      add({ id: 'tmarcha', grupo: g, p: 'Foi durante a marcha do veículo?', ops: [
        { v: 'sim', t: 'Sim, em circulação' },
        { v: 'transito', t: 'Sim, parado por causa do trânsito', d: 'Ex.: semáforo vermelho, fila, cedência de passagem. Continua a conduzir.' },
        { v: 'nao', t: 'Não: veículo estacionado ou parado fora do trânsito' }],
        ajuda: 'Parado num semáforo vermelho ou numa fila, o condutor continua a conduzir: o uso do telemóvel é infração (art.º 84.º n.º 1).' + DONO });
      if (['sim', 'transito'].includes(R.tmarcha)) add({ id: 'tmodo', grupo: g, p: 'Como usava o aparelho?', ops: [
        { v: 'mao', t: 'Na mão ou a manusear de forma continuada' },
        { v: 'auscultadores', t: 'Com auscultadores' },
        { v: 'auricular', t: 'Com um só auricular, ou em alta voz, sem manusear de forma continuada' },
        { v: 'ensino', t: 'Aparelho usado no ensino da condução ou no exame' }] });
    }

    // --- Sinais (RST) ---
    if (tem(R, 'sinais')) {
      const g = NOME_INF.sinais;
      add({ id: 'snl', grupo: g, multi: true, sinais: true, p: 'Que sinal ou marca desrespeitou? Toque em todos os que se aplicam.', ops: SINAIS.map(s => ({ v: s.v, t: s.t, n: s.n, grp: s.grp, d: s.d })),
        ajuda: 'Toque no nome de um grupo para saltar para ele. No auto vai o artigo do RST (Decreto Regulamentar 22-A/98) quando a regra é do RST. A gravidade vem dos art.os 145.º e 146.º do Código da Estrada. O sinal de velocidade (C13) trata-se na infração «Velocidade». Os sinais de «fim de…» e os de perigo não têm infração própria.' });
      const S = Array.isArray(R.snl) ? SINAIS.filter(s => R.snl.includes(s.v)) : [];
      if (S.some(s => s.v === 'C1')) add({ id: 'sc1exc', grupo: g, p: 'O sinal de sentido proibido (C1) tinha um painel adicional «exceto…»?', ops: [
        { v: 'nao', t: 'Não' }, { v: 'sim', t: 'Sim (ex.: «exceto transportes públicos», «exceto moradores»)', d: 'Quem não está na exceção: leve.' }] });
      if (S.some(s => s.ae && !(s.v === 'C1' && R.sc1exc === 'sim'))) add({ id: 'sae', grupo: g, p: 'Onde foi?', ops: [
        { v: 'ae', t: 'Em autoestrada ou via equiparada' },
        ...(S.some(s => s.ae === 'mg2') ? [{ v: 'vias2', t: 'Noutra via com mais de uma via de trânsito em cada sentido' }] : []),
        { v: 'outra', t: 'Noutra via' }], ajuda: 'Em autoestrada (e, no sentido proibido, também em vias com mais de uma via em cada sentido) passa a muito grave (art.º 146.º g) e h).' });
    }

    // --- Paragem e estacionamento ---
    if (tem(R, 'estacionamento')) add({ id: 'esit', grupo: NOME_INF.estacionamento, multi: true, gr: GRUPOS_EST, p: 'Onde e como parou ou estacionou? Toque em todas as situações que se aplicam.', ops: ESTAC.map(e => ({ v: e.v, t: e.t, grp: e.grp })),
      ajuda: 'Só as regras do Código da Estrada. As regras de estacionamento dos regulamentos municipais não estão incluídas. Os veículos em jardins ou espaços ajardinados não estão na via pública: aplica-se a postura municipal, não o Código (OP 3801, de 04-03-2008).' + ORI + ' Os sinais de estacionamento (ex.: C15, C16) e as marcas amarelas tratam-se na infração «Sinais (RST)».' });
    if (tem(R, 'estacionamento') && Array.isArray(R.esit) && ESTAC.some(e => R.esit.includes(e.v) && /\{pe\}/.test(e.auto || ''))) add({ id: 'epe', grupo: NOME_INF.estacionamento, p: 'O veículo estava parado ou estacionado?', ops: [
      { v: 'estacionado', t: 'Estacionado', d: 'Imobilizado sem ser só pelo tempo de entrar ou sair pessoas ou de carregar ou descarregar coisas (art.º 48.º n.º 2).' },
      { v: 'parado', t: 'Parado', d: 'Imobilizado só pelo tempo de entrar ou sair pessoas ou de carregar ou descarregar coisas, com o condutor pronto a retomar a marcha (art.º 48.º n.º 1).' }],
      ajuda: 'Só muda o texto da descrição para o auto. A coima e a gravidade são as mesmas.' });

    // --- Passageiros, portas e carga ---
    if (tem(R, 'passageiros')) {
      const g = NOME_INF.passageiros;
      add({ id: 'psit', grupo: g, multi: true, gr: GRUPOS_PASS, p: 'O que aconteceu? Toque em todas as situações que se aplicam.', ops: PASS.map(e => ({ v: e.v, t: e.t, grp: e.grp })),
        ajuda: 'A falta de cinto e o transporte de crianças tratam-se na infração «Cinto e crianças».' });
      const cs = Array.isArray(R.psit) ? PASS.filter(e => e.cont && R.psit.includes(e.v)) : [];
      if (cs.length) add({ id: 'pnum', grupo: g, p: 'Quantas pessoas?', campos: cs.map(e => ({ k: e.cont, rot: maiuscula(e.cada) + ': quantas?', min: 1, max: 80 })),
        ajuda: 'A coima é por cada pessoa transportada indevidamente (art.º 54.º n.º 6): um auto por cada uma.' });
    }
    // --- Pesos, dimensões e transportes especiais ---
    if (tem(R, 'pesos')) add({ id: 'wsit', grupo: NOME_INF.pesos, multi: true, gr: GRUPOS_PESOS, p: 'O que verificou? Toque em todas as situações que se aplicam.', ops: PESOS.map(e => ({ v: e.v, t: e.t, grp: e.grp })), ajuda: AJUDA_PESOS });

    // --- Acidente, triângulo e colete ---
    if (tem(R, 'acidente')) {
      const g = NOME_INF.acidente;
      add({ id: 'asit', grupo: g, multi: true, gr: GRUPOS_ACID, p: 'O que aconteceu? Toque em todas as situações que se aplicam.', ops: ACID.map(e => ({ v: e.v, t: e.t, grp: e.grp })),
        ajuda: 'O triângulo e o colete são obrigatórios em todos os veículos a motor, salvo os de duas ou três rodas, os motocultivadores e os quadriciclos sem caixa (art.º 88.º n.º 1). O álcool e as drogas depois do acidente tratam-se nas suas infrações.' });
      if (contem(R, 'asit', 'a89_2')) add({ id: 'aaux', grupo: g, p: 'Alguém ficou em perigo de vida ou de integridade física e o condutor saiu sem prestar socorro nem o chamar?', ops: [
        { v: 'nao', t: 'Não', d: 'Ex.: o socorro já tinha sido prestado ou chamado, ou ninguém ficou em perigo.' },
        { v: 'sim', t: 'Sim, e não foi ele que causou o acidente' },
        { v: 'causou', t: 'Sim, e foi ele que causou o acidente' }],
        ajuda: 'Crime de omissão de auxílio (Código Penal, art.º 200.º): em acidente que ponha em perigo a vida, a integridade física ou a liberdade de outra pessoa, não prestar o auxílio necessário, por ação pessoal ou promovendo o socorro. Não é punível se houver grave risco para o próprio, ou se o auxílio não lhe for exigível (n.º 3).' });
      if (Array.isArray(R.asit) && ACID.some(e => e.ae && R.asit.includes(e.v))) add({ id: 'aae', grupo: g, p: 'Onde estava o veículo imobilizado?', ops: [
        { v: 'ae', t: 'Em autoestrada ou via equiparada' }, { v: 'outra', t: 'Noutra via' }],
        ajuda: 'Em autoestrada, não usar o triângulo é muito grave (art.º 146.º c).' });
    }

    // --- Manobras ---
    if (tem(R, 'manobras')) add({ id: 'msit', grupo: NOME_INF.manobras, multi: true, gr: GRUPOS_MAN, p: 'O que aconteceu? Toque em todas as situações que se aplicam.', ops: MAN.map(e => ({ v: e.v, t: manT(e), grp: e.grp })),
      ajuda: 'A marcha-atrás só é permitida como manobra auxiliar ou de recurso, devagar e no menor trajeto possível (art.º 46.º). Entrar na rotunda sem ceder a passagem: veja «🚦 Cedência de passagem» (art.º 31.º n.º 1 c). Em autoestrada e nas vias reservadas a automóveis e motociclos, a marcha-atrás e a inversão são muito graves (art.º 146.º h).' });

    // --- Cedência de passagem e ultrapassagem (v421) ---
    const perguntaAE = (add, g, id, L, sel, p, ajuda) => {
      const ops = aeOps(L, sel, ehVel(R.veic));
      if (ops.length > 1) add({ id, grupo: g, p, ops: ops.map(v => AE_OPS[v]), ajuda });
    };
    const opsCU = (L) => L.filter(e => !(e.soVel && !ehVel(R.veic)) && !(e.naoVel && ehVel(R.veic))).map(e => ({ v: e.v, t: e.t, grp: e.grp }));
    if (tem(R, 'cedencia')) {
      const g = NOME_INF.cedencia;
      add({ id: 'csit', grupo: g, multi: true, gr: GRUPOS_CED, p: 'O que aconteceu? Toque em todas as situações que se aplicam.', ops: opsCU(CED),
        ajuda: 'Os sinais (STOP, cedência de passagem, estreitamento), o agente e os semáforos estão na infração «🛑 Sinais». Velocípedes: a coima é reduzida a metade (art.º 96.º).' });
      CED.filter(e => e.sub && contem(R, 'csit', e.v)).forEach(e => add(Object.assign({ id: e.sub, grupo: g }, SUB_CED[e.sub])));
    }
    if (tem(R, 'ultrapassagem')) {
      const g = NOME_INF.ultrapassagem;
      add({ id: 'usit', grupo: g, multi: true, gr: GRUPOS_ULT, p: 'O que aconteceu? Toque em todas as situações que se aplicam.', ops: opsCU(ULT),
        ajuda: 'O sinal de proibição de ultrapassar (C14a) e a linha contínua estão na infração «🛑 Sinais». Lombas, passagens de nível, cruzamentos e entroncamentos, curvas de visibilidade reduzida e veículo que está a ultrapassar outro: não há infração se a faixa der duas ou mais filas no mesmo sentido e a ultrapassagem não se fizer pela parte do sentido contrário (art.º 41.º n.º 3).' });
      ULT.filter(e => e.sub && contem(R, 'usit', e.v)).forEach(e => add(Object.assign({ id: e.sub, grupo: g }, SUB_ULT[e.sub])));
      perguntaAE(add, g, 'uae', ULT, R.usit, 'Onde foi a ultrapassagem?', 'Em autoestrada ou via equiparada, o desrespeito das regras da ultrapassagem é muito grave (art.º 146.º h), com o art.º 145.º n.º 1 f). A coima é a mesma.');
    }
    if (tem(R, 'posicao')) {
      const g = NOME_INF.posicao;
      add({ id: 'psit2', grupo: g, multi: true, gr: GRUPOS_POS, p: 'O que aconteceu? Toque em todas as situações que se aplicam.', ops: opsCU(POS),
        ajuda: 'Rotundas (art.º 14.º-A): veja «↩️ Manobras». A linha contínua e os sinais (sentido proibido, via obrigatória, BUS) estão na infração «🛑 Sinais». Mudar de via sem fazer o pisca: «↩️ Manobras» (sinalização).' });
      perguntaAE(add, g, 'pae', POS, R.psit2, 'Onde foi?', 'Em autoestrada ou via equiparada, estas infrações são muito graves (art.º 146.º f) e h); o trânsito em sentido oposto é também muito grave nas vias com mais de uma via de trânsito em cada sentido (art.º 146.º g). A coima é a mesma.');
    }
    if (tem(R, 'direcao')) {
      const g = NOME_INF.direcao;
      add({ id: 'dsit', grupo: g, multi: true, gr: GRUPOS_DIR, p: 'O que aconteceu? Toque em todas as situações que se aplicam.', ops: opsCU(MDIR),
        ajuda: 'Mudar de direção sem fazer o pisca (ou mantê-lo depois): veja «↩️ Manobras» (sinalização). Peões nas passadeiras sem mudar de direção (art.º 103.º n.os 1 e 2) e os sinais de mudança de direção obrigatória ou proibida: ainda noutras infrações («🛑 Sinais»).' });
      MDIR.filter(e => e.sub && contem(R, 'dsit', e.v)).forEach(e => add(Object.assign({ id: e.sub, grupo: g }, SUB_DIR[e.sub])));
      perguntaAE(add, g, 'dae', MDIR, R.dsit, 'Onde foi?', 'Em autoestrada ou via equiparada, o desrespeito das regras da mudança de direção ou de via é muito grave (art.º 146.º h). A coima é a mesma.');
    }

    // --- Tratores e máquinas agrícolas ---
    if (tem(R, 'agricola')) {
      const g = NOME_INF.agricola;
      add({ id: 'gsit', grupo: g, multi: true, gr: GRUPOS_AGR, p: 'O que aconteceu? Toque em todas as situações que se aplicam.', ops: AGR.map(e => ({ v: e.v, t: e.t, grp: e.grp })),
        ajuda: 'Sem seguro: escolha também a infração «🛡️ Seguro» com o veículo «Trator agrícola ou florestal» (coima de €250 a €1250, grave, e apreensão do veículo). Carta ou licença em falta: veja a infração «📜 Carta».' });
      if (Array.isArray(R.gsit) && AGR.some(e => e.tipoV && R.gsit.includes(e.v))) add({ id: 'gtipo', grupo: g, p: 'Que veículo era (estrutura contra capotagem)?', ops: [
        { v: 'trator', t: 'Trator agrícola ou florestal' }, { v: 'magr', t: 'Máquina agrícola' }, { v: 'mflo', t: 'Máquina florestal' }] });
      if (contem(R, 'gsit', 'g54')) add({ id: 'gnum', grupo: g, p: 'Quantas pessoas?', campos: [{ k: 'gn_lot', rot: 'Pessoas a mais: quantas?', min: 1, max: 80 }],
        ajuda: 'A coima é por cada pessoa transportada indevidamente (art.º 54.º n.º 6): um auto por cada uma.' });
    }

    // --- Motociclos e ciclomotores ---
    if (tem(R, 'moto')) {
      const g = NOME_INF.moto;
      add({ id: 'osit', grupo: g, multi: true, gr: GRUPOS_MOTO, p: 'O que aconteceu? Toque em todas as situações que se aplicam.', ops: MOTO.map(e => ({ v: e.v, t: e.t, grp: e.grp })),
        ajuda: 'Vale para motociclos, ciclomotores, triciclos e quadriciclos. As bicicletas têm regras e coimas próprias. Capacete: infração «⛑️ Capacete».' });
      if (contem(R, 'osit', 'o90e')) add({ id: 'opista', grupo: g, p: 'Seguiam a par numa pista especial?', ops: [
        { v: 'nao', t: 'Não, fora de pista especial' }, { v: 'sim', t: 'Sim, em pista especial, mas causando perigo ou embaraço ao trânsito' }],
        ajuda: 'Em pista especial só é permitido seguir a par se não causarem perigo ou embaraço (art.º 90.º n.º 1 e).' });
      if (contem(R, 'osit', 'o91')) add({ id: 'ocaixa', grupo: g, p: 'O veículo tinha caixa rígida?', ops: [
        { v: 'sem', t: 'Não tem caixa rígida' }, { v: 'carga', t: 'Tem caixa rígida, mas destinada apenas ao transporte de carga' }] });
      if (contem(R, 'osit', 'o95')) add({ id: 'o95s', grupo: g, p: 'Em que situação não ligou os 4 piscas?', ops: Object.keys(S95).map(k => ({ v: k, t: maiuscula(S95[k][0]), d: 'Art.º ' + S95[k][1] }))});
      if (contem(R, 'osit', 'o95p')) add({ id: 'o95ps', grupo: g, p: 'Em que situação não ligou as luzes de presença?', ops: ['imob', 'reb'].map(k => ({ v: k, t: maiuscula(S95[k][0]) })) });
      if (contem(R, 'osit', 'o93') || (contem(R, 'osit', 'o95') && R.o95s === 'imob') || (contem(R, 'osit', 'o95p') && R.o95ps === 'imob')) add({ id: 'oae', grupo: g, p: 'Onde foi?', ops: [
        { v: 'ae', t: 'Em autoestrada ou via equiparada' }, { v: 'outra', t: 'Noutra via' }], ajuda: 'Em autoestrada ou via equiparada passa a muito grave (art.º 146.º c) e h).' });
      if (contem(R, 'osit', 'o62')) add({ id: 'ofacil', grupo: g, p: 'A avaria é de fácil reparação e o condutor vai apresentar o veículo reparado no posto?', ops: [
        { v: 'sim', t: 'Sim: guia para apresentar em 8 dias', d: 'Coima reduzida a metade: €30 a €150 (art.º 161.º n.º 6).' }, { v: 'nao', t: 'Não' }] });
    }

    // --- Detetor de radar ---
    if (tem(R, 'detetor') && !vel) add({ id: 'drem', grupo: NOME_INF.detetor, p: 'É possível retirar já o aparelho do veículo?', ops: [
      { v: 'sim', t: 'Sim, retira-se e apreende-se no local' },
      { v: 'nao', t: 'Não é possível retirá-lo no local' }],
      ajuda: 'Aparelhos, dispositivos ou produtos que revelem a presença ou perturbem os instrumentos de deteção ou registo das infrações (art.º 84.º n.º 3). O GPS não é proibido (OP 7284/09).' });

    // --- Matrícula estrangeira e chapas (v446) ---
    if (tem(R, 'matricula') && !vel) {
      const g = NOME_INF.matricula;
      const q = (id, p, ops, ajuda) => add({ id, grupo: g, p, ops, ajuda });
      const snao = (s, n) => [{ v: 'sim', t: s || 'Sim' }, { v: 'nao', t: n || 'Não' }];
      q('xmat', 'Que matrícula tem o veículo?', [
        { v: 'ue', t: 'Definitiva, de um país da União Europeia' },
        { v: 'prov', t: 'Provisória, temporária, de trânsito ou de exportação, de um país da União Europeia' },
        { v: 'com', t: 'De comerciante ou de ensaio, de outro país', d: 'Chapas usadas por quem compra, vende ou experimenta veículos.' },
        { v: 'fora', t: 'De um país fora da União Europeia', d: 'Ex.: Reino Unido, Suíça, Noruega, Ucrânia, Brasil, Estados Unidos.' },
        { v: 'pt', t: 'Portuguesa: o problema é só a chapa' }],
        'A cor da chapa não chega para saber o tipo: muda de país para país. Veja o documento do veículo e a data de validade.');
      if (R.xmat && R.xmat !== 'pt') {
        q('xval', 'A matrícula está válida e é deste veículo?', [
          { v: 'sim', t: 'Sim, está válida' },
          { v: 'caducada', t: 'Não: passou a validade ou foi cancelada' },
          { v: 'outra', t: 'Não: não é deste veículo, ou parece falsa' },
          { v: 'ns', t: 'Não foi possível confirmar' }]);
        q('xres', 'Quem conduz vive em Portugal?', snao('Sim, vive em Portugal', 'Não, vive noutro país'),
          'Conta como residente quem tem cá a residência normal: 185 dias ou mais por ano civil, por laços pessoais e profissionais (CISV, art.º 30.º n.º 6). Pode pedir-se prova (n.º 8).');
        if (R.xres === 'sim') {
          q('xrs', 'Porque é que está a usar este veículo?', [
            { v: 'fica', t: 'O veículo foi trazido para ficar em Portugal', d: 'Comprado ou trazido, para usar ou para vender.' },
            { v: 'guia', t: 'Tem guia de circulação ou autorização da alfândega, e mostra-a' },
            { v: 'trab', t: 'É de uma empresa (ou pessoa) estabelecida noutro país e usa-o no trabalho, sem guia da alfândega' },
            { v: 'excep', t: 'Conduz por força maior, avaria, ou contrato de condução profissional', d: 'Exceções do CISV, art.º 30.º n.º 3.' },
            { v: 'alug', t: 'É um carro de aluguer de outro país' },
            { v: 'outro', t: 'Emprestado, ou outro caso, sem autorização da alfândega' }]);
          if (R.xrs === 'fica') {
            q('xdav', 'Já foi apresentada a declaração do veículo na alfândega (DAV)?', [
              { v: 'nao', t: 'Não' },
              { v: 'sim', t: 'Sim, e mostra um exemplar' },
              { v: 'semdoc', t: 'Diz que sim, mas não mostra o exemplar' },
              { v: 'paga', t: 'Mostra a prova do imposto pago, com a matrícula portuguesa já atribuída' }],
              'DAV: declaração aduaneira de veículos (CISV, art.º 17.º).');
            if (R.xdav === 'nao') add({ id: 'xent', grupo: g, p: 'Há quanto tempo entrou o veículo em Portugal?', ops: [
              { v: 'mais20', t: 'Há mais de 20 dias úteis' }, { v: 'ate20', t: 'Há 20 dias úteis ou menos' }, { v: 'ns', t: 'Não se sabe' }],
              ajudaFn: () => `Hoje, o limite é <b>${diasUteisAtras(20)}</b>: se entrou antes desse dia, passaram mais de 20 dias úteis (não conta com os feriados). Ajuda a saber: fatura ou declaração de venda, documento de transporte, recibos da viagem.`
                + (R.xval === 'caducada' ? ' Se a matrícula era de trânsito, provisória ou temporária e já caducou, a entrada presume-se no dia em que terminou a validade (CISV, art.º 22.º n.º 2).' : '') });
            if (R.xdav === 'sim') q('xquem', 'Quem conduz, e em que condições?', [
              { v: 'dono', t: 'O proprietário, o cônjuge ou o unido de facto' },
              { v: 'outro', t: 'Outra pessoa' },
              { v: 'oper_sim', t: 'Veículo de comerciante registado ou reconhecido na alfândega, com autorização para sair do armazém' },
              { v: 'oper_nao', t: 'Veículo de comerciante registado ou reconhecido na alfândega, sem essa autorização' }]);
            if (R.xdav === 'paga') q('x60', 'A matrícula portuguesa foi atribuída há 60 dias ou menos?', snao());
          }
          if (R.xrs === 'alug') q('xal', 'Está num destes casos?', snao('Sim: está a levar o carro para fora, ou a devolvê-lo por conta da empresa de aluguer, dentro dos prazos', 'Não'),
            'Nos 5 dias depois de acabar o contrato em Portugal, o carro pode ser realugado a um residente para o levar para fora (4 dias se for para a União Europeia, 8 dias se for para fora dela), ou conduzido por um trabalhador da empresa para o devolver (CISV, art.º 37.º n.º 2 e n.º 3).');
        } else if (R.xres === 'nao' && R.xmat === 'ue') {
          q('xnr', 'Porque é que o veículo está em Portugal?', [
            { v: 'priv', t: 'Uso privado (férias, visita)', d: 'O dono, o cônjuge ou unido de facto, os pais, os filhos ou o legítimo detentor, todos a viver fora de Portugal.' },
            { v: 'prof', t: 'Trabalho, por conta de quem está estabelecido noutro país' },
            { v: 'missao', t: 'Missão de duração limitada, estágio ou estudo em Portugal' },
            { v: 'front', t: 'Vive em Espanha e trabalha em Portugal (trabalhador transfronteiriço)' },
            { v: 'alug', t: 'Carro de aluguer de outro país' },
            { v: 'outro', t: 'Outro caso (ex.: trazido para vender em Portugal)' }]);
          if (R.xnr === 'priv') q('xt6', 'Há quanto tempo está em Portugal, nos últimos 12 meses?', [
            { v: 'ate', t: '6 meses ou menos' }, { v: 'mais', t: 'Mais de 6 meses' }, { v: 'ns', t: 'Não se sabe' }], 'Somam-se todas as estadias dos últimos 12 meses, seguidas ou não (CISV, art.º 30.º n.º 1).');
          if (R.xnr === 'missao' || R.xnr === 'front') q('xguia', 'Mostra a guia de circulação da alfândega?', snao(R.xnr === 'front' ? 'Sim (ou cópia da declaração que enviou à alfândega, com prova do envio)' : 'Sim', 'Não'));
        } else if (R.xres === 'nao' && R.xmat === 'prov') {
          q('xguia', 'Mostra a guia de circulação da alfândega?', snao());
          q('xt90', 'Há quanto tempo está em Portugal?', [{ v: 'ate', t: '90 dias ou menos' }, { v: 'mais', t: 'Mais de 90 dias' }, { v: 'ns', t: 'Não se sabe' }]);
        }
      }
      if (R.xmat) {
        q('xchapa', 'Como estão as chapas de matrícula?', [
          ...(R.xmat === 'pt' ? [] : [{ v: 'ok', t: 'Estão bem: leem-se sem dificuldade' }]),
          { v: 'gasta', t: 'Gastas, apagadas, sujas ou partidas: não se leem bem' },
          { v: 'tapada', t: 'Tapadas, no todo ou em parte (por carga ou por uma peça)' },
          { v: 'modelo', t: 'Fora das regras: outro modelo, cor, tamanho ou colocação' },
          { v: 'falta', t: 'Falta uma chapa ou faltam as duas' }]);
        if (['gasta', 'tapada', 'modelo'].includes(R.xchapa)) q('xfacil', 'É de fácil reparação e vai apresentar o veículo com a chapa reparada no posto?', snao('Sim: guia para apresentar em 8 dias', 'Não'), 'Com a guia, a coima é reduzida a metade (art.º 161.º n.º 6).');
      }
      if (analisar(R).itens.some(x => x.fisc)) q('xele', 'O veículo é só elétrico?', snao('Sim, é só elétrico', 'Não (gasolina, gasóleo, GPL ou híbrido)'), 'Os veículos exclusivamente elétricos não pagam este imposto (CISV, art.º 2.º n.º 2 a), o que pode mudar a coima.');
    }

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
          const kq = Array.isArray(R.kquem) ? R.kquem : [];
          if (R.veic === 'triquadri' && kq.length) add({ id: 'ktq', grupo: g, p: 'É triciclo ou quadriciclo?', ops: [{ v: 'triciclo', t: 'Triciclo' }, { v: 'quadriciclo', t: 'Quadriciclo' }], ajuda: 'Cada um tem o seu código.' });
          const modos = [{ v: 'sem', t: 'Não usava capacete' }, { v: 'incorreto', t: 'Usava o capacete de forma incorreta' }, { v: 'ajuste', t: 'Usava o capacete, mas não estava devidamente ajustado e apertado' }];
          if (kq.includes('condutor')) add({ id: 'kmc', grupo: g, p: 'O condutor:', ops: modos });
          if (kq.includes('adulto')) add({ id: 'kma', grupo: g, p: 'O passageiro adulto:', ops: modos });
          if (kq.includes('menor')) add({ id: 'kmi', grupo: g, p: 'O passageiro sem capacete era:', ops: [{ v: 'menor', t: 'Menor' }, { v: 'inimputavel', t: 'Inimputável' }], ajuda: 'Têm códigos diferentes. Em ambos responde o condutor (infração grave).' });
        }
      }
    }

    // --- Cinto e crianças ---
    if (tem(R, 'cinto') && !vel) {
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
      const cmodos = [{ v: 'sem', t: 'Não usava o cinto de segurança' }, { v: 'inc', t: 'Usava o cinto de forma incorreta' },
        { v: 'dsem', t: 'Não usava outro dispositivo de segurança', d: 'Outro dispositivo de segurança com que o veículo esteja equipado por lei.' }, { v: 'dinc', t: 'Usava outro dispositivo de segurança de forma incorreta' }];
      if (contem(R, 'cquem', 'condutor')) add({ id: 'ccm', grupo: g, p: 'O condutor:', ops: cmodos });
      if (contem(R, 'cquem', 'adulto')) add({ id: 'cam', grupo: g, p: 'O(s) passageiro(s) adulto(s):', ops: cmodos, ajuda: 'Se estiverem em situações diferentes, faça um cálculo para cada situação.' });
      if (contem(R, 'cquem', 'menor')) {
        add({ id: 'cmm', grupo: g, p: 'O(s) passageiro(s) menor(es) ou inimputável(eis):', ops: cmodos, ajuda: 'Sem cinto ou sem dispositivo: grave. Uso incorreto: leve. Em ambos responde o condutor.' });
        add({ id: 'cmi', grupo: g, p: 'O(s) passageiro(s) era(m):', ops: [{ v: 'menor', t: 'Menor(es)' }, { v: 'inimputavel', t: 'Inimputável(eis)' }], ajuda: 'Têm códigos diferentes.' });
      }
      if (contem(R, 'cquem', 'crianca')) {
        add({ id: 'cprob', grupo: g, p: 'Qual é a situação da(s) criança(s)?', ops: [
          { v: 'sem_sistema', t: 'Sem sistema de retenção (cadeirinha) homologado e adequado ao tamanho e peso' },
          { v: 'frente', t: 'No banco da frente' },
          { v: 'menos3_semcintos', t: 'Com menos de 3 anos, num automóvel sem cintos de segurança' },
          { v: 'def_sem', t: 'Criança com deficiência grave: não usa o assento (ou cadeira, ou sistema de retenção) adaptado e prescrito por médico', d: 'Art.º 55.º n.º 4.' },
          { v: 'def_presc', t: 'Criança com deficiência grave: usa um assento (ou cadeira, ou sistema de retenção) não prescrito por médico da especialidade', d: 'Art.º 55.º n.º 4.' }],
          ajuda: 'Se as crianças estiverem em situações diferentes, faça um cálculo para cada situação.' });
        if (R.cprob === 'frente' && !['taxi', 'tvde', 'publico', 'doentes'].includes(R.uso)) add({ id: 'cfrente', grupo: g, p: 'Aplica-se alguma destas exceções?', ops: [
          { v: 'a', t: 'Menos de 3 anos, cadeirinha virada para trás e airbag frontal do passageiro desligado' },
          { v: 'b', t: '3 anos ou mais, e o automóvel não tem banco de trás, ou não tem cintos no banco de trás' },
          { v: 'f3fr', t: 'Não: menos de 3 anos, com a cadeirinha virada para a frente' },
          { v: 'f3air', t: 'Não: menos de 3 anos, cadeirinha virada para trás, mas com o airbag frontal do passageiro ativado' },
          { v: 'f12', t: 'Não: 3 anos ou mais (menos de 12 e menos de 135 cm), e o automóvel tem banco de trás com cintos' }], ajuda: 'Art.º 55.º n.º 2. As crianças com menos de 12 anos e menos de 135 cm vão no banco de trás, salvo estas exceções.' });
        add({ id: 'cnum', grupo: g, p: 'Quantas crianças?', campos: [{ k: 'cnumn', rot: 'Número de crianças nesta situação', min: 1, max: 20 }],
          ajuda: 'A coima do art.º 55.º é por cada criança (n.º 6).' });
      }
    }

    // --- Seguro ---
    if (tem(R, 'seguro') && !vel && aus) add({ id: 'sseg', grupo: NOME_INF.seguro, p: 'O seguro:', ops: [
      { v: 'nao_existe', t: 'Não existe seguro válido (confirmado no portal da ASF)' },
      { v: 'nao_local', t: 'O condutor não se encontra no local', d: 'Não é possível pedir o certificado de seguro. Confirme no portal da ASF.' }],
      ajuda: 'Com o condutor ausente não se pede o certificado: confirma-se no portal da ASF. A SEGURNET é só indicativa e não serve para autuar (Circular 2/DO/2022).' });
    else if (tem(R, 'seguro') && !vel) add({ id: 'sseg', grupo: NOME_INF.seguro, p: 'O seguro:', ops: [
      { v: 'nao_existe', t: 'Não existe seguro válido (confirmado no portal da ASF)' },
      { v: 'nao_traz', t: 'Não traz o certificado de seguro', d: 'Nem em papel, nem num formato eletrónico que consiga mostrar. Mesmo que se confirme que o seguro existe, é auto de €60.' },
      { v: 'eletronico_falhou', t: 'Mostra o certificado na aplicação (id.gov) ou em formato eletrónico, mas não foi possível verificar na ASF', d: 'Só por falha da aplicação ou do sistema, nunca por falta de bateria ou de Internet.' },
      { v: 'copia', t: 'Mostra uma cópia em papel do certificado' }],
      ajuda: 'Confirma-se no portal da ASF. A SEGURNET é só indicativa e não serve para autuar nem apreender (Circular 2/DO/2022).' });

    // --- Inspeção ---
    if (tem(R, 'inspecao') && !semInspecao(R.veic) && !vel) {
      const g = NOME_INF.inspecao;
      add({ id: 'isit', grupo: g, p: 'A inspeção:', ops: [
        { v: 'fora_prazo', t: 'A inspeção periódica está fora do prazo' },
        ...(aus ? [] : [{ v: 'sem_ficha', t: 'Está em dia, mas o condutor não traz a ficha de inspeção' }]),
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
          + (vel ? ' Nas bicicletas e trotinetas só é obrigatório o documento de identificação (art.º 85.º n.º 3).' : '')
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

    // --- v426: tacógrafo, táxi e TVDE (leis especiais) ---
    Object.keys(ESP).forEach(k => {
      if (!tem(R, k)) return;
      const E = ESP[k];
      add({ id: E.id, grupo: NOME_INF[k], multi: true, gr: E.gr, p: 'O que aconteceu? Toque em todas as situações que se aplicam.', ops: E.L.map(e => ({ v: e.v, t: e.t, grp: e.grp })), ajuda: E.ajuda });
      // Tempos de condução e repouso (ACT): horas de cada situação e agravamento do art.º 39.º n.º 1
      const selE = E.L.filter(e => e.act && Array.isArray(R[E.id]) && R[E.id].includes(e.v));
      selE.filter(e => e.fx).forEach(e => add({ id: 'tt_' + e.v, grupo: NOME_INF[k], p: `${e.t}: ${e.pq.charAt(0).toLowerCase() + e.pq.slice(1)}`, ops: e.fx.map(f => ({ v: f.v, t: f.t })),
        ajuda: `A gravidade depende das horas (DL 84/2026, ${e.pu0.replace('Art.º', 'art.º')}).` }));
      if (selE.length && R.veic !== 'pesado_pass') add({ id: 'tagr', grupo: NOME_INF[k], p: 'É transporte de mercadorias perigosas ou transporte pesado de passageiros?', ops: [
        { v: 'sim', t: 'Sim' }, { v: 'nao', t: 'Não' }], ajuda: 'Nestes transportes os limites da coima são agravados em 30 % (DL 84/2026, art.º 39.º n.º 1).' });
    });

    // --- Depósito (garantia de cumprimento, art.º 173.º): no ato é sempre depósito, nunca pagamento ---
    if (exigiveis(analisar(R), R).length) add({ id: 'paga', grupo: '💶 Depósito', p: 'O infrator presta o depósito agora?', ops: [
      { v: 'deposita', t: 'Sim, presta o depósito do valor mínimo' },
      { v: 'nao', t: 'Não presta o depósito agora' }],
      ajudaFn: r => { const A = analisar(r); const n = exigiveis(A, r).reduce((s, x) => s + (x.nAutos || 1), 0); return `Valor do depósito: <b>${eur(depositoTotal(A, r))}</b>${n > 1 ? ` (soma dos mínimos dos ${n} autos)` : ''}. No ato não se recebe pagamento da coima: é sempre depósito do valor mínimo (art.º 173.º n.º 1).` + DONO; } });

    // --- Sanções antigas (art.º 174.º) ---
    const GA = '🗂️ Sanções antigas';
    if (!aus) add({ id: 'antigas', grupo: GA, multi: true, exclusiva: 'nenhuma', p: 'O condutor ou o dono têm sanções antigas por cumprir? Marque todas.', ops: [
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
    if (r.hab === 'nao_precisa') return `Apreensão do veículo de ${t}, em vez de inibição, porque não tem carta (art.º 147.º n.º 2 e n.º 3)`;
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
    } else if (r.hab === 'estrangeira' && r.habest5 === 'caducada' && r.habcad === 'menos10') {
      add({ tipo: 'co', tit: 'Carta estrangeira caducada há menos de 10 anos', curto: 'carta estrangeira caducada', violado: 'Art.º 125.º n.º 5', punido: 'Art.º 125.º n.º 8',
        min: 300, max: 1500, grav: 'leve', resp: 'condutor',
        notas: ['Não é crime: Acórdão do Supremo Tribunal de Justiça n.º 13/2025 (DR, 1.ª série, n.º 214, 05-11-2025), que fixa jurisprudência: «Quem, com menos de 60 anos de idade, sendo titular de carteira nacional de habilitação de condução emitida pelo Brasil, caducada há menos de 10 anos, conduz veículo automóvel na via pública, em Portugal, incorre na contraordenação prevista e punida pelo artigo 125.º números 5 e 8 do Código da Estrada.»',
          'O acórdão decide o caso de uma carta do Brasil. Para cartas de outros países aplica-se a mesma regra (o artigo é o mesmo): a confirmar.' + CONF,
          'Cartas da União Europeia ou do Espaço Económico Europeu: o acórdão refere o art.º 130.º n.º 7 (€120 a €600): a confirmar.' + CONF,
          'Apreensão do título caducado (no título português aplica-se o art.º 159.º n.º 1 b): a confirmar.' + CONF] });
    } else if (r.hab === 'estrangeira' && (r.habest5 === 'invalida' || (r.habest5 === 'caducada' && r.habcad && r.habcad !== 'menos10'))) {
      const motoAuto = automovelOuMoto(r.veic), cad = r.habest5 === 'caducada';
      add({ tipo: 'crime', tit: cad ? 'Carta estrangeira caducada' + (r.habcad === 'mais10' ? ' há 10 anos ou mais' : ', condutor com 60 anos ou mais') + ' (crime de condução sem habilitação legal)' : 'Carta estrangeira apreendida, suspensa ou cassada (crime de condução sem habilitação legal)', curto: 'condução sem habilitação legal (carta estrangeira sem validade)',
        violado: 'Art.º 125.º n.º 5 e art.º 121.º n.º 1 do Código da Estrada', punido: `DL 2/98, art.º 3.º n.º ${motoAuto ? 2 : 1}`,
        penaTxt: motoAuto ? 'Prisão até 2 anos ou multa até 240 dias (motociclo ou automóvel)' : 'Prisão até 1 ano ou multa até 120 dias',
        notas: [cad && r.habcad === 'mais10' ? 'Acórdão do Supremo Tribunal de Justiça n.º 13/2025: caducada há 10 anos ou mais já não é contraordenação, é crime de condução sem habilitação legal (DL 2/98, art.º 3.º).'
          : cad ? 'O Acórdão do Supremo Tribunal de Justiça n.º 13/2025 só decide o caso do condutor com menos de 60 anos. Com 60 anos ou mais: condução sem habilitação legal, a confirmar.' + CONF
          : 'O título estrangeiro só permite conduzir se estiver válido e não apreendido, suspenso, caducado ou cassado (art.º 125.º n.º 5). A coima do n.º 8 é só para quem é «titular de licença válida»; por isso, aqui, condução sem habilitação legal: a confirmar.' + CONF, CRIME_NOTA] });
    } else if (r.hab === 'estrangeira' && r.habest5 === 'idade') {
      add({ tipo: 'co', tit: 'Carta estrangeira sem a idade mínima exigida em Portugal', curto: 'carta estrangeira sem a idade mínima', violado: 'Art.º 125.º n.º 5', punido: 'Art.º 125.º n.º 8',
        min: 300, max: 1500, grav: 'leve', resp: 'condutor', notas: ['Os títulos estrangeiros só permitem conduzir em Portugal com a idade mínima exigida pela lei portuguesa para essa categoria (art.º 125.º n.º 5).'] });
    } else if (r.hab === 'estrangeira' && (r.habres === 'nr_mais185' || r.habres === 'res_mais90')) {
      add({ tipo: 'co', tit: r.habres === 'nr_mais185' ? 'Carta estrangeira: passaram mais de 185 dias desde a entrada' : 'Carta estrangeira: residente que não trocou a carta em 90 dias',
        curto: 'carta estrangeira fora das condições', violado: `Art.º 125.º n.º ${r.habres === 'nr_mais185' ? 3 : 4}`, punido: 'Art.º 125.º n.º 8', min: 300, max: 1500, grav: 'leve', resp: 'condutor',
        notas: ['O n.º 8 aplica-se a quem é titular de licença válida. Confirme também a idade mínima e se a carta está válida, não apreendida, suspensa, caducada ou cassada (art.º 125.º n.º 5).'] });
    }

    if (tem(r, 'habilitacao') && ehVel(r.veic) && r.hab) add({ tipo: 'nada', tit: 'Carta: não é precisa para conduzir velocípedes', notas: ['A condução de velocípedes e de veículos a eles equiparados não precisa de habilitação legal (art.º 121.º n.º 6).'] });
    else if (tem(r, 'habilitacao') && !A.itens.length && !A.docsFalta.length && r.hab && (r.hab === 'valida' || (r.hab === 'estrangeira' && r.habest5 === 'ok' && !['nr_mais185', 'res_mais90'].includes(r.habres))))
      add({ tipo: 'nada', tit: 'Habilitação: sem infração', notas: ['O condutor está habilitado para conduzir este veículo (art.º 121.º n.º 1).'] });

    // --- velocípedes: limites técnicos (art.º 112.º n.º 6 a 8) e infrações que não se aplicam ---
    const vel = ehVel(r.veic);
    if (comMotorVel(r.veic) && r.vtec === 'nao') {
      const trot = r.veic === 'trotineta';
      const COD112 = trot ? ({ trot: { pot: '2.90.112.06.01', vel: '2.90.112.06.02' }, autoeq: { pot: '2.90.112.06.05', vel: '2.90.112.06.06' }, analogo: { pot: '2.90.112.06.09', vel: '2.90.112.06.10' } }[r.vtipo] || {})[r.vmot]
        : { pot: '2.90.112.08.01', ped: '2.90.112.08.02', vel: '2.90.112.08.03' }[r.vmot];
      A.veiculo.push({ motivo: trot ? 'trotineta ou autoequilibrado com motor acima de 0,25 kW ou a mais de 25 km/h' : 'bicicleta com motor acima de 1 kW, que não corta ao deixar de pedalar ou a mais de 25 km/h', art: '112.º n.º 7', fiel: false });
      add({ tipo: 'co', cod: COD112, tit: trot ? 'Trotineta (ou autoequilibrado) acima dos limites: mais de 0,25 kW ou mais de 25 km/h' : 'Bicicleta com motor acima dos limites (mais de 1 kW, não corta ao deixar de pedalar, ou mais de 25 km/h)',
        curto: trot ? 'trotineta acima dos limites técnicos' : 'bicicleta com motor acima dos limites técnicos', violado: trot ? 'Art.º 112.º n.º 6' : 'Art.º 112.º n.º 8 (com o n.º 6)', punido: 'Art.º 112.º n.º 6',
        min: 60, max: 300, grav: 'grave', gravTxt: 'Art.º 145.º n.º 2 b)', resp: 'condutor', pontosMais: false, semMetade: true,
        info: ['O veículo é apreendido de imediato (art.º 112.º n.º 7).'],
        notas: ['O veículo é apreendido de imediato (art.º 112.º n.º 7).',
          'Fora dos limites deixa de ser equiparado a velocípede e não é admitido ao trânsito: faz-se este auto ao condutor e a apreensão do veículo, com o auto de apreensão. Não se levantam autos de seguro, matrícula ou carta.',
          'O auto de contraordenação e o auto de apreensão seguem juntos para a ANSR no momento da infração ou no prazo de 48 horas, tenha ou não sido prestado o depósito (RGCO, art.os 22.º e 25.º).',
          'A codificação tem também códigos para o «regime de circulação» (' + (trot ? '2.90.112.06.03, 04, 07, 08 e 11' : '2.90.112.08.04 a 06') + '); aqui usa-se o das características técnicas, porque é o veículo que não respeita os limites.' + CONF] });
    }
    if (vel) Object.keys(NAO_VEL).forEach(k => { if (tem(r, k)) add({ tipo: 'nada', tit: NAO_VEL[k].split(':')[0] + ': não se aplica a velocípedes', notas: [k === 'seguro' && r.vtec === 'nao' ? 'Seguro: fora dos limites técnicos o veículo não é admitido ao trânsito; faz-se só o auto do art.º 112.º com a apreensão do veículo, sem auto de seguro.' : NAO_VEL[k]] }); });

    // --- infrações escolhidas ---
    if (tem(r, 'velocidade')) anVelocidade(r, add);
    if (tem(r, 'estupefacientes')) anEstupefacientes(r, add, A);
    if (tem(r, 'sinais')) anSinais(r, add);
    if (tem(r, 'detetor')) anDetetor(r, add);
    if (tem(r, 'matricula') && !vel) anMatricula(r, add, A);
    if (tem(r, 'capacete')) anCapacete(r, add);
    if (tem(r, 'cintos_inst') && !vel) anCintosInst(r, add, A);
    if (tem(r, 'alcool')) anAlcool(r, add, A);
    if (tem(r, 'telemovel')) anTelemovel(r, add);
    if (tem(r, 'cinto') && !vel) anCinto(r, add);
    if (tem(r, 'seguro') && !vel) anSeguro(r, add, A);
    if (tem(r, 'inspecao') && !vel) anInspecao(r, add, A);
    if (tem(r, 'documentos')) anDocumentos(r, add, A);
    if (tem(r, 'estacionamento')) anEstacionamento(r, add);
    if (tem(r, 'passageiros')) anPassageiros(r, add);
    if (tem(r, 'pesos')) anPesos(r, add);
    if (tem(r, 'acidente')) anAcidente(r, add);
    if (tem(r, 'manobras')) anManobras(r, add);
    if (tem(r, 'cedencia')) anCedUlt(r, add, CED, r.csit, '');
    if (tem(r, 'ultrapassagem')) anCedUlt(r, add, ULT, r.usit, 'uae');
    if (tem(r, 'posicao')) anCedUlt(r, add, POS, r.psit2, 'pae');
    if (tem(r, 'direcao')) anCedUlt(r, add, MDIR, r.dsit, 'dae');
    if (tem(r, 'agricola')) anAgricola(r, add, A);
    if (tem(r, 'moto')) anMoto(r, add);
    Object.keys(ESP).forEach(k => { if (tem(r, k)) anEsp(r, add, ESP[k]); });

    // Condutor ausente (auto indireto): responde o titular; não há depósito nem apreensões no local (indicação do dono, v377)
    if (condAusente(r)) {
      A.itens.forEach(x => { if (x.tipo === 'co' && x.resp !== 'titular' && !/desbloque/i.test(x.respTxt || '')) { x.resp = 'titular'; x.respTxt = 'O titular do documento do veículo (condutor não identificado, art.º 171.º n.º 2)'; } });
      if (A.veiculo.length) A.itens.forEach(x => { if (x.tipo === 'co' && /150\.º|116\.º/.test(x.violado || '')) x.notas = (x.notas || []).concat(['Condutor ausente: não se apreende o veículo nem o documento no local; levanta-se só o auto indireto.']); });
      A.veiculo = []; A.docsFalta = []; A.aviso = [];
    }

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
      if (vel) notas.push('Velocípede: coima de €60 a €300, como na codificação da ANSR (código 1.90.085.03.01). A confirmar: se se reduz a metade, €30 a €150 (art.º 96.º), porque o n.º 7 não é uma coima fixada só para velocípedes.' + CONF);
      add({ tipo: 'co', cod: vel ? '1.90.085.03.01' : undefined, tit: `Falta de documentos: ${lista}`, curto: `falta de documentos (${lista})`,
        violado: vel ? 'Art.º 85.º n.º 3' : `Art.º 85.º ${juntar(ds.map(d => DOCS[d].al))}`, punido: 'Art.º 85.º n.º 7',
        min: 60, max: 300, grav: 'leve', resp: 'condutor', notas, semMetade: vel });
    }

    // Velocípedes: coimas reduzidas a metade (art.º 96.º), salvo as fixadas especialmente para eles
    if (vel && r.vtec !== 'nao') A.itens.forEach(x => {
      if (x.tipo !== 'co' || x.semMetade || !isFinite(x.min)) return;
      const de = `€${x.min} a €${x.max}`;
      x.min = x.min / 2; x.max = x.max / 2; x.punido = (x.punido || '') + ' e art.º 96.º';
      x.notas = (x.notas || []).concat([`Coima reduzida a metade por ser condutor de velocípede (art.º 96.º): €${dec(x.min, x.min % 1 ? 2 : 0)} a €${dec(x.max, x.max % 1 ? 2 : 0)}, em vez de ${de}.`]);
    });
    if (vel && r.vtec === 'nao') A.itens.forEach(x => { if (x.tipo === 'co' && !x.semMetade) x.notas = (x.notas || []).concat(['Fora dos limites técnicos: se esta coima também se reduz a metade (art.º 96.º), a confirmar.' + CONF]); });
    A.itens.forEach(x => {
      if (x.tipo === 'co') {
        x.sancao = x.sancao != null ? x.sancao : (x.grav === 'leve' ? 'Só coima (leve, art.º 136.º n.º 2)' : x.grav ? inibicao(x.grav, r) : '');
        x.pontos = x.pontos != null ? x.pontos : (r.hab === 'nao_precisa' && (x.grav === 'grave' || x.grav === 'mg') ? 'Não perde pontos (não tem carta)' : pontos(x.grav, x.pontosMais));
      }
      conferirCodigo(x);
    });
    return A;
  }

  // ---------- 🔢 Codificação das infrações ----------
  // Duas tabelas separadas, cada uma com o seu gerador (trocar uma não mexe na outra):
  //   transito_codigos.js     (window.TR_COD)     — Código da Estrada, gerada por codificacao/gerar.js
  //   transito_codigos_rst.js (window.TR_COD_RST) — Regulamento de Sinalização do Trânsito, gerada por codificacao/gerar_rst.js
  // A calculadora e o 🔎 Procurar código usam as duas juntas (tabCod); cada infração sabe de que tabela é (e.t: 0 CE, 1 RST).
  // A calculadora guarda os códigos como estão na codificação em vigor; se a codificação mudar, a tabela nova traz
  // «troca» (código antigo → novo) e cada código é conferido com a tabela: gravidade e coima diferentes, artigos
  // alterados depois da codificação ou códigos que deixaram de existir ficam «a confirmar».
  const RX_CODI = /\b\d\.\d{2}\.\d{3}\.\d{2}\.\d{2,3}\b/g;
  const COD_TABS = [{ k: 'TR_COD', dip: 'CE', nome: 'Código da Estrada', curto: 'do Código da Estrada' }, { k: 'TR_COD_RST', dip: 'RST', nome: 'Regulamento de Sinalização do Trânsito', curto: 'do RST' }];
  let TC = null;
  function tabCod() {
    const tabs = COD_TABS.map(d => window[d.k] || null);
    if (!tabs.some(Boolean)) return null;
    if (TC && tabs.every((t, k) => TC._de[k] === t)) return TC;
    const inf = [], secs = [], troca = {}, fam = {}, partes = [];
    tabs.forEach((T, k) => {
      if (!T) return;
      const o = secs.length; secs.push(...T.secs); Object.assign(troca, T.troca || {});
      T.inf.forEach(x => { const e = x.slice(); e[11] = x[11] + o; e.t = k; inf.push(e); fam[x[0].slice(2, 4)] = T; });
      partes.push({ k, T, d: COD_TABS[k], secs: T.secs.map((_, j) => j + o), n: T.inf.length });
    });
    const A = tabs[0] || tabs.find(Boolean);
    TC = { _de: tabs, inf, secs, troca, vel: (tabs[0] && tabs[0].vel) || [], versao: A.versao, base: A.base, partes, _fam: fam };
    TC._i = {}; inf.forEach(e => { TC._i[e[0]] = e; });
    return TC;
  }
  function infCod(c) { const T = tabCod(); return T ? T._i[c] || null : null; }
  const tabDe = (i) => COD_TABS[i && i.t ? i.t : 0];
  const codAtual = (c) => { const T = tabCod(); return (T && T.troca && T.troca[c]) || c; };
  function conferirCodigo(x) {
    if (x.tipo !== 'co' || !x.cod || !tabCod()) return;
    const cods = String(x.cod).match(RX_CODI) || [];
    x.cod = String(x.cod).replace(RX_CODI, c => codAtual(c));
    if (cods.length !== 1 || x.cod.trim() !== codAtual(cods[0])) return;          // vários códigos ou com texto: fica como está
    const c = codAtual(cods[0]), e = infCod(c), T = tabCod(), av = [];
    if (!e) { const F = T._fam[c.slice(2, 4)]; if (F) x.codNota = `não está na ${F.versao.replace(/^C/, 'c')}`; return; }
    if (e[12] === 'mudou') av.push('artigo alterado depois da codificação');
    if (e[12] === 'dif' && !/^coima corrigida/.test(e[13])) av.push(`a coima da codificação não bate com a lei (${e[13]})`);   // 'lei' e coima já corrigida: conferidos com a lei atual
    if (e[14]) av.push(e[14]);
    // e[15] (só no RST): nota informativa, decidida pelo dono; não é «a confirmar»
    if (x.grav && e[4] !== x.grav) av.push(`a codificação diz ${GRAV[e[4]].toLowerCase()}`);
    if (x.min != null && e[5] != null && (e[5] !== x.min || e[6] !== x.max)) av.push(`a codificação diz ${eur(e[5])} a ${eur(e[6])}`);
    if (av.length) x.codNota = av.join('; ');
  }
  // Velocidade: [código, medição, limite, zona, veículo, excesso de, até]; o excesso fica no escalão (de, até]
  function codVelocidade(q) {
    const T = tabCod(); if (!T || !T.vel || !q.med || !q.veic) return '';
    const L = T.vel.filter(v => v[1] === q.med && v[2] === q.tipo && v[3] === q.zona && v[4] === q.veic && q.ex > v[5] && (v[6] == null || q.ex <= v[6]));
    return L.length === 1 ? L[0][0] : '';
  }

  function anVelocidade(r, add) {
    const lm = ligeiroOuMoto(r.veic), dentro = r.vloc === 'dentro', velo = ehVel(r.veic);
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
    const media = r.vmed === 'media', sinal = r.vlim === 'sinal';
    const violado = (r.vlim === 'especial' ? 'Art.º 27.º n.º 3' : sinal ? 'Art.º 28.º n.º 1 b) (limite imposto por sinalização)' : 'Art.º 27.º n.º 1') + (media ? ', com o art.º 27.º n.º 4 (velocidade média)' : '');
    const punido = (sinal ? 'Art.º 28.º n.º 5 e art.º 27.º n.º 2 ' : 'Art.º 27.º n.º 2 ') + `${lm ? 'a)' : 'b)'} ${escalao}.º`;
    // Código: pelo índice da velocidade da codificação (medição, limite, zona, veículo e escalão)
    const cv = codVelocidade({ med: media ? 'media' : r.vmed === 'inst' ? 'inst' : '', tipo: r.vlim === 'especial' ? 'especial' : sinal ? 'sinal' : 'regra',
      zona: dentro ? (r.vcoex === 'sim' ? 'coex' : 'dentro') : 'fora', veic: velo ? '' : lm ? 'lm' : 'outros', ex });
    add({ tipo: 'co', tit: `Excesso de velocidade: ${dec(ex, pct ? 1 : 0)} km/h acima do limite, ${dentro ? 'dentro da localidade' : 'fora das localidades'}`, curto: 'excesso de velocidade',
      violado, punido, min: mi, max: ma, grav, gravTxt, resp: 'condutor', pontosMais: r.vcoex === 'sim', cod: cv,
      notas: [contas, `Escalão para ${lm ? 'automóvel ligeiro ou motociclo' : 'outros veículos'}: ${['até', 'mais de ' + t[0] + ' e até', 'mais de ' + t[1] + ' e até', 'mais de'][escalao - 1]} ${escalao === 4 ? t[2] : t[escalao - 1]} km/h.`,
        'Arredondamento do valor depois de descontar a margem: a confirmar.'].concat(velo ? ['Velocípede: usam-se os escalões de «outros veículos» (art.º 27.º n.º 2 b). A confirmar.' + CONF] : []),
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
      add({ tipo: 'co', cod: ehVel(r.veic) ? (esp ? '' : '3.90.081.01.06') : esp ? '3.90.081.03.03' : '3.90.081.01.03', tit: 'Condução sob influência de álcool: considerado influenciado em relatório médico', curto: 'condução sob influência de álcool (relatório médico)', violado: `Art.º 81.º n.º 1 (com o n.º ${esp ? 3 : 2})`,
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
    add({ tipo: 'co', cod: ehVel(r.veic) ? (esp ? '' : mg ? '3.90.081.01.05' : '2.90.081.01.04') : esp ? (mg ? '3.90.081.03.02' : '2.90.081.03.01') : mg ? '3.90.081.01.02' : '2.90.081.01.01', tit: `Condução sob influência de álcool: ${dec(tas, 2)} g/l`, curto: 'condução sob influência de álcool', violado: `Art.º 81.º n.º 1 (com o n.º ${esp ? 3 : 2})`,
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
        passos, info: [IMP48], notas: ['É crime quando não está em condições de conduzir com segurança por estar sob influência das substâncias (Código Penal, art.º 292.º n.º 2). Há orientações que tratam todo o relatório positivo como crime: a confirmar.' + CONF, CRIME_NOTA] });
      return;
    }
    add({ tipo: 'co', cod: ehVel(r.veic) ? '3.90.081.01.08' : '3.90.081.01.07', tit: 'Condução sob influência de substâncias psicotrópicas', curto: 'condução sob influência de substâncias psicotrópicas', violado: 'Art.º 81.º n.º 1 (com o n.º 5)',
      punido: 'Art.º 81.º n.º 6 b)', min: 500, max: 2500, grav: 'mg', gravTxt: 'Art.º 146.º m)', resp: 'condutor', pontosMais: true, passos, info: [IMP48],
      notas: ['Considerado sob influência em relatório médico ou pericial (art.º 81.º n.º 5).', 'Se o relatório disser que não estava em condições de conduzir com segurança, é crime (Código Penal, art.º 292.º n.º 2).',
        'Há orientações que indicam o art.º 146.º j); no texto atual a alínea das substâncias psicotrópicas é a m) (a j) é a do álcool).' + CONF] });
  }

  // Sinais, semáforos e agentes (RST e art.º 4.º do Código da Estrada)
  function anSinais(r, add) {
    const S = Array.isArray(r.snl) ? SINAIS.filter(s => r.snl.includes(s.v)) : [];
    S.forEach(s => {
      if (s.v === 'C1' && r.sc1exc === 'sim') s = Object.assign({}, s, { t: 'Sentido proibido com painel adicional «exceto…» (sinal C1)', vi: 'Art.º 24.º do RST (sinal C1 com painel adicional)', g: 'leve', gt: null, ae: null, cod: '1.89.024.01.02', nota: 'Com painel adicional de exceção, para quem não está na exceção: leve.' + DONO });
      let grav = s.g, gravTxt = s.gt, cod = s.cod;
      const notas = s.nota ? [s.nota] : [];
      if (s.ae && (r.sae === 'ae' || (s.ae === 'mg2' && r.sae === 'vias2'))) {
        const av = r.sae === 'ae';
        grav = 'mg'; gravTxt = s.ae === 'mg2' ? 'Art.º 146.º g)' : 'Art.º 146.º h)';
        // códigos próprios da autoestrada e da via equiparada, quando a codificação os tem
        if (av && s.codAe) cod = s.codAe;
        else if (cod) { cod = cod + ' (' + (av ? 'em autoestrada' : 'nesta via') + ', muito grave: código a confirmar)'; notas.push((av ? 'Em autoestrada ou via equiparada' : 'Nesta via') + ' é muito grave (' + gravTxt.toLowerCase() + '). A codificação não tem código próprio para este caso.' + CONF); }
      }
      add({ tipo: 'co', tit: s.t, curto: s.t, violado: s.vi, punido: s.pu, min: s.min, max: s.max, grav, gravTxt, resp: 'condutor', pontosMais: false, cod, notas });
    });
  }

  // Paragem e estacionamento (art.os 48.º a 50.º-A, 70.º, 71.º, 72.º, 78.º-A; remoção: art.os 163.º e 164.º)
  function anEstacionamento(r, add) {
    if (!r.epres || !Array.isArray(r.esit)) return;
    const aus = r.epres === 'ausente';
    ESTAC.filter(e => r.esit.includes(e.v)).forEach(e => {
      const notas = [];
      if (e.nota) notas.push(e.nota);
      if (e.rem) notas.push(`O veículo pode ser bloqueado e removido (art.º 164.º ${/^n\.º/.test(e.rem) ? e.rem : 'n.º 1 c) e n.º 2 ' + e.rem}; bloqueamento: n.º 3). Procedimentos, condições e taxas: Portaria n.º 1424/2001. As despesas da remoção são do titular do documento do veículo (n.º 6).`);
      if (!e.quem && aus) notas.push('Condutor ausente: o auto é levantado ao titular do documento do veículo (art.º 171.º n.º 2). Se o titular indicar outra pessoa no prazo da defesa, o processo passa para ela (n.º 3). Se o titular for uma empresa, é notificada para identificar o condutor em 15 dias úteis (n.os 5 e 6).');
      if (!e.g && !e.quem) notas.push('Infração leve de estacionamento: em zonas sob jurisdição municipal, o processamento e as coimas são da câmara municipal (art.º 169.º n.º 7).');
      add({ tipo: 'co', cod: e.cod, auto: textoAuto(e, r), tit: e.t, curto: e.t.charAt(0).toLowerCase() + e.t.slice(1), violado: e.vi, punido: e.pu, min: e.min, max: e.max,
        grav: e.g || 'leve', gravTxt: e.gt, resp: e.quem ? 'condutor' : aus ? 'titular' : 'condutor', notas,
        respTxt: !e.quem && aus ? 'O titular do documento do veículo (condutor não identificado, art.º 171.º n.º 2)' : e.quem ? 'Quem desbloqueou o veículo (art.º 164.º n.º 5)' : undefined,
        info: e.rem ? ['O veículo pode ser bloqueado e removido (art.º 164.º).'] : [] });
    });
  }

  // Passageiros, portas e carga (art.os 53.º, 54.º e 56.º)
  function anPassageiros(r, add) {
    if (!Array.isArray(r.psit)) return;
    PASS.filter(e => r.psit.includes(e.v)).forEach(e => {
      const n = e.cont ? r[e.cont] : 1;
      if (e.cont && !isFinite(n)) return;
      const notas = [];
      if (e.nota) notas.push(e.nota);
      if (e.imob) notas.push('O veículo fica imobilizado até a situação ser regularizada (art.º 54.º n.º 6).');
      if (e.imob56) notas.push('Pode ser determinada a imobilização do veículo, ou a sua deslocação para local apropriado, até a situação ser regularizada (art.º 56.º n.º 6). A coima aplica-se se não couber sanção mais grave.');
      if (e.quem === 'passageiro' && !e.nota) notas.push('Responde o passageiro que o fez.' + DONO);
      if (['p54_3l', 'p54_3s'].includes(e.v)) notas.push('Responde o condutor, um auto por cada pessoa transportada indevidamente.' + DONO);
      if (/^c56/.test(e.v)) notas.push('Quem responde (condutor, ou também quem fez o carregamento ou o transportador): a confirmar.' + CONF);
      add({ tipo: 'co', cod: e.cod, auto: textoAuto(e, r), tit: e.t, curto: e.t.charAt(0).toLowerCase() + e.t.slice(1), violado: e.vi, punido: e.pu, min: e.min, max: e.max, grav: 'leve', resp: e.quem,
        nAutos: n > 1 ? n : undefined, cada: e.cada, notas,
        info: e.imob ? ['O veículo fica imobilizado até a situação ser regularizada (art.º 54.º n.º 6).'] : e.imob56 ? ['O veículo pode ficar imobilizado até a situação ser regularizada (art.º 56.º n.º 6).'] : [] });
    });
  }

  // Pesos, dimensões e autorização especial (art.os 57.º e 58.º)
  function anPesos(r, add) {
    if (!Array.isArray(r.wsit)) return;
    PESOS.filter(e => r.wsit.includes(e.v)).forEach(e => {
      const notas = [];
      if (e.nota) notas.push(e.nota);
      if (e.imob58) notas.push('Pode ser determinada a imobilização do veículo, ou a sua deslocação para local apropriado, até a situação ser regularizada (art.º 58.º n.º 8).');
      notas.push((e.quem === 'proprietario' ? 'Responde o proprietário do veículo (pessoa singular ou coletiva).' : 'Responde a pessoa singular ou coletiva que faz o transporte.') + DONO);
      add({ tipo: 'co', cod: e.cod, auto: textoAuto(e, r), tit: e.t, curto: e.t.charAt(0).toLowerCase() + e.t.slice(1), violado: e.vi, punido: e.pu, min: e.min, max: e.max, grav: 'leve', resp: 'titular',
        respTxt: e.quem === 'proprietario' ? 'O proprietário do veículo (pessoa singular ou coletiva)' : QUEM_TRANSP, notas,
        info: e.imob58 ? ['O veículo pode ficar imobilizado até a situação ser regularizada (art.º 58.º n.º 8).'] : [] });
    });
  }

  // Manobras (a opção do sinal C12 usa os dados do sinal, como nos Sinais)
  function manItem(e) { if (!e.sinal) return e; const sn = SINAIS.find(x => x.v === e.sinal); return Object.assign({}, sn, { v: e.v, grp: e.grp, auto: e.auto, nota: [sn.nota, e.nota].filter(Boolean).join(' ') }); }
  function manT(e) { return manItem(e).t; }
  function anManobras(r, add) {
    if (!Array.isArray(r.msit)) return;
    MAN.filter(e => r.msit.includes(e.v)).map(manItem).forEach(e => {
      add({ tipo: 'co', cod: e.cod, auto: textoAuto(e, r), tit: e.t, curto: e.t.charAt(0).toLowerCase() + e.t.slice(1), violado: e.vi, punido: e.pu, min: e.min, max: e.max,
        grav: e.g || 'leve', gravTxt: e.gt, resp: 'condutor', notas: e.nota ? [e.nota] : [] });
    });
  }

  // Cedência de passagem e ultrapassagem (v421): código do veículo, do velocípede ou da autoestrada
  const R33 = { perto: 'estando mais próximo do local onde o cruzamento era possível', lig: 'estando ambos à mesma distância desse local e conduzindo um veículo ligeiro perante um veículo pesado',
    merc: 'estando ambos à mesma distância desse local e conduzindo um automóvel pesado de mercadorias perante um automóvel pesado de passageiros', conj: 'estando ambos à mesma distância desse local e perante um conjunto de veículos',
    sobe: 'estando ambos à mesma distância desse local, sendo os veículos da mesma categoria e seguindo ele a subir', desce: 'estando ambos à mesma distância desse local, sendo os veículos da mesma categoria e seguindo ele a descer, sendo-lhe a manobra manifestamente mais fácil' };
  // Pergunta «onde foi?»: autoestrada (não para velocípedes), via com mais de uma via em cada sentido (só no sentido oposto), outra via
  const AE_OPS = { ae: { v: 'ae', t: 'Em autoestrada ou via equiparada' }, vias2: { v: 'vias2', t: 'Noutra via com mais de uma via de trânsito em cada sentido' }, outra: { v: 'outra', t: 'Noutra via' } };
  const escolhidas = (L, sel, vel) => Array.isArray(sel) ? L.filter(e => sel.includes(e.v) && !(e.soVel && !vel) && !(e.naoVel && vel)) : [];
  function aeOps(L, sel, vel) {
    const E = escolhidas(L, sel, vel);
    return [!vel && E.some(e => e.qae) && 'ae', E.some(e => e.v2) && 'vias2', 'outra'].filter(Boolean);
  }
  const SUBS = () => Object.assign({}, SUB_CED, SUB_ULT, SUB_DIR);
  function anCedUlt(r, add, L, sel, aeId) {
    if (!Array.isArray(sel)) return;
    const vel = ehVel(r.veic);
    if (aeId && aeOps(L, sel, vel).length > 1 && !r[aeId]) return;
    const onde = aeId ? r[aeId] : '';
    escolhidas(L, sel, vel).forEach(e => {
      const notas = [];
      let cod = e.cod, cv = e.cv, vi = e.vi, auto = AUTO_TXT[e.v] || '', t = e.t, grav = e.g, gravTxt = e.gt;
      if (e.sub) {
        const k = r[e.sub], x = k && e.subs[k];
        if (!x) return;
        cod = x[0]; cv = x[1]; vi = x[2] || vi; auto = AUTO_TXT[e.v + ':' + k] || auto;
        if (x[4]) { grav = x[4]; gravTxt = x[5] || undefined; }
        const op = SUBS()[e.sub].ops.find(o => o.v === k);
        t += ' — ' + op.t.charAt(0).toLowerCase() + op.t.slice(1);
        if (e.sub === 'c33r') auto = auto.replace('{r33}', R33[k]);
      }
      auto = auto.replace('{f41}', e.f41 ? F41 : '');
      if (e.nota) notas.push(e.nota);
      const muitoGrave = e.qae && ((onde === 'ae' && !vel) || (e.v2 && onde === 'vias2'));
      if (vel && !muitoGrave) {
        if (cv) cod = cv;
        else { cod = cod + ' (velocípede: código a confirmar)'; notas.push('A codificação não tem código próprio para velocípedes nesta infração.' + CONF); }
      }
      if (muitoGrave) {
        const av = onde === 'ae';
        grav = 'mg'; gravTxt = av ? (e.aeG || 'Art.º 146.º h)') : 'Art.º 146.º g)';
        const c = vel ? e.aev : e.ae;
        if (c) cod = c;
        else { cod = cod + ' (' + (av ? 'em autoestrada' : 'nesta via') + ', muito grave: código a confirmar)'; notas.push((av ? 'Em autoestrada ou via equiparada' : 'Nesta via') + ' é muito grave (' + gravTxt.toLowerCase() + '). A codificação não tem código próprio para este caso.' + CONF); }
        auto = (av ? 'Em [autoestrada / via reservada a automóveis e motociclos], ' : 'Em via com mais de uma via de trânsito em cada sentido, ') + auto.charAt(0).toLowerCase() + auto.slice(1);
      }
      if (e.f41) notas.push('Não há infração se a faixa der duas ou mais filas no mesmo sentido e a ultrapassagem não se fizer pela parte do sentido contrário (art.º 41.º n.º 3).');
      if (e.v === 'u41d' && grav === 'grave') notas.push('Ultrapassagem junto a passagem para peões ou velocípedes: −3 pontos (art.º 148.º n.º 1 a).');
      add({ tipo: 'co', cod, auto: textoAuto({ auto }, r), tit: t, curto: t.charAt(0).toLowerCase() + t.slice(1), violado: vi, punido: e.pu, min: e.min, max: e.max,
        grav, gravTxt, resp: 'condutor', notas, pontosMais: e.v === 'u41d' && grav === 'grave' });
    });
  }

  // Motociclos e ciclomotores (art.os 90.º a 95.º, 62.º e 63.º)
  function anMoto(r, add) {
    if (!Array.isArray(r.osit)) return;
    const ae = r.oae === 'ae';
    MOTO.filter(e => r.osit.includes(e.v)).forEach(e => {
      let cod = e.cod, vi = e.vi, t = e.t, grav = 'leve', gravTxt, min = e.min, max = e.max, auto = e.auto || '';
      const notas = [], info = [];
      if (e.nota) notas.push(e.nota);
      if (e.v === 'o90e') {
        if (!r.opista) return;
        cod = r.opista === 'sim' ? '1.86.090.01.06' : '1.86.090.01.05';
        t += r.opista === 'sim' ? ', em pista especial, causando perigo ou embaraço' : ', fora de pista especial';
        auto = r.opista === 'sim' ? 'O condutor do [motociclo / ciclomotor] seguia a par com outro veículo em pista especial, causando [perigo / embaraço] para o trânsito.' : 'O condutor do [motociclo / ciclomotor] seguia a par com outro veículo, não transitando em pista especial.';
      }
      if (e.v === 'o91') {
        if (!r.ocaixa) return;
        cod = r.ocaixa === 'carga' ? '1.86.091.01.02' : '1.86.091.01.01';
        auto = auto.replace('{cx}', r.ocaixa === 'carga' ? 'provido de caixa rígida destinada apenas ao transporte de carga' : 'não provido de caixa rígida');
      }
      if (e.v === 'o93') {
        if (!r.oae) return;
        grav = ae ? 'mg' : 'grave'; gravTxt = ae ? 'Art.º 146.º h)' : 'Art.º 145.º n.º 1 j)';
        cod = ae ? '3.86.093.02.02' : '2.86.093.02.01';
        auto = auto.replace('{ae}', ae ? ' em [autoestrada / via equiparada a autoestrada]' : '');
      }
      if (e.v === 'o95' || e.v === 'o95p') {
        const k = e.v === 'o95' ? r.o95s : r.o95ps;
        if (!k || !S95[k]) return;
        if (k === 'imob' && !r.oae) return;
        const aeImob = k === 'imob' && ae;
        vi = 'Art.º 95.º e art.º ' + (e.v === 'o95p' ? '63.º n.º 4 (com o n.º 3 ' + (k === 'imob' ? 'a)' : 'b)') + ')' : S95[k][1]);
        t += ' — ' + S95[k][0];
        if (e.v === 'o95') { grav = 'grave'; gravTxt = 'Art.º 145.º n.º 1 m)'; cod = '2.86.095.01.' + S95[k][2]; }
        else cod = '1.86.095.01.' + (k === 'imob' ? '05' : '06');
        if (aeImob) {
          grav = 'mg'; gravTxt = 'Art.º 146.º c)';
          cod += ' (em autoestrada, muito grave: código a confirmar)';
          notas.push('Em autoestrada ou via equiparada, a falta de sinalização de veículo imobilizado por avaria ou acidente é muito grave (art.º 146.º c). A codificação enviada não tem código próprio para este caso.' + CONF);
        }
        auto = auto.replace('{s95}', S95[k][0]).replace('{ae}', aeImob ? ', em [autoestrada / via equiparada a autoestrada]' : '');
        if (e.v === 'o95') notas.push('Só se aplica quando o veículo tem luzes de mudança de direção (art.º 95.º).');
      }
      if (e.v === 'o62') {
        if (!r.ofacil) return;
        const f = r.ofacil === 'sim';
        cod = f ? '1.86.062.01.02' : '1.86.062.01.01';
        if (f) { min = 30; max = 150; }
        notas.push('O documento de identificação do veículo é apreendido (art.º 62.º n.º 4 e art.º 161.º n.º 1 f).');
        if (f) notas.push('Avaria de fácil reparação: passa-se guia para apresentar o veículo reparado em posto policial, no prazo máximo de 8 dias, e a coima é reduzida a metade (art.º 161.º n.º 6).');
        notas.push('Pode circular com avaria se tiver pelo menos os mínimos exigidos: médios (ou o médio esquerdo com mínimos), presença e travagem atrás; ou as luzes avisadoras de perigo, só até ao local de paragem mais próximo (art.º 62.º n.º 2, com o art.º 94.º n.º 1). Em autoestrada, a imobilização é imediata fora da faixa (n.º 3).');
        info.push(f ? 'Apreensão do documento do veículo, com guia para apresentar o veículo reparado em 8 dias (art.º 161.º n.º 6).' : 'Apreensão do documento do veículo (art.º 161.º n.º 1 f).');
      }
      add({ tipo: 'co', cod, auto: textoAuto(Object.assign({}, e, { auto }), r), tit: t, curto: t.charAt(0).toLowerCase() + t.slice(1), violado: vi, punido: e.pu, min, max,
        grav, gravTxt, resp: 'condutor', notas, info });
    });
  }

  // Tratores e máquinas agrícolas ou florestais
  function anAgricola(r, add, A) {
    if (!Array.isArray(r.gsit)) return;
    AGR.filter(e => r.gsit.includes(e.v)).forEach(e => {
      if (e.nada) { add({ tipo: 'nada', tit: e.t + ': não há infração', notas: ['O art.º 124.º do Código da Estrada (licença de condução) foi revogado pelo DL 102-B/2020, de 9 de dezembro (a partir de 1 de janeiro de 2021): não há infração por este motivo.' + DONO] }); return; }
      const n = e.cont ? r[e.cont] : 1;
      if (e.cont && !isFinite(n)) return;
      let cod = e.cod, auto = textoAuto(e, r);
      const notas = [];
      if (e.tipoV) {
        const tv = TIPO_AGR[r.gtipo];
        if (!tv) return;
        cod = '1.90.082.06.0' + (e.v === 'g82_6p' ? tv[1] : tv[2]);
        auto = auto.replace(/\{tv\}/g, tv[0]);
      }
      if (e.nota) notas.push(e.nota);
      if (e.tit && !e.tipoV) notas.push('Responde o proprietário (titular do documento do veículo): é uma condição de admissão do veículo ao trânsito (art.º 135.º n.º 3 b), como na codificação.' + DONO);
      if (e.equip) notas.push('Uma coima por cada equipamento em falta (art.º 88.º n.º 6). Os motocultivadores não são obrigados (art.º 88.º n.º 1).');
      if (e.imob) notas.push('O veículo fica imobilizado até a situação ser regularizada (art.º 54.º n.º 6). Um auto por cada pessoa a mais.');
      if (e.apr114) A.veiculo.push({ motivo: 'trator sem os sistemas, componentes ou acessórios com que foi aprovado, até ser aprovado em inspeção extraordinária', art: '114.º n.º 6 e art.º 162.º n.º 1 j)', fiel: true });
      if (e.apr162) A.veiculo.push({ motivo: e.apr162, art: '162.º n.º 1 b)' });
      add({ tipo: 'co', cod, auto, tit: e.t, curto: e.t.charAt(0).toLowerCase() + e.t.slice(1), violado: e.vi, punido: e.pu, min: e.min, max: e.max,
        grav: e.g || 'leve', gravTxt: e.gt, resp: e.tit ? 'titular' : 'condutor', respTxt: e.tit ? 'O proprietário do veículo' : undefined,
        nAutos: n > 1 ? n : undefined, cada: e.cada, notas,
        info: e.imob ? ['O veículo fica imobilizado até a situação ser regularizada (art.º 54.º n.º 6).'] : [] });
    });
  }

  // Acidente (art.º 89.º; omissão de auxílio, CP 200.º) e triângulo e colete (art.º 88.º)
  function anAcidente(r, add) {
    if (!Array.isArray(r.asit)) return;
    const isento = ['motociclo', 'ciclomotor'].includes(r.veic) || ehVel(r.veic);
    ACID.filter(e => r.asit.includes(e.v)).forEach(e => {
      if (e.v === 'a89_2' && !r.aaux) return;
      if (e.ae && !r.aae) return;
      if ((e.equip || ['a88_2', 'a88_3', 'a88_4', 'a88_4m'].includes(e.v)) && isento) { add({ tipo: 'nada', tit: e.t + ': não se aplica a este veículo', notas: ['O triângulo e o colete não são obrigatórios nos veículos de duas ou três rodas (art.º 88.º n.º 1).'] }); return; }
      const notas = [];
      if (e.nota) notas.push(e.nota);
      let grav = e.g || 'leve', gravTxt = e.gt;
      if (e.ae && r.aae === 'ae') { grav = 'mg'; gravTxt = 'Art.º 146.º c)'; }
      const cod = e.v === 'a88_2' && r.aae === 'ae' ? '3.86.088.02.02' : e.cod;
      if (e.equip) notas.push('Uma coima por cada equipamento em falta (art.º 88.º n.º 6).' + (r.veic === 'triquadri' ? ' Triciclos e quadriciclos sem caixa não são obrigados: confirme.' : ''));
      if (['a88_4', 'a88_4m'].includes(e.v) && r.asit.includes('a88_col')) notas.push('Não tinha o colete e não o usou: são dois autos (art.º 88.º n.º 8).');
      if (e.v === 'a89_2') notas.push('A coima aplica-se «se sanção mais grave não for aplicável» (art.º 89.º n.º 4). Se houver crime de omissão de auxílio, se fica também esta contraordenação: a confirmar.' + CONF);
      add({ tipo: 'co', cod, auto: textoAuto(e, r), tit: e.t, curto: e.t.charAt(0).toLowerCase() + e.t.slice(1), violado: e.vi, punido: e.pu, min: e.min, max: e.max, grav, gravTxt, notas,
        resp: e.equip ? 'titular' : 'condutor', respTxt: e.equip ? 'O proprietário do veículo' : undefined });
      if (e.v === 'a89_2' && r.aaux !== 'nao') add({ tipo: 'crime', tit: 'Omissão de auxílio (crime)', curto: 'omissão de auxílio',
        violado: 'Código Penal, art.º 200.º n.º 1', punido: r.aaux === 'causou' ? 'Código Penal, art.º 200.º n.º 2' : 'Código Penal, art.º 200.º n.º 1',
        penaTxt: r.aaux === 'causou' ? 'Prisão até 2 anos ou multa até 240 dias (foi ele que causou a situação)' : 'Prisão até 1 ano ou multa até 120 dias',
        notas: ['Não é punível se houver grave risco para a vida ou a integridade física de quem devia ajudar, ou se o auxílio não lhe for exigível (art.º 200.º n.º 3).', 'O crime depende de a vítima ter ficado em perigo, não de os ferimentos serem graves ou ligeiros.', CRIME_NOTA] });
    });
  }

  // v426: infrações de leis especiais (tacógrafo, táxi, TVDE): um auto por cada situação, para a entidade que decide
  function anEsp(r, add, E) {
    const sel = Array.isArray(r[E.id]) ? r[E.id] : [];
    const feitos = new Set();
    E.L.filter(e => sel.includes(e.v)).forEach(e => {
      const C = e.act ? calcAct(e, r) : null;
      if (e.act && !C) return;   // falta a resposta das horas
      const fazer = (e.fazer || []).filter(f => !feitos.has(f.t)).map(f => { feitos.add(f.t); return Object.assign({}, f); });
      add({ tipo: 'coe', esp: E.id, act: !!e.act, tit: e.t, curto: e.t.charAt(0).toLowerCase() + e.t.slice(1), violado: e.vi, punido: C ? C.pu : e.pu, coimaTxt: C ? C.coima : e.coima,
        min: C ? C.min : e.min, max: C ? C.max : e.max, gravTxt: C ? C.grav : e.grav, respTxt: e.resp, ent: e.ent, notas: [e.nota].filter(Boolean).concat(C ? C.notas : []), fazer });
    });
  }

  // Matrícula estrangeira e chapas (v446): CISV (Lei 22-A/2007), RGIT (Lei 15/2001) e CE art.os 117.º, 118.º, 161.º e 162.º
  const diasUteisAtras = (n) => { const d = new Date(); while (n > 0) { d.setDate(d.getDate() - 1); if (d.getDay() % 6) n--; } return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`; };
  function anMatricula(r, add, A) {
    const estr = r.xmat && r.xmat !== 'pt';
    const isv = ['ligeiro_pass', 'ligeiro_merc', 'motociclo', 'triquadri', 'pesado_pass'].includes(r.veic);
    const ALF = 'Autoridade Tributária e Aduaneira: a alfândega da área (RGIT, art.º 52.º a)';
    const pode = (t, notas) => add(r.xval === 'sim' ? { tipo: 'nada', tit: 'Pode circular: ' + t, notas } : { tipo: 'aviso', tit: 'Só pode circular com matrícula válida. Quanto ao resto, cumpre: ' + t, notas });
    const av = (tit, notas, fazer) => add({ tipo: 'aviso', tit, notas, fazer: fazer || [] });
    const N2 = (r.xmat === 'com' ? 'Com chapas de comerciante ou de ensaio, confirmar primeiro na alfândega se este prazo se aplica.' + CONF : '');
    const NOTIF_DAV = { t: 'Notificação para apresentar a DAV na alfândega: 2 dias úteis', d: 'Ao proprietário ou legítimo detentor. Escrever: quem é e o domicílio, o veículo e a alfândega competente. Enviar cópia à alfândega (CISV, art.º 22.º n.º 1). ' + N2 };
    const NOTIF_GUIA = { t: 'Notificação para ir à alfândega pedir a guia de circulação: 2 dias úteis', d: 'Ao proprietário ou legítimo detentor, com conhecimento à alfândega mais próxima. Escrever: quem é e o domicílio, o veículo e a alfândega competente. Se não cumprir: apreensão do veículo e participação da infração (CISV, art.º 31.º n.º 3 e n.º 4). ' + N2 };
    // Infração fiscal. o: { tit, vi, al, auto, notas, fazer, semApr }
    const fiscal = (o) => {
      if (!isv || r.xele === 'sim') {
        add({ tipo: 'aviso', fisc: isv, tit: o.tit + ': coima a confirmar', fazer: o.fazer || [], notas: [
          (r.xele === 'sim' ? 'Os veículos exclusivamente elétricos' : 'Este tipo de veículo') + ' não está sujeito ao imposto sobre veículos (CISV, art.º 2.º). A coima do RGIT (art.º 109.º n.º 3) é para «veículos tributáveis»: confirmar na alfândega antes de autuar.' + CONF,
          'Mesmo sem imposto, a DAV é obrigatória para dar matrícula portuguesa ao veículo (CISV, art.º 17.º n.º 3).'].concat(o.notas || []) });
        return;
      }
      add({ tipo: 'coe', esp: 'matricula', fisc: true, tit: o.tit, curto: o.tit.charAt(0).toLowerCase() + o.tit.slice(1), violado: o.vi, punido: `RGIT (Lei 15/2001), art.º 109.º n.º 3 ${o.al}`,
        coimaTxt: '€250 a €165 000', min: 250, max: 165000, gravTxt: 'Contraordenação tributária grave (RGIT, art.º 23.º n.º 3)', respTxt: 'O proprietário ou legítimo detentor do veículo, ou quem o utiliza fora das condições', ent: ALF, auto: o.auto,
        notas: (o.notas || []).concat(['A fiscalização da circulação destes veículos cabe também à PSP e à GNR (CISV, art.º 64.º n.º 3). Se levanta o auto quem fiscaliza, ou se participa à alfândega para ela o levantar: a confirmar nos procedimentos em vigor (RGIT, art.os 57.º e 59.º).' + CONF]), fazer: o.fazer || [] });
      if (!o.semApr) av('Apreender ou só notificar? A confirmar', [
        'A lei tem duas regras, e a app mostra as duas:',
        '<b>RGIT, art.º 73.º n.º 8:</b> levantado o auto de uma infração do imposto sobre veículos, há apreensão ou imobilização imediata do veículo e apreensão dos documentos, até as obrigações fiscais estarem cumpridas.',
        o.notif2 ? '<b>CISV, art.º 22.º n.º 1:</b> notifica-se para apresentar a DAV em 2 dias úteis, seja qual for o processo de contraordenação.' : '<b>CISV:</b> o artigo desta infração não diz, por si, que o veículo é apreendido.',
        'Antes de apreender, confirmar com a alfândega ou com os procedimentos oficiais em vigor.' + CONF]);
    };

    if (estr) {
      // 1) A matrícula em si
      if (r.xval === 'caducada') {
        A.veiculo.push({ motivo: 'transitava com matrícula que já não é válida', art: '162.º n.º 1 c)', fiel: true });
        av('Matrícula estrangeira sem validade', ['O veículo é apreendido: transita com números de matrícula que não são válidos em Portugal (art.º 162.º n.º 1 c).',
          r.xmat === 'prov' ? 'Com matrícula provisória fora da validade considera-se introdução ilegal no consumo (CISV, art.º 31.º n.º 2).' : '',
          'Se há também a coima por veículo não matriculado (€600 a €3000, art.º 117.º n.º 8):' + CONF].filter(Boolean));
      } else if (r.xval === 'outra') {
        A.veiculo.push({ motivo: 'transitava com números de matrícula que não lhe correspondem ou não foram legalmente atribuídos', art: '162.º n.º 1 a)' });
        av('Matrícula de outro veículo, ou que parece falsa', ['O veículo é apreendido (art.º 162.º n.º 1 a) e fica à disposição da autoridade judicial se houver processo-crime (n.º 4).',
          'Pode haver crime de falsificação (Código Penal, art.º 256.º) ou o veículo ser furtado: verificar o número do quadro e pedir a confirmação do registo ao país de origem antes de decidir.' + CONF]);
      } else if (r.xval === 'ns') av('Confirmar a matrícula', ['Confirmar a validade, o titular e se o veículo é procurado, pelos canais de cooperação policial. Se não for válida ou não for deste veículo, o veículo é apreendido (art.º 162.º n.º 1 a) e c).']);

      // 2) Quem vive em Portugal
      if (r.xres === 'sim') {
        const PROV = 'A matrícula provisória só dá admissão temporária a quem não vive em Portugal (CISV, art.º 31.º n.º 1).';
        if (r.xrs === 'fica') {
          const pNota = r.xmat === 'fora' ? ['O veículo vem de fora da União Europeia: além do imposto sobre veículos, pode haver direitos aduaneiros e IVA. Confirmar na alfândega.'] : [];
          if (r.xdav === 'nao' && r.xent === 'mais20') fiscal({ tit: 'Veículo com matrícula estrangeira sem DAV no prazo', vi: 'CISV, art.º 20.º n.º 1 a)', al: 'b)', notif2: true, fazer: [NOTIF_DAV],
            auto: 'O veículo de matrícula estrangeira [__], do [país], entrou em território nacional em [data / data provável, por __], para aqui permanecer, e o [proprietário / legítimo detentor], residente em Portugal, não apresentou a declaração aduaneira de veículos (DAV) no prazo de 20 dias úteis.',
            notas: ['Prazo da DAV: 20 dias úteis depois da entrada do veículo em Portugal. É o mesmo para quem compra para revender: comerciante registado (CISV, art.º 18.º n.º 1), reconhecido (art.º 19.º n.º 1) ou nenhum dos dois (art.º 20.º n.º 1).',
              'Os 6 meses da admissão temporária não se aplicam: são para veículos de quem não vive em Portugal (CISV, art.º 30.º).'].concat(pNota) });
          else if (r.xdav === 'nao' && r.xent === 'ate20') av('Ainda está no prazo para apresentar a DAV', ['Tem 20 dias úteis, a contar da entrada do veículo em Portugal (CISV, art.os 18.º a 20.º). Não há infração pela falta da DAV.',
            'Se pode circular durante esse prazo, antes de apresentar a DAV: a lei não o diz claramente. Confirmar com a alfândega.' + CONF, 'Informar de que, depois da DAV, só pode circular com um exemplar dela e conduzido pelo proprietário, cônjuge ou unido de facto (CISV, art.º 22.º n.º 3).'].concat(pNota));
          else if (r.xdav === 'nao' && r.xent === 'ns') av('Falta saber quando entrou o veículo em Portugal', ['Sem a data não se sabe se passaram os 20 dias úteis da DAV. Pedir a fatura ou a declaração de venda e o documento de transporte (CISV, art.º 20.º n.º 2).',
            'Comunicar à alfândega os dados do veículo e do condutor, para controlo.' + CONF].concat(pNota));
          else if (r.xdav === 'semdoc') av('Diz que apresentou a DAV, mas não a mostra', ['O veículo só pode circular acompanhado de um exemplar da DAV (CISV, art.º 22.º n.º 3). Confirmar na alfândega se a DAV foi apresentada antes de autuar: se não foi, refaça o cálculo com «Não».' + CONF]);
          else if (r.xdav === 'sim' && r.xquem === 'dono') pode('tem DAV e conduz quem a lei permite', ['Pode circular até ao fim do prazo para pagar o imposto, com matrícula estrangeira válida e um exemplar da DAV (CISV, art.º 22.º n.º 3).']);
          else if (r.xdav === 'sim' && r.xquem === 'oper_sim') pode('veículo de comerciante, com autorização da alfândega', ['O veículo está em suspensão de imposto, até 3 anos depois da DAV. Só pode sair do armazém com autorização expressa do diretor da alfândega (CISV, art.º 18.º n.º 3 e art.º 19.º n.º 3). Confirmar as condições da autorização.']);
          else if (r.xdav === 'sim' && r.xquem === 'outro') fiscal({ tit: 'Veículo com DAV conduzido por pessoa não autorizada', vi: 'CISV, art.º 22.º n.º 3', al: 'b)',
            auto: 'O veículo de matrícula estrangeira [__], com declaração aduaneira de veículos (DAV) apresentada, era conduzido por pessoa que não é o proprietário, nem o seu cônjuge ou unido de facto.',
            notas: ['Com a DAV apresentada, só o proprietário, o cônjuge ou o unido de facto podem conduzir (CISV, art.º 22.º n.º 3).'] });
          else if (r.xdav === 'sim' && r.xquem === 'oper_nao') fiscal({ tit: 'Veículo em suspensão de imposto fora do armazém, sem autorização', vi: 'CISV, art.º 18.º n.º 3 ou art.º 19.º n.º 3', al: 'a)',
            auto: 'O veículo de matrícula estrangeira [__], em suspensão de imposto, circulava fora do local de armazenagem do operador [registado / reconhecido], sem autorização expressa do diretor da alfândega.',
            notas: ['Considera-se introdução ilegal no consumo. Comerciante registado: art.º 18.º n.º 3; comerciante reconhecido: art.º 19.º n.º 3. A regra da saída do armazém é para veículos usados.'] });
          else if (r.xdav === 'paga' && r.x60 === 'sim') pode('imposto pago e matrícula portuguesa atribuída', ['O comprovativo do pagamento, com a matrícula portuguesa anotada, permite circular sem restrições durante 60 dias a contar da atribuição da matrícula (CISV, art.º 22.º n.º 4).']);
          else if (r.xdav === 'paga' && r.x60 === 'nao') av('Passaram os 60 dias com o comprovativo do imposto', ['O comprovativo só vale 60 dias a contar da atribuição da matrícula portuguesa (CISV, art.º 22.º n.º 4). O veículo já devia ter o certificado de matrícula e as chapas portuguesas: que infração se aplica, a confirmar (art.º 85.º n.º 2 e art.º 118.º n.º 8 do Código da Estrada).' + CONF]);
        } else if (r.xrs === 'guia') pode('tem guia ou autorização da alfândega', ['Quem vive em Portugal só pode usar um veículo de matrícula estrangeira com autorização prévia da alfândega (CISV, art.º 30.º n.º 5 e art.º 40.º). Confirmar o prazo, o veículo e quem pode conduzir.']);
        else if (r.xrs === 'trab' && r.xmat === 'ue') fiscal({ tit: 'Veículo de trabalho com matrícula estrangeira, sem guia da alfândega', vi: 'CISV, art.º 39.º n.º 4', al: 'b)', semApr: true,
          fazer: [{ t: 'Conceder 10 dias úteis para apresentar a guia ou a declaração na alfândega', d: 'Na alfândega da área do local de trabalho. Dar-lhe conhecimento imediato desta diligência (CISV, art.º 34.º n.º 7, aplicável pelo art.º 39.º n.º 4).' }],
          auto: 'O condutor, residente em Portugal, utilizava em uso profissional o veículo de matrícula estrangeira [__], de [empresa / pessoa] estabelecida em [país], sem exibir a guia de circulação nem cópia da declaração enviada à alfândega.',
          notas: ['Neste caso o veículo <b>não é apreendido nem imobilizado</b> (CISV, art.º 34.º n.º 8).', 'Se mostrar cópia da declaração enviada à alfândega, com prova da entrega ou do envio, pode circular (art.º 34.º n.º 6).'] });
        else if (r.xrs === 'excep' && r.xmat === 'ue') pode('exceção prevista na lei', ['Força maior, avaria mecânica ou contrato de condução profissional, com os documentos definitivos do veículo (CISV, art.º 30.º n.º 3). Pedir prova do motivo.', 'O veículo tem de estar, ele próprio, em admissão temporária: matriculado em nome de quem não vive em Portugal e dentro dos 6 meses.']);
        else if (r.xrs === 'alug') {
          if (r.xal === 'sim') pode('carro de aluguer a sair de Portugal', ['Confirmar no contrato o dia em que acabou o aluguer anterior e os prazos: 5 dias para realugar ou devolver; 4 dias (União Europeia) ou 8 dias (fora dela) para sair (CISV, art.º 37.º n.º 2 e n.º 3).']);
          else if (r.xal === 'nao') {
            fiscal({ tit: 'Carro de aluguer estrangeiro usado por residente fora das condições', vi: 'CISV, art.º 37.º n.os 1 a 4', al: 'a)', semApr: true,
              auto: 'O condutor, residente em Portugal, utilizava o veículo de aluguer de matrícula estrangeira [__], fora das condições em que a lei o permite.',
              notas: ['É introdução ilegal no consumo: o veículo é apreendido de imediato e respondem a empresa e o utilizador (CISV, art.º 37.º n.º 4).'] });
            A.veiculo.push({ motivo: 'carro de aluguer estrangeiro usado fora das condições', art: '37.º n.º 4 do CISV' });
          }
        } else if (['outro', 'trab', 'excep'].includes(r.xrs)) {
          if (r.xmat === 'prov') av('Matrícula provisória usada por quem vive em Portugal', [PROV, 'Primeiro notifica-se; só se não cumprir é que há apreensão e participação (CISV, art.º 31.º n.º 3).'], [NOTIF_GUIA]);
          else if (r.xmat === 'fora') av('Veículo de fora da União Europeia usado por quem vive em Portugal', ['Aplicam-se as regras aduaneiras da União Europeia (CISV, art.º 30.º n.º 9). Em regra, a admissão temporária é para quem vive fora. Confirmar na alfândega antes de decidir.' + CONF]);
          else if (r.xmat === 'com') av('Chapa de comerciante ou de ensaio usada por quem vive em Portugal', ['Estas chapas só valem nas condições do país que as emitiu. Se valem em Portugal depende do país: confirmar antes de decidir.' + CONF, 'Se não for válida cá, o veículo é apreendido (art.º 162.º n.º 1 c).']);
          else if (r.xmat === 'ue') fiscal({ tit: 'Residente em Portugal a usar veículo de matrícula estrangeira sem autorização', vi: 'CISV, art.º 30.º n.º 5', al: 'b)',
            auto: 'O condutor, residente em Portugal, utilizava o veículo de matrícula estrangeira [__], de [país], sem autorização prévia da alfândega.',
            notas: ['Mesmo emprestado por alguém que vive fora, quem vive em Portugal precisa de autorização prévia da alfândega (CISV, art.º 30.º n.os 2 e 5).', 'Se afinal o veículo foi trazido para ficar em Portugal, refaça o cálculo: conta o prazo da DAV.'] });
        }
      }
      // 3) Quem vive noutro país
      if (r.xres === 'nao') {
        if (r.xmat === 'ue') {
          const DOC = 'Confirmar que o documento do veículo está em nome de quem não vive em Portugal e pedir a prova da residência do condutor (CISV, art.º 30.º n.º 1 e n.º 8).';
          if (r.xnr === 'priv') {
            if (r.xt6 === 'ate') pode('admissão temporária, até 6 meses em cada 12', [DOC, 'Conta o total dos últimos 12 meses, seguidos ou não.']);
            else if (r.xt6 === 'ns') av('Falta saber há quanto tempo está em Portugal', ['O limite é de 6 meses em cada período de 12, seguidos ou não (CISV, art.º 30.º n.º 1). Ajuda a saber: bilhetes, recibos, contrato de trabalho ou de arrendamento, fiscalizações anteriores.', DOC]);
            else if (r.xt6 === 'mais') fiscal({ tit: 'Veículo de matrícula estrangeira há mais de 6 meses em Portugal', vi: 'CISV, art.º 30.º n.º 1', al: 'b)', notif2: true, fazer: [Object.assign({}, NOTIF_DAV, { d: NOTIF_DAV.d + 'Se não quiser ficar com o veículo em Portugal, pode levá-lo para fora: só com controlo da alfândega e depois de tratada a contraordenação (CISV, art.º 32.º n.º 2).' })],
              auto: 'O veículo de matrícula estrangeira [__], de [país], de pessoa não residente em Portugal, permaneceu em território nacional mais de seis meses num período de 12 meses, conforme [elementos que o provam].',
              notas: ['Depois de acabar a admissão temporária, tem 10 dias úteis para apresentar a DAV se quiser ficar com o veículo em Portugal (CISV, art.º 20.º n.º 1 b).', 'Se o condutor já vive em Portugal há 185 dias ou mais no ano civil, refaça o cálculo como residente (art.º 30.º n.º 6).'] });
          } else if (r.xnr === 'prof') pode('uso profissional por conta de quem está noutro país', ['Não precisa de guia da alfândega. Tem de mostrar os documentos do veículo, com matrícula de série normal em nome de quem está estabelecido noutro Estado-membro, e a prova de que vive noutro Estado-membro (CISV, art.º 39.º n.º 1 e n.º 3).', 'Não pode servir, no essencial, para uso permanente em Portugal.']);
          else if (r.xnr === 'alug') pode('carro de aluguer usado por quem não vive em Portugal', ['Pedir o contrato de aluguer: quem alugou não pode viver nem estar estabelecido em Portugal (CISV, art.º 37.º n.º 1).']);
          else if (r.xnr === 'missao') {
            if (r.xguia === 'sim') pode('missão, estágio ou estudo, com guia', ['Pelo tempo necessário para acabar a missão, o estágio ou o estudo (CISV, art.º 34.º n.º 1 e art.º 40.º n.º 1).']);
            else if (r.xguia === 'nao') av('Missão, estágio ou estudo sem guia da alfândega', ['O pedido à alfândega faz-se nos 30 dias depois da entrada em Portugal (CISV, art.º 34.º n.º 3) e a circulação faz-se com guia (art.º 40.º n.º 1).', 'Se ainda está nesses 30 dias, não há infração pela falta do pedido. Passado o prazo, pode aplicar-se a regra geral dos 6 meses em cada 12 ou haver infração: confirmar com a alfândega.' + CONF]);
          } else if (r.xnr === 'front') {
            if (r.xguia === 'sim') pode('trabalhador transfronteiriço, com guia ou declaração', ['No trajeto regular entre a casa em Espanha e o trabalho em Portugal (CISV, art.º 34.º n.os 2, 5 e 6).']);
            else if (r.xguia === 'nao') fiscal({ tit: 'Trabalhador transfronteiriço sem guia nem declaração', vi: 'CISV, art.º 34.º n.os 4 a 7', al: 'b)', semApr: true,
              fazer: [{ t: 'Conceder 10 dias úteis para apresentar a guia ou a declaração na alfândega', d: 'Na alfândega da área do local de trabalho. Dar-lhe conhecimento imediato desta diligência (CISV, art.º 34.º n.º 7).' }],
              auto: 'O condutor, residente em Espanha e a trabalhar em Portugal, utilizava o veículo de matrícula [__] sem exibir a guia de circulação nem cópia da declaração enviada à alfândega.',
              notas: ['Neste caso o veículo <b>não é apreendido nem imobilizado</b> (CISV, art.º 34.º n.º 8).'] });
          } else if (r.xnr === 'outro') av('Fora dos casos de admissão temporária mais comuns', ['Se o veículo foi trazido para ficar ou ser vendido em Portugal, a DAV tem de ser apresentada em 20 dias úteis (CISV, art.º 20.º). Feiras, exposições e testes: até 90 dias, com pedido à alfândega (art.º 38.º). Veículos de diplomatas e de funcionários europeus têm regras próprias (art.os 35.º e 36.º).', 'Confirmar com a alfândega antes de decidir.' + CONF]);
        } else if (r.xmat === 'prov') {
          if (r.xt90 && r.xguia === 'sim' && r.xt90 === 'ate' && r.xval === 'sim') pode('matrícula provisória, com guia', ['Até 90 dias depois da entrada em Portugal, enquanto a matrícula for válida, e conduzido pelo proprietário ou legítimo detentor que não viva em Portugal (CISV, art.º 31.º n.º 1 e n.º 2).']);
          else if (r.xt90 && (r.xguia === 'nao' || r.xt90 === 'mais')) av(r.xt90 === 'mais' ? 'Matrícula provisória há mais de 90 dias em Portugal' : 'Matrícula provisória sem guia da alfândega', ['O limite é de 90 dias depois da entrada em Portugal, com guia de circulação da alfândega (CISV, art.º 31.º n.º 1 e art.º 40.º n.º 1).',
            'Primeiro notifica-se; só se não cumprir é que há apreensão e participação (CISV, art.º 31.º n.º 3).'], [NOTIF_GUIA]);
          else if (r.xt90 === 'ns') av('Falta saber há quanto tempo está em Portugal', ['O limite é de 90 dias depois da entrada, e só enquanto a matrícula provisória for válida (CISV, art.º 31.º).']);
        } else if (r.xmat === 'fora') av('Veículo de fora da União Europeia, de quem não vive em Portugal', ['A admissão temporária segue as regras aduaneiras da União Europeia, e não os prazos do CISV (art.º 30.º n.º 9). Confirmar na alfândega o prazo e as condições.' + CONF]);
        else if (r.xmat === 'com') av('Chapa de comerciante ou de ensaio de outro país', ['Estas chapas só valem nas condições do país que as emitiu. Se valem em Portugal depende do país: confirmar antes de decidir.' + CONF, 'Se não for válida cá, o veículo é apreendido (art.º 162.º n.º 1 c).']);
      }
    }

    // 4) Chapas (qualquer matrícula)
    const CH = { gasta: ['Chapa de matrícula que não se lê bem', 'A chapa de matrícula [da frente / da retaguarda / da frente e da retaguarda] encontrava-se [gasta / apagada / suja / partida], sem permitir ler o número completo.'],
      tapada: ['Chapa de matrícula tapada, no todo ou em parte', 'A chapa de matrícula [da frente / da retaguarda] encontrava-se [total / parcialmente] tapada por [carga / elemento do veículo: __].'],
      modelo: ['Chapa de matrícula fora das regras', 'A chapa de matrícula [da frente / da retaguarda] não cumpria as regras quanto a [modelo / cor / dimensões / colocação]: [__].'],
      falta: ['Veículo matriculado sem chapa de matrícula', 'O veículo transitava sem a chapa de matrícula [da frente / da retaguarda / da frente e da retaguarda].'] }[r.xchapa];
    if (CH && (r.xchapa === 'falta' || r.xfacil)) {
      const f = r.xfacil === 'sim' && r.xchapa !== 'falta', falta = r.xchapa === 'falta';
      const notas = ['Responde o titular do documento do veículo (art.º 135.º n.º 3 b).'];
      if (estr) notas.push('O Código da Estrada exige chapas «nos termos fixados em regulamento» (art.º 118.º n.º 8). O modelo e a cor de uma chapa estrangeira são os do país que a emitiu: o que se verifica é se existe e se se lê. Aplicar o modelo português a uma chapa estrangeira não é correto.' + (r.xchapa === 'modelo' ? CONF : ''));
      else if (r.xchapa === 'tapada') notas.push('A chapa não pode ficar total ou parcialmente encoberta (Regulamento aprovado pelo DL 54/2005, art.º 7.º n.º 5).');
      if (falta) {
        notas.push('O veículo é apreendido por transitar sem chapas de matrícula (art.º 162.º n.º 1 b). Se faltar só uma das duas: se há apreensão do veículo, a confirmar.' + CONF);
        A.veiculo.push({ motivo: 'transitava sem chapas de matrícula', art: '162.º n.º 1 b)' });
      }
      add({ tipo: 'co', cod: falta ? '1.86.118.08.03' : f ? '1.86.118.08.02' : '1.86.118.08.01', auto: CH[1], tit: CH[0], curto: CH[0].charAt(0).toLowerCase() + CH[0].slice(1),
        violado: 'Art.º 118.º n.º 8', punido: 'Art.º 118.º n.º 10' + (f ? ' e art.º 161.º n.º 6' : ''), min: f ? 60 : 120, max: f ? 300 : 600, grav: 'leve', resp: 'titular', notas,
        fazer: falta ? [] : [{ t: 'Auto de apreensão do documento do veículo, por causa da chapa', d: 'Art.º 161.º n.º 1 h); com ele apreendem-se os outros documentos do veículo (n.º 2).' + (A.veiculo.length ? ' O veículo também é apreendido: faz-se um só auto para os documentos.' : '') }]
          .concat(A.veiculo.length ? [] : [f ? { t: 'Guia para apresentar o veículo com a chapa reparada em posto policial: até 8 dias', d: 'Art.º 161.º n.º 6. A coima fica reduzida a metade.' } : { t: 'Guia de substituição do documento do veículo', d: 'Pelo prazo e nas condições que nela se indicam (art.º 161.º n.º 3).' }]) });
    }

    // 5) Seguro e inspeção de um veículo estrangeiro
    if (estr && r.xres) add({ tipo: 'nada', tit: 'Seguro e inspeção de veículo estrangeiro: que documentos valem', notas: [
      r.xmat === 'fora' ? '<b>Seguro:</b> a «carta verde» válida ou, se o país não aderiu ao sistema, um seguro de fronteira (DL 291/2007, art.º 28.º n.º 1 b) a e).'
        : '<b>Seguro:</b> a «carta verde» válida ou outro comprovativo do seguro obrigatório emitido nesse país, também em formato eletrónico se a lei desse país o permitir (DL 291/2007, art.º 28.º n.º 1 b) e art.º 29.º n.º 14).',
      r.xmat === 'fora' ? '<b>Inspeção:</b> a lei só reconhece de forma expressa a inspeção feita noutro Estado-membro da União Europeia (DL 144/2012, art.º 9.º n.º 4). Veículo de fora da União: confirmar.' + CONF
        : '<b>Inspeção:</b> o comprovativo da inspeção feita noutro Estado-membro é aceite, se o veículo circular legalmente em Portugal (DL 144/2012, art.º 9.º n.º 4).',
      'Se não mostrar os documentos, ou se não houver seguro ou inspeção, volte à 1.ª pergunta e marque também «🛡️ Seguro» ou «🔧 Inspeção». Um seguro estrangeiro pode não aparecer na consulta portuguesa: isso não prova que não existe.' + CONF] });
  }

  // Detetor de radar (art.º 84.º n.º 3 e n.º 5)
  function anDetetor(r, add) {
    if (ehVel(r.veic) && !r.drem) r = Object.assign({}, r, { drem: 'sim' });   // velocípede: não há DIV, retira-se o aparelho
    if (!r.drem) return;
    const fazer = [{ t: 'Auto de apreensão do aparelho (detetor ou perturbador)', d: r.drem === 'sim' ? 'Retirar e apreender de imediato (art.º 84.º n.º 5). Perda do objeto a favor do Estado; destino dos objetos: OP 1427/2004.' + ORI : 'Quando for retirado (art.º 84.º n.º 5).' }];
    if (r.drem === 'nao') fazer.unshift({ t: 'Auto de apreensão do documento do veículo (DIV), até à remoção e apreensão do aparelho', d: 'Art.º 84.º n.º 5; com o DIV apreendem-se os outros documentos do veículo (art.º 161.º n.º 2).' },
      { t: 'Guia de substituição do DIV: para os percursos necessários a retirar o aparelho', d: 'Art.º 161.º n.º 5 (aplicável pelo art.º 84.º n.º 5).' });
    add({ tipo: 'co', cod: '1.90.084.03.01', tit: 'Detetor ou perturbador de radar instalado ou em uso', curto: 'detetor de radar', violado: 'Art.º 84.º n.º 3', punido: 'Art.º 84.º n.º 5',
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
    // Códigos 1.90.082.03.NN (prints do dono): blocos de 8 por veículo; os não vistos nos prints ficam «a confirmar»
    const tipoV = r.veic === 'triquadri' ? r.ktq : r.veic;
    if (r.veic === 'triquadri' && Q.length && !tipoV) return;
    const bloco = { ciclomotor: 0, motociclo: 8, triciclo: 16, quadriciclo: 24 }[tipoV];
    const nomeV = { ciclomotor: 'ciclomotor', motociclo: 'motociclo', triciclo: 'triciclo', quadriciclo: 'quadriciclo' }[tipoV];
    // Todos os 32 códigos conferidos nos prints do dono (v374)
    const codK = (g, off) => g + '.90.082.03.' + String(bloco + off).padStart(2, '0');
    const OFF = { sem: 1, incorreto: 2, ajuste: 3 };
    const TXT = { sem: 'sem capacete', incorreto: 'com uso incorreto do capacete', ajuste: 'com o capacete não ajustado ou desapertado' };
    const AUTO = (quem, m) => m === 'sem' ? `O ${quem} ${nomeV} não fazia uso de capacete de modelo oficialmente aprovado.`
      : m === 'incorreto' ? `O ${quem} ${nomeV} fazia uso incorreto do capacete de modelo oficialmente aprovado, [__].`
      : `O ${quem} ${nomeV} fazia uso de capacete de modelo oficialmente aprovado sem que o mesmo se encontrasse devidamente ajustado e apertado.`;
    if (Q.includes('condutor')) {
      const m = r.kmc || 'sem';
      add(Object.assign({}, base, { tit: 'Condutor ' + TXT[m], curto: 'condutor ' + TXT[m], grav: 'leve', resp: 'condutor', cod: codK(1, OFF[m]), auto: AUTO('condutor do', m) }));
    }
    if (Q.includes('adulto')) {
      const m = r.kma || 'sem';
      add(Object.assign({}, base, { tit: 'Passageiro adulto ' + TXT[m], curto: 'passageiro adulto ' + TXT[m], grav: 'leve', resp: 'passageiro', nAutos: 1, cada: 'passageiro', cod: codK(1, OFF[m] + 3), auto: AUTO('passageiro transportado no', m),
        notas: ['O passageiro adulto responde pela sua infração (art.º 135.º n.º 1).'] }));
    }
    if (Q.includes('menor')) { const ini = r.kmi === 'inimputavel'; const qm = ini ? 'inimputável' : 'menor';
      add(Object.assign({}, base, { tit: 'Passageiro ' + qm + ' sem capacete', curto: 'passageiro ' + qm + ' sem capacete', grav: 'grave', gravTxt: 'Art.º 145.º n.º 1 p)', resp: 'condutor', pontosMais: false,
      cod: codK(2, ini ? 8 : 7), auto: `O condutor do ${nomeV} transportava passageiro ${qm} sem que este fizesse uso de capacete de modelo oficialmente aprovado.`,
      notas: ['Responde o condutor (art.º 135.º n.º 7 d).'] })); }
  }

  // Veículo sem os cintos com que foi aprovado (art.º 114.º n.º 5 e n.º 6)
  function anCintosInst(r, add, A) {
    A.veiculo.push({ motivo: 'veículo sem os cintos de segurança com que foi aprovado, até ser aprovado em inspeção extraordinária', art: '114.º n.º 6 e art.º 162.º n.º 1 j)', fiel: true });
    add({ tipo: 'co', tit: 'Veículo sem os cintos de segurança instalados (ou que não funcionam)', curto: 'veículo sem cintos instalados', violado: 'Art.º 114.º n.º 5', punido: 'Art.º 114.º n.º 6',
      min: 250, max: 1250, grav: 'leve', resp: 'titular',
      info: ['O veículo fica apreendido até ser aprovado numa inspeção extraordinária (art.º 114.º n.º 6 e art.º 116.º n.º 2).'],
      notas: ['Um sistema que não funciona conta como falta (art.º 114.º n.º 2), salvo avaria ocasional e imprevisível devidamente justificada.',
        'Também art.º 5.º do DL 170-A/2014. Responde o titular do documento do veículo, porque respeita às condições de admissão do veículo ao trânsito (art.º 135.º n.º 3 b): a confirmar.' + CONF] });
  }

  function anTelemovel(r, add) {
    if (r.tmarcha === 'nao') { add({ tipo: 'nada', tit: 'Telemóvel: sem infração ao art.º 84.º n.º 1', notas: ['A proibição é «durante a marcha do veículo».'] }); return; }
    if (r.tmodo === 'auricular') { add({ tipo: 'nada', tit: 'Telemóvel: sem infração (exceção do art.º 84.º n.º 2 a)', notas: ['Aparelho com um só auricular ou microfone com alta voz, sem manuseamento continuado.'] }); return; }
    if (r.tmodo === 'ensino') { add({ tipo: 'nada', tit: 'Telemóvel: sem infração (exceção do art.º 84.º n.º 2 b)', notas: ['Aparelhos usados no ensino da condução e no exame, nos termos do regulamento.'] }); return; }
    if (!r.tmodo) return;
    add({ tipo: 'co', tit: r.tmodo === 'auscultadores' ? 'Condução com auscultadores' : 'Uso de telemóvel ou aparelho durante a marcha', curto: r.tmodo === 'auscultadores' ? 'condução com auscultadores' : 'uso de telemóvel durante a marcha',
      violado: 'Art.º 84.º n.º 1', punido: 'Art.º 84.º n.º 4', min: 250, max: 1250, grav: 'grave', gravTxt: 'Art.º 145.º n.º 1 n)', resp: 'condutor', pontosMais: true,
      notas: r.tmarcha === 'transito' ? ['Veículo parado por causa do trânsito (ex.: semáforo vermelho): o condutor continua no exercício da condução, por isso é «durante a marcha do veículo».' + DONO] : [] });
  }

  function anCinto(r, add) {
    const Q = Array.isArray(r.cquem) ? r.cquem : [];
    // Códigos 1.90.082.01.NN (prints do dono): +8 quando é «outro dispositivo de segurança» em vez do cinto
    const disp = m => m === 'dsem' || m === 'dinc', incor = m => m === 'inc' || m === 'dinc';
    const codC = (g, n, m) => { const k = n + (disp(m) ? 8 : 0); const c = g + '.90.082.01.' + String(k).padStart(2, '0'); return [15, 16].includes(k) ? c + ' (a confirmar: sem print deste código)' : c; };
    const oQue = m => disp(m) ? 'dispositivo de segurança [__] com que o veículo está equipado' : 'cinto de segurança';
    const txt = m => ({ sem: 'sem cinto de segurança', inc: 'com uso incorreto do cinto', dsem: 'sem dispositivo de segurança', dinc: 'com uso incorreto de dispositivo de segurança' }[m]);
    const autoUso = (quem, m) => incor(m) ? `${quem} fazia uso incorreto do ${oQue(m)}, [__].` : `${quem} não fazia uso do ${oQue(m)}.`;
    const bC = { tipo: 'co', violado: 'Art.º 82.º n.º 1', punido: 'Art.º 82.º n.º 7', min: 120, max: 600 };
    if (Q.includes('condutor')) { const m = r.ccm || 'sem';
      add(Object.assign({}, bC, { tit: 'Condutor ' + txt(m), curto: 'condutor ' + txt(m), grav: 'leve', resp: 'condutor', cod: codC(1, incor(m) ? 2 : 1, m), auto: autoUso('O condutor do veículo a motor', m) })); }
    if (Q.includes('adulto')) {
      const n = Math.max(1, Math.round(r.cadn || 1)), m = r.cam || 'sem';
      add(Object.assign({}, bC, { tit: (n > 1 ? `${n} passageiros adultos ` : 'Passageiro adulto ') + txt(m), curto: (n > 1 ? 'passageiros adultos ' : 'passageiro adulto ') + txt(m),
        grav: 'leve', resp: 'passageiro', nAutos: n, cada: 'passageiro', cod: codC(1, incor(m) ? 4 : 3, m), auto: autoUso('O passageiro transportado no veículo a motor', m),
        notas: ['Responde o próprio passageiro (art.º 135.º n.º 1): um auto por cada passageiro, em nome dele.'] }));
    }
    if (Q.includes('menor')) {
      const n = Math.max(1, Math.round(r.cmenn || 1)), m = r.cmm || 'sem', ini = r.cmi === 'inimputavel', qm = ini ? 'inimputável' : 'menor', qms = ini ? 'inimputáveis' : 'menores';
      const gr = !incor(m);
      add(Object.assign({}, bC, { tit: (n > 1 ? `${n} passageiros ${qms} ` : `Passageiro ${qm} `) + txt(m), curto: (n > 1 ? `passageiros ${qms} ` : `passageiro ${qm} `) + txt(m),
        grav: gr ? 'grave' : 'leve', gravTxt: gr ? 'Art.º 145.º n.º 1 p)' : undefined, resp: 'condutor', pontosMais: false, nAutos: n, cada: 'passageiro ' + qm,
        cod: codC(gr ? 2 : 1, (incor(m) ? 7 : 5) + (ini ? 1 : 0), m),
        auto: incor(m) ? `O condutor do veículo a motor transportava passageiro ${qm} que fazia uso incorreto do ${oQue(m)}, [__].` : `O condutor do veículo a motor transportava passageiro ${qm} sem que este fizesse uso do ${oQue(m)}.`,
        notas: ['Responde o condutor que permitiu (art.º 135.º n.º 7 d).'].concat(n > 1 ? ['Um auto por cada passageiro ' + qm + '.' + DONO] : [],
          gr ? ['Pontos: −2 (art.º 148.º n.º 1 a). O art.º 148.º só dá 3 pontos ao álcool, telemóvel, velocidade em zona de coexistência e ultrapassagem junto a passadeiras.'] : ['Uso incorreto: leve (o art.º 145.º n.º 1 p) fala só em «sem que estes façam uso»).']) }));
    }
    if (!Q.includes('crianca')) return;
    const n = Math.max(1, Math.round(r.cnumn || 1));
    const n5 = ['taxi', 'tvde', 'publico', 'doentes'].includes(r.uso);
    const base = { min: 120, max: 600, nAutos: n, cada: 'criança', resp: 'condutor', punido: 'Art.º 55.º n.º 6', curto: n > 1 ? 'transporte de crianças' : 'transporte de criança',
      notas: ['Responde o condutor (art.º 135.º n.º 7 d).', 'A coima é por cada criança (art.º 55.º n.º 6): um auto por cada criança.' + DONO] };
    const notaLeve = 'Leve: não está nas listas das graves nem das muito graves (art.º 145.º e 146.º).';
    const comLeve = (o, x) => Object.assign({}, base, o, { grav: 'leve', notas: base.notas.concat([notaLeve], x && x.notaExtra ? [x.notaExtra] : []) });
    if (n5) {
      const tipoT = r.uso === 'tvde' ? 'ao transporte individual e remunerado de passageiros em veículo descaracterizado a partir de plataforma eletrónica (TVDE)' : r.uso === 'doentes' ? 'ao transporte de doentes' : 'ao transporte público de passageiros';
      if (r.cprob === 'frente') add(comLeve({ tipo: 'co', tit: n > 1 ? `${n} crianças no banco da frente, em transporte público, táxi, TVDE ou de doentes` : 'Criança no banco da frente, em transporte público, táxi, TVDE ou de doentes', violado: 'Art.º 55.º n.º 5',
        cod: r.uso === 'tvde' ? '1.90.055.05.02' : r.uso === 'doentes' ? '1.90.055.05.03' : r.uso === 'taxi' ? '1.90.055.05.01 (a confirmar no táxi)' : '1.90.055.05.01',
        auto: `O condutor transportava ${n > 1 ? n + ' crianças' : 'uma criança'} com menos de 12 anos de idade e altura inferior a 135 cm no banco da frente de automóvel destinado ${tipoT}.` }, r.uso === 'taxi' ? { notaExtra: 'Táxi: o código 1.90.055.05.01 fala em «transporte público de passageiros»; se o táxi entra aí está a confirmar.' + CONF } : {}));
      else add({ tipo: 'nada', tit: 'Crianças: sem infração (exceção do art.º 55.º n.º 5)', notas: ['Nestes veículos as crianças podem ser transportadas sem cumprir os n.os 1 a 4, desde que não vão nos bancos da frente.'] });
      return;
    }
    const cr = n > 1 ? n + ' crianças' : 'uma criança';
    if (r.cprob === 'def_sem' || r.cprob === 'def_presc') { add(Object.assign({}, base, { tipo: 'co', tit: r.cprob === 'def_sem' ? 'Criança com deficiência grave sem o assento adaptado e prescrito por médico' : 'Criança com deficiência grave em assento não prescrito por médico da especialidade',
      violado: 'Art.º 55.º n.º 4', grav: 'grave', gravTxt: 'Art.º 145.º n.º 1 p)', pontosMais: false, cod: r.cprob === 'def_sem' ? '2.90.055.04.01' : '2.90.055.04.02',
      auto: `O condutor transportava ${cr} com menos de 12 anos de idade e altura inferior a 135 cm, com deficiência que apresenta condições graves de origem [neuromotora / metabólica / degenerativa / congénita / __], em automóvel equipado com cintos de segurança, ` + (r.cprob === 'def_sem' ? 'sem utilizar assento, cadeira ou outro sistema de retenção que tenha em conta as suas necessidades específicas e seja prescrito por médico da especialidade.' : 'utilizando [assento / cadeira / sistema de retenção] não prescrito por médico da especialidade.') })); return; }
    if (r.cprob === 'sem_sistema') { add(Object.assign({}, base, { tipo: 'co', tit: n > 1 ? `${n} crianças sem sistema de retenção homologado e adequado` : 'Criança sem sistema de retenção homologado e adequado', violado: 'Art.º 55.º n.º 1', grav: 'grave', gravTxt: 'Art.º 145.º n.º 1 p)', pontosMais: false,
      cod: '2.90.055.01.01', auto: `O condutor transportava ${cr} com menos de 12 anos de idade e altura inferior a 135 cm, em automóvel equipado com cintos de segurança, sem estar segura por sistema de retenção homologado e adaptado ao seu tamanho e peso.`,
      notas: base.notas.concat(['Exceção: criança com deficiência grave, em assento prescrito por médico da especialidade (art.º 55.º n.º 4).']) })); return; }
    if (r.cprob === 'frente') {
      if (r.cfrente === 'a' || r.cfrente === 'b') { add({ tipo: 'nada', tit: `Crianças: sem infração no lugar da frente (exceção do art.º 55.º n.º 2 ${r.cfrente})`, notas: ['Continua obrigatório o sistema de retenção homologado e adequado (art.º 55.º n.º 1).'] }); return; }
      const FR = {
        f3fr: ['com menos de 3 anos, cadeirinha virada para a frente', '1.90.055.02.01', `O condutor transportava ${cr} com idade inferior a 3 anos no banco da frente de automóvel equipado com cintos de segurança, em sistema de retenção virado para a frente.`],
        f3air: ['com menos de 3 anos, virada para trás com o airbag ativado', '1.90.055.02.02', `O condutor transportava ${cr} com idade inferior a 3 anos no banco da frente de automóvel equipado com cintos de segurança, em sistema de retenção virado para a retaguarda, encontrando-se ativada a almofada de ar frontal no lugar do passageiro.`],
        f12: ['com 3 anos ou mais, havendo banco de trás com cintos', '1.90.055.02.03', `O condutor transportava ${cr} com idade igual ou superior a 3 anos e inferior a 12 anos e altura inferior a 135 cm no banco da frente de automóvel equipado com cintos de segurança no banco da retaguarda.`]
      }[r.cfrente];
      if (FR) add(comLeve({ tipo: 'co', tit: (n > 1 ? `${n} crianças no banco da frente` : 'Criança no banco da frente') + ' — ' + FR[0], violado: 'Art.º 55.º n.º 2', cod: FR[1], auto: FR[2] }));
      else if (r.cfrente === 'nenhuma') add(comLeve({ tipo: 'co', tit: n > 1 ? `${n} crianças no banco da frente, sem exceção aplicável` : 'Criança no banco da frente, sem exceção aplicável', violado: 'Art.º 55.º n.º 2' }));
      return;
    }
    if (r.cprob === 'menos3_semcintos') add(comLeve({ tipo: 'co', tit: n > 1 ? `${n} crianças com menos de 3 anos em automóvel sem cintos` : 'Criança com menos de 3 anos em automóvel sem cintos', violado: 'Art.º 55.º n.º 3',
      cod: '1.90.055.03.01', auto: `O condutor transportava ${cr} com idade inferior a 3 anos em automóvel não equipado com cintos de segurança.` }));
  }

  function anSeguro(r, add, A) {
    if (r.sseg === 'nao_existe') {
      const am = automovelOuMoto(r.veic);
      add({ tipo: 'co', cod: am ? '2.86.150.01.02' : '2.86.150.01.01', tit: 'Circulação sem seguro de responsabilidade civil', curto: 'circulação sem seguro', violado: 'Art.º 150.º n.º 1', punido: 'Art.º 150.º n.º 2',
        min: am ? 500 : 250, max: am ? 2500 : 1250, grav: 'grave', gravTxt: 'Art.º 145.º n.º 2 a)', resp: 'titular',
        sancao: 'Inibição de conduzir de 1 mês a 1 ano, ou apreensão do veículo pelo mesmo tempo se o responsável não tiver carta ou for uma empresa (art.º 145.º n.º 2 a) e art.º 147.º n.º 2 e n.º 3)',
        pontos: 'Pontos: a confirmar (o responsável é o titular do documento do veículo)',
        notas: ['Também é sem seguro se o seguro que existe é do dono anterior, depois do dia da venda (o contrato não passa para o novo dono: DL 291/2007, art.º 21.º n.º 1).' + ORI,
          'Se o condutor tiver de estar coberto por seguro de garagista e o veículo não for dele, não há apreensão do veículo.' + ORI,
          'Se houve acidente, a apreensão do veículo mantém-se até estarem pagas as indemnizações ou prestada caução no valor mínimo do seguro obrigatório (art.º 162.º n.º 6), salvo se pagas pelo Fundo de Garantia Automóvel (n.º 7).'] });
      A.veiculo.push({ motivo: 'circulação sem seguro', art: '162.º n.º 1 f)', fiel: true });
      return;
    }
    if (r.sseg === 'nao_local') { add({ tipo: 'nada', tit: 'Seguro: o condutor não se encontra no local', notas: ['Não se pode pedir o certificado de seguro. Confirmar no portal da ASF: se não existir seguro válido, escolher «Não existe seguro válido» (auto indireto ao titular, art.º 150.º).'] }); return; }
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
      else if (e === 'conf') add({ tipo: 'aviso', tit: 'Fotocópia da ficha de inspeção: a confirmar', notas: ['As orientações não coincidem: umas admitem que a ficha seja cópia, outras não. Confirmar antes de autuar.' + CONF] });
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
    if (N.veiculo.length && !ehVel(r.veic)) N.divMotivos.push('161');   // os velocípedes não têm DIV   // com o veículo apreendido, apreende-se o DIV (art.º 161.º n.º 1 e)
    N.semCarta = N.cartaMotivos.length > 0 && (HAB_SEM_CARTA.includes(r.hab) || r.hab === 'nao_precisa' || (r.hab === 'estrangeira' && (r.habest5 === 'invalida' || (r.habest5 === 'caducada' && r.habcad !== 'menos10'))));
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
      ? { t: 'Guia de condução (em vez da carta): válida pelo tempo julgado necessário', d: 'Art.º 159.º n.º 2, renovável quando houver motivo justificado. Há orientações que indicam 30 dias.' + CONF + (m.includes('173') || m.includes('174') ? ' Com a carta apreendida também por falta de depósito ou coimas antigas: que guia se passa, a confirmar.' + CONF : '') }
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
  // Junta os documentos dos avisos por finalidade: { tipo, nome, L: [{ nome, motivos, app, garantia, tambemVerif }] }.
  // Cada documento entra num só aviso; se for para apreender, vai no aviso de apreensão (a entrega serve também para o verificar).
  function gruposAviso(aviso) {
    const chave = (d) => /^documento do veículo/.test(d) ? 'div' : d;
    const porDoc = [];
    (aviso || []).forEach(a => {
      const k = chave(a.doc), tipo = a.tipo || 'verif';
      let d = porDoc.find(x => x.k === k);
      if (!d) { d = { k, nome: a.doc, tipos: [], motivos: [], app: false, garantia: false }; porDoc.push(d); }
      else if (a.doc.length > d.nome.length) d.nome = a.doc;
      if (!d.tipos.includes(tipo)) d.tipos.push(tipo);
      if (!d.motivos.includes(a.motivo)) d.motivos.push(a.motivo);
      if (a.app) d.app = true;
      if (a.garantia) d.garantia = true;
    });
    const G = [{ tipo: 'apre', nome: 'apreensão', L: [] }, { tipo: 'verif', nome: 'confirmação', L: [] }];
    porDoc.forEach(d => { d.tambemVerif = d.tipos.length > 1; (d.tipos.includes('apre') ? G[0] : G[1]).L.push(d); });
    return G.filter(g => g.L.length);
  }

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
      F.push({ t: `Auto de notícia por contraordenação${condAusente(r) ? ' indireto' : ''}${n > 1 ? ` (× ${n}, um por cada ${x.cada || 'passageiro'})` : ''}`,
        d: `${maiuscula(x.curto || x.tit)} — infringido: ${doCE(x.violado)}; pune: ${doCE(x.punido)}; coima de ${eur(x.min)} a ${eur(x.max)}${n > 1 ? ' cada' : ''}${x.cod ? `; código ${x.cod}${x.codNota ? ' (a confirmar)' : ''}` : ''}.` });
    });
    A.itens.filter(x => x.tipo === 'coe').forEach(x => F.push({ t: 'Auto de notícia por contraordenação',
      d: `${maiuscula(x.curto)} — infringido: ${x.violado}; pune: ${x.punido}; coima de ${x.coimaTxt}. Responde: ${x.respTxt}. Enviar a: ${x.ent}.` }));
    if (condAusente(r) && cos.length) {
      F.push({ t: 'Destacável deixado na viatura', d: 'Um auto de notícia por contraordenação indireto por cada infração, levantado ao titular do documento do veículo (art.º 171.º n.º 2). Deixa-se o destacável na viatura. Não há depósito nem apreensões no local.' });
      if (cos.some(x => (x.info || []).some(i => /removido/.test(i)))) F.push({ t: 'Remoção do veículo (reboque), se for necessário', d: 'Aciona-se o reboque e a viatura é removida (art.º 164.º; Portaria n.º 1424/2001).' });
    }
    // Crime: um só «Auto de notícia por detenção pelo crime de: …» (a pedido do dono, v376); a constituição de arguido, o TIR e a notificação para tribunal fazem parte dele
    if (crimes.length) {
      const nomes = crimes.map(x => x.curto || x.tit);
      const lista = nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] : nomes[0];
      F.push({ t: `Auto de notícia por detenção pelo crime de: ${lista}`,
        d: crimes.map(x => `${maiuscula(x.curto || x.tit)} — infringido: ${x.violado}; pune: ${x.punido}.`).join(' ') +
          ' Inclui o auto de constituição de arguido, com leitura dos direitos e deveres processuais (Código de Processo Penal, art.º 58.º e art.º 61.º), o termo de identidade e residência (TIR) e a notificação para comparecer em tribunal. Seguir os procedimentos oficiais em vigor.' });
    }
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
      F.push({ t: 'Auto de apreensão do veículo', d: `${maiuscula(juntar(N.veiculo.map(v => `${v.motivo} (art.º ${v.art})`)))}.${N.veiculo.some(v => v.dono) ? DONO : ''}${ehVel(r.veic) ? ' Velocípede: não há documento do veículo. Quem se notifica, e se se aplica o prazo de 90 dias do art.º 162.º, fica a confirmar.' + CONF : ' Notificar o titular do documento do veículo, mesmo que não seja o condutor: se não regularizar a situação em 90 dias, por negligência, perde o veículo a favor do Estado (art.º 162.º n.º 2 e n.º 3).'}`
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
      : r.hab === 'nao_precisa' ? 'Velocípede sem carta: se não prestar o depósito, não há título de condução para apreender (art.º 173.º n.º 4 a). O que fazer nesse caso:' + CONF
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

    // 5) Avisos de apresentação (indicação do dono, v358): um aviso por finalidade.
    //    Para apreensão e para confirmação são avisos separados; dentro de cada um, diz-se quantos documentos leva.
    const G = gruposAviso(aviso);
    G.forEach((g, i) => {
      const n = g.L.length, apre = g.tipo === 'apre';
      let d = G.length > 1 ? `São <b>${G.length} avisos separados</b>: um para <b>apreensão</b> e outro para <b>confirmação</b> (não se juntam no mesmo aviso). Este é o aviso ${i + 1}, para <b>${g.nome}</b>. ` : '';
      d += n > 1 ? `Um só aviso com <b>${n} documentos</b>: ${juntar(g.L.map(x => x.nome))}. ` : `Leva <b>1 documento</b>: ${g.L[0].nome}. `;
      const mesmos = g.L.every(x => x.motivos.join('|') === g.L[0].motivos.join('|'));
      d += mesmos ? `Para ${g.L[0].motivos.join('; ')}.` : g.L.map(x => `${maiuscula(x.nome)}: ${x.motivos.join('; ')}.`).join(' ');
      if (apre) {
        d += ' Para apreensão: entregar os documentos físicos à autoridade indicada no aviso.';
        if (g.L.some(x => x.tambemVerif)) d += ' A entrega para apreensão serve também para verificar o documento: não se passa outro aviso para confirmação desse documento.';
        if (g.L.some(x => x.garantia)) d += ' Escrever no aviso: «Para garantia de cumprimento do auto n.º …».';
        if (g.L.some(x => x.app)) d += ' Documento da aplicação que não seja entregue em 5 dias: auto de €60 a €300 (art.º 85.º n.º 6 b) e n.º 8).';
        if (g.L.some(x => !x.app)) d += ' Documento que não trazia e não entrega em 5 dias: auto de falta de documento, €60 a €300 (art.º 85.º n.º 7).' + DONO;
      } else {
        d += ' Para confirmação: apresentar os documentos físicos à autoridade indicada no aviso, ou enviar por meios eletrónicos o documento retirado da aplicação (art.º 85.º n.º 5). Se cumprir, não há auto; se não, auto de €60 a €300 (art.º 85.º n.º 8).';
      }
      F.push({ t: `Aviso de apresentação de documentos para ${g.nome.toUpperCase()}: 5 dias` + (G.length > 1 ? ` (aviso ${i + 1} de ${G.length})` : '') + ` — ${n} documento${n > 1 ? 's' : ''}`, d: d + (G.length > 1 || i ? DONO : '') });
    });

    // 6) Dinheiro: no ato é sempre depósito, nunca pagamento da coima (indicação do dono; art.º 173.º n.º 1)
    const D = [];
    if (ex.length) {
      const soma = ex.length > 1 || ex.some(x => (x.nAutos || 1) > 1) ? ' (soma dos mínimos)' : '';
      if (r.paga === 'deposita') D.push(`Receber o depósito: <b>${eur(dep)}</b>${soma} (art.º 173.º n.º 1).`);
      else if (r.paga === 'nao') D.push(`Não prestou o depósito de <b>${eur(dep)}</b>${soma}.`);
    }
    const pass = cos.find(x => x.resp === 'passageiro');
    if (pass) D.push(`${(pass.nAutos || 1) > 1 ? 'Passageiros adultos: cada um pode pagar' : 'Passageiro adulto: pode pagar'} pelo mínimo (${eur(pass.min)}). Não se exige depósito nem há apreensão (Ofício DGV 8811/2005).` + ORI);
    if (N.titularAusente && condAusente(r)) D.push('Condutor ausente: não há depósito nem apreensão no local. O auto é levantado ao titular do documento do veículo (art.º 171.º n.º 2).');
    else if (N.titularAusente) D.push('Infrações do dono (que não conduz): não se exige depósito ao condutor nem se apreende (Instrução Técnica ANSR 2/2008, ponto 4).' + ORI + ' O dono pode ser notificado na pessoa do condutor (art.º 176.º n.º 10).');
    if (contem(r, 'antigas', 'coimas')) D.push(r.antpaga === 'sim' ? 'Receber o pagamento das coimas antigas (art.º 174.º n.º 1).' : 'Coimas antigas: não pagou (art.º 174.º n.º 2).');
    // v426: leis especiais
    const esp = A.itens.filter(x => x.tipo === 'coe');
    if (esp.some(x => x.esp === 'tsit')) D.push('Tacógrafo: o responsável pode pagar já, voluntariamente, pelo valor mínimo da coima (DL 84/2026, art.º 61.º n.º 7). Se a empresa não puder ser bem identificada e não pagar nem depositar o mínimo, apreendem-se provisoriamente os documentos (n.º 8 e n.º 9). Pagamento ou depósito por Multibanco ou transferência bancária (n.º 10). Infrator não domiciliado em Portugal: paga ou deposita o mínimo no ato; se não puder, ficam apreendidos os documentos do veículo e o cartão tacográfico; sem pagamento nem depósito, o veículo é apreendido (art.º 62.º).');
    if (esp.some(x => x.esp === 'matricula')) D.push('Infração do imposto sobre veículos: não se recebe depósito nem pagamento no local (o art.º 173.º é só do Código da Estrada). Quem decide a coima é a alfândega.');
    if (esp.some(x => x.esp !== 'tsit' && x.esp !== 'matricula')) D.push('Táxi e TVDE: não se aplica o depósito do Código da Estrada (art.º 173.º). A coima é aplicada depois pela entidade indicada em cada auto.' + CONF);

    return { A, N, F, D, extra, AP, AV: aviso, dep, ex, pCarta, pDiv, depois, vel: ehVel(r.veic) };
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
      <div class="tr-aviso">⚠️ <b>Apoio à decisão.</b> Confirme sempre com a lei em vigor e os procedimentos oficiais. Os códigos das infrações seguem a codificação em vigor, conferida com a lei; os que não batem certo aparecem <b>a confirmar</b>.</div>
      <div class="tr-aviso" style="background:#eff6ff;border-color:#93c5fd;color:#1e3a8a;">ℹ️ <b>Só abrange as infrações ao Código da Estrada e ao Regulamento de Sinalização do Trânsito (RST).</b> As infrações de outras leis (por exemplo transportes, mercadorias, tacógrafo, táxi e TVDE) não têm código nesta tabela; as do tacógrafo, do táxi e do TVDE estão na calculadora.</div>
      <button type="button" class="btn btn-primary" style="width:100%;" onclick="trComecar()">▶️ Começar</button>
      <button type="button" class="btn btn-neutral" style="width:100%;margin-top:8px;" onclick="trConsulta()">🔎 Consultar infrações e ❓ dúvidas rápidas</button>
      <button type="button" class="btn btn-neutral" style="width:100%;margin-top:8px;" onclick="trCodigo()">📖 Código da Estrada (com pesquisa)</button>
      <button type="button" class="btn btn-neutral" style="width:100%;margin-top:8px;" onclick="trCodigos()">🔢 Procurar código da infração</button>
      <button type="button" class="btn btn-neutral" style="width:100%;margin-top:8px;" onclick="trOcoAbrir()">🗂️ Ocorrências guardadas</button>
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
    } else if (p.multi && p.sinais) {
      const n = marcados.v.length;
      corpo = `<div class="tr-sgrupos">${GRUPOS_SINAIS.map(([k, nome]) => `<button type="button" onclick="trIrGrupo('${k}')">${esc(nome)}</button>`).join('')}</div>`
        + GRUPOS_SINAIS.map(([k, nome]) => `<div class="tr-gcat" id="trG_${k}">${esc(nome)}</div><div class="tr-sgrelha">${p.ops.filter(o => o.grp === k).map(o => `<button type="button" class="tr-sinal${marcados.v.includes(o.v) ? ' sel' : ''}" data-v="${o.v}" aria-pressed="${marcados.v.includes(o.v)}" title="${esc(o.t)}" onclick="trMarcar('${o.v}')">${svgSinal(o.d)}<b>${esc(o.n || o.v)}</b><small>${esc(codSinal(o.v))}</small></button>`).join('')}</div>`).join('')
        + `<div class="tr-erro" id="trErro"></div><div class="tr-sfixo"><button type="button" class="btn btn-primary" id="trSinaisOk" style="width:100%;" onclick="trConfirmarMulti()">Continuar ➜${n ? ` (${n} marcad${n > 1 ? 'os' : 'o'})` : ''}</button></div>`;
    } else if (p.multi) {
      const n = marcados.v.length;
      const opsH = (L) => `<div class="${p.grelha ? 'tr-grelha' : 'tr-ops'}">` + L.map(o => botaoOp(o, marcados.v.includes(o.v), `trMarcar('${o.v}')`)).join('') + '</div>';
      corpo = (p.gr ? p.gr.map(([k, nome]) => `<div class="tr-gcat">${esc(nome)}</div>` + opsH(p.ops.filter(o => o.grp === k))).join('') : opsH(p.ops))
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
      <div class="tr-barra">${H.length ? '<button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Voltar</button>' : ''}<button type="button" class="btn btn-neutral" onclick="trRecomecar()">🔄 Recomeçar</button></div>
      <div class="tr-barra"><button type="button" class="btn btn-neutral" onclick="trConsulta()">🔎 Consultar e ❓ dúvidas</button></div>`;
  }

  // Escreve «do Código da Estrada» a seguir ao artigo, quando o artigo é do Código (os do DL 2/98 e do Código Penal ficam como estão)
  const doCE = (s) => !s || /Código|DL |Lei |RHLC|RST/.test(s) || !/^Art\.º/.test(s) ? s : s.replace(/^(Art\.º [^(]*?)(\s*\(|$)/, '$1 do Código da Estrada$2');
  function linha(a, b) { return b ? `<tr><td>${a}</td><td>${b}</td></tr>` : ''; }
  const GRAV = { leve: 'Leve', grave: 'Grave', mg: 'Muito grave' };
  const RESP = { condutor: 'O condutor (art.º 135.º n.º 3 a)', titular: 'O titular do documento do veículo (art.º 135.º n.º 3 b)', passageiro: 'O próprio passageiro (art.º 135.º n.º 1)' };

  function cartaoInfracao(x) {
    const cls = x.tipo === 'co' ? (x.grav || 'aviso') : x.tipo;
    let h = `<div class="tr-sec tr-inf ${cls}"><h4>${x.tipo === 'crime' ? '⛔ ' : x.tipo === 'nada' ? '✅ ' : x.tipo === 'aviso' ? '⚠️ ' : '📄 '}${esc(x.tit)}</h4>`;
    if (x.tipo === 'coe') h += '<table class="tr-tab">' + linha('Artigo violado', esc(x.violado)) + linha('Artigo que pune', esc(x.punido)) + linha('Coima', esc(x.coimaTxt))
      + linha('Gravidade', esc(x.gravTxt)) + linha('Inibição e pontos', 'Não (não é contraordenação do Código da Estrada)') + linha('Responsável', esc(x.respTxt))
      + linha('Quem decide', esc(x.ent)) + linha('Código da infração', 'Não tem (a codificação só abrange o Código da Estrada e o RST)') + '</table>';
    if (x.tipo === 'co' || x.tipo === 'crime') {
      h += '<table class="tr-tab">' + linha('Artigo violado', esc(doCE(x.violado))) + linha('Artigo que pune', esc(doCE(x.punido)));
      if (x.tipo === 'co') {
        h += linha('Coima', `${eur(x.min)} a ${eur(x.max)}${x.nAutos > 1 ? ` cada (${x.nAutos} autos, um por cada ${x.cada || 'passageiro'})` : ''}`)
          + linha('Gravidade', x.grav ? GRAV[x.grav] + (x.gravTxt ? ` (${esc(x.gravTxt)})` : '') : 'A confirmar' + CONF)
          + linha('Sanção acessória', x.grav ? esc(x.sancao) : 'A confirmar' + CONF)
          + linha('Pontos', x.grav ? esc(x.pontos) : 'A confirmar' + CONF)
          + linha('Responsável', x.respTxt || RESP[x.resp]);
      } else h += linha('Pena', esc(x.penaTxt));
      const cod1 = x.cod && infCod(x.cod) ? x.cod : '';
      h += linha('Código da infração', x.cod ? esc(x.cod) + DONO + (x.codNota ? ` <span class="tr-tag conf">a confirmar: ${esc(x.codNota)}</span>` : '') + (cod1 ? ` <button type="button" class="tr-codver" onclick="trCodVer('${cod1}')">ver</button>` : '') : 'A confirmar' + CONF) + '</table>';
    }
    if (x.auto) h += `<div class="tr-auto"><div class="tr-auto-t">✍️ Descrição para o auto <span style="font-weight:400;color:#64748b;">(em revisão)</span></div><div class="tr-auto-x">${esc(x.auto)}</div>`
      + (/\[/.test(x.auto) ? '<div class="tr-auto-a">Entre [ ]: escolha a opção que se aplica e preencha os espaços [__].</div>' : '')
      + `<button type="button" class="tr-auto-b" onclick="trCopiarAuto(this)">📋 Copiar</button></div>`;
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
    const aus = condAusente(R);
    const S = [aus ? 'Confirmar que não é possível identificar o condutor (não está no local).' : 'Identificar o condutor e pedir os documentos (art.º 85.º).'];
    A.itens.forEach(x => x.passos.forEach(s => S.push(s)));
    if (cos.length) {
      S.push(`Levantar ${F.filter(f => /^Auto de notícia por contra/.test(f.t)).length > 1 || cos.some(x => x.nAutos > 1) ? 'os autos' : 'o auto'} de notícia: factos, dia, hora, local, circunstâncias, agente e, se possível, uma testemunha (art.º 170.º n.º 1 a).`);
      S.push(aus ? 'Deixar no veículo o destacável do auto. A contraordenação é depois enviada para a morada do titular do documento do veículo.' + DONO : 'Notificar no ato, sempre que possível (art.º 176.º n.º 2). Se recusar assinar ou receber, certifica-se a recusa e a notificação considera-se feita (n.º 11).');
    }
    if (A.itens.some(x => x.tipo === 'coe')) S.push('Levantar o auto de notícia de cada infração de lei especial (tacógrafo, táxi, TVDE, imposto sobre veículos) e enviá-lo à entidade que decide, indicada em cada uma. A entidade notifica o infrator para se defender (RGCO, art.º 50.º).');
    if (A.itens.some(x => x.esp === 'tsit')) S.push('Tacógrafo: se o condutor exceder os tempos máximos de condução ou não cumprir os períodos mínimos de repouso ou de pausa, impede-se de continuar a conduzir e imobiliza-se o veículo, salvo se houver substituição do condutor (DL 84/2026, art.º 61.º n.º 3 a 6).');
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
      <div class="tr-barra"><button type="button" class="btn btn-neutral" onclick="trCopiar()">📋 Copiar resumo</button></div>
      <button type="button" class="btn btn-primary" style="width:100%;margin-top:8px;" onclick="trGuardarOco()">💾 ${editarId ? 'Guardar alterações' : 'Guardar ocorrência'}</button>`;
    return h;
  }

  // O que dizer ao infrator: primeiro, por cada infração, só o que vale para ela; depois, uma só vez, o que é comum
  function infoInfrator(P) {
    const { A, N, AV, dep, ex } = P, velP = P.vel;
    const AP = P.AP.filter(x => !x.depois);   // apreendidos já no local
    const cos = coimasDe(A);
    const temSancao = ex.some(x => x.grav === 'grave' || x.grav === 'mg');
    const varias = ex.length > 1 || ex.some(x => (x.nAutos || 1) > 1);
    // 1) Por cada infração
    const B = A.itens.filter(x => x.tipo === 'co' || x.tipo === 'coe' || x.tipo === 'crime' || (x.tipo === 'aviso' && (x.info || []).length)).map(x => {
      const L = [];
      if (x.tipo === 'coe') { L.push(`Coima de <b>${esc(x.coimaTxt)}</b>.`, `Quem decide: ${esc(x.ent)}. Não é contraordenação do Código da Estrada: não há inibição de conduzir nem perda de pontos.`, 'A entidade que decide notifica-o e dá-lhe prazo para se defender (RGCO, art.º 50.º).'); return { t: maiuscula(x.curto || x.tit), L }; }
      if (x.tipo === 'aviso') { (x.info || []).forEach(s => L.push(s)); return { t: maiuscula(x.curto || x.tit), L }; }
      if (x.tipo === 'crime') { L.push(`É crime: ${x.penaTxt}.`); (x.info || []).forEach(s => L.push(s)); return { t: maiuscula(x.curto || x.tit), L }; }
      const n = x.nAutos || 1;
      L.push(`Coima de <b>${eur(x.min)} a ${eur(x.max)}</b>${n > 1 ? ` por cada auto (${n} autos, um por cada ${x.cada || 'passageiro'})` : ''}. Mínimo: <b>${eur(x.min * n)}</b>${n > 1 ? ' ao todo' : ''}.`);
      if (x.grav === 'leve') L.push('Contraordenação <b>leve</b>: só coima, sem inibição de conduzir nem perda de pontos. Se pagar pelo mínimo, o processo é arquivado (art.º 172.º n.º 4).');
      else if (x.grav === 'grave' || x.grav === 'mg') L.push(`Contraordenação <b>${x.grav === 'grave' ? 'grave' : 'muito grave'}</b>: ${x.sancao.charAt(0).toLowerCase() + x.sancao.slice(1)}; ${x.pontos.charAt(0).toLowerCase() + x.pontos.slice(1)}. Mesmo que pague, o processo continua para decidir a inibição (art.º 172.º n.º 4). Na defesa pode pedir ${x.grav === 'grave' ? 'a suspensão da inibição' : 'a atenuação especial da inibição'} (art.º 175.º n.º 2).`);
      else L.push('Gravidade a confirmar.' + CONF);
      if (x.resp === 'passageiro') L.push(`O auto é em nome ${n > 1 ? 'de cada passageiro' : 'do passageiro'}: paga${n > 1 ? ' cada um' : ''} pelo mínimo em 15 dias úteis (art.º 172.º); não há depósito nem apreensão (Ofício DGV 8811/2005).` + ORI);
      else if (x.resp === 'titular' && condAusente(R)) L.push('Responde o titular do documento do veículo, porque não foi possível identificar o condutor (art.º 171.º n.º 2). No prazo da defesa pode indicar quem conduzia (n.º 3).');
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
    // Avisos de apresentação (um por finalidade: apreensão e confirmação são avisos separados)
    const GA = gruposAviso(AV);
    const comArtigo = (L) => juntar(L.map(x => (/^(carta|ficha)/.test(x.nome) ? 'a ' : 'o ') + x.nome));
    const quantos = (L) => L.length > 1 ? ` (${L.length} documentos)` : '';
    if (GA.length > 1) I.push(`Recebe <b>${GA.length} avisos de apresentação</b>, separados: um para apreensão e outro para confirmação.`);
    GA.filter(g => g.tipo === 'apre').forEach(g => { const apre = g.L; I.push(`<b>Aviso de apresentação para apreensão${quantos(apre)}:</b> tem <b>5 dias</b> para entregar ${comArtigo(apre)} na autoridade indicada no aviso${apre.some(a => a.garantia) ? ', a não ser que entretanto preste o depósito ou pague' : ''}.`
      + (apre.some(a => a.garantia) ? ' Se entregar o documento sem ter prestado o depósito nem pago, o documento fica apreendido e recebe uma guia de substituição.' : '')
      + (apre.some(a => a.app) ? ' Se não entregar o documento da aplicação: auto de €60 a €300 (art.º 85.º n.º 6 b) e n.º 8).' : '')
      + (apre.some(a => !a.app) ? ' Se não entregar o documento que não trazia: auto de falta de documento, €60 a €300 (art.º 85.º n.º 7).' : '')); });
    GA.filter(g => g.tipo === 'verif').forEach(g => I.push(`<b>Aviso de apresentação para confirmação${quantos(g.L)}:</b> tem <b>5 dias</b> para apresentar ${comArtigo(g.L)} (${g.L.length > 1 ? 'documentos físicos' : 'documento físico'}) na autoridade indicada no aviso, ou enviar por meios eletrónicos o documento retirado da aplicação. Se cumprir, não há auto; se não, auto de €60 a €300 (art.º 85.º n.º 5 e n.º 8).`));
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
    if (N.veiculo.length && velP) I.push('O veículo fica apreendido (art.º 112.º n.º 7).');
    else if (N.veiculo.length) I.push('O veículo fica apreendido.' + (AP.some(x => x.guia === 'destino') ? ' A guia do documento do veículo só serve para o levar até ao local de destino (art.º 161.º n.º 4).' : '') + ' Se o dono não regularizar a situação em 90 dias, por negligência, perde o veículo a favor do Estado (art.º 162.º n.º 2). O dono paga as despesas da apreensão (n.º 8).');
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
    if (ecraOco) { el.innerHTML = ecraOcorrencias(); return; }
    if (consulta) { el.innerHTML = ecraConsulta(); if (consulta.sel && consulta.sel.startsWith('codigo')) ceDepois(); return; }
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
      { infs: ['velocidade'], veic, vloc, vlim: 'via', vmed: 'inst', vcoex: 'nao', vlimite: lim, vreg: lim + exc, vmar: 'outra', vmarn: 0 }, { semNotas: true }));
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
    // Bicicletas e trotinetas (art.º 96.º: coimas a metade)
    const bici = (t, r) => ent('🚲 Bicicletas e trotinetas', t, Object.assign({ hab: 'nao_precisa', dono: undefined, prob: undefined, uso: undefined }, r));
    bici('Trotineta ou autoequilibrado acima de 0,25 kW ou de 25 km/h', { infs: [], veic: 'trotineta', vtec: 'nao' });
    bici('Bicicleta com motor acima de 1 kW, ou que não corta ao deixar de pedalar ou aos 25 km/h', { infs: [], veic: 'bici_motor', vtec: 'nao' });
    bici('Bicicleta ou trotineta: telemóvel na mão durante a marcha', { infs: ['telemovel'], veic: 'bicicleta', tmarcha: 'sim', tmodo: 'mao' });
    bici('Bicicleta ou trotineta: álcool de 0,5 g/l a menos de 0,8 g/l', { infs: ['alcool'], veic: 'bicicleta', ateste: 'fez', aunid: 'gl', avaln: 0.6 });
    bici('Bicicleta ou trotineta: álcool de 0,8 g/l a menos de 1,2 g/l', { infs: ['alcool'], veic: 'bicicleta', ateste: 'fez', aunid: 'gl', avaln: 1.0 });
    bici('Bicicleta ou trotineta: não cedeu a passagem a quem vinha pela direita', { infs: ['cedencia'], veic: 'bicicleta', csit: ['c30'] });
    bici('Bicicleta ou trotineta: ultrapassou pela direita', { infs: ['ultrapassagem'], veic: 'bicicleta', usit: ['u36'] });
    bici('Bicicleta ou trotineta: sem documento de identificação', { infs: ['documentos'], veic: 'bicicleta', docs: ['id'], dsit_id: 'nao_traz' });
    // Cinto, crianças e capacete
    ent('🪢 Cinto, crianças e capacete', 'Condutor sem cinto de segurança', { infs: ['cinto'], cquem: ['condutor'] });
    ent('🪢 Cinto, crianças e capacete', 'Passageiro adulto sem cinto de segurança', { infs: ['cinto'], cquem: ['adulto'], cadn: 1 });
    ent('🪢 Cinto, crianças e capacete', 'Passageiro menor ou inimputável sem cinto', { infs: ['cinto'], cquem: ['menor'], cmenn: 1 });
    ent('🪢 Cinto, crianças e capacete', 'Condutor com uso incorreto do cinto', { infs: ['cinto'], cquem: ['condutor'], ccm: 'inc' });
    ent('🪢 Cinto, crianças e capacete', 'Condutor sem outro dispositivo de segurança', { infs: ['cinto'], cquem: ['condutor'], ccm: 'dsem' });
    ent('🪢 Cinto, crianças e capacete', 'Passageiro adulto com uso incorreto do cinto', { infs: ['cinto'], cquem: ['adulto'], cadn: 1, cam: 'inc' });
    ent('🪢 Cinto, crianças e capacete', 'Passageiro menor com uso incorreto do cinto', { infs: ['cinto'], cquem: ['menor'], cmenn: 1, cmm: 'inc' });
    ent('🪢 Cinto, crianças e capacete', 'Passageiro inimputável sem cinto', { infs: ['cinto'], cquem: ['menor'], cmenn: 1, cmi: 'inimputavel' });
    ent('🪢 Cinto, crianças e capacete', 'Criança sem sistema de retenção (cadeirinha)', { infs: ['cinto'], cquem: ['crianca'], cprob: 'sem_sistema', cnumn: 1 });
    ent('🪢 Cinto, crianças e capacete', 'Criança com menos de 3 anos no banco da frente, cadeirinha virada para a frente', { infs: ['cinto'], cquem: ['crianca'], cprob: 'frente', cfrente: 'f3fr', cnumn: 1 });
    ent('🪢 Cinto, crianças e capacete', 'Criança com menos de 3 anos no banco da frente, virada para trás com o airbag ativado', { infs: ['cinto'], cquem: ['crianca'], cprob: 'frente', cfrente: 'f3air', cnumn: 1 });
    ent('🪢 Cinto, crianças e capacete', 'Criança (3 a 12 anos, menos de 135 cm) no banco da frente, havendo banco de trás com cintos', { infs: ['cinto'], cquem: ['crianca'], cprob: 'frente', cfrente: 'f12', cnumn: 1 });
    ent('🪢 Cinto, crianças e capacete', 'Criança com deficiência grave sem o assento prescrito por médico', { infs: ['cinto'], cquem: ['crianca'], cprob: 'def_sem', cnumn: 1 });
    ent('🪢 Cinto, crianças e capacete', 'Criança com deficiência grave em assento não prescrito por médico', { infs: ['cinto'], cquem: ['crianca'], cprob: 'def_presc', cnumn: 1 });
    ent('🪢 Cinto, crianças e capacete', 'Criança no banco da frente de táxi, transporte público, TVDE ou de doentes', { infs: ['cinto'], uso: 'taxi', cquem: ['crianca'], cprob: 'frente', cnumn: 1 });
    ent('🪢 Cinto, crianças e capacete', 'Criança com menos de 3 anos em automóvel sem cintos', { infs: ['cinto'], cquem: ['crianca'], cprob: 'menos3_semcintos', cnumn: 1 });
    ent('🪢 Cinto, crianças e capacete', 'Condutor sem capacete (motociclo, ciclomotor, triciclo, quadriciclo)', { infs: ['capacete'], veic: 'motociclo', kexc: 'nao', kquem: ['condutor'] });
    ent('🪢 Cinto, crianças e capacete', 'Passageiro adulto sem capacete', { infs: ['capacete'], veic: 'motociclo', kexc: 'nao', kquem: ['adulto'] });
    ent('🪢 Cinto, crianças e capacete', 'Passageiro menor sem capacete', { infs: ['capacete'], veic: 'motociclo', kexc: 'nao', kquem: ['menor'] });
    ent('🪢 Cinto, crianças e capacete', 'Passageiro inimputável sem capacete', { infs: ['capacete'], veic: 'motociclo', kexc: 'nao', kquem: ['menor'], kmi: 'inimputavel' });
    ent('🪢 Cinto, crianças e capacete', 'Condutor com uso incorreto do capacete', { infs: ['capacete'], veic: 'motociclo', kexc: 'nao', kquem: ['condutor'], kmc: 'incorreto' });
    ent('🪢 Cinto, crianças e capacete', 'Condutor com o capacete não ajustado ou desapertado', { infs: ['capacete'], veic: 'motociclo', kexc: 'nao', kquem: ['condutor'], kmc: 'ajuste' });
    ent('🪢 Cinto, crianças e capacete', 'Passageiro adulto com uso incorreto do capacete', { infs: ['capacete'], veic: 'motociclo', kexc: 'nao', kquem: ['adulto'], kma: 'incorreto' });
    ent('🪢 Cinto, crianças e capacete', 'Passageiro adulto com o capacete não ajustado ou desapertado', { infs: ['capacete'], veic: 'motociclo', kexc: 'nao', kquem: ['adulto'], kma: 'ajuste' });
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
    hab('Carta estrangeira caducada há menos de 10 anos (condutor com menos de 60 anos)', { hab: 'estrangeira', habest: 'ocde', habocde: 'sim', habest5: 'caducada', habcad: 'menos10' });
    hab('Carta estrangeira caducada há 10 anos ou mais (crime)', { hab: 'estrangeira', habest: 'ocde', habocde: 'sim', habest5: 'caducada', habcad: 'mais10' });
    hab('Carta estrangeira apreendida, suspensa ou cassada (crime)', { hab: 'estrangeira', habest: 'ue', habest5: 'invalida' });
    // Sinais (RST)
    SINAIS.forEach(s => {
      ent('🛑 Sinais, semáforos e agente (RST)', s.t, { infs: ['sinais'], snl: [s.v], sae: 'outra', sc1exc: 'nao' });
      if (s.ae) ent('🛑 Sinais, semáforos e agente (RST)', s.t + ' — em autoestrada ou via equiparada', { infs: ['sinais'], snl: [s.v], sae: 'ae', sc1exc: 'nao' });
    });
    ent('🛑 Sinais, semáforos e agente (RST)', 'Sentido proibido com painel adicional «exceto…» (sinal C1)', { infs: ['sinais'], snl: ['C1'], sc1exc: 'sim' });
    // Paragem e estacionamento
    ESTAC.forEach(e => ent('🅿️ Paragem e estacionamento', e.t, { infs: ['estacionamento'], epres: 'sim', esit: [e.v] }));
    PASS.forEach(e => ent('🧍 Passageiros, portas e carga', e.t, Object.assign({ infs: ['passageiros'], psit: [e.v] }, e.cont ? { [e.cont]: 1 } : {})));
    PESOS.forEach(e => ent('⚖️ Pesos, dimensões e transportes especiais', e.t, { infs: ['pesos'], wsit: [e.v] }));
    MAN.forEach(e => ent('↩️ Manobras: marcha-atrás, inversão, rotundas, piscas, início e marcha lenta', manT(e), { infs: ['manobras'], msit: [e.v] }));
    // Cedência de passagem e ultrapassagem (v421): cada resposta das sub-perguntas é uma entrada
    const VELC = { veic: 'bicicleta', hab: 'nao_precisa', dono: undefined, prob: undefined, uso: undefined };
    const cuEnt = (nome, inf, L, id, SUB, extra) => L.forEach(e => {
      const base = Object.assign({ infs: [inf], [id]: [e.v] }, extra, e.soVel ? VELC : {});
      if (e.sub) SUB[e.sub].ops.forEach(o => ent(nome, e.t + ' — ' + o.t.charAt(0).toLowerCase() + o.t.slice(1), Object.assign({}, base, { [e.sub]: o.v })));
      else ent(nome, e.t, base);
    });
    cuEnt('🚦 Cedência de passagem', 'cedencia', CED, 'csit', SUB_CED, {});
    cuEnt('🚗 Ultrapassagem', 'ultrapassagem', ULT, 'usit', SUB_ULT, { uae: 'outra' });
    ULT.filter(e => e.ae).forEach(e => ent('🚗 Ultrapassagem', e.t + ' — em autoestrada ou via equiparada (muito grave)', { infs: ['ultrapassagem'], usit: [e.v], uae: 'ae' }));
    cuEnt('🛣️ Posição de marcha e vias de trânsito', 'posicao', POS, 'psit2', {}, { pae: 'outra' });
    POS.filter(e => e.ae).forEach(e => ent('🛣️ Posição de marcha e vias de trânsito', e.t + ' — em autoestrada ou via equiparada (muito grave)', { infs: ['posicao'], psit2: [e.v], pae: 'ae' }));
    POS.filter(e => e.v2).forEach(e => ent('🛣️ Posição de marcha e vias de trânsito', e.t + ' — em via com mais de uma via de trânsito em cada sentido (muito grave)', { infs: ['posicao'], psit2: [e.v], pae: 'vias2' }));
    cuEnt('↪️ Mudança de direção', 'direcao', MDIR, 'dsit', SUB_DIR, { dae: 'outra' });
    MOTO.forEach(e => ent('🏍️ Motociclos e ciclomotores', e.t, { infs: ['moto'], osit: [e.v], opista: 'nao', ocaixa: 'sem', o95s: 'perigo', o95ps: 'reb', oae: 'outra', ofacil: 'nao' }));
    ent('🏍️ Motociclos e ciclomotores', 'Sem médios acesos em autoestrada (muito grave)', { infs: ['moto'], osit: ['o93'], oae: 'ae' });
    ent('🏍️ Motociclos e ciclomotores', 'Avaria nas luzes de fácil reparação (guia de 8 dias, coima a metade)', { infs: ['moto'], osit: ['o62'], ofacil: 'sim' });
    AGR.forEach(e => ent('🚜 Tratores e máquinas agrícolas', e.t, Object.assign({ infs: ['agricola'], gsit: [e.v] }, e.tipoV ? { gtipo: 'trator' } : {}, e.cont ? { [e.cont]: 1 } : {})));
    ACID.forEach(e => ent('💥 Acidente, triângulo e colete', e.t, { infs: ['acidente'], asit: [e.v], aaux: 'nao', aae: 'outra' }));
    ent('💥 Acidente, triângulo e colete', 'Acidente: saiu do local sem prestar nem chamar socorro a quem ficou em perigo (crime de omissão de auxílio)', { infs: ['acidente'], asit: ['a89_2'], aaux: 'sim' });
    ent('💥 Acidente, triângulo e colete', 'Não colocou o triângulo em autoestrada (muito grave)', { infs: ['acidente'], asit: ['a88_2'], aae: 'ae' });
    const mt = (t, r) => ent('🌍 Matrícula estrangeira e chapas', t, Object.assign({ infs: ['matricula'], xmat: 'ue', xval: 'sim', xchapa: 'ok', xele: 'nao' }, r));
    mt('Matrícula estrangeira: veículo trazido para Portugal há mais de 20 dias úteis, sem DAV', { xres: 'sim', xrs: 'fica', xdav: 'nao', xent: 'mais20' });
    mt('Matrícula estrangeira: com DAV, mas conduzido por outra pessoa', { xres: 'sim', xrs: 'fica', xdav: 'sim', xquem: 'outro' });
    mt('Matrícula estrangeira: residente a conduzir carro emprestado, sem autorização da alfândega', { xres: 'sim', xrs: 'outro' });
    mt('Matrícula estrangeira: carro de trabalho de empresa de outro país, residente sem guia', { xres: 'sim', xrs: 'trab' });
    mt('Matrícula estrangeira: carro de aluguer de outro país usado por residente', { xres: 'sim', xrs: 'alug', xal: 'nao' });
    mt('Matrícula estrangeira: não residente há mais de 6 meses em Portugal', { xres: 'nao', xnr: 'priv', xt6: 'mais' });
    mt('Matrícula estrangeira: trabalhador transfronteiriço sem guia', { xres: 'nao', xnr: 'front', xguia: 'nao' });
    [['gasta', 'Chapa de matrícula gasta, apagada, suja ou partida, que não se lê bem'], ['tapada', 'Chapa de matrícula tapada, no todo ou em parte'], ['modelo', 'Chapa de matrícula fora das regras (modelo, cor, tamanho ou colocação)'], ['falta', 'Sem chapa de matrícula']]
      .forEach(([v, t]) => mt(t, { xmat: 'pt', xchapa: v, xfacil: 'nao' }));
    mt('Chapa de matrícula que não se lê bem, de fácil reparação (guia de 8 dias, coima a metade)', { xmat: 'pt', xchapa: 'gasta', xfacil: 'sim' });
    Object.keys(ESP).forEach(k => ESP[k].L.forEach(e => {
      const base = { infs: [k], [ESP[k].id]: [e.v] };
      if (e.act) base.tagr = 'nao';
      if (e.fx) e.fx.forEach(f => ent(NOME_INF[k], e.t + ' — ' + f.t.charAt(0).toLowerCase() + f.t.slice(1), Object.assign({}, base, { ['tt_' + e.v]: f.v })));
      else ent(NOME_INF[k], e.t, base);
    }));
    return E;
  }
  let CAT = null;
  function catalogo() {
    if (CAT) return CAT;
    CAT = entradasCatalogo().map((e, i) => {
      const it = analisar(e.r).itens.find(x => x.tipo === 'co' || x.tipo === 'coe' || x.tipo === 'crime') || null;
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
    const D = DUVIDAS.map((d, i) => Object.assign({ id: 'd' + i }, d)).filter(d => (!T.length || bate(normal(d.q + ' ' + d.r + ' ' + d.chaves))));
    const C = catalogo().filter(e => !T.length || bate(e.busca));
    return { D, C };
  }
  let consulta = null;   // { q, sel } quando a consulta está aberta
  function linhaCat(e) {
    const x = e.it;
    if (x.tipo === 'coe') return `<button type="button" class="tr-op" onclick="trVer('${e.id}')">${esc(e.t)}<small>${eur(x.min)} a ${eur(x.max)} · ${esc(x.punido)}</small></button>`;
    const g = x.tipo === 'crime' ? 'Crime' : GRAV[x.grav] || '';
    const sn = e.r.snl && e.r.snl.length === 1 ? SINAIS.find(s => s.v === e.r.snl[0]) : null;
    if (sn && sn.d) return `<button type="button" class="tr-op tr-cons-sinal" onclick="trVer('${e.id}')">${svgSinal(sn.d)}<span>${esc(e.t)}<small>${x.tipo === 'crime' ? 'Crime' : `${eur(x.min)} a ${eur(x.max)} · ${g}`} · ${esc(doCE(x.violado))}</small></span></button>`;
    return `<button type="button" class="tr-op" onclick="trVer('${e.id}')">${esc(e.t)}<small>${x.tipo === 'crime' ? 'Crime' : `${eur(x.min)} a ${eur(x.max)} · ${g}`} · ${esc(doCE(x.violado))}</small></button>`;
  }
  // ---------- 💬 Perguntas e respostas (transito_qa.js) e 📖 artigos da lei (transito_lei.js) ----------
  // Carregados só quando se abre a consulta (ficam guardados no telemóvel pelo service worker, funcionam sem Internet).
  const qaEst = { qa: '', lei: '', cod: '', codr: '' };            // '' | 'a carregar' | 'ok' | 'erro'
  function carregarScript(src, pronto, k) {
    if (pronto()) { qaEst[k] = 'ok'; return; }
    if (qaEst[k] === 'a carregar' || qaEst[k] === 'ok') return;
    qaEst[k] = 'a carregar';
    const el = document.createElement('script'); el.src = src; el.async = true;
    el.onload = () => { qaEst[k] = pronto() ? 'ok' : 'erro'; aposCarregar(); };
    el.onerror = () => { qaEst[k] = 'erro'; aposCarregar(); };
    document.head.appendChild(el);
  }
  function carregarQA() { carregarScript('transito_qa.js', () => !!window.TR_QA, 'qa'); carregarScript('transito_lei.js', () => !!window.TR_LEI, 'lei'); }
  // 🔢 Codificação das infrações: carrega-se ao abrir o Trânsito (também fica guardada no telemóvel)
  function carregarCod() { carregarScript('transito_codigos.js', () => !!window.TR_COD, 'cod'); carregarScript('transito_codigos_rst.js', () => !!window.TR_COD_RST, 'codr'); }
  function aposCarregar() {
    if (!consulta) { if ((window.TR_COD || window.TR_COD_RST) && document.getElementById('panelTransito')) desenhar(); return; }
    if (!consulta.sel) { const el = document.getElementById('trRes'); if (el) { el.innerHTML = resultadosConsulta(consulta.q); return; } }
    desenhar();
  }
  let IX = null;   // índice das dúvidas rápidas e das infrações, para pesquisar por frase
  function indiceExtra() {
    if (!IX && window.TR_QA) IX = window.TR_QA.criarIndice([
      ...DUVIDAS.map((d, i) => ({ id: 'd' + i, f: [[d.q, 4], [d.chaves, 2], [d.r, 1]] })),
      ...catalogo().map(e => ({ id: e.id, f: [[e.t, 4], [e.grupo || '', 1], [e.busca, 1]] }))]);
    return IX;
  }
  const INF_DE = { docs: 'documentos', hab: 'habilitacao', psico: 'estupefacientes', agente: 'sinais', cinto: 'cinto', capacete: 'capacete', telemovel: 'telemovel', detetor: 'detetor',
    sinais: 'sinais', seguro: 'seguro', inspecao: 'inspecao', alcool: 'alcool', velocidade: 'velocidade' };
  const marcarQ = (html, q) => window.TR_QA && q ? window.TR_QA.marcar(html, q) : html;
  const nomeLei = (k) => (window.TR_LEI && window.TR_LEI.leis[k] ? window.TR_LEI.leis[k].n : k);
  const curtaLei = (k) => ({ CE: 'CE', RST: 'RST', RHLC: 'RHLC', SEG: 'Seguro (DL 291/2007)', IPO: 'Inspeções (DL 144/2012)', L25: 'Lei 25/2025', RGCO: 'RGCO', CP: 'Código Penal', DL2: 'DL 2/98', TAXI: 'Táxis (DL 101/2023)', TVDE: 'TVDE (Lei 45/2018)', BR: 'Decreto 4/2026', TACO: 'Tacógrafos (DL 84/2026)', MTAXI: 'Motorista de táxi (Lei 6/2013)' })[k] || k;
  function linhaQA(i, q) {
    const x = window.TR_QA.QA[i];
    return `<button type="button" class="tr-qop" onclick="trVer('q${i}')">💬 ${marcarQ(esc(x.q), q)}${x.dif ? '<span class="tr-rev">a confirmar</span>' : ''}<small>${esc(window.TR_QA.TEMAS[x.t] || '')}</small></button>`;
  }
  function linhaLei(i, q) {
    const a = window.TR_LEI.arts[i];
    return `<button type="button" class="tr-qop lei" onclick="trVer('a${i}')">📖 ${esc(curtaLei(a[0]))} · art.º ${esc(a[1].replace(/\.º$/, '.º'))} — ${marcarQ(esc(a[2]), q)}<small>${esc(nomeLei(a[0]))}</small></button>`;
  }
  function resultadosConsulta(q) {
    carregarQA();
    const qa = window.TR_QA, vazio = !normal(q).trim();
    let h = '';
    if (vazio) {
      h += `<div class="tr-ops"><button type="button" class="tr-qop lei" onclick="trVer('codigo')">📖 Código da Estrada — texto completo, com pesquisa<small>${esc(origemCE() || 'Toque para abrir')}</small></button></div>`;
      if (qa) {
        const n = {}; qa.QA.forEach(x => { n[x.t] = (n[x.t] || 0) + 1; });
        h += `<div class="tr-gcat">💬 Perguntas e respostas, por tema (${qa.QA.length})</div><div class="tr-temas">${Object.keys(qa.TEMAS).filter(k => n[k]).map(k => `<button type="button" class="tr-tema" onclick="trTema('${k}')">${esc(qa.TEMAS[k])} <small>${n[k]}</small></button>`).join('')}</div>`;
      } else if (qaEst.qa !== 'erro') h += '<div class="tr-ajuda">A carregar as perguntas e respostas…</div>';
    }
    let { D, C } = procurar(q);
    let QA = [], LEI = [];
    if (!vazio && qa) {
      QA = qa.procurar(q, 12).map(r => r.id);
      // Frases: se nem todas as palavras batem certo, as dúvidas e as infrações vêm por relevância
      const X = indiceExtra().procurar(q, 30);
      if (!D.length) D = X.filter(r => /^d\d/.test(r.id)).slice(0, 5).map(r => Object.assign({ id: r.id }, DUVIDAS[+r.id.slice(1)]));
      if (!C.length) { const cat = catalogo(); C = X.filter(r => !/^d\d/.test(r.id)).slice(0, 10).map(r => cat.find(e => e.id === r.id)).filter(Boolean); }
      if (window.TR_LEI) LEI = qa.procurarLei(q, 6);
    }
    if (QA.length) h += `<div class="tr-gcat">💬 Perguntas e respostas</div><div class="tr-ops">${QA.map(i => linhaQA(i, q)).join('')}</div>`;
    if (D.length) h += `<div class="tr-gcat">❓ Dúvidas rápidas</div><div class="tr-ops">${D.map(d => `<button type="button" class="tr-op" onclick="trVer('${d.id}')">${esc(d.q)}${d.ok ? '' : '<span class="tr-rev">em revisão</span>'}</button>`).join('')}</div>`;
    const grupos = [...new Set(C.map(e => e.grupo))];
    if (!vazio && C.length) h += '<div class="tr-gcat">🔎 Infrações (calculadora)</div>';
    grupos.forEach(g => { h += `<div class="tr-gcat">${esc(g)}</div><div class="tr-ops">${C.filter(e => e.grupo === g).map(linhaCat).join('')}</div>`; });
    if (LEI.length) h += `<div class="tr-gcat">📖 Na lei</div><div class="tr-ops">${LEI.map(i => linhaLei(i, q)).join('')}</div>`;
    if (!h || (!vazio && !QA.length && !D.length && !C.length && !LEI.length)) return h + '<div class="tr-ajuda">Nada encontrado. Experimente outra frase ou palavra (ex.: «o condutor não tem seguro», «estacionou no passeio», «art.º 85.º», «mota capacete»).</div>';
    return h;
  }
  function ecraConsulta() {
    const s = consulta.sel, q = consulta.q;
    const voltar = `<div class="tr-barra"><button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Voltar à lista</button></div>`;
    const apoio = '<div class="tr-aviso">⚠️ Apoio à decisão. Confirme sempre com a lei em vigor e os procedimentos oficiais.</div>';
    if (s && s.startsWith('tema:') && window.TR_QA) {
      const k = s.slice(5), L = window.TR_QA.QA.map((x, i) => i).filter(i => window.TR_QA.QA[i].t === k);
      return `<div class="card-title" style="margin:0 0 4px 0;">💬 ${esc(window.TR_QA.TEMAS[k] || '')}</div><div class="admin-sub">${L.length} perguntas. Toque numa para ver a resposta.</div><div class="tr-ops">${L.map(i => linhaQA(i, '')).join('')}</div>${voltar}`;
    }
    if (s && s[0] === 'q' && window.TR_QA) {
      const i = +s.slice(1), x = window.TR_QA.QA[i];
      const cit = window.TR_LEI ? window.TR_QA.citados(x.r, x.f) : [];
      const inf = x.c && INF_DE[x.c];
      return `<div class="card-title" style="margin:0 0 4px 0;"><span class="tr-resp">💬 ${marcarQ(esc(x.q), q)}</span></div>
        <div class="tr-sec"><div class="tr-resp">${marcarQ(x.r, q)}</div>${x.f ? `<div class="tr-fonte">📚 Referência: ${esc(x.f)}</div>` : ''}</div>
        ${x.dif ? `<div class="tr-dif">⚠️ <b>A confirmar — documento e lei não batem certo:</b> ${x.dif}</div>` : ''}
        ${cit.length ? `<div class="tr-gcat">📖 Artigos citados</div><div class="tr-ops">${cit.map(j => linhaLei(j, '')).join('')}</div>` : ''}
        <div class="tr-aviso">📝 <b>Em revisão:</b> esta resposta ainda não foi confirmada pelo administrador.</div>${apoio}
        <div class="tr-barra">${inf ? `<button type="button" class="btn btn-primary" onclick="trCalcularInf('${inf}')">▶️ Calcular o procedimento</button>` : x.c ? '<button type="button" class="btn btn-primary" onclick="trComecar()">▶️ Abrir a calculadora</button>' : ''}<button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Voltar à lista</button></div>`;
    }
    if (s && s.startsWith('cods')) return ecraCods(s);
    if (s && s.startsWith('codigo')) return ecraCodigo();
    if (s && s[0] === 'a' && window.TR_LEI) {
      const a = window.TR_LEI.arts[+s.slice(1)], lei = window.TR_LEI.leis[a[0]] || {};
      // Artigos do Código da Estrada: mostra o texto do PDF (o carregado pelo administrador, ou o incluído na app)
      const ceA = a[0] === 'CE' ? artigoCE(a[1]) : null;
      if (a[0] === 'CE') carregarCE();
      if (ceA) return `<div class="card-title" style="margin:0 0 4px 0;">📖 CE — art.º ${esc(a[1])}</div><div class="admin-sub"><b>${esc(ceA[2] || a[2])}</b><br>${esc(lei.n || 'Código da Estrada')} · ${esc(origemCE())}</div>
        <div class="tr-sec"><div class="tr-art">${marcarQ(esc(ceA[3].join('\n')), q)}</div></div>
        <div class="tr-aviso">⚖️ Texto do Código da Estrada (${esc(origemCE())}). Quadros e imagens não aparecem.</div>
        <div class="tr-barra"><button type="button" class="btn btn-primary" onclick="trCodigoArt('${esc(a[1])}')">📖 Ver no Código da Estrada</button><button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Voltar à lista</button></div>`;
      return `<div class="card-title" style="margin:0 0 4px 0;">📖 ${esc(curtaLei(a[0]))} — art.º ${esc(a[1])}</div><div class="admin-sub"><b>${esc(a[2])}</b><br>${esc(lei.n || '')} · ${esc(lei.r || '')}</div>
        <div class="tr-sec"><div class="tr-art">${marcarQ(esc(a[3]), q)}</div></div>
        <div class="tr-aviso">⚖️ Texto copiado do Diário da República (versão consolidada). Pode não ter as alterações mais recentes; quadros e imagens não aparecem.</div>${voltar}`;
    }
    if (s && s[0] === 'd') {
      const d = DUVIDAS[+s.slice(1)];
      return `<div class="card-title" style="margin:0 0 4px 0;">❓ ${esc(d.q)}</div><div class="tr-sec"><div style="font-size:.95rem;line-height:1.5;">${d.r}</div></div>${d.ok ? '' : '<div class="tr-aviso">📝 <b>Em revisão:</b> esta resposta ainda não foi confirmada pelo administrador.</div>'}
        ${apoio}${voltar}`;
    }
    if (s && !/^(q|a|tema:)/.test(s)) {
      const e = catalogo().find(x => x.id === s);
      const x = Object.assign({}, e.it, { tit: e.t, notas: e.semNotas ? [] : e.it.notas });
      return `<div class="card-title" style="margin:0 0 4px 0;">🔎 Consulta</div>${cartaoInfracao(x)}
        ${apoio}
        <div class="tr-barra"><button type="button" class="btn btn-primary" onclick="trCalcularDe('${e.id}')">▶️ Calcular o procedimento</button><button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Voltar à lista</button></div>`;
    }
    return `<div class="card-title" style="margin:0 0 4px 0;">🔎 Perguntas, infrações e lei</div>
      <div class="admin-sub">Escreva uma pergunta com as suas palavras (ex.: «o que faço se o condutor não tem seguro?», «carro estacionado no passeio», «quanto tempo dura a inibição?», «art.º 85.º») ou escolha um tema. Funciona sem Internet.</div>
      <input id="trPesq" class="tr-pesq" type="search" placeholder="🔎 Escreva a pergunta…" value="${esc(q)}" oninput="trPesquisar(this.value)" autocomplete="off">
      <div id="trRes">${resultadosConsulta(q)}</div>
      <div class="tr-barra"><button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ ${consulta.de === 'calc' ? 'Voltar à pergunta' : 'Voltar'}</button></div>`;
  }


  // ---------- 🗂️ Ocorrências guardadas (só neste telemóvel, cifradas como os registos) ----------
  const CH_OCO = 'trOcorrencias';
  let OCO = null;          // lista das ocorrências guardadas
  let ecraOco = null;      // { modo: 'lista', q, de } | { modo: 'form', id, de }
  let editarId = null;     // ocorrência que está a ser alterada na calculadora
  const cofreFechado = () => typeof cofreAtivo === 'function' && cofreAtivo() && !(typeof cofreAberto === 'function' && cofreAberto());
  const clonarJ = (o) => JSON.parse(JSON.stringify(o));
  async function carregarOco() {
    if (OCO) return OCO;
    const v = typeof lerRascunhoKV === 'function' ? await lerRascunhoKV(CH_OCO) : null;
    OCO = Array.isArray(v) ? v : [];
    // Mesma regra dos registos antigos (definida pelo administrador / pelo utilizador)
    const dias = typeof diasApagarAtual === 'function' ? diasApagarAtual() : 0;
    if (dias > 0) { const lim = Date.now() - dias * 86400000, n = OCO.length; OCO = OCO.filter(o => (o.criado || 0) >= lim); if (OCO.length !== n) await gravarOco(); }
    return OCO;
  }
  async function gravarOco() { if (typeof gravarRascunhoKV === 'function') await gravarRascunhoKV(CH_OCO, OCO); }
  function agenteAtual() {
    const d = (typeof cfg !== 'undefined' && cfg && cfg.dadosProf) || {};
    return { posto: d.posto || '', nome: d.nome || '', matricula: d.matricula || '', subunidade: d.subunidade || '' };
  }
  const textoAgente = (a) => a ? ([a.posto, a.nome].filter(Boolean).join(' ') + (a.matricula ? ` (M/${String(a.matricula).replace(/^M\//i, '')})` : '') + (a.subunidade ? ` · ${a.subunidade}` : '')).trim() : '';
  function tituloOco(o) {
    try {
      const it = analisar(o.R).itens.filter(x => x.tipo === 'co' || x.tipo === 'coe' || x.tipo === 'crime');
      return it.length ? it.map(x => maiuscula(x.curto || x.tit)).join(' · ') : 'Sem infração';
    } catch (_) { return 'Ocorrência de trânsito'; }
  }
  const dataPT = (iso) => iso ? iso.split('-').reverse().join('-') : '';
  function linhaInfoOco(o) {
    const c = o.c || {};
    return [[dataPT(c.data), c.hora].filter(Boolean).join(' '), c.local, c.matricula && '🚗 ' + c.matricula].filter(Boolean).join(' · ');
  }
  function textoBusca(o) { const c = o.c || {}; return normal([tituloOco(o), c.local, c.matricula, c.condutor, c.autos, c.nota, dataPT(c.data), o.oco && o.oco.desc].filter(Boolean).join(' ')); }

  // Modelo comum (ecrã e PDF), no mesmo formato das fichas
  function modeloOco(o) {
    const c = o.c || {}, bl = [];
    const st = (s) => semTags(String(s == null ? '' : s));
    bl.push({ t: 'titulo', txt: 'Ocorrência de trânsito' });
    [['Data e hora', [dataPT(c.data), c.hora].filter(Boolean).join(' ')], ['Local', c.local], ['Matrícula', c.matricula], ['Condutor', c.condutor], ['Auto(s) n.º', c.autos],
      ['Ocorrência associada', o.oco && o.oco.desc], ['Nota', c.nota], o.recebido ? ['Recebida de outro utilizador', o.recebidoEm ? new Date(o.recebidoEm).toLocaleString('pt-PT') : 'sim'] : null]
      .filter(x => x && x[1] && String(x[1]).trim()).forEach(([k, v]) => bl.push({ t: 'campo', k, v: String(v) }));
    const P = planear(o.R);
    bl.push({ t: 'sep' });
    bl.push({ t: 'pergunta', txt: '📋 O que preencher' });
    if (P.F.length) P.F.forEach((f, i) => { bl.push({ t: 'resposta', txt: `${i + 1}. ${st(f.t)}` }); if (f.d) bl.push({ t: 'extra', txt: st(f.d) }); });
    else bl.push({ t: 'resposta', txt: 'Nada a preencher: não há infração.' });
    P.D.forEach(d => bl.push({ t: 'extra', txt: '💶 ' + st(d) }));
    P.A.itens.forEach(x => {
      bl.push({ t: 'pergunta', txt: (x.tipo === 'crime' ? '⛔ ' : x.tipo === 'nada' ? '✅ ' : x.tipo === 'aviso' ? '⚠️ ' : '📄 ') + st(x.tit) });
      if (x.tipo === 'coe') [['Artigo violado', x.violado], ['Artigo que pune', x.punido], ['Coima', x.coimaTxt], ['Gravidade', x.gravTxt], ['Responsável', x.respTxt], ['Quem decide', x.ent]]
        .forEach(([k, v]) => v && bl.push({ t: 'extra', txt: `${k}: ${st(v)}` }));
      if (x.tipo === 'co' || x.tipo === 'crime') {
        const L = [['Artigo violado', doCE(x.violado)], ['Artigo que pune', doCE(x.punido)]];
        if (x.tipo === 'co') L.push(['Coima', `${eur(x.min)} a ${eur(x.max)}`], ['Gravidade', x.grav ? GRAV[x.grav] + (x.gravTxt ? ` (${x.gravTxt})` : '') : 'A confirmar'], ['Sanção acessória', x.grav ? x.sancao : 'A confirmar'], ['Pontos', x.grav ? x.pontos : 'A confirmar'], ['Responsável', st(x.respTxt || RESP[x.resp])]);
        else L.push(['Pena', x.penaTxt]);
        L.push(['Código da infração', x.cod ? x.cod + (x.codNota ? ` (a confirmar: ${x.codNota})` : '') : 'A confirmar']);
        if (x.auto) L.push(['Descrição para o auto', x.auto]);
        L.forEach(([k, v]) => v && bl.push({ t: 'extra', txt: `${k}: ${st(v)}` }));
      }
      (x.notas || []).forEach(n => bl.push({ t: 'extra', txt: '• ' + st(n) }));
    });
    if (P.depois.length) { bl.push({ t: 'pergunta', txt: '📝 Notas — não é para fazer no local' }); P.depois.forEach(f => bl.push({ t: 'extra', txt: `• ${st(f.t)}. ${st(f.d)}` })); }
    const R0 = R; let resp = [];
    try { R = o.R; resp = resumoRespostas(); } finally { R = R0; }
    bl.push({ t: 'pergunta', txt: '📝 Respostas dadas' });
    resp.forEach(s => bl.push({ t: 'extra', txt: '• ' + st(s) }));
    const ag = textoAgente(o.agente);
    if (ag) { bl.push({ t: 'sep' }); bl.push({ t: 'campo', k: 'Agente', v: ag }); }
    bl.push({ t: 'extra', txt: 'Apoio à decisão. Confirme sempre com a lei em vigor e os procedimentos oficiais.' });
    return bl;
  }

  function ecraOcorrencias() {
    if (ecraOco.modo === 'form') return ecraFormOco();
    return `<div class="card-title" style="margin:0 0 4px 0;">🗂️ Ocorrências de trânsito guardadas</div>
      <div class="admin-sub">Só neste telemóvel, protegidas como os registos. Pesquise por matrícula, local, condutor, infração, n.º do auto ou data.</div>
      <input id="trOcoPesq" class="tr-pesq" type="search" placeholder="🔎 Pesquisar…" value="${esc(ecraOco.q || '')}" oninput="trOcoPesquisar(this.value)" autocomplete="off">
      <div id="trOcoRes">${listaOco(ecraOco.q || '')}</div>
      <div class="tr-barra"><button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Voltar</button></div>`;
  }
  function listaOco(q) {
    const T = normal(q).split(' ').filter(w => w.length > 1);
    const L = (OCO || []).filter(o => !T.length || T.every(w => textoBusca(o).includes(w))).sort((a, b) => (b.criado || 0) - (a.criado || 0));
    if (!L.length) return `<div class="tr-vazio">${(OCO || []).length ? 'Nada encontrado.' : 'Ainda não há ocorrências guardadas. No fim de um cálculo toque em «💾 Guardar ocorrência».'}</div>`;
    return L.map(o => {
      const c = o.c || {};
      return `<div class="tr-oco">
        <div class="tr-oco-t">${esc(tituloOco(o))}</div>
        <div class="tr-oco-s">${esc(linhaInfoOco(o) || 'Sem data')}</div>
        ${c.condutor ? `<div class="tr-oco-s">👤 ${esc(c.condutor)}</div>` : ''}
        ${c.autos ? `<div class="tr-oco-s">📄 Auto(s) n.º ${esc(c.autos)}</div>` : ''}
        ${o.oco ? `<div class="tr-oco-s">🔗 ${esc(o.oco.desc)}</div>` : ''}
        ${o.recebido ? '<div class="tr-oco-s">📥 Recebida de outro utilizador</div>' : ''}
        <div class="tr-oco-b">
          <button type="button" title="Ver" onclick="trOcoVer('${o.id}')">👁️</button>
          <button type="button" title="Editar" onclick="trOcoEditar('${o.id}')">✏️</button>
          <button type="button" title="Partilhar" onclick="trOcoPdf('${o.id}','share')">📤</button>
          <button type="button" title="Gerar PDF" onclick="trOcoPdf('${o.id}','download')">📄</button>
          <button type="button" title="Enviar a outro utilizador" onclick="trOcoEnviar('${o.id}')">👥</button>
          <button type="button" title="Apagar" class="perigo" onclick="trOcoApagar('${o.id}')">🗑️</button>
        </div></div>`;
    }).join('');
  }
  function ecraFormOco() {
    const o = ecraOco.id ? (OCO || []).find(x => x.id === ecraOco.id) : null;
    const c = (o && o.c) || {};
    const agora = new Date(), hoje = agora.toISOString().slice(0, 10), hora = agora.toTimeString().slice(0, 5);
    const ag = textoAgente(agenteAtual());
    let ocs = [];
    try { ocs = typeof ocorrenciasParaAssociar === 'function' ? ocorrenciasParaAssociar() : []; } catch (_) { ocs = []; }
    const atual = o && o.oco ? o.oco.chave : '';
    const campo = (id, rot, v, tipo, ph) => `<label class="tr-campo">${rot}<input type="${tipo || 'text'}" id="${id}" value="${esc(v || '')}"${ph ? ` placeholder="${esc(ph)}"` : ''} autocomplete="off"></label>`;
    return `<div class="card-title" style="margin:0 0 4px 0;">💾 ${o ? 'Guardar alterações' : 'Guardar ocorrência'}</div>
      <div class="admin-sub">Fica guardada no Trânsito, só neste telemóvel. Todos os campos são opcionais.</div>
      <div class="tr-dois">${campo('trOcData', 'Data', c.data || hoje, 'date')}${campo('trOcHora', 'Hora', c.hora || hora, 'time')}</div>
      ${campo('trOcLocal', 'Local', c.local, 'text', 'Ex.: Av. da Liberdade, Lisboa')}
      ${campo('trOcMat', 'Matrícula', c.matricula, 'text', 'Ex.: AA-00-AA')}
      ${campo('trOcAutos', 'N.º do(s) auto(s)', c.autos, 'text')}
      ${campo('trOcCond', 'Nome do condutor (opcional)', c.condutor, 'text')}
      <label class="tr-campo">Associar a uma ocorrência do Histórico
        <input type="search" id="trOcOcoPesq" placeholder="🔎 Procurar (NUIPC, título, nome)…" oninput="trOcoFiltrarAssoc(this.value)" autocomplete="off">
        <select id="trOcOco">${['<option value="">Não associar</option>'].concat(ocs.slice(0, 300).map(x => `<option value="${esc(x.chave)}"${x.chave === atual ? ' selected' : ''}>${esc(x.desc)}</option>`)).join('')}</select>
      </label>
      <label class="tr-campo">Nota<textarea id="trOcNota" rows="3">${esc(c.nota || '')}</textarea></label>
      <div class="tr-ajuda">👮 Agente: <b>${ag ? esc(ag) : 'sem dados profissionais'}</b>${ag ? ' (dos dados profissionais).' : ' — preencha em Definições → Dados profissionais.'}</div>
      <button type="button" class="btn btn-primary" style="width:100%;" onclick="trOcoGuardar()">💾 Guardar</button>
      <div class="tr-barra"><button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Cancelar</button></div>`;
  }

  window.trOcoAbrir = async function () {
    if (cofreFechado()) { if (typeof mostrarToast === 'function') mostrarToast('Abra primeiro os registos.'); return; }
    await carregarOco(); consulta = null; ecraOco = { modo: 'lista', q: '', de: inicio ? 'inicio' : 'calc' }; desenhar(); window.scrollTo(0, 0);
  };
  window.trOcoPesquisar = function (v) { if (!ecraOco) return; ecraOco.q = v; const e = document.getElementById('trOcoRes'); if (e) e.innerHTML = listaOco(v); };
  window.trOcoFiltrarAssoc = function (v) {
    const s = document.getElementById('trOcOco'); if (!s) return;
    const T = normal(v).split(' ').filter(Boolean);
    [...s.options].forEach((op, i) => { op.hidden = i > 0 && T.length && !T.every(w => normal(op.textContent).includes(w)); });
    const prim = [...s.options].find((op, i) => i > 0 && !op.hidden); if (T.length && prim) s.value = prim.value;
  };
  window.trGuardarOco = async function () {
    if (cofreFechado()) { if (typeof mostrarToast === 'function') mostrarToast('Abra primeiro os registos.'); return; }
    await carregarOco(); ecraOco = { modo: 'form', id: editarId, de: 'calc' }; desenhar(); window.scrollTo(0, 0);
  };
  window.trOcoGuardar = async function () {
    if (cofreFechado()) { if (typeof mostrarToast === 'function') mostrarToast('Abra primeiro os registos.'); return; }
    await carregarOco();
    const v = (id) => ((document.getElementById(id) || {}).value || '').trim();
    const c = { data: v('trOcData'), hora: v('trOcHora'), local: v('trOcLocal'), matricula: v('trOcMat').toUpperCase(), autos: v('trOcAutos'), condutor: v('trOcCond'), nota: v('trOcNota') };
    const ch = v('trOcOco');
    let oco = null;
    if (ch) { let ocs = []; try { ocs = ocorrenciasParaAssociar(); } catch (_) {} const x = ocs.find(y => y.chave === ch); if (x) oco = { chave: x.chave, desc: x.desc, nuipc: x.nuipc, npp: x.npp, titulo: x.titulo }; }
    let o = ecraOco && ecraOco.id ? OCO.find(x => x.id === ecraOco.id) : null;
    if (o) Object.assign(o, { c, oco, R: ecraOco.de === 'calc' ? clonarJ(R) : o.R, editado: Date.now() });
    else { o = { id: 'tr' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), criado: Date.now(), R: clonarJ(R), c, oco, agente: agenteAtual() }; OCO.push(o); }
    await gravarOco();
    editarId = null;
    ecraOco = { modo: 'lista', q: '', de: 'inicio' }; inicio = true; R = {}; H = []; memoria = {};
    desenhar(); window.scrollTo(0, 0);
    if (typeof mostrarToast === 'function') mostrarToast('💾 Ocorrência guardada.');
  };
  const achar = (id) => (OCO || []).find(x => x.id === id);
  window.trOcoVer = function (id) {
    const o = achar(id); if (!o || typeof abrirVisualizador !== 'function') return;
    abrirVisualizador('🚦 Ocorrência de trânsito', htmlModeloFicha(modeloOco(o)), `
      <button type="button" class="btn btn-danger" onclick="fecharVisualizador(); trOcoApagar('${id}')">🗑️ Apagar</button>
      <button type="button" class="btn btn-warning" onclick="fecharVisualizador(); trOcoEditar('${id}')">✏️ Editar</button>
      <button type="button" class="btn btn-neutral" onclick="trOcoPdf('${id}','share')">📤 Partilhar</button>
      <button type="button" class="btn btn-accent" onclick="trOcoPdf('${id}','download')">📄 Gerar PDF</button>
      <button type="button" class="btn btn-neutral" onclick="fecharVisualizador(); trOcoEnviar('${id}')">👥 Enviar a outro utilizador</button>
      ${o.oco ? `<button type="button" class="btn btn-neutral" onclick="fecharVisualizador(); trOcoAbrirAssoc('${id}')">🔗 Abrir a ocorrência associada</button>` : ''}`);
  };
  window.trOcoPdf = async function (id, modo) {
    const o = achar(id); if (!o) return;
    if (!window.jspdf || !window.jspdf.jsPDF || typeof gerarPdfModelo !== 'function') { if (typeof mostrarToast === 'function') mostrarToast('Biblioteca de PDF indisponível.'); return; }
    try {
      const blob = await gerarPdfModelo(modeloOco(o));
      const c = o.c || {};
      const nome = (typeof nomeFicheiroSeguro === 'function' ? nomeFicheiroSeguro : (s) => s)(`Trânsito ${dataPT(c.data) || ''} ${c.matricula || ''}`.trim()) + '.pdf';
      await entregarFicheiroGerado(blob, nome, 'application/pdf', 'Ocorrência de trânsito', modo);
    } catch (e) { console.warn(e); if (typeof mostrarToast === 'function') mostrarToast('Não foi possível gerar o PDF.'); }
  };
  window.trOcoEditar = function (id) {
    const o = achar(id); if (!o) return;
    R = clonarJ(o.R); memoria = {}; marcados = { id: null, v: [] };
    H = construirPassos(R).filter(respondido).map(p => p.campos ? p.campos.map(c => c.k) : [p.id]);
    editarId = id; inicio = false; consulta = null; ecraOco = null; desenhar(); window.scrollTo(0, 0);
    if (typeof mostrarToast === 'function') mostrarToast('Altere as respostas («↩️ Alterar a última resposta») ou toque em «💾 Guardar alterações».', 4500);
  };
  window.trOcoApagar = function (id) {
    const o = achar(id); if (!o) return;
    const apagar = async () => { OCO = OCO.filter(x => x.id !== id); await gravarOco(); if (ecraOco) desenhar(); if (typeof mostrarToast === 'function') mostrarToast('🗑️ Ocorrência apagada.'); };
    if (typeof abrirModalConfirmar === 'function') abrirModalConfirmar('Apagar ocorrência', `Apagar a ocorrência «${tituloOco(o)}»${o.c && o.c.matricula ? ` (${o.c.matricula})` : ''}? Não pode ser desfeito.`, 'Apagar', apagar);
    else apagar();
  };
  window.trOcoEnviar = function (id) { if (achar(id) && typeof enviarAoColega === 'function') enviarAoColega('transito', id); };
  window.trOcoAbrirAssoc = function (id) {
    const o = achar(id); if (!o || !o.oco) return;
    if (typeof abrirAba === 'function') abrirAba('historico');
    const p = document.getElementById('pesquisaHist');
    if (p) { p.value = o.oco.nuipc || o.oco.npp || o.oco.titulo || ''; if (typeof renderizarHistorico === 'function') renderizarHistorico(); }
  };
  // Para o envio a outro utilizador (index.html)
  window.trPacoteOco = function (id) { const o = achar(id); return o ? [clonarJ(o)] : []; };
  window.trResumoOco = function (L) { return (L || []).map(o => `🚦 Trânsito · ${tituloOco(o)}${o.c && o.c.matricula ? ' · ' + o.c.matricula : ''}`); };
  window.trReceberOco = async function (L) {
    await carregarOco();
    let n = 0;
    (L || []).forEach(o0 => {
      if (!o0 || !o0.R) return;
      const o = clonarJ(o0);
      if (OCO.some(x => x.id === o.id)) o.id = 'tr' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      o.oco = null; o.recebido = true; o.recebidoEm = Date.now();
      OCO.push(o); n++;
    });
    await gravarOco();
    return n;
  };

  // ---------- 📖 Código da Estrada: texto completo, com pesquisa (sombreado e ▲▼) ----------
  // O texto vem do PDF da versão consolidada: o que o administrador carregou no Painel (guardado no telemóvel,
  // funciona sem Internet) ou, se não houver, o incluído na app (codigo_estrada.js).
  let CE = null, ceEst = '';                       // ceEst: '' | 'a carregar' | 'ok' | 'erro'
  const cePesq = { q: '', i: 0, marcas: [], el: null, txt: null, dobra: null };
  function carregarCE() {
    if (CE || ceEst === 'a carregar') return;
    ceEst = 'a carregar';
    const pub = typeof window.sipCodigoEstradaPublicado === 'function' ? Promise.resolve().then(() => window.sipCodigoEstradaPublicado()).catch(() => null) : Promise.resolve(null);
    pub.then(d => {
      if (d && Array.isArray(d.b)) { CE = d; ceEst = 'ok'; aposCE(); return; }
      if (window.TR_CE) { CE = window.TR_CE; ceEst = 'ok'; aposCE(); return; }
      const el = document.createElement('script'); el.src = 'codigo_estrada.js'; el.async = true;
      el.onload = () => { CE = window.TR_CE || null; ceEst = CE ? 'ok' : 'erro'; aposCE(); };
      el.onerror = () => { ceEst = 'erro'; aposCE(); };
      document.head.appendChild(el);
    });
  }
  function aposCE() { if (consulta && (!consulta.sel || consulta.sel.startsWith('codigo') || consulta.sel[0] === 'a')) desenhar(); }
  // O index.html avisa quando chega um texto novo publicado pelo administrador
  window.addEventListener('sip-codigo-estrada', () => { CE = null; ceEst = ''; cePesq.txt = null; if (consulta) carregarCE(); });
  function origemCE() {
    if (!CE) return '';
    const d = CE.quando ? new Date(CE.quando).toLocaleDateString('pt-PT') : (CE.data ? CE.data.split('-').reverse().join('/') : '');
    return (CE.ultima ? 'última alteração: ' + CE.ultima : '') + (CE.publicado ? ' · carregado pelo administrador' + (d ? ' em ' + d : '') : ' · texto incluído na app' + (d ? ' (' + d + ')' : ''));
  }
  function artigoCE(n) {
    if (!CE) return null;
    for (let i = CE.ic + 1; i < CE.b.length; i++) if (CE.b[i][0] === 'a' && CE.b[i][1] === n) return CE.b[i];
    return null;
  }
  const idArt = (n) => 'ceA-' + n.replace(/[^0-9A-Za-z]/g, '_');
  function htmlCE() {
    const t = (x, c) => `<div class="ce-t${c ? ' ' + c : ''}">${esc(x)}</div>`;
    return CE.b.map((b, i) => {
      const doCod = i > CE.ic;
      if (b[0] === 'c') return `<div class="ce-cab">${t(b[1][0], 'ce-c1')}${b[1][1] ? t(b[1][1], 'ce-c2') : ''}</div>`;
      if (b[0] === 'p') return `<div class="ce-pre">${b[1].map(x => `<p class="ce-t">${esc(x)}</p>`).join('')}</div>`;
      if (b[0] === 'a') return `<div class="ce-art"${doCod ? ` id="${idArt(b[1])}"` : ''}>${t('Artigo ' + b[1], 'ce-an')}${b[2] ? t(b[2], 'ce-at') : ''}${b[3].map(x => `<p class="ce-t">${esc(x)}</p>`).join('')}</div>`;
      if (b[0] === 'x') {
        const li = (L) => `<ul>${L.map(x => `<li class="ce-t">${esc(x)}</li>`).join('')}</ul>`;
        return `<details class="ce-hist"><summary>Alterações e versões anteriores deste artigo</summary>${b[3] ? t(b[3]) : ''}${b[1].length ? '<div>Contém as alterações introduzidas pelos seguintes diplomas:</div>' + li(b[1]) : ''}${b[2].length ? '<div>Versões anteriores deste artigo:</div>' + li(b[2]) : ''}</details>`;
      }
      return '';
    }).join('');
  }
  // ---------- 🔢 Procurar código da infração (tabela transito_codigos.js; a frase é a da codificação) ----------
  const COD_MAX = 60;
  const COD_PAL = new Set('a o e de da do das dos em no na nos nas com sem por para ou os as um uma que ao aos se'.split(' '));
  // palavras do dia a dia → palavras da codificação (sem acentos)
  const COD_SIN = { telemovel: ['radiotelefon', 'telemovel', 'aparelho'], telemoveis: ['radiotelefon', 'telemovel', 'aparelho'], telefone: ['radiotelefon', 'telefon'],
    peao: ['peao', 'peoes'], peoes: ['peao', 'peoes'], carta: ['carta', 'titulo de conducao', 'habilitacao'], droga: ['psicotropic', 'estupefac'], drogas: ['psicotropic', 'estupefac'],
    radar: ['radar', 'detecao', 'perturbar o funcionamento'], mota: ['motociclo'], moto: ['motociclo'], carro: ['automovel'], bicicleta: ['velocipede', 'bicicleta'],
    trotinete: ['trotineta'], trotinetes: ['trotineta'], semaforo: ['semaforo', 'luminos'], rotunda: ['rotunda'], cadeirinha: ['retencao'], crianca: ['crianca', 'retencao'] };
  const raizPal = (w) => { for (const f of ['amento', 'imento', 'ados', 'adas', 'ado', 'ada', 'ou', 'ar', 'er', 'ir', 'oes', 'aes', 'es', 's']) if (w.endsWith(f) && w.length - f.length >= 4) return w.slice(0, -f.length); return w; };
  function procurarCodigos(q) {
    const T = tabCod(); if (!T) return [];
    if (!T._n) T._n = T.inf.map(i => dobrar(`${i[3]} ${T.secs[i[11]] || ''}`));
    const d = dobrar(String(q || '')).trim();
    if (!d) return [];
    // código (completo ou parte, ex.: «1.86.027» ou «027.01»)
    if (/^\d[\d. ]*\.[\d. ]*$/.test(d)) { const c = d.replace(/\s+/g, ''); return T.inf.filter(i => i[0].includes(c)); }
    // artigo (ex.: «49», «49.º», «art 49 2», «14.º-A n.º 2»)
    const m = d.match(/^(?:art(?:igo)?s?\.?º?\s*)?(\d{1,3})\s*\.?\s*º?(?:\s*-\s*([a-z])\b)?(?:\s*(?:,|n\.?\s*º?)?\s*(\d{1,2}))?\s*$/);
    if (m && (/^\d{1,3}$/.test(d) || /º|art|n\./.test(d) || m[3])) {
      const art = m[1] + '.º' + (m[2] ? '-' + m[2].toUpperCase() : '');
      return T.inf.filter(i => i[1] === art && (!m[3] || String(i[2]) === m[3]));
    }
    const P = d.split(/[^a-z0-9,]+/).filter(w => w.length > 1 && !COD_PAL.has(w)).map(w => COD_SIN[w] || [raizPal(w)]);
    if (!P.length) return [];
    // primeiro as que têm as palavras mais cedo na descrição (a matéria só conta no fim)
    const pos = (k) => P.reduce((t, alt) => { const v = Math.min(...alt.map(w => { const j = T._n[k].indexOf(w); return j < 0 ? 1e6 : j; })); return t + (v >= T._d[k] ? 5000 : v); }, 0);
    if (!T._d) T._d = T.inf.map(i => dobrar(i[3]).length);
    return T.inf.map((i, k) => [i, k]).filter(([i, k]) => P.every(alt => alt.some(w => T._n[k].includes(w))))
      .map(([i, k]) => [i, pos(k), k]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]);
  }
  const coimaCod = (i) => (i[5] != null ? `${eur(i[5])} a ${eur(i[6])}` : esc(i[7] || 'a confirmar'));
  const tagGrav = (g) => `<span class="tr-tag cg ${g}">${GRAV[g] || 'a confirmar'}</span>`;
  const artCod = (i) => `art.º ${i[1]}${i[2] ? ' n.º ' + i[2] : ''}${i.t === 1 ? ' do RST' : ''}`;
  function avisosCod(i) {
    const T = tabCod(), L = [];
    if (i[12] === 'mudou') L.push(`O art.º ${i[1]} foi alterado depois desta codificação: confirme a gravidade, a coima e a descrição com a lei em vigor.`);
    if (i[12] === 'dif' && !/^coima corrigida/.test(i[13])) L.push(`A coima desta codificação não bate certo com a lei em vigor. Pela lei: ${esc(i[13])}.`);
    if (i[14]) L.push(/^pela lei/.test(i[14]) ? maiuscula(esc(i[14])) + '.' : `A própria codificação não é coerente neste código (${esc(i[14])}).`);
    if (i[0][0] !== { leve: '1', grave: '2', mg: '3' }[i[4]] && !i[14]) L.push('O primeiro algarismo do código não corresponde à gravidade.');
    return L;
  }
  // Notas sem «a confirmar»: o que já foi conferido e corrigido pela lei em vigor
  function notasCod(i) {
    const L = [];
    if (i[12] === 'lei' && i.t === 1) L.push(`Conferido com a lei atual: ${esc(i[13])}.`);
    else if (i[12] === 'lei') L.push(`O art.º ${esc(i[1])} foi alterado depois desta codificação; a gravidade e a coima foram conferidas com a lei atual${/: /.test(i[13]) ? ' (' + esc(i[13].replace(/^[^:]*: /, '')) + ')' : ''}.`);
    if (i[12] === 'dif' && /^coima corrigida/.test(i[13])) L.push(i.t === 1 ? maiuscula(esc(i[13])) + '.' : `Coima corrigida pela lei em vigor (${esc(i[13].replace(/^coima corrigida pela lei; /, ''))}).`);
    return L;
  }
  function linhaCod(i, q) {
    const av = avisosCod(i).length;
    return `<button type="button" class="tr-qop tr-cod" onclick="trCodVer('${i[0]}')"><b class="tr-codn">${esc(i[0])}</b> ${tagGrav(i[4])}${av ? ' <span class="tr-tag conf">a confirmar</span>' : ''}<small>${coimaCod(i)} · ${artCod(i)}</small><span class="tr-codd">${marcarQ(esc(i[3]), q)}</span></button>`;
  }
  function ecraCods(s) {
    carregarCod(); carregarQA();
    const T = tabCod(), voltar = `<div class="tr-barra"><button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Voltar</button></div>`;
    const tit = '<div class="card-title" style="margin:0 0 4px 0;">🔢 Procurar código da infração</div>';
    if (!T) return `${tit}<div class="tr-ajuda">${qaEst.cod === 'erro' ? 'Não foi possível abrir a tabela dos códigos. Abra a app uma vez com Internet e tente de novo.' : 'A abrir a tabela dos códigos…'}</div>${voltar}`;
    const sub = `<div class="admin-sub">${T.partes.map(x => `${esc(x.T.versao)} · ${x.n} infrações ${x.d.curto} · ${esc(x.T.base)}`).join('<br>')}</div>`;
    if (s.startsWith('cods:c')) {
      const i = infCod(s.slice(6)); if (!i) return `${tit}<div class="tr-ajuda">Código não encontrado.</div>${voltar}`;
      const av = avisosCod(i), sec = T.secs[i[11]] || '';
      const d = tabDe(i), iLei = window.TR_LEI ? window.TR_LEI.arts.findIndex(a => a[0] === d.dip && a[1] === i[1]) : -1;
      const temArt = d.dip === 'CE' ? (window.TR_LEI ? iLei >= 0 : true) : iLei >= 0;
      const verArt = d.dip === 'CE' ? `trCodigoArt('${esc(i[1])}')` : `trVer('a${iLei}')`;
      return `${tit}${sub}<div class="tr-sec tr-inf ${i[4]}"><h4>📄 <span class="tr-codn">${esc(i[0])}</span></h4>
        <div class="tr-resp" style="margin-bottom:8px;">${esc(i[3])}</div>
        <table class="tr-tab">${linha('Gravidade', GRAV[i[4]] || 'A confirmar')}${linha('Coima', coimaCod(i))}${linha('Artigo', esc(`art.º ${i[1]}${i[2] ? ' n.º ' + i[2] : ''}`) + ' ' + esc(d.curto === 'do RST' ? 'do Regulamento de Sinalização do Trânsito' : d.curto))}${i[8] ? linha('Artigo que pune', esc(i[8])) : ''}
        ${i[9].length ? linha('Sanção acessória', i[9].map(esc).join('<br>')) : ''}${i[10].length ? linha('Outras medidas', i[10].map(esc).join('<br>')) : ''}${sec ? linha('Matéria', esc(sec)) : ''}</table></div>
        ${av.map(a => `<div class="tr-dif">⚠️ <b>A confirmar:</b> ${a}</div>`).join('')}
        ${notasCod(i).map(a => `<div class="tr-aviso" style="background:#f0fdf4;border-color:#86efac;color:#14532d;">✅ ${a}</div>`).join('')}
        ${i[15] ? `<div class="tr-aviso">ℹ️ ${maiuscula(esc(i[15]))}.</div>` : ''}
        <div class="tr-aviso">⚠️ Apoio à decisão. Confirme sempre com a lei em vigor e os procedimentos oficiais.</div>
        <div class="tr-barra"><button type="button" class="btn btn-primary" onclick="trCodCopiar('${i[0]}')">📋 Copiar o código</button>${temArt ? `<button type="button" class="btn btn-neutral" onclick="${verArt}">📖 Ver o art.º ${esc(i[1])}${d.dip === 'RST' ? ' do RST' : ''}</button>` : ''}<button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Voltar</button></div>`;
    }
    if (s.startsWith('cods:s')) {
      const k = +s.slice(6), L = T.inf.filter(i => i[11] === k);
      return `${tit}<div class="tr-gcat">${esc(T.secs[k] || '')}</div><div class="admin-sub">${L.length} infrações.</div><div class="tr-ops">${L.map(i => linhaCod(i, '')).join('')}</div>${voltar}`;
    }
    return `${tit}${sub}
      <div class="admin-sub">Escreva palavras (ex.: «passeio peões»), o artigo (ex.: «49.º 1») ou o código (ex.: «1.86.027» ou «1.89.024»). A descrição é a da codificação.</div>
      <input id="trCodQ" class="tr-pesq" type="search" placeholder="🔎 Palavras, artigo ou código…" value="${esc(consulta.cq || '')}" oninput="trCodPesquisar(this.value)" autocomplete="off" enterkeyhint="search">
      <div id="trCodRes">${resultadosCods()}</div>${voltar}`;
  }
  function resultadosCods() {
    const T = tabCod(), q = consulta.cq || '';
    if (!q.trim()) return T.partes.map(x => `<div class="tr-gcat">Por matéria — ${esc(x.d.nome)}</div><div class="tr-ops">${x.secs.map(k => [T.secs[k], k, T.inf.filter(i => i[11] === k).length]).filter(z => z[2]).map(([n, k, c]) => `<button type="button" class="tr-qop" onclick="trCodSec(${k})">${esc(n)}<small>${c} infrações</small></button>`).join('')}</div>`).join('');
    const L = procurarCodigos(q), n = consulta.cmax || COD_MAX;
    if (!L.length) return '<div class="tr-ajuda">Nada encontrado. Experimente outras palavras, só o número do artigo ou o início do código.</div>';
    return `<div class="admin-sub">${L.length} ${L.length === 1 ? 'infração' : 'infrações'}${L.length > n ? ` (mostra ${n})` : ''}</div><div class="tr-ops">${L.slice(0, n).map(i => linhaCod(i, q)).join('')}</div>`
      + (L.length > n ? `<button type="button" class="btn btn-neutral" style="width:100%;margin-top:8px;" onclick="trCodMais()">Mostrar mais</button>` : '');
  }

  function ecraCodigo() {
    carregarCE();
    const voltar = `<div class="tr-barra"><button type="button" class="btn btn-neutral" onclick="trVoltar()">↩️ Voltar</button></div>`;
    if (!CE) return `<div class="card-title" style="margin:0 0 4px 0;">📖 Código da Estrada</div><div class="tr-ajuda">${ceEst === 'erro' ? 'Não foi possível abrir o texto do Código da Estrada. Abra a app uma vez com Internet e tente de novo.' : 'A abrir o Código da Estrada…'}</div>${voltar}`;
    return `<div class="card-title" style="margin:0 0 4px 0;">📖 Código da Estrada</div>
      <div class="admin-sub">Decreto-Lei n.º 114/94, versão consolidada · ${CE.nArtigos || ''} artigos · ${esc(origemCE())}</div>
      <div class="admin-sub">Pesquise uma palavra ou frase (sem se preocupar com acentos): fica sombreada no texto e passa de uma para outra com ▲ e ▼. Para ir a um artigo, escreva o número (ex.: «85.º»).</div>
      <div id="ceTexto" class="ce-texto">${htmlCE()}</div>
      <div class="tr-aviso">⚖️ Texto tirado do PDF da versão consolidada. Quadros e imagens não aparecem. Confirme sempre com a lei em vigor.</div>
      <div class="ce-barra">
        <input id="ceQ" type="search" placeholder="🔎 Pesquisar no Código da Estrada…" value="${esc(cePesq.q)}" oninput="trCePesquisar(this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault();trCeIr(event.shiftKey?-1:1);}" autocomplete="off" enterkeyhint="search">
        <div class="ce-nav"><span class="ce-n" id="ceN"></span><span id="ceIrArt"></span>
          <button type="button" id="ceAnt" onclick="trCeIr(-1)" aria-label="Anterior">▲</button><button type="button" id="ceSeg" onclick="trCeIr(1)" aria-label="Seguinte">▼</button></div>
      </div>${voltar}`;
  }
  // Pesquisa sem acentos nem maiúsculas: cada letra dobrada fica na mesma posição do texto original
  const dobrar = (s) => { let r = ''; for (const c of s) { const d = c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); r += d.length === c.length ? d : c.toLowerCase().length === c.length ? c.toLowerCase() : c; } return r; };
  function ceDepois() {
    const box = document.getElementById('ceTexto'); if (!box) return;
    cePesq.el = [...box.querySelectorAll('.ce-t')];
    cePesq.txt = cePesq.el.map(e => e.textContent);
    cePesq.dobra = cePesq.txt.map(dobrar);
    cePesq.marcas = [];
    const alvo = consulta.sel.startsWith('codigo:') ? consulta.sel.slice(7) : '';
    if (cePesq.q) aplicarPesq(false); else atualizarNav();
    if (alvo) { const a = document.getElementById(idArt(alvo)); if (a) setTimeout(() => a.scrollIntoView({ block: 'start' }), 30); }
  }
  function aplicarPesq(saltar) {
    const E = cePesq.el; if (!E) return;
    cePesq.marcas.forEach(e => { e.textContent = cePesq.txt[e._ce]; });
    const usados = [];
    const q = dobrar(cePesq.q.replace(/\s+/g, ' ').trim());
    if (q.length >= 2) {
      E.forEach((e, k) => {
        const d = cePesq.dobra[k]; let i = d.indexOf(q); if (i < 0) return;
        const o = cePesq.txt[k]; let h = '', ult = 0;
        while (i >= 0) { h += esc(o.slice(ult, i)) + '<mark>' + esc(o.slice(i, i + q.length)) + '</mark>'; ult = i + q.length; i = d.indexOf(q, ult); }
        e.innerHTML = h + esc(o.slice(ult)); e._ce = k; usados.push(e);
      });
    }
    cePesq.marcas = usados;
    cePesq.todas = [...document.querySelectorAll('#ceTexto mark')];
    if (cePesq.i >= cePesq.todas.length) cePesq.i = 0;
    atualizarNav();
    if (saltar && cePesq.todas.length) irMarca(cePesq.i);
  }
  function atualizarNav() {
    const n = (cePesq.todas || []).length, el = document.getElementById('ceN');
    const q = cePesq.q.trim();
    if (el) el.textContent = !q ? 'Escreva para pesquisar' : dobrar(q).length < 2 ? 'Escreva pelo menos 2 letras' : n ? `${cePesq.i + 1} de ${n}` : 'Sem resultados';
    ['ceAnt', 'ceSeg'].forEach(id => { const b = document.getElementById(id); if (b) b.disabled = n < 1; });
    // «85», «85.º», «art. 85», «artigo 85.º-A» → botão para ir ao artigo
    const m = q.match(/^(?:art(?:igo|\.)?\.?\s*)?(\d{1,3})\s*(?:\.?\s*º)?\s*(?:-?\s*([a-z]))?$/i), ir = document.getElementById('ceIrArt');
    if (ir) {
      const n2 = m ? m[1] + '.º' + (m[2] ? '-' + m[2].toUpperCase() : '') : '';
      ir.innerHTML = n2 && artigoCE(n2) ? `<button type="button" class="ce-irart" onclick="trCodigoIr('${n2}')">➜ Art.º ${n2}</button>` : '';
      if (el && ir.innerHTML && !n) el.textContent = 'Ir ao artigo:';
    }
  }
  function irMarca(i) {
    const T = cePesq.todas || []; if (!T.length) return;
    T.forEach(m => m.classList.remove('ce-cur'));
    const m = T[i]; m.classList.add('ce-cur');
    const det = m.closest('details'); if (det) det.open = true;
    m.scrollIntoView({ block: 'center' });
    atualizarNav();
  }
  let ceTempo = null;
  window.trCePesquisar = function (v) { cePesq.q = v; cePesq.i = 0; clearTimeout(ceTempo); ceTempo = setTimeout(() => { ceTempo = null; aplicarPesq(true); }, 250); };
  window.trCeIr = function (d) {
    if (ceTempo) { clearTimeout(ceTempo); ceTempo = null; const inp = document.getElementById('ceQ'); if (inp && inp.value !== cePesq.q) { cePesq.q = inp.value; cePesq.i = 0; } aplicarPesq(false); }
    const n = (cePesq.todas || []).length; if (!n) return;
    const cur = (cePesq.todas || []).some(m => m.classList.contains('ce-cur'));
    cePesq.i = cur ? (cePesq.i + d + n) % n : (d > 0 ? cePesq.i : n - 1);
    irMarca(cePesq.i);
  };
  window.trCodigoIr = function (n) { const a = document.getElementById(idArt(n)); if (a) a.scrollIntoView({ block: 'start' }); };
  window.trCodigo = function () { consulta = { q: '', sel: 'codigo', de: inicio ? 'inicio' : 'calc', pilha: [], soCodigo: true }; desenhar(); window.scrollTo(0, 0); };
  window.trCodigoArt = function (n) { if (!consulta) return; (consulta.pilha = consulta.pilha || []).push(consulta.sel); consulta.sel = 'codigo:' + n; desenhar(); };
  window.trCodigoTexto = function () { return CE; };   // para os testes
  // 🔢 Procurar código
  window.trCodigos = function () { consulta = { q: '', sel: 'cods', de: inicio ? 'inicio' : 'calc', pilha: [], soCodigo: true, cq: '' }; desenhar(); window.scrollTo(0, 0); };
  let codTempo = null;
  window.trCodPesquisar = function (v) { if (!consulta) return; consulta.cq = v; consulta.cmax = 0; clearTimeout(codTempo); codTempo = setTimeout(() => { const el = document.getElementById('trCodRes'); if (el && tabCod()) el.innerHTML = resultadosCods(); }, 200); };
  window.trCodMais = function () { if (!consulta) return; consulta.cmax = (consulta.cmax || COD_MAX) + COD_MAX; const el = document.getElementById('trCodRes'); if (el) el.innerHTML = resultadosCods(); };
  window.trCodSec = function (k) { if (!consulta) return; (consulta.pilha = consulta.pilha || []).push(consulta.sel); consulta.sel = 'cods:s' + k; desenhar(); window.scrollTo(0, 0); };
  window.trCodVer = function (c) {
    if (!consulta) consulta = { q: '', sel: null, de: inicio ? 'inicio' : 'calc', pilha: [], soCodigo: true, cq: '' };
    (consulta.pilha = consulta.pilha || []).push(consulta.sel); consulta.sel = 'cods:c' + c; desenhar(); window.scrollTo(0, 0);
  };
  window.trCodCopiar = function (c) { const ok = () => { if (typeof mostrarToast === 'function') mostrarToast('Código copiado.'); }; try { navigator.clipboard.writeText(c).then(ok, () => {}); } catch (_) {} };
  window.trProcurarCodigos = function (q) { return procurarCodigos(q).map(i => i[0]); };   // para os testes
  // para os testes: cada sinal com código do RST tem de bater com a tabela (gravidade e coima; em autoestrada, muito grave)
  window.trSinaisCodigos = function () {
    return SINAIS.filter(x => x.cod || x.codAe).map(x => {
      const L = [];
      [[x.cod, x.g], [x.codAe, 'mg']].forEach(([c, g]) => (String(c || '').match(RX_CODI) || []).forEach(k => {
        const e = infCod(k);
        if (!e) L.push(k + ' não está na tabela');
        else if (e[4] !== g || e[5] !== x.min || e[6] !== x.max) L.push(`${k}: a tabela diz ${e[4]} ${e[5]}–${e[6]}`);
      }));
      return { v: x.v, nota: L.join('; ') };
    });
  };

  // ---------- ações (globais, chamadas pelos botões e pelo index.html) ----------
  window.trConsulta = function () { consulta = { q: '', sel: null, de: inicio ? 'inicio' : 'calc' }; desenhar(); window.scrollTo(0, 0); };
  window.trPesquisar = function (v) { if (!consulta) return; consulta.q = v; const el = document.getElementById('trRes'); if (el) el.innerHTML = resultadosConsulta(v); };
  window.trVer = function (id) { if (!consulta) return; (consulta.pilha = consulta.pilha || []).push(consulta.sel); consulta.sel = id; desenhar(); window.scrollTo(0, 0); };
  window.trTema = function (k) { if (!consulta) return; (consulta.pilha = consulta.pilha || []).push(consulta.sel); consulta.sel = 'tema:' + k; desenhar(); window.scrollTo(0, 0); };
  window.trCalcularInf = function (v) { consulta = null; inicio = false; R = { infs: [v] }; H = [['infs']]; memoria = {}; marcados = { id: null, v: [] }; desenhar(); window.scrollTo(0, 0); };
  window.trPerguntar = function (q) { const r = window.TR_QA ? window.TR_QA.procurar(q, 5).map(x => window.TR_QA.QA[x.id].q) : null; return r; };
  window.trProcurarLei = function (q) { return window.TR_QA && window.TR_LEI ? window.TR_QA.procurarLei(q, 5).map(i => { const a = window.TR_LEI.arts[i]; return a[0] + ' ' + a[1] + ' ' + a[2]; }) : null; };
  window.trCalcularDe = function (id) {
    const e = catalogo().find(x => x.id === id); if (!e) return;
    consulta = null; inicio = false; R = { infs: e.r.infs.slice() }; H = [['infs']]; memoria = {}; marcados = { id: null, v: [] }; desenhar();
  };
  window.trRenderizar = function () { carregarCod(); desenhar(); };
  window.trComecar = function () { editarId = null; ecraOco = null; inicio = false; R = {}; H = []; memoria = {}; marcados = { id: null, v: [] }; desenhar(); };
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
    if (p.sinais) {
      const b = document.querySelector(`#panelTransito .tr-sinal[data-v="${v}"]`), on = L.includes(v);
      if (b) { b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); }
      const ok = document.getElementById('trSinaisOk'), n = L.length;
      if (ok) ok.textContent = 'Continuar ➜' + (n ? ` (${n} marcad${n > 1 ? 'os' : 'o'})` : '');
      if (b) return;
    }
    desenhar();
  };
  window.trIrGrupo = function (k) { const e = document.getElementById('trG_' + k); if (e) window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 80); };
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
    if (ecraOco) {
      if (ecraOco.modo === 'form' && ecraOco.de !== 'calc') ecraOco = { modo: 'lista', q: '', de: 'inicio' };
      else { if (ecraOco.modo === 'lista') inicio = ecraOco.de !== 'calc'; ecraOco = null; }
      desenhar(); return true;
    }
    if (consulta) {
      if (consulta.sel) {
        consulta.sel = (consulta.pilha || []).pop() || null;
        if (!consulta.sel && consulta.soCodigo) { inicio = consulta.de !== 'calc'; consulta = null; }   // aberto direto do início
      } else { inicio = consulta.de !== 'calc'; consulta = null; }
      desenhar(); return true;
    }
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
  window.trCopiarAuto = function (b) {
    const t = b.parentNode.querySelector('.tr-auto-x'); if (!t) return;
    const ok = () => { if (typeof mostrarToast === 'function') mostrarToast('Descrição copiada.'); };
    try { navigator.clipboard.writeText(t.innerText.trim()).then(ok, () => {}); } catch (_) {}
  };
  // Para os testes
  const semTags = (s) => String(s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  window.trAnalisar = function (r) { return analisar(r).itens; };
  window.trPlano = function (r) { const P = planear(r); return { F: P.F.map(f => semTags(f.t + ' | ' + f.d)), D: P.D.map(semTags), extra: P.extra.map(semTags), dep: P.dep, AP: P.AP, AV: P.AV, depois: P.depois.map(f => semTags(f.t + ' | ' + f.d)), info: semTags(infoInfrator(P)) }; };
  window.trPerguntas = function (r) { return construirPassos(r).map(p => p.id); };
  window.trOpcoes = function (r, id) { const p = construirPassos(r).find(x => x.id === id); return p && p.ops ? p.ops.map(o => o.v) : null; };
  window.trCatalogo = function () { return catalogo().map(e => ({ id: e.id, t: e.t, tipo: e.it.tipo, min: e.it.min, max: e.it.max, grav: e.it.grav, gravTxt: e.it.gravTxt, violado: e.it.violado, punido: e.it.punido, cod: e.it.cod, codNota: e.it.codNota || '' })); };
  window.trProcurar = function (q) { const r = procurar(q); return { D: r.D.map(d => d.q), C: r.C.map(e => e.t) }; };
  window.trDuvidas = function () { return DUVIDAS.map(d => ({ q: d.q, ok: d.ok })); };
  window.trEstado = function () { return { R: JSON.parse(JSON.stringify(R)), H: H.slice(), inicio, passo: (passoAtual() || {}).id || null }; };
})();
