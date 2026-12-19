/*
 * SIP — 🔁 Ficha RVD-2L (reavaliação do risco de violência doméstica)
 *
 * Ficheiro à parte (a pedido do dono), para a RVD-2L não mexer na RVD-1L nem no resto da app.
 * Usa só para LER o que já existe da RVD-1L (fatores, tabelas, cálculo da cotação, medidas): nunca muda a RVD-1L.
 * No index.html só há: a linha que carrega este ficheiro, o cartão em 📋 Fichas (ao lado da RVD-1L),
 * as ligações das listas das Fichas, o botão no Histórico, o aviso no Início e as linhas no aviso de «Recebido».
 *
 * Regras do modelo oficial RVD-2L (confirmadas com o dono):
 *  - na 1.ª reavaliação perguntam-se todas as questões;
 *  - a partir da 2.ª, nos 13 fatores marcados, o que foi S na avaliação anterior mantém-se S (fica bloqueado);
 *    o que foi N volta a ser perguntado;
 *  - prazos: depois da 1.ª reavaliação 3/7/30/60 dias; depois da 2.ª (e seguintes) 6/14/60/120 dias;
 *  - o prazo conta-se sempre da data escrita na ficha (não do dia em que se recebe a ficha);
 *  - Secção F com duas colunas: «Medidas adotadas» e «Medidas a adotar». As «a adotar» da avaliação anterior
 *    aparecem como sugestão nas «adotadas» (nunca se marcam sozinhas).
 *
 * Onde fica gravada: no registo da vítima (r.rvd2 = lista de reavaliações) ou à parte em 📋 Fichas (tipo 'rvd2').
 */
(function () {
  'use strict';

  // ---------- regras do modelo ----------
  const MARCADOS = ['A1', 'A2', 'A5', 'A6', 'B1', 'B2', 'B4', 'B5', 'B6', 'C1.5', 'C2.3', 'C2.4', 'C3.4'];
  const DIAS2 = { 1: { Extremo: 3, Elevado: 7, 'Médio': 30, Baixo: 60 }, 2: { Extremo: 6, Elevado: 14, 'Médio': 60, Baixo: 120 } };
  const PASSOS = [['dados', 'Dados'], ['A', 'A'], ['B', 'B'], ['C', 'C'], ['D', 'D'], ['E', 'Risco'], ['F', 'F']];
  const AVISO_DIAS = 7;        // o aviso aparece no Início nos últimos 7 dias do prazo
  const AVISO_ATRASO = 30;     // e até 30 dias depois do prazo ultrapassado
  const CH_NAO_EU = 'sip_rvd2_naoeu';

  const clone = o => JSON.parse(JSON.stringify(o == null ? null : o));
  const esc = s => escaparHtml(s);
  const hoje = () => obterDataHojeISO();
  const nRe = b => Math.max(1, parseInt(b && b.reavN, 10) || 1);
  const dataPT = iso => formatarDataPT(iso || '');
  function somarDias(iso, n) { const [y, m, d] = String(iso).split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return t.toISOString().slice(0, 10); }
  function diasAte(iso) { const a = Date.parse(hoje() + 'T00:00:00Z'), b = Date.parse(iso + 'T00:00:00Z'); return Math.round((b - a) / 864e5); }
  function nivelDe(a) {
    if (!a) return '';
    if (a.nivelAval) return a.nivelAval;
    try { const c = calcularRvd(a); if (c.completo) return c.nivel; } catch (_) {}
    return a.nivelCot || '';
  }
  function diasMax2(b, nivel) { return DIAS2[nRe(b) >= 2 ? 2 : 1][nivel || nivelDe(b)] || (nRe(b) >= 2 ? 120 : 60); }
  // prazo da próxima reavaliação de uma ficha (RVD-1L ou RVD-2L): data da ficha + dias escritos
  function prazoDe(a, tipo) {
    if (!a || !a.data) return null;
    const nivel = nivelDe(a);
    const max = tipo === 'rvd2' ? diasMax2(a, nivel) : (RVD_DIAS[nivel] || 60);
    const d = parseInt(a.dias, 10);
    const dias = d >= 1 ? d : (nivel ? max : 0);
    if (!dias) return null;
    const ate = somarDias(a.data, dias);
    return { nivel, dias, ate, faltam: diasAte(ate) };
  }
  function txtFaltam(p) {
    if (!p) return '';
    if (p.faltam > 1) return `faltam ${p.faltam} dias`;
    if (p.faltam === 1) return 'falta 1 dia (amanhã)';
    if (p.faltam === 0) return 'é hoje';
    return `prazo ultrapassado há ${-p.faltam} dia(s)`;
  }
  function mantido(b, id) { return nRe(b) >= 2 && !!b.base && (b.base.r || {})[id] === 'S' && MARCADOS.includes(id); }
  function aplicarMantidos(b) {
    if (!(nRe(b) >= 2) || !b.base) return;
    fatoresRvd(b).forEach(f => {
      if (!mantido(b, f.id)) return;
      b.r[f.id] = 'S';
      if (b.esp[f.id] === undefined && (b.base.esp || {})[f.id] !== undefined) b.esp[f.id] = clone(b.base.esp[f.id]);
    });
    if (mantido(b, 'A1') && !String(b.txt['A1.outro'] || '').trim() && (b.base.txt || {})['A1.outro']) b.txt['A1.outro'] = b.base.txt['A1.outro'];
  }

  // ---------- avaliações de uma vítima (RVD-1L e RVD-2L), por ordem ----------
  function ordemAval(x, y) {
    return String(x.a.data || '').localeCompare(String(y.a.data || '')) || ((x.tipo === 'rvd1' ? 0 : nRe(x.a)) - (y.tipo === 'rvd1' ? 0 : nRe(y.a))) || ((Date.parse(x.a.atualizado) || 0) - (Date.parse(y.a.atualizado) || 0));
  }
  function cadeiaRegisto(r, semUid) {
    const L = [];
    if (r && r.rvdR && r.rvdR.atualizado) L.push({ tipo: 'rvd1', a: r.rvdR });
    (r && Array.isArray(r.rvd2) ? r.rvd2 : []).forEach(a => { if (a && a.atualizado && a.uid !== semUid) L.push({ tipo: 'rvd2', a }); });
    return L.sort(ordemAval);
  }
  function snapshot(e, soltaId) {
    const a = e.a;
    return { origem: e.tipo, data: a.data || '', reavN: e.tipo === 'rvd2' ? nRe(a) : 0, nivel: nivelDe(a), dias: a.dias || '', r: clone(a.r || {}), esp: clone(a.esp || {}), txt: clone(a.txt || {}), f: (a.f || []).slice(), deSolta: soltaId || null };
  }
  function novaFicha(e, pessoa, soltaId) {
    let au = {}; try { au = autoRvd({ tipo: 'solta' }); } catch (_) {}
    const b = { v: 1, tipo: 'rvd2', uid: 'r2' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      av: au.av || {}, sup: au.sup || {}, nuipc: '', npp: '', outrosReg: '', den: { nome: '', sexo: '', idade: '', doc: '', docOutro: '', numDoc: '' },
      data: hoje(), reavN: 1, dataUlt: '', local: 'posto', localQual: '', fontes: { vitima: true },
      vit: { nome: '', sexo: '', idade: '', doc: '', docOutro: '', numDoc: '', rel: '', relOutra: '', registoId: null },
      tip: '', tipOutraEsp: '', r: {}, esp: {}, txt: {}, d: {}, nivelAval: '', dias: '', just: '', fA: [], f: [], fOutras: '', base: null };
    if (e) {
      const a = e.a;
      ['nuipc', 'npp', 'outrosReg', 'tip', 'tipOutraEsp'].forEach(k => { b[k] = a[k] || ''; });
      b.den = { ...b.den, ...clone(a.den || {}) };
      b.vit = { ...b.vit, ...clone(a.vit || {}) };
      b.dataUlt = a.data || '';
      b.reavN = e.tipo === 'rvd2' ? nRe(a) + 1 : 1;
      b.base = snapshot(e, soltaId);
    }
    if (pessoa) {
      const p = pessoaParaRvd(pessoa, b.data);
      Object.keys(p).forEach(k => { if (p[k] !== '' && p[k] != null) b.vit[k] = p[k]; });
      if (!b.nuipc) b.nuipc = pessoa.nuipc || ''; if (!b.npp) b.npp = pessoa.npp || '';
    }
    aplicarMantidos(b);
    return b;
  }

  // ---------- o que falta (todas as perguntas são obrigatórias, como na RVD-1L) ----------
  function faltasRvd2(b) {
    // as regras comuns vêm da RVD-1L (só leitura); o contexto, os prazos e as medidas são diferentes na RVD-2L
    const f = faltasRvd({ ...b, contexto: 'auto', f: [1] }).filter(x => x.id !== 'dias' && x.id !== 'f');
    const add = (passo, id, txt) => f.push({ passo, id, txt });
    if (!(parseInt(b.reavN, 10) >= 1)) add('dados', 'reavN', 'Reavaliação nº');
    if (!b.dataUlt) add('dados', 'dataUlt', 'Data da última avaliação');
    else if (b.data && b.dataUlt > b.data) add('dados', 'dataUlt', 'A data da última avaliação não pode ser depois da data atual');
    const c = calcularRvd(b), max = diasMax2(b, b.nivelAval || c.nivel), dias = parseInt(b.dias, 10);
    if (!(dias >= 1)) add('E', 'dias', 'Reavaliar até ___ dias');
    else if (dias > max) add('E', 'dias', `Reavaliar até ___ dias (no máximo ${max} dias para risco ${b.nivelAval || c.nivel}, ${nRe(b) >= 2 ? 'após a 2.ª reavaliação' : 'após a 1.ª reavaliação'})`);
    if (!(b.fA || []).length && !(b.f || []).length && !String(b.fOutras || '').trim()) add('F', 'f', 'Medidas adotadas ou a adotar (pelo menos uma)');
    const ordem = k => PASSOS.findIndex(p => p[0] === k);
    return f.sort((x, y) => ordem(x.passo) - ordem(y.passo));
  }
  function completa(b) { return !!(b && b.atualizado && !faltasRvd2(b).length); }
  // sugestões para «Medidas adotadas»: as que ficaram «a adotar» na avaliação anterior
  function sugAdotadas(b) { return b.base && Array.isArray(b.base.f) ? b.base.f.filter(n => n >= 1 && n <= RVD_F_LISTA.length) : []; }

  // ---------- estado do ecrã ----------
  let B = null, alvo = null, passo = 0, sujo = false;

  // ---------- estilo (só desta ficha) ----------
  const ESTILO = `
  #modalRvd2 .r2-trava { font-size: .74rem; color: #075985; background: #e0f2fe; border: 1px solid #7dd3fc; border-radius: 8px; padding: 4px 8px; margin-top: 6px; }
  #modalRvd2 .r2-ant { display: inline-block; font-size: .72rem; color: #475569; background: #f1f5f9; border-radius: 999px; padding: 1px 8px; margin-top: 5px; }
  #modalRvd2 .r2-ant.n { color: #9a3412; background: #ffedd5; }
  #modalRvd2 .rvd-resp.trancado { opacity: .45; }
  #modalRvd2 .rvd-resp.trancado.sel { opacity: 1; }
  #modalRvd2 .r2-med { border: 1px solid #e2e8f0; border-radius: 10px; padding: 8px 10px; margin: 6px 0; background: #fff; }
  #modalRvd2 .r2-med .t { font-size: .86rem; line-height: 1.35; }
  #modalRvd2 .r2-med .bt { display: flex; gap: 6px; margin-top: 6px; flex-wrap: wrap; }
  #modalRvd2 .r2-med .bt button { flex: 1; min-width: 120px; font: inherit; font-size: .8rem; border: 1px solid #cbd5e1; background: #f8fafc; border-radius: 8px; padding: 6px 8px; }
  #modalRvd2 .r2-med .bt button.sel.ad { background: #dcfce7; border-color: #16a34a; color: #14532d; font-weight: 700; }
  #modalRvd2 .r2-med .bt button.sel.aa { background: #dbeafe; border-color: #2563eb; color: #1e3a8a; font-weight: 700; }
  #modalRvd2 .r2-med .sg { display: block; font-size: .74rem; color: #92400e; margin-top: 4px; font-style: normal; }
  #modalRvd2 .r2-med.sug { border-color: #fbbf24; background: #fffbeb; }
  #modalRvd2 .r2-ant-box { font-size: .8rem; background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 10px; padding: 8px 10px; margin-bottom: 8px; line-height: 1.45; }
  `;
  function garantirModal() {
    if (document.getElementById('modalRvd2')) return;
    const st = document.createElement('style'); st.textContent = ESTILO; document.head.appendChild(st);
    const m = document.createElement('div');
    m.id = 'modalRvd2'; m.className = 'modal-bg'; m.style.zIndex = '7200';
    m.innerHTML = `<div class="modal-card rvd-card" onclick="event.stopPropagation()">
      <div class="rvd-topo">
        <h3 style="margin:0; color:#0e7490; flex:1;">🔁 Ficha RVD-2L <small style="font-weight:600; color:#64748b; font-size:0.72rem;">Reavaliação de risco — violência doméstica</small></h3>
        <button type="button" class="btn btn-neutral btn-sm" style="width:auto;" onclick="rvd2Fechar()">✕</button>
      </div>
      <div id="r2Vitima" class="rvd-vitima-topo"></div>
      <div id="r2Info" class="admin-sub" style="margin:2px 0 4px; font-size:0.72rem;"></div>
      <div id="r2Passos" class="rvd-passos"></div>
      <div id="r2Estado" class="rvd-estado"></div>
      <div id="r2Corpo" class="rvd-corpo"></div>
      <div class="rvd-rodape">
        <button type="button" id="r2Anterior" class="btn btn-neutral btn-sm" onclick="rvd2Passo(-1)" aria-label="Anterior">⬅</button>
        <button type="button" id="r2Seguinte" class="btn btn-primary btn-sm" style="background:#0e7490; border-color:#0e7490;" onclick="rvd2Passo(1)">Seguinte ➜</button>
        <button type="button" class="btn btn-primary btn-sm" style="background:#0e7490; border-color:#0e7490;" onclick="rvd2Gravar()">💾 Gravar</button>
        <button type="button" class="btn btn-neutral btn-sm" onclick="rvd2Mais()" aria-label="Mais ações" title="Partilhar, PDF, associar…">⋯</button>
      </div>
      <div id="r2MaisFundo" class="rvd-mais-fundo" onclick="if (event.target === this) rvd2FecharMais()"><div class="rvd-mais" id="r2Mais"></div></div>
    </div>`;
    document.body.appendChild(m);
    // 📝 Por acabar (como a RVD-1L): cada alteração guarda o rascunho passado 1 segundo
    ['input', 'change', 'click'].forEach(ev => m.addEventListener(ev, () => { if (B) try { agendarRascunhoForm(); } catch (_) {} }, true));
  }

  // ---------- abrir ----------
  function registoDe(id) { return registos.find(x => x.id === id) || null; }
  function abrir(al, dados) {
    garantirModal();
    alvo = al; B = clone(dados);
    ['av', 'sup', 'den', 'vit', 'fontes', 'r', 'esp', 'txt', 'd'].forEach(k => { if (!B[k] || typeof B[k] !== 'object') B[k] = {}; });
    if (!Array.isArray(B.f)) B.f = []; if (!Array.isArray(B.fA)) B.fA = [];
    if (!B.uid) B.uid = 'r2' + Date.now().toString(36);
    aplicarMantidos(B);
    passo = 0; sujo = false;
    document.getElementById('r2Info').textContent = al.tipo === 'registo'
      ? 'Fica gravada no registo da vítima (histórico), junto da RVD-1L. Pode voltar a editar quando quiser.'
      : 'Ficha à parte: fica gravada no separador 📋 Fichas → RVD-2L. Pode associar a uma vítima registada quando quiser.';
    renderizar();
    document.getElementById('modalRvd2').classList.add('open');
  }
  // nova reavaliação a partir de uma vítima do histórico (usa a última avaliação dela: RVD-1L ou RVD-2L)
  function novaDoRegisto(id) {
    const r = registoDe(id); if (!r) return;
    const c = cadeiaRegisto(r), u = c[c.length - 1] || null;
    const b = novaFicha(u, r);
    abrir({ tipo: 'registo', id, uid: b.uid }, b);
    avisarForaPrazo();
    if (!u) setTimeout(() => mostrarAvisoCentral('ℹ️', 'Sem avaliação anterior nesta app', ['Esta vítima não tem a RVD-1L (nem outra RVD-2L) gravada neste telemóvel.', 'Escreva o nº da reavaliação e a data da última avaliação. A partir da 2.ª reavaliação, mantenha S nos fatores marcados que a avaliação anterior cotou S.'], { tipo: 'info' }), 350);
  }
  // nova reavaliação à parte, a partir de uma ficha guardada à parte (RVD-1L ou RVD-2L)
  async function novaDeSolta(sid) {
    await carregarFichasSoltas();
    const x = fichasSoltas.find(z => z.id === sid); if (!x) return;
    const b = novaFicha({ tipo: x.tipo === 'rvd2' ? 'rvd2' : 'rvd1', a: x.dados || {} }, null, sid);
    abrir({ tipo: 'solta' }, b);
    avisarForaPrazo();
  }
  function emBranco() {
    const b = novaFicha(null, null);
    abrir({ tipo: 'solta' }, b);
  }
  // «➕ Nova ficha RVD-2L»: em branco, de uma vítima do histórico ou de uma ficha à parte (no mesmo telemóvel ou recebida)
  async function nova() {
    if (cofreAtivo() && !cofreAberto()) { mostrarToast('Abra primeiro os registos.'); return; }
    await carregarFichasSoltas();
    const linhas = [{ acao: 'rvd2EmBranco()', nome: '📝 Nova, em branco', sub: 'Preenche tudo à mão (ex.: a RVD-1L foi feita no sistema oficial). Pode associar depois a uma vítima.' }];
    registos.filter(r => cadeiaRegisto(r).length).sort((x, y) => (y.id || 0) - (x.id || 0)).slice(0, 40).forEach(r => {
      const c = cadeiaRegisto(r), u = c[c.length - 1], p = prazoDe(u.a, u.tipo);
      linhas.push({ acao: `rvd2NovaDoRegisto(${r.id})`, nome: r.nome || (u.a.vit || {}).nome || '(sem nome)',
        sub: `${u.tipo === 'rvd1' ? 'RVD-1L' : 'RVD-2L nº ' + nRe(u.a)} de ${dataPT(u.a.data)}${p && p.nivel ? ' · risco ' + p.nivel : ''}${p ? ' · reavaliar até ' + dataPT(p.ate) + ' (' + txtFaltam(p) + ')' : ''}${r.recebidoDeColega ? ' · 📥 recebida' : ''}` });
    });
    fichasSoltas.filter(x => (x.tipo === 'rvd' || x.tipo === 'rvd2') && x.dados && x.dados.atualizado).slice(0, 30).forEach(x => {
      const a = x.dados, p = prazoDe(a, x.tipo === 'rvd2' ? 'rvd2' : 'rvd1');
      linhas.push({ acao: `rvd2NovaDeSolta('${x.id}')`, nome: (a.vit || {}).nome || '(ficha sem vítima)',
        sub: `${x.tipo === 'rvd2' ? 'RVD-2L nº ' + nRe(a) : 'RVD-1L'} à parte, de ${dataPT(a.data)}${p ? ' · reavaliar até ' + dataPT(p.ate) : ''}` });
    });
    mostrarEscolhaRvd('🔁 Nova ficha RVD-2L', linhas, 'Escolha a avaliação anterior (RVD-1L ou RVD-2L) para os dados passarem sozinhos, ou comece em branco. O prazo conta-se da data escrita na ficha anterior.');
  }
  // Histórico: reavaliações desta vítima + fazer nova
  function doRegisto(id) {
    const r = registoDe(id); if (!r) return;
    const l = (Array.isArray(r.rvd2) ? r.rvd2 : []).filter(a => a && a.atualizado).slice().sort((x, y) => ordemAval({ tipo: 'rvd2', a: x }, { tipo: 'rvd2', a: y }));
    if (!l.length) { novaDoRegisto(id); return; }
    const linhas = l.map(a => ({ acao: `rvd2AbrirRegisto(${id}, '${a.uid}')`, nome: `RVD-2L nº ${nRe(a)} · ${dataPT(a.data)}`, sub: `${completa(a) ? 'risco ' + (nivelDe(a) || '—') : 'incompleta'} · toque para ver / editar` }));
    linhas.push({ acao: `rvd2NovaDoRegisto(${id})`, nome: '➕ Fazer nova reavaliação', sub: 'Continua a partir da última avaliação desta vítima' });
    mostrarEscolhaRvd(`🔁 RVD-2L · ${r.nome || 'vítima'}`, linhas, 'Reavaliações feitas a esta vítima neste telemóvel.');
  }
  function abrirRegisto(id, uid) {
    const r = registoDe(id); const a = r && (r.rvd2 || []).find(x => x.uid === uid); if (!a) return;
    abrir({ tipo: 'registo', id, uid }, a);
  }

  // ---------- desenho ----------
  const htmlTexto = t => esc(t).replace(/\{([a-d])\}/g, '<sup>($1)</sup>');
  function botoes(campo, ops, valor) {
    return `<div class="rvd-ops">${ops.map(([v, l]) => `<button type="button" class="rvd-op${valor === v ? ' sel' : ''}" data-campo="${campo}" data-v="${esc(v)}" onclick="rvd2Escolher(this)">${l}</button>`).join('')}</div>`;
  }
  function input(campo, valor, ph, tipo) {
    return `<input type="${tipo || 'text'}" class="rvd-in" data-campo="${campo}" value="${esc(valor || '')}" placeholder="${esc(ph || '')}" oninput="rvd2Escrever(this)"${tipo === 'number' ? ' inputmode="numeric" min="0"' : ''}>`;
  }
  function partes(campo) { const i = campo.indexOf('.'); return i < 0 ? [campo] : [campo.slice(0, i), campo.slice(i + 1)]; }
  function obter(campo) { const [g, k] = partes(campo); return k === undefined ? B[g] : (B[g] || {})[k]; }
  function definir(campo, v) { const [g, k] = partes(campo); if (k === undefined) { B[g] = v; return; } if (!B[g] || typeof B[g] !== 'object') B[g] = {}; B[g][k] = v; }
  function campo(rot, corpo, faltaId, opc) {
    return `<div class="rvd-campo" data-falta="${faltaId || ''}"><div class="rvd-rot">${rot}${opc ? ' <span class="rvd-opc">(se souber)</span>' : ''}</div>${corpo}</div>`;
  }
  const DOCS = [['CC', 'Cartão de Cidadão'], ['BI', 'Bilhete de Identidade'], ['AR', 'Autorização de Residência'], ['Outro', 'Outro']];
  const SEXOS = [['Masculino', 'Masculino'], ['Feminino', 'Feminino'], ['Intersexo', 'Intersexo']];
  function blocoPessoa(p) {
    const o = B[p] || {};
    return campo('Nome', input(p + '.nome', o.nome, 'Nome completo'), p + '.nome') +
      `<div class="grid-2">${campo('Sexo', botoes(p + '.sexo', SEXOS, o.sexo), p + '.sexo')}${campo('Idade', input(p + '.idade', o.idade, 'Anos', 'number'), p + '.idade')}</div>` +
      campo('Documento de identificação', botoes(p + '.doc', DOCS, o.doc) + (o.doc === 'Outro' ? input(p + '.docOutro', o.docOutro, 'Qual? (ex.: Passaporte)') : ''), p + '.docOutro', true) +
      campo('Nº documento de identificação', input(p + '.numDoc', o.numDoc, 'Número do documento'), '', true);
  }
  // reavaliação feita depois do prazo da avaliação anterior (conta da data desta ficha)
  function foraPrazo(b) {
    const ba = b && b.base; if (!ba || !ba.data || !b.data) return null;
    const p = prazoDe({ data: ba.data, nivelAval: ba.nivel, dias: ba.dias, reavN: ba.reavN, r: ba.r, esp: ba.esp }, ba.origem); if (!p) return null;
    const atraso = Math.round((Date.parse(b.data + 'T00:00:00Z') - Date.parse(p.ate + 'T00:00:00Z')) / 864e5);
    return atraso > 0 ? { ate: p.ate, atraso } : null;
  }
  function avisarForaPrazo() {
    const fp = foraPrazo(B); if (!fp) return;
    setTimeout(() => mostrarAvisoCentral('⚠️', 'Reavaliação fora do prazo', [
      `A avaliação anterior mandava reavaliar até ${dataPT(fp.ate)}.`,
      `Esta reavaliação é feita ${fp.atraso} dia(s) depois desse prazo.`,
      'Pode fazê-la na mesma. Se quiser, explique o motivo do atraso na Secção D, em «Detalhes e outros fatores».'
    ], { tipo: 'info' }), 350);
  }
  function resumoAnterior() {
    const ba = B.base;
    if (!ba) return `<div class="r2-ant-box">ℹ️ Sem a avaliação anterior neste telemóvel: escreva o nº da reavaliação e a data da última avaliação.${nRe(B) >= 2 ? ' Nos fatores marcados 🔒 no modelo, mantenha S se a avaliação anterior os cotou S.' : ''}</div>`;
    const p = prazoDe({ data: ba.data, nivelAval: ba.nivel, dias: ba.dias, reavN: ba.reavN, r: ba.r, esp: ba.esp }, ba.origem);
    const fp = foraPrazo(B);
    return (fp ? `<div class="rvd-conselho">⚠️ <b>Fora do prazo:</b> a avaliação anterior mandava reavaliar até <b>${esc(dataPT(fp.ate))}</b>; esta reavaliação é feita <b>${fp.atraso} dia(s) depois</b>. Se quiser, explique o motivo na Secção D, em «Detalhes e outros fatores».</div>` : '') + `<div class="r2-ant-box">📄 <b>Avaliação anterior:</b> ${ba.origem === 'rvd1' ? 'RVD-1L' : 'RVD-2L nº ' + ba.reavN} de ${esc(dataPT(ba.data))}${ba.nivel ? ` · risco <b style="color:${RVD_COR[ba.nivel] || '#334155'}">${esc(ba.nivel)}</b>` : ''}${p ? ` · reavaliar até <b>${esc(dataPT(p.ate))}</b> (${esc(txtFaltam(p))})` : ''}<br><small>O prazo conta-se da data escrita na ficha anterior, não do dia em que a ficha foi recebida.</small></div>`;
  }
  function htmlDados() {
    const a = B, fo = a.fontes;
    const dens = alvo && alvo.tipo === 'registo' ? denunciadosPossiveisRvd({ tipo: 'registo', id: alvo.id }) : [];
    const vits = alvo && alvo.tipo === 'solta' ? registos.filter(x => QUALIDADES_RVD.includes(x.qualidade) && (x.tipoInterveniente || 'pessoa') === 'pessoa').slice(0, 12) : [];
    const fonte = (k, e) => `<label class="rvd-chk"><input type="checkbox" ${fo[k] ? 'checked' : ''} onchange="rvd2Fonte('${k}', this.checked)"> ${rotuloFonteRvd(k)}</label>` +
      (e && fo[k] ? `<div class="rvd-sub">${input('fontes.' + k + 'Esp', fo[k + 'Esp'], 'Especificar (quem / qual)')}</div>` : '');
    const sug = tipologiaSugeridaRvd(a);
    return `
      <div class="rvd-sec"><div class="rvd-sec-tit">🔁 Reavaliação</div>
        ${resumoAnterior()}
        <div class="grid-2">${campo('Reavaliação nº', input('reavN', a.reavN, '1', 'number'), 'reavN')}${campo('Data da última avaliação', input('dataUlt', a.dataUlt, '', 'date'), 'dataUlt')}</div>
        ${campo('Data atual', input('data', a.data, '', 'date'), 'data')}
        ${campo('Local de aplicação <span class="rvd-nota-i">(onde foi realizada a RVD)</span>', botoes('local', [['posto', 'No posto/esquadra/brigada'], ['outro', 'Outro']], a.local) + (a.local === 'outro' ? input('localQual', a.localQual, 'Qual? (ex.: residência da vítima)') : ''), a.local === 'outro' ? 'localQual' : 'local')}
        <div class="rvd-dica">Nº 1 = a primeira RVD-2L depois da RVD-1L: pergunte todas as questões. A partir da nº 2, nos fatores marcados, o que foi <b>S</b> na avaliação anterior mantém-se <b>S</b> (🔒); o que foi N volta a ser perguntado.</div>
      </div>
      <div class="rvd-sec"><div class="rvd-sec-tit">👮 Avaliador/a</div>
        <div class="grid-2">${campo('Comando', input('av.comando', a.av.comando, 'Ex.: Comando Distrital de …'), 'av.comando')}${campo('Destacamento / Divisão', input('av.destacamento', a.av.destacamento, ''), 'av.destacamento')}</div>
        <div class="grid-2">${campo('Posto / Esquadra / Brigada', input('av.posto', a.av.posto, ''), 'av.posto')}${campo('Matrícula / Nº mecanográfico', input('av.matricula', a.av.matricula, ''), 'av.matricula')}</div>
        ${campo('Contacto', input('av.contacto', a.av.contacto, 'Telefone'), 'av.contacto')}
        <div class="rvd-dica">É quem faz esta reavaliação (vem das suas Definições → Dados Profissionais).</div>
      </div>
      <div class="rvd-sec"><div class="rvd-sec-tit">🎖️ Superior hierárquica/o</div>
        <div class="grid-2">${campo('Matrícula / Nº mecanográfico', input('sup.matricula', a.sup.matricula, ''), 'sup.matricula')}${campo('Categoria', input('sup.categoria', a.sup.categoria, 'Ex.: Sargento-Chefe'), 'sup.categoria')}</div>
      </div>
      <div class="rvd-sec"><div class="rvd-sec-tit">📁 Processo</div>
        <div class="grid-2">${campo('NUIPC', input('nuipc', a.nuipc, ''), 'nuipc')}${campo('Nº de registo / NPP', input('npp', a.npp, ''), 'nuipc')}</div>
        ${campo('Outros registos', input('outrosReg', a.outrosReg, ''), '', true)}
      </div>
      <div class="rvd-sec"><div class="rvd-sec-tit">🙍 Vítima</div>
        ${vits.length ? `<div class="rvd-dica">Puxar de uma vítima registada: ${vits.map(x => `<button type="button" class="rvd-chip" onclick="rvd2Puxar('vit', ${x.id})">${esc(x.nome || '(sem nome)')}</button>`).join(' ')}</div>` : ''}
        ${blocoPessoa('vit')}
        ${campo('Relação da vítima com a pessoa denunciada <span class="rvd-opc">(a vítima é … da pessoa denunciada)</span>', botoes('vit.rel', RVD_RELACOES, a.vit.rel) + (a.vit.rel === 'Outra' ? input('vit.relOutra', a.vit.relOutra, 'Qual? (ex.: Irmã/o)') : ''), 'vit.rel')}
      </div>
      <div class="rvd-sec"><div class="rvd-sec-tit">🧭 Tipologia de violência doméstica</div>
        ${sug ? `<div class="rvd-dica">Pela relação${a.vit.idade ? ' e pela idade' : ''}, a tipologia indicada é <b>${sug === 'OUTRA' ? 'Outra(s) (só A e B)' : sug}</b>.${a.tip && a.tip !== sug ? ' <b style="color:#b91c1c;">Escolheu outra — confirme.</b>' : ''}</div>` : ''}
        <div class="rvd-tips">${RVD_TIPOLOGIAS.map(([k, l, d]) => `<button type="button" class="rvd-tip${a.tip === k ? ' sel' : ''}" data-campo="tip" data-v="${k}" onclick="rvd2Escolher(this)">${l}<small>${d}</small></button>`).join('')}</div>
        ${a.tip === 'OUTRA' ? campo('Especificar', input('tipOutraEsp', a.tipOutraEsp, 'Ex.: violência entre irmãos'), 'tipOutraEsp') : ''}
        <div class="rvd-falta-marca" data-falta="tip"></div>
      </div>
      <div class="rvd-sec"><div class="rvd-sec-tit">⚠️ Pessoa denunciada</div>
        ${dens.length ? `<div class="rvd-dica">Puxar da ocorrência: ${dens.map(x => `<button type="button" class="rvd-chip" onclick="rvd2Puxar('den', ${x.id})">${esc(x.nome || '(sem nome)')} <small>${esc(x.qualidade || '')}</small></button>`).join(' ')}</div>` : ''}
        ${blocoPessoa('den')}
      </div>
      <div class="rvd-sec" data-falta="fontes"><div class="rvd-sec-tit">🔎 Fontes de informação <span class="rvd-opc">(marque todas as usadas)</span></div>
        <div class="rvd-fontes">${fonte('vitima')}${fonte('denunciada')}</div>
        <div class="rvd-rot" style="margin-top:6px;">Terceiros</div>
        <div class="rvd-fontes">${fonte('testemunha', 1)}${fonte('familiar', 1)}${fonte('vizinho', 1)}${fonte('conhecido', 1)}</div>
        <div class="rvd-rot" style="margin-top:6px;">Informação técnica</div>
        <div class="rvd-fontes">${fonte('clinica', 1)}${fonte('prova', 1)}${fonte('outra', 1)}</div>
      </div>`;
  }
  function htmlFator(fa) {
    const a = B, v = a.r[fa.id] || '', trav = mantido(a, fa.id), marc = MARCADOS.includes(fa.id);
    const ant = a.base && (a.base.r || {})[fa.id];
    const resp = RVD_RESP.map(([k, l, tt]) => `<button type="button" class="rvd-resp r-${k}${v === k ? ' sel' : ''}${trav ? ' trancado' : ''}" title="${tt}" data-campo="r.${fa.id}" data-v="${k}" onclick="rvd2Escolher(this)">${l}${fa.mais1 && k === 'S' ? '<small>+1</small>' : ''}<em>${RVD_LEGENDA[k]}</em></button>`).join('');
    let extra = '';
    if (v === 'S' && fa.esp) {
      const e = fa.esp, val = a.esp[fa.id];
      if (e.tipo === 'um') extra += `<div class="rvd-rot">${e.rot || 'Especifique'}:</div><div class="rvd-ops">${e.ops.map(([k, l]) => `<button type="button" class="rvd-op${val === k ? ' sel' : ''}" data-campo="esp.${fa.id}" data-v="${k}" onclick="rvd2Escolher(this)">${esc(l)}</button>`).join('')}</div>`;
      else {
        const sel = Array.isArray(val) ? val : [];
        let grupo = null, h = `<div class="rvd-rot">${e.rot || 'Especifique'} <span class="rvd-opc">(uma ou mais)</span>:</div><div class="rvd-ops">`;
        e.ops.forEach(([k, l, g]) => {
          if (g && g !== grupo) { h += `${grupo ? '</div><div class="rvd-ops">' : ''}<span class="rvd-grupo">${esc(g)}:</span>`; grupo = g; }
          h += `<button type="button" class="rvd-op${sel.includes(k) ? ' sel' : ''}" onclick="rvd2AltEsp('${fa.id}', '${k}')">${sel.includes(k) ? '☑' : '☐'} ${esc(l)}</button>`;
        });
        extra += h + '</div>';
        if (e.outro && sel.includes('outro')) extra += input('txt.' + e.outro, a.txt[e.outro], 'Quais? (outros)');
      }
    }
    if (v === 'S' && fa.txt) {
      extra += `<div class="rvd-rot">${fa.txt.rot}:</div>` + input('txt.' + fa.txt.k, a.txt[fa.txt.k], 'Escreva ou toque nos exemplos') +
        `<div class="rvd-ex">${fa.txt.ex.map(x => `<button type="button" class="rvd-chip" onclick="rvd2JuntarTxt('${fa.txt.k}', this.textContent)">${esc(x)}</button>`).join('')}</div>`;
    }
    const notas = fa.notas ? `<details class="rvd-notas"><summary>ℹ️ Notas e exemplos do modelo</summary>${fa.notas.map(n => `<div>${esc(n)}</div>`).join('')}</details>` : '';
    const alerta = fa.id === 'A1' ? '<span class="rvd-alerta" title="Homicídio (tentado ou consumado) → risco sempre Extremo">⚠️</span> ' : '';
    const regra = marc ? ' <span class="rvd-opc">[se na avaliação anterior cotou (N), volte a questionar; se cotou (S), mantenha a resposta]</span>' : '';
    const nota = trav ? '<div class="r2-trava">🔒 Mantém-se <b>S</b>: na avaliação anterior foi S (regra do modelo a partir da 2.ª reavaliação). Pode corrigir o «Especifique».</div>'
      : ant ? `<span class="r2-ant${ant === 'N' && marc && nRe(a) >= 2 ? ' n' : ''}">Avaliação anterior: ${esc(RVD_LEGENDA[ant] || ant)}${ant === 'N' && marc && nRe(a) >= 2 ? ' — volte a questionar' : ''}</span>` : '';
    return `<div class="rvd-fator${v ? ' feito' : ''}" data-falta="${fa.id}">
      <div class="rvd-ftxt">${alerta}<b>${fa.id}.</b> ${htmlTexto(fa.t)}${fa.mais1 ? ' <span class="rvd-mais1" title="Se for S conta 2 pontos">+1</span>' : ''}${regra}</div>
      <div class="rvd-resps">${resp}</div>${nota}${extra ? `<div class="rvd-extra">${extra}</div>` : ''}${notas}</div>`;
  }
  function htmlSeccao(s) {
    const a = B;
    if (s === 'A') return `<div class="rvd-sec-cab">Secção A. Fatores comuns <small>Esta Secção inclui fatores que avaliam aspetos da pessoa denunciada. [Preencha APENAS UMA VEZ para cada pessoa denunciada, independentemente do número de vítimas]</small></div>` + RVD_FATORES.A.map(htmlFator).join('');
    if (s === 'B') return `<div class="rvd-sec-cab">Secção B. Fatores específicos da relação com a vítima <small>Esta Secção inclui fatores que avaliam o contexto da relação entre a vítima e a pessoa denunciada. [Preencha UMA SECÇÃO por cada vítima identificada]</small></div>` + RVD_FATORES.B.map(htmlFator).join('');
    if (!a.tip) return `<div class="rvd-vazio">Escolha primeiro a tipologia em <b>Dados</b>.<br><button type="button" class="btn btn-neutral btn-sm" style="width:auto; margin-top:8px;" onclick="rvd2IrPasso(0)">Ir para Dados</button></div>`;
    if (a.tip === 'OUTRA') return `<div class="rvd-vazio">Tipologia <b>Outra(s)</b>: o modelo manda preencher só as Secções A e B.<br><button type="button" class="btn btn-primary btn-sm" style="width:auto; margin-top:8px;" onclick="rvd2IrPasso(4)">Seguir para a Secção D</button></div>`;
    return `<div class="rvd-sec-cab">${RVD_SECCOES_C[a.tip]} <small>${RVD_SECCOES_C_DESC[a.tip]}</small></div>` + RVD_FATORES[a.tip].map(htmlFator).join('');
  }
  function htmlD() {
    const d = B.d;
    const item = ([k, l, kt, rt]) => `<div class="rvd-ditem${d[k] ? ' feito' : ''}" data-falta="D.${k}"><div class="rvd-dtxt">${esc(l)}</div>
      <div class="rvd-sn">${[['S', 'Sim'], ['N', 'Não']].map(([v, t]) => `<button type="button" class="rvd-op${d[k] === v ? ' sel' : ''}" data-campo="d.${k}" data-v="${v}" onclick="rvd2Escolher(this)">${t}</button>`).join('')}</div>
      ${d[k] === 'S' && kt ? `<div class="rvd-sub">${input('d.' + kt, d[kt], rt)}</div>` : ''}
      ${d[k] === 'S' && k === 'd5' ? `<div class="rvd-sub"><div class="rvd-rot">Especifique contra quem:</div><div class="rvd-ops">${[['d5f', 'Outro(s) familiar(es)'], ['d5a', 'Animais'], ['d5o', 'Outro(s)']].map(([kk, tt]) => `<button type="button" class="rvd-op${d[kk] ? ' sel' : ''}" onclick="rvd2AltD('${kk}')">${d[kk] ? '☑' : '☐'} ${tt}</button>`).join('')}</div>${d.d5o ? input('d.d5txt', d.d5txt, 'Quem? (outros)') : ''}</div>` : ''}</div>`;
    return `<div class="rvd-sec-cab">Secção D. Informação adicional <small>[Preencha uma Secção por CADA VÍTIMA identificada] Responda Sim ou Não a cada ponto (no PDF fica assinalado o que for Sim).</small></div>
      <div class="rvd-sec"><div class="rvd-sec-tit">A vítima…</div>${RVD_D.v.map(item).join('')}</div>
      <div class="rvd-sec"><div class="rvd-sec-tit">A pessoa denunciada…</div>${RVD_D.d.map(item).join('')}</div>
      <div class="rvd-sec"><div class="rvd-sec-tit">Detalhes e outros fatores <span class="rvd-opc">(opcional)</span></div>
        <div class="rvd-dica">Para detalhar alguma resposta e indicar outros fatores presentes (por ex.: questões culturais/religiosas; a vítima necessitou de assistência médica, mas não pretendeu a mesma, por vontade própria ou porque a pessoa denunciada a impediu; a pessoa denunciada: sequestrou a vítima, tem conhecimento que a data do julgamento/leitura da sentença está marcada, tem posição privilegiada/poder na comunidade que condiciona a vítima/terceiros, conhece nova morada da vítima, sofreu ou esteve exposta a violência doméstica).</div>
        ${(() => { const fp = foraPrazo(B); return fp ? `<div class="rvd-conselho">⚠️ Reavaliação ${fp.atraso} dia(s) depois do prazo (${esc(dataPT(fp.ate))}). Se quiser, explique aqui o motivo.</div>` : ''; })()}
        <textarea class="rvd-in" rows="4" data-campo="d.texto" oninput="rvd2Escrever(this)">${esc(d.texto || '')}</textarea></div>`;
  }
  function htmlE() {
    const a = B, c = calcularRvd(a), nome = { A: 'A', B: 'B', C: a.tip };
    const linhas = Object.keys(c.partes).map(s => { const p = c.partes[s]; return `<tr><td><b>${nome[s]}</b></td><td>${p.pontos}</td><td>${p.na}</td><td>${p.si}</td></tr>`; }).join('');
    const tot = Object.values(c.partes).reduce((o, p) => ({ na: o.na + p.na, si: o.si + p.si }), { na: 0, si: 0 });
    const combTxt = c.comb === 'OUTRA' ? 'A+B (outras tipologias)' : `A+B+${c.comb}`;
    const T = RVD_TABELAS[c.comb], max = diasMax2(a, a.nivelAval || c.nivel), segunda = nRe(a) >= 2;
    const tabela = !c.completo ? '' : `<div class="rvd-tabela-mini"><div>Tabela ${c.comb === 'OUTRA' ? 'A+B' : 'A+B+' + c.comb} · Máx. ${T.max} · coluna N/A+S/I = ${Math.min(c.nasi, 10)}${c.maisDe10 ? ' (mais de 10)' : ''}:</div>
      ${c.maisDe10 ? '' : RVD_NIVEIS.map(n => `<span class="rvd-faixa${c.faixa && n === c.nivel && !c.homicidio ? ' sel' : ''}" style="--c:${RVD_COR[n]}">${n}: ${c.faixas[n]}</span>`).join('')}</div>`;
    const dias = parseInt(a.dias, 10), ate = dias >= 1 && a.data ? somarDias(a.data, dias) : '';
    const L = ['Extremo', 'Elevado', 'Médio', 'Baixo'].map(n => `${n}: até ${DIAS2[1][n]} dias [após 1ª reavaliação] ou até ${DIAS2[2][n]} dias [após 2ª reavaliação]`);
    return `<div class="rvd-sec-cab">Secção E. Cotação <small>[Preencha uma Secção por CADA VÍTIMA identificada] Calculada sozinha a partir das respostas (igual à RVD-1L). Confira os passos.</small></div>
      <div class="rvd-sec">
        <div class="rvd-rot">1️⃣ Combinação de secções: <b>${combTxt}</b></div>
        <table class="rvd-tab"><thead><tr><th>Secção</th><th>Pontos (S)</th><th>Nº N/A</th><th>Nº S/I</th></tr></thead><tbody>${linhas}
          <tr class="tot"><td>Total</td><td>${c.pontos}</td><td colspan="2">N/A + S/I = ${tot.na + tot.si}</td></tr></tbody></table>
        <div class="rvd-dica">S = 1 ponto (2 pontos nos fatores com +1). N/A e S/I não dão pontos, mas conta-se o número de respostas N/A e S/I (1 por cada fator, também nos fatores com +1) para escolher a coluna da tabela.</div>
        <div class="rvd-rot" style="margin-top:8px;">2️⃣ Classificação</div>
        ${tabela}${!c.completo ? '<div class="rvd-aviso">⚠️ Ainda há fatores por responder. O nível só fica certo com todas as respostas.</div>' : ''}
        <div class="rvd-resultado" style="--c:${RVD_COR[c.nivel] || '#64748b'}">Nível de risco (cotação): <b>${c.completo ? c.nivel.toUpperCase() : '—'}</b></div>
        ${c.completo ? `<div class="rvd-dica">${esc(c.motivo)}</div>` : ''}
      </div>
      <div class="rvd-sec" data-falta="nivelAval"><div class="rvd-sec-tit">Tendo em conta a informação recolhida e a sua experiência profissional, que nível de risco atribui?</div>
        <div class="rvd-ops">${RVD_NIVEIS.map(n => `<button type="button" class="rvd-op rvd-nivel${a.nivelAval === n ? ' sel' : ''}" style="--c:${RVD_COR[n]}" data-campo="nivelAval" data-v="${n}" onclick="rvd2Escolher(this)">${n}</button>`).join('')}</div>
        ${c.completo && a.nivelAval && a.nivelAval !== c.nivel ? `<div class="rvd-campo" data-falta="just"><div class="rvd-rot" style="color:#b91c1c;">É diferente do nível da cotação (${c.nivel}). Explique o motivo, com base na Secção D:</div><textarea class="rvd-in" rows="3" data-campo="just" oninput="rvd2Escrever(this)">${esc(a.just || '')}</textarea></div>` : ''}
      </div>
      <div class="rvd-sec" data-falta="dias"><div class="rvd-sec-tit">Reavaliar o nível de risco até … dias após a presente avaliação</div>
        <div class="rvd-dica">${L.map(x => esc(x)).join('<br>')}<br>Esta é a <b>${nRe(a)}.ª reavaliação</b>: conta a coluna <b>${segunda ? 'após 2ª reavaliação' : 'após 1ª reavaliação'}</b>${nRe(a) > 2 ? ' (a partir da 2.ª, os prazos são os mesmos)' : ''}.${c.maisDe10 ? ' <b style="color:#b91c1c;">Com N/A+S/I acima de 10, reavaliar o mais rapidamente possível.</b>' : ''}</div>
        <div style="display:flex; gap:8px; align-items:center;">${input('dias', a.dias, String(max), 'number')}<span style="font-size:0.85rem;">dias (máximo ${max})</span>
        <button type="button" class="btn btn-neutral btn-sm" style="width:auto;" onclick="rvd2UsarDias(${c.maisDe10 ? 1 : max})">Usar ${c.maisDe10 ? 1 : max}</button></div>
        ${ate ? `<div class="rvd-dica" style="margin-top:6px;">📅 Próxima reavaliação até <b>${esc(dataPT(ate))}</b> (data desta ficha + ${dias} dia(s)).</div>` : ''}
      </div>`;
  }
  function htmlF() {
    const a = B, fA = a.fA || [], f = a.f || [];
    const motivos = motivosFRvd(a), sugA = sugAdotadas(a);
    const porMarcar = Object.keys(motivos).map(Number).filter(n => !f.includes(n)).length;
    let n = 0;
    const grupos = RVD_F.map(([tit, lista]) => `<div class="rvd-sec"><div class="rvd-sec-tit">${esc(tit)}</div>${lista.map(t => {
      if (t.startsWith('§')) return `<div class="rvd-dica"><i>${esc(t.slice(1))}</i></div>`;
      n++;
      const ad = fA.includes(n), aa = f.includes(n), sa = sugA.includes(n) && !ad, sm = motivos[n] && !aa;
      return `<div class="r2-med${sa || sm ? ' sug' : ''}"><div class="t">${n}. ${esc(t)}</div>
        <div class="bt"><button type="button" class="ad${ad ? ' sel' : ''}" onclick="rvd2AltF('fA', ${n})">${ad ? '☑' : '☐'} Medida adotada</button><button type="button" class="aa${aa ? ' sel' : ''}" onclick="rvd2AltF('f', ${n})">${aa ? '☑' : '☐'} Medida a adotar</button></div>
        ${sa ? '<em class="sg">💡 Adotada? Na avaliação anterior ficou «a adotar» — confirme se foi adotada.</em>' : ''}
        ${sm ? `<em class="sg">💡 A adotar? ${esc(motivos[n].join('; '))}</em>` : ''}</div>`;
    }).join('')}</div>`).join('');
    return `<div class="rvd-sec-cab">Secção F. Medidas adotadas e medidas a adotar <small>[Preencha uma Secção por CADA VÍTIMA identificada] As medidas a adotar devem ter como prioridades garantir proteção e apoio à vítima e cessar a violência. 💡 = sugestão (confirme; nada é marcado sozinho).</small></div>
      ${porMarcar ? `<button type="button" class="btn btn-sm" style="background:#b45309; color:#fff; margin-bottom:8px;" onclick="rvd2MarcarSug()">💡 Marcar as ${porMarcar} medida(s) sugerida(s) «a adotar»</button>` : ''}
      <div data-falta="f">${grupos}</div>
      <div class="rvd-sec"><div class="rvd-sec-tit">Outras medidas / orientações específicas</div><textarea class="rvd-in" rows="4" data-campo="fOutras" oninput="rvd2Escrever(this)">${esc(a.fOutras || '')}</textarea></div>`;
  }
  function renderizar() {
    if (!B) return;
    const p = PASSOS[passo][0], faltas = faltasRvd2(B);
    estado(faltas);
    let h = '';
    try { h = p === 'dados' ? htmlDados() : p === 'A' || p === 'B' || p === 'C' ? htmlSeccao(p) : p === 'D' ? htmlD() : p === 'E' ? htmlE() : htmlF(); }
    catch (e) { console.error('RVD-2L', e); h = `<div class="rvd-aviso">⚠️ Não foi possível mostrar esta página (${esc(e.message || String(e))}). As respostas continuam guardadas. Envie uma sugestão a indicar este erro.</div>`; }
    const corpo = document.getElementById('r2Corpo'), y = corpo.scrollTop;
    corpo.innerHTML = h; corpo.scrollTop = y;
    faltas.filter(f => f.passo === p).forEach(f => corpo.querySelectorAll(`[data-falta="${CSS.escape(f.id)}"]`).forEach(el => el.classList.add('rvd-falta')));
  }
  function vizinho(i, d) { let j = i + d; if (PASSOS[j] && PASSOS[j][0] === 'C' && B.tip === 'OUTRA') j += d; return PASSOS[j] ? j : -1; }
  function estado(faltas) {
    faltas = faltas || faltasRvd2(B);
    const por = {}; faltas.forEach(f => { por[f.passo] = (por[f.passo] || 0) + 1; });
    const aqui = por[PASSOS[passo][0]] || 0;
    const v = B.vit || {}, rel = (RVD_RELACOES.find(x => x[0] === v.rel) || [, ''])[1];
    document.getElementById('r2Vitima').innerHTML = `🙍 Vítima: <b>${esc(v.nome || '(ainda sem nome)')}</b>${v.idade ? ` · ${esc(v.idade)} anos` : ''}${rel ? ` · ${esc(v.rel === 'Outra' ? (v.relOutra || 'outra relação') : rel)}` : ''} · <b>Reavaliação nº ${nRe(B)}</b>${(B.den || {}).nome ? `<br><span>⚠️ Pessoa denunciada: ${esc(B.den.nome)}</span>` : ''}`;
    document.getElementById('r2Passos').innerHTML = PASSOS.map(([k, l], i) => {
      const nf = por[k] || 0, salta = k === 'C' && B.tip === 'OUTRA';
      return `<button type="button" class="rvd-passo${i === passo ? ' sel' : ''}${salta ? ' salta' : nf ? ' falta' : ' ok'}" onclick="rvd2IrPasso(${i})">${l}${salta ? '<small>—</small>' : nf ? `<small>${nf}</small>` : '<small>✓</small>'}</button>`;
    }).join('');
    const c = calcularRvd(B), niv = B.nivelAval || c.nivel;
    document.getElementById('r2Estado').innerHTML = !faltas.length
      ? `<span class="rvd-ok-n">✅ Ficha completa</span> · Risco <b style="color:${RVD_COR[niv]}">${niv.toUpperCase()}</b>`
      : aqui ? `<span class="rvd-falta-n">Faltam ${faltas.length} resposta(s)${faltas.length > aqui ? ` · ${aqui} nesta página` : ''}</span> <button type="button" class="rvd-ir" onclick="rvd2IrFalta()">Ir para a próxima ➜</button>`
        : `<span class="rvd-ok-n">✓ Página completa</span> <span class="rvd-falta-n" style="font-weight:600;">· faltam ${faltas.length} noutras</span> <button type="button" class="rvd-ir rvd-ir-ok" onclick="rvd2IrFalta()">Ir para a próxima ➜</button>`;
    const ant = document.getElementById('r2Anterior'), seg = document.getElementById('r2Seguinte'), ia = vizinho(passo, -1);
    ant.disabled = ia < 0;
    ant.classList.toggle('rvd-seta-falta', ia >= 0 && !!por[PASSOS[ia][0]]); ant.classList.toggle('rvd-seta-ok', ia >= 0 && !por[PASSOS[ia][0]]);
    seg.textContent = passo === PASSOS.length - 1 ? (faltas.length ? 'Ver o que falta ➜' : 'Fim ✓') : 'Seguinte ➜';
    seg.classList.toggle('rvd-seta-falta', !!aqui); seg.classList.toggle('rvd-seta-ok', !aqui);
  }
  function irPasso(i) {
    passo = Math.max(0, Math.min(PASSOS.length - 1, i)); renderizar(); document.getElementById('r2Corpo').scrollTop = 0;
    if (PASSOS[passo][0] === 'F' && B && !B.avisoFVisto) mostrarAvisoCentral('ℹ️', 'Medidas sugeridas — nota importante', [
      'As medidas assinaladas como sugeridas são geradas automaticamente: as «a adotar», a partir das respostas desta ficha; as «adotadas», a partir das medidas que ficaram «a adotar» na avaliação anterior.',
      'Constituem apenas um apoio à decisão e nenhuma é marcada sozinha. Compete ao/à agente responsável decidir, em cada caso concreto, as medidas adequadas à proteção da vítima e à cessação da violência.'
    ], { tipo: 'info', botoes: [{ txt: '✔️ Compreendi', cls: 'btn-primary', fn: () => { if (B) B.avisoFVisto = true; } }] });
  }
  function passoD(d) { let i = passo + d; if (PASSOS[i] && PASSOS[i][0] === 'C' && B.tip === 'OUTRA') i += d; if (i >= PASSOS.length) { irFalta(); return; } irPasso(i); }
  function irFalta() {
    const todas = faltasRvd2(B);
    const ordem = k => { const i = PASSOS.findIndex(p => p[0] === k); return (i - passo + PASSOS.length) % PASSOS.length; };
    const f = todas.slice().sort((x, y) => ordem(x.passo) - ordem(y.passo))[0];
    if (!f) { mostrarToast('✅ Está tudo respondido.'); return; }
    const i = PASSOS.findIndex(p => p[0] === f.passo);
    if (i !== passo) { passo = i; renderizar(); }
    setTimeout(() => { const el = document.querySelector(`#r2Corpo [data-falta="${CSS.escape(f.id)}"]`); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.remove('campo-destaque'); void el.offsetWidth; el.classList.add('campo-destaque'); } }, 60);
  }

  // ---------- respostas ----------
  function escolher(btn) {
    const c = btn.dataset.campo, v = btn.dataset.v;
    if (c.startsWith('r.') && mantido(B, c.slice(2)) && v !== 'S') { mostrarToast('🔒 Mantém-se S: na avaliação anterior foi S (regra da RVD-2L a partir da 2.ª reavaliação).'); return; }
    const atual = obter(c);
    definir(c, atual === v && !c.startsWith('r.') && c !== 'tip' ? '' : v);
    if (c === 'vit.rel') { const s = tipologiaSugeridaRvd(B); if (s && !B.tipEscolhida) B.tip = s; }
    if (c === 'tip') { B.tipEscolhida = v !== tipologiaSugeridaRvd(B); aplicarMantidos(B); }
    sujo = true; renderizar();
  }
  function escrever(inp) {
    const c = inp.dataset.campo;
    definir(c, inp.value); sujo = true;
    if (c === 'vit.idade') { const s = tipologiaSugeridaRvd(B); if (s && !B.tipEscolhida) B.tip = s; }
    if (c === 'reavN') { aplicarMantidos(B); clearTimeout(escrever.r); escrever.r = setTimeout(() => { if (document.activeElement !== inp) renderizar(); else estado(); }, 600); }
    clearTimeout(escrever.t);
    escrever.t = setTimeout(() => {
      const faltas = faltasRvd2(B), el = inp.closest('[data-falta]');
      if (el && !faltas.some(f => f.id === el.dataset.falta && f.passo === PASSOS[passo][0])) el.classList.remove('rvd-falta');
      estado(faltas);
    }, 250);
  }
  function altEsp(id, k) { const l = Array.isArray(B.esp[id]) ? B.esp[id] : []; B.esp[id] = l.includes(k) ? l.filter(x => x !== k) : l.concat(k); sujo = true; renderizar(); }
  function altD(k) { B.d[k] = !B.d[k]; sujo = true; renderizar(); }
  function altF(col, n) { const s = new Set(B[col] || []); if (s.has(n)) s.delete(n); else s.add(n); B[col] = [...s].sort((x, y) => x - y); sujo = true; renderizar(); }
  function marcarSug() { const s = new Set(B.f || []); Object.keys(motivosFRvd(B)).map(Number).forEach(n => s.add(n)); B.f = [...s].sort((x, y) => x - y); sujo = true; renderizar(); mostrarToast('Medidas sugeridas marcadas em «a adotar». Confirme e retire as que não se aplicam.'); }
  function fonte(k, on) { B.fontes[k] = on; sujo = true; renderizar(); }
  function juntarTxt(k, t) { const a = String(B.txt[k] || '').trim(); if (a.split(/,\s*/).includes(t)) return; B.txt[k] = a ? `${a}, ${t}` : t; sujo = true; renderizar(); }
  function usarDias(n) { B.dias = String(n); sujo = true; renderizar(); }
  function puxar(quem, id) {
    const p = registoDe(id); if (!p) return;
    const atual = B[quem] || {};
    const base = atual.registoId === id ? atual : (quem === 'vit' ? { rel: atual.rel || '', relOutra: atual.relOutra || '' } : {});
    B[quem] = { ...base, ...pessoaParaRvd(p, B.data) };
    if (quem === 'vit') { if (!B.nuipc) B.nuipc = p.nuipc || ''; if (!B.npp) B.npp = p.npp || ''; }
    sujo = true; renderizar();
    mostrarToast(`Dados de ${p.nome || 'pessoa'} preenchidos. Escolha o sexo${quem === 'vit' ? ' e a relação' : ''}.`);
  }

  // ---------- gravar / fechar / apagar / associar ----------
  async function guardarNoAlvo(b) {
    b.atualizado = new Date().toISOString();
    try { b.nivelCot = calcularRvd(b).nivel; } catch (_) {}
    if (!alvo) return;
    if (alvo.tipo === 'solta') { await guardarFichaSolta('rvd2', alvo, clone(b)); return; }
    const r = registoDe(alvo.id); if (!r) return;
    if (!Array.isArray(r.rvd2)) r.rvd2 = [];
    const i = r.rvd2.findIndex(x => x.uid === b.uid);
    if (i >= 0) r.rvd2[i] = clone(b); else r.rvd2.push(clone(b));
    persistirRegistos();
    try { if (document.getElementById('panelHistorico').classList.contains('active')) renderizarHistorico(); } catch (_) {}
  }
  function gravar() {
    if (!B) return;
    const faltas = faltasRvd2(B);
    const fazer = async () => {
      try { lembrarAvaliadorRvd(B); } catch (_) {}
      await guardarNoAlvo(B); sujo = false;
      const c = calcularRvd(B), p = prazoDe(B, 'rvd2'), tipo = alvo && alvo.tipo, nome = B.vit.nome, nr = nRe(B), nivelA = B.nivelAval;
      fechar(true);
      mostrarAvisoCentral('🔁', faltas.length ? 'Ficha RVD-2L gravada (incompleta)' : 'Ficha RVD-2L gravada', [
        nome ? `Vítima: ${nome} · reavaliação nº ${nr}` : `Reavaliação nº ${nr}`,
        c.completo ? `Nível de risco da cotação: ${c.nivel}${nivelA ? ` · atribuído: ${nivelA}` : ''}` : '',
        p ? `📅 Próxima reavaliação até ${dataPT(p.ate)} (${p.dias} dia(s) a contar da data desta ficha).` : '',
        c.completo && c.maisDe10 ? `⚠️ Mais de 10 respostas N/A ou S/I (${c.nasi}): o risco fica Médio só até nova avaliação, que deve ser feita o mais rapidamente possível.` : '',
        tipo === 'solta' ? 'Fica em 📋 Fichas → RVD-2L. Pode associar a uma vítima quando quiser.' : 'Pode ver, editar e gerar o PDF no Histórico (cartão da vítima) ou em 📋 Fichas → RVD-2L.',
        faltas.length ? `⚠️ Ainda faltam ${faltas.length} resposta(s). A ficha só está pronta com todas.` : ''
      ], { tipo: faltas.length ? 'erro' : undefined });
      refrescarAvisos();
    };
    if (faltas.length) {
      mostrarAvisoCentral('⛔', 'A ficha RVD-2L ainda não está completa', [`Faltam ${faltas.length} resposta(s). Na RVD-2L todas as perguntas são obrigatórias.`, 'Por responder: ' + faltas.slice(0, 4).map(f => f.txt).join(' · ') + (faltas.length > 4 ? ' …' : '')],
        { tipo: 'erro', botoes: [{ txt: '✏️ Completar agora', cls: 'btn-primary', fn: () => irFalta() }, { txt: 'Gravar assim e completar depois', cls: 'btn-neutral', fn: fazer }] });
      return;
    }
    fazer();
  }
  function fechar(forcar) {
    const sair = (manterRascunho) => {
      document.getElementById('modalRvd2').classList.remove('open'); B = null; alvo = null; sujo = false;
      if (!manterRascunho) { try { apagarRascunhoForm(); } catch (_) {} }
      try { atualizarFichasSeVisivel(); } catch (_) {}
    };
    if (!forcar && sujo && B) {
      mostrarAvisoCentral('📝', 'Sair da ficha RVD-2L?', ['Há alterações por gravar nesta ficha.', 'Pode deixá-la em 📝 Por acabar e continuar depois, onde parou (como a RVD-1L).'], { tipo: 'info', botoes: [
        { txt: '📝 Guardar em «Por acabar»', cls: 'btn-primary', fn: async () => { try { clearTimeout(temporizadorRascForm); await guardarRascunhoFormAgora(); fichaRascId = null; } catch (e) { console.warn(e); } sair(true); mostrarToast('Ficha RVD-2L guardada em 📝 Por acabar.'); try { atualizarPorAcabar(); } catch (_) {} } },
        { txt: 'Sair sem guardar', cls: 'btn-neutral', fn: () => sair(false) },
        { txt: 'Continuar a preencher', cls: 'btn-neutral', fn: () => {} }
      ] });
      return;
    }
    sair(false);
  }
  // o que o 📝 Por acabar guarda desta ficha (só quando houve alterações)
  function fichaAberta() {
    const m = document.getElementById('modalRvd2');
    if (!B || !alvo || !sujo || !m || !m.classList.contains('open')) return null;
    const al = { ...alvo }; delete al.dados;
    return { tipo: 'rvd2', alvo: al, dados: B, passo, quem: (B.vit || {}).nome || '' };
  }
  function abrirRascunho(f) {
    const al = f && f.alvo; if (!al || !f.dados) return false;
    if (al.tipo === 'registo' && !registoDe(al.id)) { mostrarToast('A pessoa desta ficha já não existe no histórico.'); return false; }
    abrir(al, f.dados);
    passo = f.passo >= 0 && f.passo < PASSOS.length ? f.passo : 0; sujo = true; renderizar();
    return true;
  }
  function apagar() {
    if (!alvo || !B) return;
    abrirModalConfirmar('Apagar ficha RVD-2L', 'Apagar esta reavaliação (RVD-2L)? A RVD-1L e as outras reavaliações ficam como estão. Não é possível desfazer.', 'Apagar', async () => {
      if (alvo.tipo === 'registo') { const r = registoDe(alvo.id); if (r && Array.isArray(r.rvd2)) { r.rvd2 = r.rvd2.filter(x => x.uid !== B.uid); if (!r.rvd2.length) delete r.rvd2; persistirRegistos(); try { if (document.getElementById('panelHistorico').classList.contains('active')) renderizarHistorico(); } catch (_) {} } }
      else if (alvo.soltaId) await removerFichaSolta(alvo.soltaId);
      fechar(true); mostrarToast('Ficha RVD-2L apagada.');
    });
  }
  function associar() {
    const lista = registos.filter(x => (x.tipoInterveniente || 'pessoa') === 'pessoa' && x.tipoRegisto !== 'profissional' && (QUALIDADES_RVD.includes(x.qualidade) || (x.rvdR && x.rvdR.atualizado))).slice(0, 40);
    if (!lista.length) { mostrarToast('Ainda não há vítimas / lesados registados no histórico.'); return; }
    mostrarEscolhaRvd('🔗 Associar a RVD-2L a que vítima?', lista.map(x => ({ acao: `rvd2AssociarA(${x.id})`, nome: x.nome || '(sem nome)', sub: `${x.qualidade || ''} · ${x.tituloOcorrencia || ''} · ${x.dataPT || ''}${cadeiaRegisto(x).length ? ' · tem RVD' : ''}` })),
      'A ficha passa para o registo da vítima escolhida (junto da RVD-1L dela, se houver).');
  }
  async function associarA(id) {
    const r = registoDe(id); if (!r || !B) return;
    const sid = alvo && alvo.soltaId;
    const p = pessoaParaRvd(r, B.data);
    Object.keys(p).forEach(k => { if ((B.vit[k] === '' || B.vit[k] == null) && p[k] !== '' && p[k] != null) B.vit[k] = p[k]; });
    B.vit.registoId = r.id;
    if (!String(B.nuipc || '').trim()) B.nuipc = r.nuipc || ''; if (!String(B.npp || '').trim()) B.npp = r.npp || '';
    alvo = { tipo: 'registo', id, uid: B.uid };
    await guardarNoAlvo(B); sujo = false;
    if (sid) await removerFichaSolta(sid);
    abrirRegisto(id, B.uid);
    mostrarToast(`Ficha associada a ${r.nome || 'vítima'}.`);
  }
  async function desassociar() {
    if (!alvo || alvo.tipo !== 'registo' || !B) return;
    abrirModalConfirmar('Desassociar a RVD-2L', 'A ficha deixa de estar ligada a esta vítima e fica gravada à parte em 📋 Fichas → RVD-2L.', 'Desassociar', async () => {
      const r = registoDe(alvo.id); if (r && Array.isArray(r.rvd2)) { r.rvd2 = r.rvd2.filter(x => x.uid !== B.uid); if (!r.rvd2.length) delete r.rvd2; persistirRegistos(); }
      alvo = { tipo: 'solta' }; await guardarNoAlvo(B); sujo = false;
      document.getElementById('r2Info').textContent = 'Ficha desassociada: fica gravada à parte em 📋 Fichas → RVD-2L.';
      mostrarToast('Ficha desassociada.');
    });
  }
  function mais() {
    if (!B || !alvo) return;
    const it = [['📤 Partilhar PDF', "rvd2FecharMais(); rvd2Pdf('share')"], ['📄 Gerar PDF', "rvd2FecharMais(); rvd2Pdf('download')"]];
    if (alvo.tipo === 'solta') it.push(['🔗 Associar a uma vítima registada', 'rvd2FecharMais(); rvd2Associar()']);
    if (alvo.tipo === 'registo' && B.atualizado) it.push(['📤 Enviar a outro utilizador', `rvd2FecharMais(); rvd2Enviar({ tipo: 'registo', id: ${alvo.id} })`]);
    if (alvo.tipo === 'registo' && B.atualizado) it.push(['✂️ Desassociar da vítima', 'rvd2FecharMais(); rvd2Desassociar()']);
    if (B.atualizado && (alvo.tipo === 'registo' || alvo.soltaId)) it.push(['🗑️ Apagar ficha', 'rvd2FecharMais(); rvd2Apagar()', 'perigo']);
    document.getElementById('r2Mais').innerHTML = `<div class="rvd-mais-info">${esc(document.getElementById('r2Info').textContent || '')}</div>`
      + it.map(([t, fn, cls]) => `<button type="button" class="${cls || ''}" onclick="${fn}">${t}</button>`).join('')
      + '<button type="button" class="fechar" onclick="rvd2FecharMais()">Fechar</button>';
    document.getElementById('r2MaisFundo').classList.add('open');
  }
  function fecharMais() { const f = document.getElementById('r2MaisFundo'); if (f) f.classList.remove('open'); }

  // ---------- enviar a outro utilizador (só esta vítima ou a ocorrência toda) ----------
  function enviar(ref) {
    if (!ref || ref.tipo !== 'registo') { mostrarToast('Associe primeiro a ficha a uma vítima registada para a poder enviar.'); return; }
    const r = registoDe(ref.id); if (!r) return;
    const linhas = ['Quem recebe fica com a ficha (RVD-1L e reavaliações) e o prazo continua a contar da data escrita na ficha, não do dia em que recebe.'];
    if (!r.grupoOcorrenciaId) { enviarAoColega('registo', r.id); return; }
    mostrarAvisoCentral('📤', 'Enviar a outro utilizador', linhas, { tipo: 'info', botoes: [
      { txt: '👤 Só esta vítima (com as fichas dela)', cls: 'btn-primary', fn: () => enviarAoColega('registo', r.id) },
      { txt: '📁 A ocorrência toda (estatutos, fichas, tudo)', cls: 'btn-neutral', fn: () => enviarAoColega('grupo', r.grupoOcorrenciaId) },
      { txt: 'Cancelar', cls: 'btn-neutral', fn: () => {} }
    ] });
  }

  // ---------- avisos de prazo (Início) ----------
  function naoEuLista() { try { const l = JSON.parse(localStorage.getItem(CH_NAO_EU) || '[]'); return Array.isArray(l) ? l : []; } catch (_) { return []; } }
  function marcarNaoEu(chave) { const l = naoEuLista().filter(x => x !== chave); l.push(chave); try { localStorage.setItem(CH_NAO_EU, JSON.stringify(l.slice(-300))); } catch (_) {} }
  // a última avaliação de cada vítima (ou ficha à parte) e o prazo da próxima reavaliação
  function pendentes(todos) {
    const L = [], fora = new Set(naoEuLista());
    (registos || []).forEach(r => {
      if (!r || (r.tipoInterveniente || 'pessoa') !== 'pessoa' || r.tipoRegisto === 'profissional') return;
      const c = cadeiaRegisto(r); if (!c.length) return;
      const u = c[c.length - 1], p = prazoDe(u.a, u.tipo); if (!p) return;
      const chave = 'r' + r.id + '|' + u.a.atualizado;
      if (!todos && fora.has(chave)) return;
      L.push({ ref: { tipo: 'registo', id: r.id }, nome: r.nome || (u.a.vit || {}).nome || '(sem nome)', u, p, chave, recebido: !!r.recebidoDeColega });
    });
    const soltas = Array.isArray(fichasSoltas) ? fichasSoltas : [];
    const usadas = new Set(soltas.filter(x => x.tipo === 'rvd2' && x.dados && x.dados.base && x.dados.base.deSolta).map(x => x.dados.base.deSolta));
    // fichas à parte da mesma vítima (ex.: RVD-1L e RVD-2L separadas juntas para 📋 Fichas): conta só a última avaliação
    const grupos = {};
    soltas.filter(x => (x.tipo === 'rvd' || x.tipo === 'rvd2') && x.dados && x.dados.atualizado && !usadas.has(x.id)).forEach(x => {
      const v = x.dados.vit || {}, nome = semAcentosRvd(v.nome || '');
      const k = nome ? nome + '|' + (x.dados.nuipc || x.dados.npp || '') : 'id:' + x.id;
      const e = { tipo: x.tipo === 'rvd2' ? 'rvd2' : 'rvd1', a: x.dados, x };
      if (!grupos[k] || ordemAval(grupos[k], e) < 0) grupos[k] = e;
    });
    Object.values(grupos).forEach(u => {
      const x = u.x, p = prazoDe(u.a, u.tipo); if (!p) return;
      const chave = 's' + x.id + '|' + x.dados.atualizado;
      if (!todos && fora.has(chave)) return;
      L.push({ ref: { tipo: 'solta', soltaId: x.id }, nome: (x.dados.vit || {}).nome || '(ficha sem vítima)', u: { tipo: u.tipo, a: u.a }, p, chave, recebido: false });
    });
    return L.sort((x, y) => x.p.ate.localeCompare(y.p.ate));
  }
  let avisosAtuais = [];
  // volta a desenhar o aviso onde estiver à vista: Início (aspeto Novo) ou topo do Histórico (aspeto Clássico)
  function refrescarAvisos(soVisivel) {
    try { const pi = document.getElementById('panelInicio'); if (!soVisivel || (pi && pi.classList.contains('active'))) renderizarInicio(); } catch (_) {}
    try { const ph = document.getElementById('panelHistorico'); if (ph && ph.classList.contains('active')) renderizarHistorico(); } catch (_) {}
  }
  function avisosInicio() {
    if (typeof cofreAtivo === 'function' && cofreAtivo() && !cofreAberto()) return '';
    if (fichasSoltas === null) { carregarFichasSoltas().then(() => refrescarAvisos(true)).catch(() => {}); }
    avisosAtuais = pendentes().filter(x => x.p.faltam <= AVISO_DIAS && x.p.faltam >= -AVISO_ATRASO);
    return avisosAtuais.slice(0, 3).map((x, i) => {
      const atras = x.p.faltam < 0;
      return `<button type="button" class="ini-aviso ${atras || x.p.faltam <= 1 ? 'laranja' : 'amar'}" onclick="rvd2AvisoAbrir(${i})"><span class="ic">🔁</span><span><b>Reavaliação RVD-2L · ${esc(x.nome)}</b><small>Até ${esc(dataPT(x.p.ate))} · ${esc(txtFaltam(x.p))}${x.p.nivel ? ' · risco ' + esc(x.p.nivel) : ''}${x.recebido ? ' · 📥 recebida' : ''}</small></span></button>`;
    }).join('') + (avisosAtuais.length > 3 ? `<button type="button" class="ini-aviso amar" onclick="abrirAbaComMemoria('fichas'); setTimeout(() => abrirFichaTipo('rvd2'), 200)"><span class="ic">🔁</span><span><b>Mais ${avisosAtuais.length - 3} reavaliação(ões) RVD-2L</b><small>Ver em 📋 Fichas → RVD-2L</small></span></button>` : '');
  }
  function avisoAbrir(i) {
    const x = avisosAtuais[i]; if (!x) return;
    const fazer = () => { if (x.ref.tipo === 'registo') novaDoRegisto(x.ref.id); else novaDeSolta(x.ref.soltaId); };
    mostrarAvisoCentral('🔁', 'Reavaliação de risco (RVD-2L)', [
      `Vítima: ${x.nome}`,
      `Última avaliação: ${x.u.tipo === 'rvd1' ? 'RVD-1L' : 'RVD-2L nº ' + nRe(x.u.a)} de ${dataPT(x.u.a.data)}${x.p.nivel ? ' · risco ' + x.p.nivel : ''}.`,
      `Reavaliar até ${dataPT(x.p.ate)} (${txtFaltam(x.p)}). O prazo conta da data escrita na ficha.`,
      'Se a reavaliação for feita por outra equipa, pode enviar-lhe a ficha ou tocar em «Não sou eu a reavaliar».'
    ], { tipo: x.p.faltam < 0 ? 'erro' : 'info', botoes: [
      { txt: '🔁 Fazer agora', cls: 'btn-primary', fn: fazer },
      { txt: '📤 Enviar a outro utilizador', cls: 'btn-neutral', fn: () => enviar(x.ref) },
      { txt: 'Não sou eu a reavaliar', cls: 'btn-neutral', fn: () => { marcarNaoEu(x.chave); refrescarAvisos(); mostrarToast('Aviso retirado. Pode fazer a RVD-2L na mesma em 📋 Fichas ou no Histórico.'); } },
      { txt: 'Fechar', cls: 'btn-neutral', fn: () => {} }
    ] });
  }
  // linhas para o aviso «Recebido de outro utilizador»
  function linhasRecebido(novos) {
    const L = [];
    (novos || []).forEach(r => {
      const c = cadeiaRegisto(r); if (!c.length) return;
      const u = c[c.length - 1], p = prazoDe(u.a, u.tipo); if (!p) return;
      L.push(`🔁 ${r.nome || 'Vítima'}: ${u.tipo === 'rvd1' ? 'RVD-1L' : 'RVD-2L nº ' + nRe(u.a)} de ${dataPT(u.a.data)}${p.nivel ? ' (risco ' + p.nivel + ')' : ''} — reavaliação (RVD-2L) até ${dataPT(p.ate)}, ${txtFaltam(p)}. O prazo conta da data da ficha, não de hoje.`);
    });
    if (L.length) L.unshift('');
    return L;
  }

  // ---------- Histórico: botão no cartão da vítima ----------
  function botaoHistorico(r) {
    if (!r || (r.tipoInterveniente || 'pessoa') !== 'pessoa' || r.tipoRegisto === 'profissional') return '';
    const c = cadeiaRegisto(r); if (!c.length) return '';
    const n2 = c.filter(x => x.tipo === 'rvd2').length, u = c[c.length - 1], p = prazoDe(u.a, u.tipo);
    const txt = n2 ? `RVD-2L (${n2})${p ? ' · reavaliar até ' + dataPT(p.ate) : ''}` : `Fazer a reavaliação (RVD-2L)${p ? ' · até ' + dataPT(p.ate) : ''}`;
    return ` <button type="button" class="act-btn act-btn-form${n2 ? '' : ' pendente'}" style="margin-top:6px; min-height:30px; --form-cor:#0e7490; --form-claro:#ecfeff; --form-borda:#67e8f9; --form-vivo:#ea580c;" title="Ficha RVD-2L" onclick="event.stopPropagation(); rvd2DoRegisto(${r.id})">🔁 ${esc(txt)}</button>`;
  }

  // ---------- 📋 Fichas → RVD-2L ----------
  async function itensFichas() {
    const itens = [];
    const proc = x => [x.nuipc && 'NUIPC ' + x.nuipc, x.npp && 'NPP ' + x.npp].filter(Boolean).join(' · ');
    const pill = a => { const fl = faltasRvd2(a).length; if (fl) return [['Incompleta', 'amar'], true]; const n = nivelDe(a); return [[n ? 'Risco ' + n.toLowerCase() : 'Concluída', corPillNivel(n)], false]; };
    registos.forEach(r => {
      (Array.isArray(r.rvd2) ? r.rvd2 : []).forEach(a => {
        if (!a || !a.atualizado) return;
        const [pl, acabar] = pill(a), p = prazoDe(a, 'rvd2');
        itens.push({ quando: Date.parse(a.atualizado) || r.id, nome: `${r.nome || '(sem nome)'} · nº ${nRe(a)}`, sub: [proc(a) || proc(r), p ? 'reavaliar até ' + dataPT(p.ate) : '', '🔗 ' + (r.qualidade || 'associada')].filter(Boolean).join(' · '),
          pill: pl, acabar, sem: false, procura: [r.nome, r.nuipc, r.npp, a.nuipc, a.npp].join(' '), abrir: () => abrirRegisto(r.id, a.uid), ver: () => ver({ tipo: 'registo', id: r.id, uid: a.uid }),
          apagar: () => fxApagarConfirmar('Apagar ficha RVD-2L', `Apagar a reavaliação nº ${nRe(a)} de ${r.nome || 'esta pessoa'}? A RVD-1L e o registo ficam como estão. Não é possível desfazer.`, () => { const rr = registoDe(r.id); if (rr && Array.isArray(rr.rvd2)) { rr.rvd2 = rr.rvd2.filter(z => z.uid !== a.uid); if (!rr.rvd2.length) delete rr.rvd2; persistirRegistos(); } }) });
      });
    });
    await carregarFichasSoltas();
    fichasSoltas.filter(x => x.tipo === 'rvd2').forEach(x => {
      const a = x.dados || {}, [pl, acabar] = pill(a), p = prazoDe(a, 'rvd2');
      itens.push({ quando: x.atualizadoEm, nome: `${(a.vit || {}).nome || '(sem pessoa associada)'} · nº ${nRe(a)}`, sub: [proc(a), p ? 'reavaliar até ' + dataPT(p.ate) : '', 'sem pessoa associada'].filter(Boolean).join(' · '),
        pill: pl, acabar, sem: true, procura: [(a.vit || {}).nome, a.nuipc, a.npp].join(' '), abrir: () => abrir({ tipo: 'solta', soltaId: x.id }, a), ver: () => ver({ tipo: 'solta', soltaId: x.id }),
        apagar: () => fxApagarConfirmar('Apagar ficha', 'Apagar esta ficha RVD-2L guardada à parte? Não é possível desfazer.', () => removerFichaSolta(x.id)) });
    });
    try {
      await carregarIndiceRasc();
      rascParaCompletar().filter(x => x.ftipo === 'rvd2').forEach(x => {
        itens.push({ quando: x.quando, nome: String(x.sub || '').replace(/ · à parte$/, '') || '(sem nome)', sub: '📝 ' + (x.extra || 'a meio'), pill: ['Por acabar', 'amar'], acabar: true, sem: /à parte/.test(x.sub || ''),
          procura: [x.sub, x.titulo].join(' '), abrir: () => continuarPorAcabar(x.id), apagar: () => { descartarPorAcabar(x.id); fxAtualizarDepois(); } });
      });
    } catch (e) { console.warn(e); }
    return itens.sort((a, b) => (b.quando || 0) - (a.quando || 0));
  }
  function dadosDe(ref) {
    if (!ref) return null;
    if (ref.tipo === 'solta') { const x = (fichasSoltas || []).find(z => z.id === ref.soltaId); return x ? x.dados : null; }
    const r = registoDe(ref.id); return r && (r.rvd2 || []).find(z => z.uid === ref.uid) || null;
  }
  async function ver(ref) {
    await carregarFichasSoltas();
    const a = dadosDe(ref); if (!a) return;
    mostrarToast('A preparar a ficha…');
    try {
      const pags = await paginasDeGravacao(await gerarPdf(a, ref, criarGravadorPdf()));
      const editar = ref.tipo === 'solta' ? `fecharVisualizador(); rvd2AbrirSolta('${ref.soltaId}')` : `fecharVisualizador(); rvd2AbrirRegisto(${ref.id}, '${ref.uid}')`;
      const r = JSON.stringify(ref).replace(/"/g, "'");
      abrirVisualizador('🔁 Ficha RVD-2L', `<div class="ver-paginas">${pags.map(src => `<img src="${src}" alt="" />`).join('')}</div>`, BOTOES_VER(editar, `rvd2PdfDe(${r}, 'share')`, `rvd2PdfDe(${r}, 'download')`));
    } catch (e) { console.warn(e); mostrarToast('Não foi possível mostrar a ficha.'); }
  }
  async function abrirSolta(sid) { await carregarFichasSoltas(); const x = fichasSoltas.find(z => z.id === sid); if (x) abrir({ tipo: 'solta', soltaId: sid }, x.dados || {}); }

  // ---------- PDF: modelo oficial RVD-2L (páginas em imagem) com os dados nos sítios certos ----------
  // Posições medidas no modelo (pontos PDF, página 595.3 x 841.9): [x, y de cima, largura, altura].
  // Quadrados: o quadrado visível. Campos de texto: a linha de base fica em y + altura (logo acima do traço).
  const POS = {"1":{"av.comando":[41.8,120.4,116.7,4.7],"av.destacamento":[41.8,143.8,62.0,4.8],"av.posto":[41.8,167.2,51.1,4.5],"av.matricula":[41.8,190.6,160.4,4.6],"av.contacto":[41.8,214.0,116.7,4.7],"sup.matricula":[216.0,155.5,160.4,4.7],"sup.categoria":[216.0,182.9,160.4,4.6],"nuipc":[390.2,119.1,159.9,4.6],"npp":[390.2,154.2,159.9,4.5],"outrosReg":[390.2,189.3,159.9,4.9],"den.nome":[70.9,299.8,120.3,4.7],"den.idade":[141.4,315.5,32.8,4.4],"den.sexo.Masculino":[48.0,325.2,5.3,5.3],"den.sexo.Feminino":[48.0,334.8,5.3,5.3],"den.sexo.Intersexo":[48.0,344.4,5.3,5.3],"den.doc.CC":[48.0,366.0,5.3,5.3],"den.doc.BI":[48.0,375.6,5.3,5.3],"den.doc.AR":[48.0,385.2,5.3,5.3],"den.doc.Outro":[48.0,394.8,5.3,5.3],"den.docOutro":[82.1,395.1,109.4,4.4],"den.numDoc":[41.8,416.5,148.5,4.6],"data.d":[269.2,313.9,18.2,4.6],"data.m":[294.8,313.9,18.2,4.6],"data.a":[320.4,313.9,18.2,4.6],"reav.n":[285.0,335.6,26.7,4.4],"ult.d":[247.8,373.0,19.0,4.5],"ult.m":[273.8,373.0,19.0,4.5],"ult.a":[299.7,373.0,19.0,4.5],"local.posto":[220.7,404.4,5.3,5.3],"local.outro":[220.7,414.0,5.3,5.3],"local.qual":[276.8,414.1,69.3,4.6],"fontes.vitima":[374.2,248.0,5.3,5.3],"fontes.denunciada":[374.2,261.9,5.3,5.3],"fontes.testemunha":[377.0,288.3,5.3,5.3],"fontes.testemunhaEsp":[376.8,300.2,69.3,4.8],"fontes.familiar":[377.0,315.2,5.3,5.3],"fontes.familiarEsp":[376.8,327.4,80.2,4.5],"fontes.vizinho":[377.0,342.5,5.3,5.3],"fontes.vizinhoEsp":[376.8,354.6,80.2,4.6],"fontes.conhecido":[377.0,369.8,5.3,5.3],"fontes.conhecidoEsp":[376.8,381.8,65.6,4.8],"fontes.clinica":[377.0,408.7,5.3,5.3],"fontes.clinicaEsp":[376.8,421.1,54.7,4.8],"fontes.prova":[377.0,436.0,5.3,5.3],"fontes.provaEsp":[376.8,448.3,54.7,4.5],"fontes.outra":[374.2,463.4,5.3,5.3],"fontes.outraEsp":[373.9,475.5,87.5,4.6],"nvitimas":[323.6,500.3,17.6,16.8],"v1.nome":[70.9,548.6,120.3,4.4],"v1.idade":[141.4,564.3,32.8,4.6],"v1.sexo.Masculino":[48.0,573.7,5.3,5.3],"v1.sexo.Feminino":[48.0,583.3,5.3,5.3],"v1.sexo.Intersexo":[48.0,592.9,5.3,5.3],"v1.doc.CC":[48.0,614.5,5.3,5.3],"v1.doc.BI":[48.0,624.1,5.3,5.3],"v1.doc.AR":[48.0,633.7,5.3,5.3],"v1.doc.Outro":[48.0,643.7,5.3,5.3],"v1.docOutro":[82.1,643.9,109.4,4.6],"v1.numDoc":[41.8,666.3,152.3,4.3],"v1.rel.Casadao":[42.2,713.8,5.3,5.3],"v1.rel.Uniaodefacto":[123.3,708.5,4.8,5.3],"v1.rel.Separadao":[42.2,723.4,5.3,5.3],"v1.rel.Divorciadao":[123.3,718.6,4.8,5.3],"v1.rel.Companheirao":[42.2,733.0,5.3,5.3],"v1.rel.Excompanheirao":[123.3,728.2,4.8,5.3],"v1.rel.Namoradao":[42.2,742.6,5.3,5.3],"v1.rel.Exnamoradao":[123.3,747.4,4.8,5.3],"v1.rel.Progenitora":[42.2,752.2,5.3,5.3],"v1.rel.Filhao":[123.3,757.0,4.8,5.3],"v1.rel.Avoo":[42.2,762.2,5.3,5.3],"v1.rel.Netao":[123.3,767.0,4.8,5.3],"v1.rel.Outra":[42.2,777.1,5.3,5.3],"v1.relOutra":[76.3,777.5,120.3,4.3],"v2.nome":[249.3,547.6,120.3,4.5],"v2.idade":[319.8,563.3,32.8,4.6],"v2.sexo.Masculino":[225.9,572.8,5.3,5.3],"v2.sexo.Feminino":[225.9,582.3,5.3,5.3],"v2.sexo.Intersexo":[225.9,591.9,5.3,5.3],"v2.doc.CC":[225.9,613.5,5.3,5.3],"v2.doc.BI":[225.9,623.1,5.3,5.3],"v2.doc.AR":[225.9,632.7,5.3,5.3],"v2.doc.Outro":[225.9,642.3,5.3,5.3],"v2.docOutro":[260.5,642.9,109.4,4.1],"v2.numDoc":[220.2,665.3,152.3,4.3],"v2.rel.Casadao":[220.7,713.8,4.8,5.3],"v2.rel.Uniaodefacto":[301.2,708.5,5.3,5.3],"v2.rel.Separadao":[220.7,723.4,4.8,5.3],"v2.rel.Divorciadao":[301.2,718.6,5.3,5.3],"v2.rel.Companheirao":[220.7,733.0,4.8,5.3],"v2.rel.Excompanheirao":[301.2,728.2,5.3,5.3],"v2.rel.Namoradao":[220.7,742.6,4.8,5.3],"v2.rel.Exnamoradao":[301.2,747.4,5.3,5.3],"v2.rel.Progenitora":[220.7,752.2,4.8,5.3],"v2.rel.Filhao":[301.2,757.0,5.3,5.3],"v2.rel.Avoo":[220.7,762.2,4.8,5.3],"v2.rel.Netao":[301.2,767.0,5.3,5.3],"v2.rel.Outra":[220.7,777.1,4.8,5.3],"v2.relOutra":[254.7,777.5,120.3,4.3],"v3.nome":[427.8,547.6,120.3,4.5],"v3.idade":[498.2,563.3,32.8,4.6],"v3.sexo.Masculino":[404.4,572.8,5.3,5.3],"v3.sexo.Feminino":[404.4,582.3,5.3,5.3],"v3.sexo.Intersexo":[404.4,591.9,5.3,5.3],"v3.doc.CC":[404.4,613.5,5.3,5.3],"v3.doc.BI":[404.4,623.1,5.3,5.3],"v3.doc.AR":[404.4,632.7,5.3,5.3],"v3.doc.Outro":[404.4,642.3,5.3,5.3],"v3.docOutro":[438.9,642.9,109.4,4.1],"v3.numDoc":[398.6,665.3,152.3,4.3],"v3.rel.Casadao":[398.6,713.8,5.3,5.3],"v3.rel.Uniaodefacto":[479.7,708.5,5.3,5.3],"v3.rel.Separadao":[398.6,723.4,5.3,5.3],"v3.rel.Divorciadao":[479.7,718.6,5.3,5.3],"v3.rel.Companheirao":[398.6,733.0,5.3,5.3],"v3.rel.Excompanheirao":[479.7,728.2,5.3,5.3],"v3.rel.Namoradao":[398.6,742.6,5.3,5.3],"v3.rel.Exnamoradao":[479.7,747.4,5.3,5.3],"v3.rel.Progenitora":[398.6,752.2,5.3,5.3],"v3.rel.Filhao":[479.7,757.0,5.3,5.3],"v3.rel.Avoo":[398.6,762.2,5.3,5.3],"v3.rel.Netao":[479.7,767.0,5.3,5.3],"v3.rel.Outra":[398.6,777.1,5.3,5.3],"v3.relOutra":[433.1,777.5,120.3,4.3]},"2":{"hdr.C1":[494.6,16.8,5.3,5.3],"hdr.C2":[520.9,16.8,5.3,5.3],"hdr.C3":[547.8,16.8,4.8,5.3],"hdr.OUTRA":[70.5,27.8,5.3,5.3],"hdr.vitima":[79.1,16,7.6,8.5],"hdr.doc":[245.7,16,37.2,8.5],"hdr.nuipc":[319.0,16,103.5,8.5],"outras":[37.5,60,520,62],"tip.C1":[131.9,160.2,4.8,5.3],"tip.C2":[263.4,160.2,4.8,5.3],"tip.C3":[395.3,170.3,4.8,5.3],"tip.OUTRA":[517.1,145.3,4.8,5.3],"tip.outraEsp":[455.9,164.9,87.5,4.9],"tip.C1n":[122.9,174.2,14.6,4.7],"tip.C2n":[257.4,174.2,14.6,4.7],"tip.C3n":[393.9,183.3,14.6,4.7],"tip.OUTRAn":[520.8,177.8,14.6,4.9],"A1.S":[466.3,745.9,10.1,9.6],"A1.N":[491.7,745.9,9.6,9.6],"A1.NA":[517.1,745.9,9.6,9.6],"A1.SI":[542.5,745.9,9.6,9.6],"A1.esp.vd":[178.4,753.1,5.3,5.3],"A1.esp.htent":[330.5,753.1,5.8,5.3],"A1.esp.hcons":[92.6,765.1,5.3,5.3],"A1.esp.outro":[78.7,776.1,5.3,5.3],"A1.outroTxt":[90.3,775.9,361.2,7.9]},"3":{"hdr.C1":[494.6,16.8,5.3,5.3],"hdr.C2":[520.9,16.8,5.3,5.3],"hdr.C3":[547.8,16.8,4.8,5.3],"hdr.OUTRA":[70.5,27.8,5.3,5.3],"hdr.vitima":[79.1,16,7.6,8.5],"hdr.doc":[245.7,16,37.2,8.5],"hdr.nuipc":[319.0,16,103.5,8.5],"A2.S":[466.3,55.6,10.1,10.1],"A2.N":[491.7,55.6,9.6,10.1],"A2.NA":[517.1,55.6,9.6,10.1],"A2.SI":[542.5,55.6,9.6,10.1],"A3.S":[466.3,99.3,10.1,9.6],"A3.N":[491.7,99.3,9.6,9.6],"A3.NA":[517.1,99.3,9.6,9.6],"A3.SI":[542.5,99.3,9.6,9.6],"A4.S":[466.3,153.5,10.1,10.1],"A4.N":[491.7,153.5,9.6,10.1],"A4.NA":[517.1,153.5,9.6,10.1],"A4.SI":[542.5,153.5,9.6,10.1],"A5.S":[466.3,201.0,10.1,9.6],"A5.N":[491.7,201.0,9.6,9.6],"A5.NA":[517.1,201.0,9.6,9.6],"A5.SI":[542.5,201.0,9.6,9.6],"A6.S":[466.3,234.1,10.1,10.1],"A6.N":[491.7,234.1,9.6,10.1],"A6.NA":[517.1,234.1,9.6,10.1],"A6.SI":[542.5,234.1,9.6,10.1],"B1.S":[466.3,336.3,10.1,9.6],"B1.N":[491.7,336.3,9.6,9.6],"B1.NA":[517.1,336.3,9.6,9.6],"B1.SI":[542.5,336.3,9.6,9.6],"B2.S":[466.3,388.1,10.1,10.1],"B2.N":[491.7,388.1,9.6,10.1],"B2.NA":[517.1,388.1,9.6,10.1],"B2.SI":[542.5,388.1,9.6,10.1],"B3.S":[466.3,450.9,10.1,9.6],"B3.N":[491.7,450.9,9.6,9.6],"B3.NA":[517.1,450.9,9.6,9.6],"B3.SI":[542.5,450.9,9.6,9.6],"B4.S":[466.3,513.3,10.1,10.1],"B4.N":[491.7,513.3,9.6,10.1],"B4.NA":[517.1,513.3,9.6,10.1],"B4.SI":[542.5,513.3,9.6,10.1],"B5.S":[466.3,560.8,10.1,9.6],"B5.N":[491.7,560.8,9.6,9.6],"B5.NA":[517.1,560.8,9.6,9.6],"B5.SI":[542.5,560.8,9.6,9.6],"B6.S":[466.3,601.1,10.1,10.1],"B6.N":[491.7,601.1,9.6,10.1],"B6.NA":[517.1,601.1,9.6,10.1],"B6.SI":[542.5,601.1,9.6,10.1],"B7.S":[466.3,650.5,10.1,9.6],"B7.N":[491.7,650.5,9.6,9.6],"B7.NA":[517.1,650.5,9.6,9.6],"B7.SI":[542.5,650.5,9.6,9.6],"B8.S":[466.3,698.0,10.1,10.1],"B8.N":[491.7,698.0,9.6,10.1],"B8.NA":[517.1,698.0,9.6,10.1],"B8.SI":[542.5,698.0,9.6,10.1],"B9.S":[466.3,742.1,10.1,9.6],"B9.N":[491.7,742.1,9.6,9.6],"B9.NA":[517.1,742.1,9.6,9.6],"B9.SI":[542.5,742.1,9.6,9.6],"A3.esp.alcool":[122.8,107.5,5.3,5.3],"A3.esp.drogas":[169.8,107.5,5.8,5.3],"A3.esp.medicamentos":[248.0,107.5,5.3,5.3],"A3.esp.jogo":[286.9,107.5,5.3,5.3],"A3.esp.sexo":[325.7,107.5,5.3,5.3],"A3.esp.outro":[377.0,107.5,5.3,5.3],"A4.esp.fin":[241.8,154.9,5.8,5.3],"A4.esp.emp":[415.9,154.9,5.3,5.3],"A4.esp.ambos":[73.9,166.0,5.3,5.3],"A6.esp.tentou":[172.2,247.0,5.3,5.3],"A6.esp.ameacou":[287.3,247.0,5.3,5.3],"A6.esp.ambos":[345.4,247.0,5.3,5.3],"B1.esp.nao":[223.5,347.3,5.3,5.3],"B1.esp.sim":[284.0,359.3,5.8,5.3],"B2.esp.tEstrangular":[124.7,405.8,5.8,5.3],"B2.esp.tSufocar":[184.2,405.8,5.3,5.3],"B2.esp.tAfogar":[238.9,405.8,5.3,5.3],"B2.esp.aEstrangular":[377.0,405.8,5.8,5.3],"B2.esp.aSufocar":[436.5,405.8,5.3,5.3],"B2.esp.aAfogar":[72.4,416.9,5.8,5.3],"B3.esp.freq":[198.6,454.7,5.8,5.3],"B3.esp.grav":[327.2,454.7,5.3,5.3],"B3.esp.ambos":[385.2,454.7,5.3,5.3],"B4.esp.uFogo":[136.7,530.1,5.8,5.3],"B4.esp.uBranca":[218.7,530.1,5.3,5.3],"B4.esp.uContundente":[327.2,530.1,5.3,5.3],"B4.esp.aFogo":[176.0,542.1,5.3,5.3],"B4.esp.aBranca":[257.6,542.1,5.3,5.3],"B4.esp.aContundente":[366.0,542.1,5.8,5.3],"B5.esp.tentou":[150.6,578.0,5.3,5.3],"B5.esp.ameacou":[244.2,578.0,5.3,5.3],"B5.esp.ambos":[302.2,578.0,5.3,5.3],"B6.esp.forcou":[192.4,614.0,5.8,5.3],"B6.esp.tentou":[343.9,614.0,5.3,5.3],"B6.esp.ambos":[402.0,614.0,5.3,5.3],"B8.esp.vitima":[212.0,703.2,5.3,5.3],"B8.esp.denunciada":[320.4,703.2,5.8,5.3],"B8.esp.ambos":[378.5,703.2,5.8,5.3],"B9.esp.isolamento":[141.5,748.8,5.3,5.3],"B9.esp.suporte":[236.5,748.8,5.3,5.3],"B9.esp.ambos":[294.5,748.8,5.3,5.3],"A3.outroTxt":[42.6,118.0,98.5,5.7],"B7.txt":[42.6,661.4,302.3,4.8],"T.A.S":[459.4,256.7,24.9,19.1],"T.A.NA":[509.4,256.7,26.0,19.1],"T.A.SI":[535.4,256.7,25.0,19.1],"T.B.S":[459.4,774.1,24.9,19.1],"T.B.NA":[509.4,774.1,26.0,19.1],"T.B.SI":[535.4,774.1,25.0,19.1]},"4":{"hdr.C1":[494.6,16.8,5.3,5.3],"hdr.C2":[520.9,16.8,5.3,5.3],"hdr.C3":[547.8,16.8,4.8,5.3],"hdr.OUTRA":[70.5,27.8,5.3,5.3],"hdr.vitima":[79.1,16,7.6,8.5],"hdr.doc":[245.7,16,37.2,8.5],"hdr.nuipc":[319.0,16,103.5,8.5],"C1.1.S":[466.3,414.5,10.1,10.1],"C1.1.N":[491.2,414.5,10.1,10.1],"C1.1.NA":[516.6,414.5,10.1,10.1],"C1.1.SI":[542.5,414.5,9.6,10.1],"C1.2.S":[465.3,469.1,10.1,10.1],"C1.2.N":[490.2,469.1,10.1,10.1],"C1.2.NA":[516.6,469.1,10.1,10.1],"C1.2.SI":[541.6,469.1,10.1,10.1],"C1.3.S":[466.3,501.3,10.1,10.1],"C1.3.N":[491.2,501.3,10.1,10.1],"C1.3.NA":[516.6,501.3,10.1,10.1],"C1.3.SI":[542.5,501.3,9.6,10.1],"C1.4.S":[465.3,556.9,10.1,10.1],"C1.4.N":[490.2,556.9,10.1,10.1],"C1.4.NA":[515.7,556.9,9.6,10.1],"C1.4.SI":[541.6,556.9,10.1,10.1],"C1.5.S":[466.3,602.5,10.1,10.1],"C1.5.N":[491.2,602.5,10.1,10.1],"C1.5.NA":[516.6,602.5,10.1,10.1],"C1.5.SI":[542.5,602.5,9.6,10.1],"C2.1.S":[467.2,700.8,10.1,10.1],"C2.1.N":[492.6,700.8,9.6,10.1],"C2.1.NA":[517.6,700.8,9.6,10.1],"C2.1.SI":[542.5,700.8,9.6,10.1],"C2.2.S":[467.2,746.9,10.1,10.1],"C2.2.N":[492.6,746.9,9.6,10.1],"C2.2.NA":[517.6,746.9,9.6,10.1],"C2.2.SI":[542.5,746.9,9.6,10.1],"C2.3.S":[467.2,781.9,10.1,10.1],"C2.3.N":[492.6,781.9,9.6,10.1],"C2.3.NA":[517.6,781.9,9.6,10.1],"C2.3.SI":[542.5,781.9,9.6,10.1],"C1.1.esp.perseguiu":[137.7,410.6,5.8,5.3],"C1.1.esp.controlou":[207.2,410.6,5.3,5.3],"C1.1.esp.ambos":[265.3,410.6,5.3,5.3],"C1.3.esp.separou":[144.4,520.0,5.3,5.3],"C1.3.esp.intencao":[296.5,520.0,5.8,5.3],"C1.5.esp.gravidez":[146.8,620.2,5.3,5.3],"C1.5.esp.posparto":[272.0,620.2,5.3,5.3],"C1.5.esp.ambos":[330.0,620.2,5.3,5.3],"C1.1.txt":[42.6,431.3,267.4,5.2],"C1.4.txt":[42.6,564.7,275.2,5.1],"T.C1.S":[459.2,630.0,24.9,17.9],"T.C1.NA":[509.2,630.0,26.2,17.9],"T.C1.SI":[535.4,630.0,25.0,17.9]},"5":{"hdr.C1":[494.6,16.8,5.3,5.3],"hdr.C2":[520.9,16.8,5.3,5.3],"hdr.C3":[547.8,16.8,4.8,5.3],"hdr.OUTRA":[70.5,27.8,5.3,5.3],"hdr.vitima":[79.1,16,7.6,8.5],"hdr.doc":[245.7,16,37.2,8.5],"hdr.nuipc":[319.0,16,103.5,8.5],"C2.4.S":[467.2,83.5,10.1,10.1],"C2.4.N":[492.6,83.5,9.6,10.1],"C2.4.NA":[517.6,83.5,9.6,10.1],"C2.4.SI":[542.5,83.5,9.6,10.1],"C2.5.S":[467.2,122.8,10.1,9.6],"C2.5.N":[492.6,122.8,9.6,9.6],"C2.5.NA":[517.6,122.8,9.6,9.6],"C2.5.SI":[542.5,122.8,9.6,9.6],"C3.1.S":[467.2,223.5,10.1,9.6],"C3.1.N":[492.6,223.5,9.6,9.6],"C3.1.NA":[517.6,223.5,9.6,9.6],"C3.1.SI":[542.5,223.5,9.6,9.6],"C3.2.S":[467.2,249.4,10.1,10.1],"C3.2.N":[492.6,249.4,9.6,10.1],"C3.2.NA":[517.6,249.4,9.6,10.1],"C3.2.SI":[542.5,249.4,9.6,10.1],"C3.3.S":[467.2,281.1,10.1,9.6],"C3.3.N":[492.6,281.1,9.6,9.6],"C3.3.NA":[517.6,281.1,9.6,9.6],"C3.3.SI":[542.5,281.1,9.6,9.6],"C3.4.S":[467.2,313.7,10.1,10.1],"C3.4.N":[492.6,313.7,9.6,10.1],"C3.4.NA":[517.6,313.7,9.6,10.1],"C3.4.SI":[542.5,313.7,9.6,10.1],"C3.5.S":[467.2,361.7,10.1,9.6],"C3.5.N":[492.6,361.7,9.6,9.6],"C3.5.NA":[517.6,361.7,9.6,9.6],"C3.5.SI":[542.5,361.7,9.6,9.6],"C2.5.txt":[187.8,128.5,251.9,5.3],"C3.5.txt":[42.6,372.4,275.2,5.1],"D.v1":[42.2,461.0,6.2,6.2],"D.v2":[42.2,485.9,6.2,6.2],"D.v3":[42.2,500.8,6.2,6.2],"D.v4":[42.2,515.7,6.2,6.2],"D.v5":[42.2,529.6,6.2,6.2],"D.v6":[42.2,542.5,6.2,6.2],"D.v7":[42.2,565.6,6.2,6.2],"D.v8":[42.2,578.5,6.2,6.2],"D.v9":[42.2,591.5,6.2,6.2],"D.d1":[303.2,461.0,6.2,6.2],"D.d2":[303.2,473.9,6.2,6.2],"D.d3":[303.2,486.9,6.2,6.2],"D.d4":[303.2,541.6,6.2,6.2],"D.d5":[303.2,565.1,6.2,6.2],"D.d6":[303.2,610.7,6.2,6.2],"D.d7":[303.2,636.1,6.2,6.2],"D.d5f":[385.7,588.1,6.2,5.8],"D.d5a":[435.1,588.1,5.8,5.8],"D.d5o":[485.9,588.1,5.8,5.8],"D.v9txt":[41.5,625.5,193.8,4.8],"D.d3txt":[302.6,529.8,108.5,5.0],"D.d5txt":[302.6,598.8,65.9,5.1],"D.d7txt":[302.6,669.8,193.8,4.6],"D.texto":[37,716,522,80],"T.C2.S":[460.3,152.6,25.1,18.0],"T.C2.NA":[510.4,152.6,25.0,18.0],"T.C2.SI":[535.4,152.6,25.0,18.0],"T.C3.S":[460.3,396.5,25.1,17.9],"T.C3.NA":[510.4,396.5,25.0,17.9],"T.C3.SI":[535.4,396.5,25.0,17.9]},"6":{"hdr.C1":[494.6,16.8,5.3,5.3],"hdr.C2":[520.9,16.8,5.3,5.3],"hdr.C3":[547.8,16.8,4.8,5.3],"hdr.OUTRA":[70.5,27.8,5.3,5.3],"hdr.vitima":[79.1,16,7.6,8.5],"hdr.doc":[245.7,16,37.2,8.5],"hdr.nuipc":[319.0,16,103.5,8.5],"E.C1":[36.9,83.9,9.1,13.4],"E.C2":[36.9,202.9,9.1,13.0],"E.C3":[36.9,321.4,9.1,13.4],"E.AB":[36.9,461.9,9.1,13.4],"E.C1.A":[89.0,119.6,19.5,19.5],"E.C1.B":[244.8,120.4,19.5,19.5],"E.C1.C":[400.8,121.4,19.5,19.5],"E.C1.T":[520.1,115.2,19.5,19.5],"E.C1.Ana":[58.0,167.8,19.5,19.5],"E.C1.Asi":[121.0,168.7,19.5,19.5],"E.C1.Bna":[213.3,167.9,19.5,19.5],"E.C1.Bsi":[275.6,167.9,19.5,19.5],"E.C1.Cna":[366.8,168.6,19.5,19.5],"E.C1.Csi":[429.6,168.7,19.5,19.5],"E.C1.Tn":[517.5,167.8,19.5,19.5],"E.C2.A":[89.0,238.4,19.5,19.5],"E.C2.B":[244.9,239.2,19.5,19.5],"E.C2.C":[400.9,240.2,19.5,19.5],"E.C2.T":[519.3,239.9,19.5,19.5],"E.C2.Ana":[58.0,286.6,19.5,19.5],"E.C2.Asi":[121.0,287.5,19.5,19.5],"E.C2.Bna":[213.4,286.7,19.5,19.5],"E.C2.Bsi":[275.7,286.7,19.5,19.5],"E.C2.Cna":[366.9,287.4,19.5,19.5],"E.C2.Csi":[429.6,287.5,19.5,19.5],"E.C2.Tn":[517.5,286.8,19.5,19.5],"E.C3.A":[89.0,357.2,19.5,19.5],"E.C3.B":[245.3,358.0,19.5,19.5],"E.C3.C":[401.3,359.0,19.5,19.5],"E.C3.T":[520.1,357.1,19.5,19.5],"E.C3.Ana":[58.0,405.4,19.5,19.5],"E.C3.Asi":[121.0,406.3,19.5,19.5],"E.C3.Bna":[213.8,405.5,19.5,19.5],"E.C3.Bsi":[276.1,405.5,19.5,19.5],"E.C3.Cna":[367.4,406.2,19.5,19.5],"E.C3.Csi":[430.1,406.3,19.5,19.5],"E.C3.Tn":[519.6,403.6,19.5,19.5],"E.AB.A":[109.0,497.8,19.5,19.5],"E.AB.B":[313.9,498.5,19.5,19.5],"E.AB.T":[511.2,499.0,19.5,19.5],"E.AB.Ana":[65.9,539.2,19.5,19.5],"E.AB.Asi":[151.1,539.3,19.5,19.5],"E.AB.Bna":[276.1,538.9,19.5,19.5],"E.AB.Bsi":[358.1,539.3,19.5,19.5],"E.AB.Tn":[511.0,537.9,19.5,19.5]},"7":{"hdr.C1":[494.6,16.8,5.3,5.3],"hdr.C2":[520.9,16.8,5.3,5.3],"hdr.C3":[547.8,16.8,4.8,5.3],"hdr.OUTRA":[70.5,27.8,5.3,5.3],"hdr.vitima":[79.1,16,7.6,8.5],"hdr.doc":[245.7,16,37.2,8.5],"hdr.nuipc":[319.0,16,103.5,8.5],"N.cot.Baixo":[67.6,264.3,9.1,9.1],"N.aval.Baixo":[68.1,326.7,9.1,9.1],"N.cot.Médio":[196.7,264.3,9.1,9.1],"N.aval.Médio":[196.2,326.7,9.1,9.1],"N.cot.Elevado":[315.6,264.3,9.1,9.1],"N.aval.Elevado":[315.2,326.7,9.1,9.1],"N.cot.Extremo":[444.2,264.3,9.1,9.1],"N.aval.Extremo":[443.7,326.7,9.1,9.1],"N.dias":[282.0,392.8,21.4,5.3],"N.just":[37,445,522,50],"F.1.adot":[57.1,598.7,7.2,6.7],"F.1.aadotar":[110.3,598.7,7.2,6.7],"F.2.adot":[57.1,621.2,7.2,6.7],"F.2.aadotar":[110.3,621.2,7.2,6.7],"F.3.adot":[57.1,640.9,7.2,6.7],"F.3.aadotar":[110.3,640.9,7.2,6.7],"F.4.adot":[57.1,658.1,7.2,6.7],"F.4.aadotar":[110.3,658.1,7.2,6.7],"F.5.adot":[57.1,677.8,7.2,6.7],"F.5.aadotar":[110.3,677.8,7.2,6.7],"F.6.adot":[57.1,697.5,7.2,6.7],"F.6.aadotar":[110.3,697.5,7.2,6.7],"F.7.adot":[57.1,714.7,7.2,6.7],"F.7.aadotar":[110.3,714.7,7.2,6.7],"F.8.adot":[57.1,739.2,7.2,6.7],"F.8.aadotar":[110.3,739.2,7.2,6.7],"F.9.adot":[57.1,764.2,7.2,6.7],"F.9.aadotar":[110.3,764.2,7.2,6.7]},"8":{"hdr.C1":[494.6,16.8,5.3,5.3],"hdr.C2":[520.9,16.8,5.3,5.3],"hdr.C3":[547.8,16.8,4.8,5.3],"hdr.OUTRA":[70.5,27.8,5.3,5.3],"hdr.vitima":[79.1,16,7.6,8.5],"hdr.doc":[245.7,16,37.2,8.5],"hdr.nuipc":[319.0,16,103.5,8.5],"F.10.adot":[57.1,55.2,7.2,6.7],"F.10.aadotar":[110.3,55.2,7.2,6.7],"F.11.adot":[57.1,97.4,7.2,6.7],"F.11.aadotar":[110.3,97.4,7.2,6.7],"F.12.adot":[57.1,114.6,7.2,6.7],"F.12.aadotar":[110.3,114.6,7.2,6.7],"F.13.adot":[57.1,131.4,7.2,6.7],"F.13.aadotar":[110.3,131.4,7.2,6.7],"F.14.adot":[57.1,148.7,7.2,6.7],"F.14.aadotar":[110.3,148.7,7.2,6.7],"F.15.adot":[57.1,165.5,7.2,6.7],"F.15.aadotar":[110.3,165.5,7.2,6.7],"F.16.adot":[57.1,185.2,7.2,6.7],"F.16.aadotar":[110.3,185.2,7.2,6.7],"F.17.adot":[57.1,204.8,7.2,6.7],"F.17.aadotar":[110.3,204.8,7.2,6.7],"F.18.adot":[57.1,222.1,7.2,6.7],"F.18.aadotar":[110.3,222.1,7.2,6.7],"F.19.adot":[57.1,241.8,7.2,6.7],"F.19.aadotar":[110.3,241.8,7.2,6.7],"F.20.adot":[57.1,261.4,7.2,6.7],"F.20.aadotar":[110.3,261.4,7.2,6.7],"F.21.adot":[57.1,278.7,7.2,6.7],"F.21.aadotar":[110.3,278.7,7.2,6.7],"F.22.adot":[57.1,295.5,7.2,6.7],"F.22.aadotar":[110.3,295.5,7.2,6.7],"F.23.adot":[57.1,329.5,7.2,6.7],"F.23.aadotar":[110.3,329.5,7.2,6.7],"F.24.adot":[57.1,346.3,7.2,6.7],"F.24.aadotar":[110.3,346.3,7.2,6.7],"F.25.adot":[57.1,366.5,7.2,6.7],"F.25.aadotar":[110.3,366.5,7.2,6.7],"F.26.adot":[57.1,399.1,7.2,6.7],"F.26.aadotar":[110.3,399.1,7.2,6.7],"F.27.adot":[57.1,432.2,7.2,6.7],"F.27.aadotar":[110.3,432.2,7.2,6.7],"F.28.adot":[57.1,451.9,7.2,6.7],"F.28.aadotar":[110.3,451.9,7.2,6.7],"F.outras":[37,491,522,52]}};

  const IMGS = {};
  async function imagem(n) {
    if (IMGS[n]) return IMGS[n];
    const resp = await fetch(`modelos/rvd2-${n}.png`);
    if (!resp.ok) throw new Error('Modelo RVD-2L indisponível.');
    const blob = await resp.blob();
    IMGS[n] = await new Promise((ok, erro) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = erro; fr.readAsDataURL(blob); });
    return IMGS[n];
  }
  function vitimasDe(b, ref) {
    try { if (ref && ref.tipo === 'registo') return vitimasDaFichaRvd(b, { tipo: 'registo', id: ref.id }); } catch (_) {}
    return [{ id: 'esta', a: b, esta: true }];
  }
  async function gerarPdf(b, ref, Classe) {
    const jsPDF = Classe || window.jspdf.jsPDF;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4', compress: true });
    const W = 595.28, H = 841.89, SX = W / 595.3, SY = H / 841.9, NP = 8;
    for (let n = 1; n <= NP; n++) { const im = await imagem(n); if (n > 1) doc.addPage(); doc.addImage(im, 'PNG', 0, 0, W, H, 'rvd2_' + n, 'FAST'); }
    doc.setTextColor(0); doc.setDrawColor(0);
    const pos = (pg, k) => (POS[pg] || {})[k];
    const X = (pg, k) => {
      const q = pos(pg, k); if (!q) return;
      doc.setPage(pg); doc.setLineWidth(q[2] > 9 ? 1 : 0.8);
      const s = Math.min(q[2], q[3]), cx = (q[0] + q[2] / 2) * SX, cy = (q[1] + q[3] / 2) * SY, m = s * 0.34;
      doc.line(cx - m, cy - m, cx + m, cy + m); doc.line(cx - m, cy + m, cx + m, cy - m);
    };
    const txt = (pg, k, t, opt) => {
      t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); if (!t) return;
      const q = pos(pg, k); if (!q) return;
      opt = opt || {};
      doc.setPage(pg); doc.setFont('helvetica', 'normal');
      let tam = opt.tam || 8.5; const larg = Math.max(q[2], opt.larg || 0) * SX - 2;
      doc.setFontSize(tam);
      const minimo = opt.meio ? 5 : 6.5;
      while (tam > minimo && doc.getTextWidth(t) > larg) { tam -= 0.25; doc.setFontSize(tam); }
      if (opt.meio) { doc.text(doc.getTextWidth(t) > larg ? doc.splitTextToSize(t, larg)[0] : t, (q[0] + q[2] / 2) * SX, (q[1] + q[3] / 2) * SY + tam * 0.35, { align: 'center' }); return; }
      if (doc.getTextWidth(t) > larg) {
        let t2 = 6.5, ls;
        for (;;) { doc.setFontSize(t2); ls = doc.splitTextToSize(t, larg); if (ls.length <= 2 || t2 <= 4.5) break; t2 -= 0.25; }
        if (ls.length > 2) ls = [ls[0], doc.splitTextToSize(ls.slice(1).join(' '), larg)[0]];
        ls.forEach((l, i) => doc.text(l, q[0] * SX + 1, (q[1] + q[3]) * SY - (ls.length - 1 - i) * t2 * 1.05));
        return;
      }
      doc.text(t, q[0] * SX + 1, (q[1] + q[3]) * SY);
    };
    const bloco = (pg, k, t, opt) => {
      t = String(t || '').trim(); if (!t) return '';
      const q = pos(pg, k); if (!q) return '';
      opt = opt || {};
      doc.setPage(pg); doc.setFont('helvetica', 'normal');
      const larg = q[2] * SX - 10, alt = q[3] * SY - (opt.topo || 4) - 3;
      let tam = opt.tam || 9, ls;
      for (;;) { doc.setFontSize(tam); ls = doc.splitTextToSize(t, larg); if (ls.length * tam * 1.2 <= alt || tam <= 6.5) break; tam -= 0.5; }
      const cabe = Math.max(1, Math.floor(alt / (tam * 1.2)));
      let resto = '';
      if (ls.length > cabe) { resto = ls.slice(cabe - 1).join(' '); ls = ls.slice(0, cabe - 1).concat('(continua no anexo, no fim do documento)'); }
      ls.forEach((l, i) => doc.text(l, q[0] * SX + 5, q[1] * SY + (opt.topo || 4) + tam + i * tam * 1.2));
      return resto;
    };
    const anexos = [], c = calcularRvd(b), vitimas = vitimasDe(b, ref);
    const idx = Math.max(0, vitimas.findIndex(v => v.esta));
    // ---- Página 1 ----
    ['comando', 'destacamento', 'posto', 'matricula', 'contacto'].forEach(k => txt(1, 'av.' + k, (b.av || {})[k], { larg: 160 }));
    txt(1, 'sup.matricula', (b.sup || {}).matricula); txt(1, 'sup.categoria', (b.sup || {}).categoria);
    txt(1, 'nuipc', b.nuipc); txt(1, 'npp', b.npp); txt(1, 'outrosReg', b.outrosReg);
    const pessoa1 = (pref, o) => {
      o = o || {};
      txt(1, pref + '.nome', o.nome, { larg: 128 }); txt(1, pref + '.idade', o.idade);
      if (o.sexo) X(1, `${pref}.sexo.${o.sexo}`);
      if (o.doc) X(1, `${pref}.doc.${o.doc}`);
      if (o.doc === 'Outro') txt(1, pref + '.docOutro', o.docOutro);
      txt(1, pref + '.numDoc', o.numDoc, { larg: 150 });
    };
    pessoa1('den', b.den);
    const data3 = (pref, iso) => { if (!iso) return; const [yy, mm, dd] = iso.split('-'); txt(1, pref + '.d', dd, { meio: true }); txt(1, pref + '.m', mm, { meio: true }); txt(1, pref + '.a', yy, { meio: true }); };
    data3('data', b.data); data3('ult', b.dataUlt);
    txt(1, 'reav.n', nRe(b), { meio: true });
    X(1, { posto: 'local.posto', outro: 'local.outro' }[b.local]); if (b.local === 'outro') txt(1, 'local.qual', b.localQual, { larg: 76 });
    const fo = b.fontes || {};
    ['vitima', 'denunciada', 'testemunha', 'familiar', 'vizinho', 'conhecido', 'clinica', 'prova', 'outra'].forEach(k => { if (fo[k]) { X(1, 'fontes.' + k); txt(1, 'fontes.' + k + 'Esp', fo[k + 'Esp'], { larg: 170 }); } });
    txt(1, 'nvitimas', vitimas.length, { meio: true, tam: 11 });
    vitimas.slice(0, 3).forEach((v, i) => { const o = (v.a || {}).vit || {}, pref = 'v' + (i + 1); pessoa1(pref, o); if (o.rel) X(1, `${pref}.rel.${o.rel}`); if (o.rel === 'Outra') txt(1, pref + '.relOutra', o.relOutra); });
    if (vitimas.length > 3) {
      const desc = vitimas.slice(3).map((v, i) => { const o = (v.a || {}).vit || {}; return `Vítima nº${i + 4}: ${o.nome || ''}; sexo: ${o.sexo || ''}; idade: ${o.idade || ''}; documento: ${({ CC: 'Cartão de Cidadão', BI: 'Bilhete de Identidade', AR: 'Autorização de Residência' })[o.doc] || o.docOutro || ''} ${o.numDoc || ''}; relação: ${(RVD_RELACOES.find(r => r[0] === o.rel) || [, ''])[1]}${o.rel === 'Outra' ? ' (' + (o.relOutra || '') + ')' : ''}`; }).join('\n');
      const resto = bloco(2, 'outras', desc, { tam: 8, topo: 2 }); if (resto) anexos.push(['Outra(s) vítima(s) (continuação)', resto]);
    }
    // ---- Cabeçalho das páginas 2 a 8 ----
    for (let pg = 2; pg <= NP; pg++) {
      txt(pg, 'hdr.vitima', idx + 1, { tam: 8 }); txt(pg, 'hdr.doc', (b.vit || {}).numDoc, { tam: 7.5 }); txt(pg, 'hdr.nuipc', b.nuipc || b.npp, { tam: 7.5 });
      X(pg, b.tip === 'OUTRA' ? 'hdr.OUTRA' : 'hdr.' + b.tip);
    }
    // ---- Página 2: tipologias identificadas ----
    const nTip = { C1: 0, C2: 0, C3: 0, OUTRA: 0 };
    vitimas.forEach(v => { const t = (v.a || {}).tip; if (nTip[t] !== undefined) nTip[t]++; });
    Object.keys(nTip).forEach(k => { if (nTip[k]) { X(2, 'tip.' + k); txt(2, 'tip.' + k + 'n', nTip[k], { meio: true }); } });
    txt(2, 'tip.outraEsp', [...new Set(vitimas.filter(v => (v.a || {}).tip === 'OUTRA').map(v => v.a.tipOutraEsp).filter(Boolean))].join('; '));
    // ---- Fatores A, B, C e linhas TOTAL ----
    const PAG = {}; Object.keys(POS).forEach(pg => Object.keys(POS[pg]).forEach(k => { if (!PAG[k]) PAG[k] = +pg; }));
    fatoresRvd(b).forEach(fa => {
      const v = b.r[fa.id]; if (!v) return;
      X(PAG[fa.id + '.' + v], fa.id + '.' + v);
      if (v !== 'S') return;
      if (fa.esp) {
        const e = b.esp[fa.id];
        (Array.isArray(e) ? e : e ? [e] : []).forEach(k => { const kk = fa.id + '.esp.' + k; if (PAG[kk]) X(PAG[kk], kk); });
        if (fa.esp.outro && Array.isArray(e) && e.includes('outro')) { const kk = fa.id + '.outroTxt'; txt(PAG[kk], kk, b.txt[fa.esp.outro]); }
      }
      if (fa.txt) { const kk = fa.id + '.txt'; txt(PAG[kk], kk, b.txt[fa.txt.k]); }
    });
    const secT = { A: 'A', B: 'B', C: b.tip };
    if (c.completo) Object.keys(c.partes).forEach(s => {
      const p = c.partes[s], t = secT[s]; if (!t || !PAG[`T.${t}.S`]) return;
      txt(PAG[`T.${t}.S`], `T.${t}.S`, p.pontos, { meio: true, tam: 9 }); txt(PAG[`T.${t}.NA`], `T.${t}.NA`, p.na, { meio: true, tam: 9 }); txt(PAG[`T.${t}.SI`], `T.${t}.SI`, p.si, { meio: true, tam: 9 });
    });
    // ---- Página 5: Secção D ----
    const d = b.d || {};
    RVD_D.v.concat(RVD_D.d).forEach(([k, , kt]) => { if (d[k] !== 'S') return; X(5, 'D.' + k); if (kt) txt(5, 'D.' + kt, d[kt], { larg: 240 }); });
    if (d.d5 === 'S') { ['d5f', 'd5a', 'd5o'].forEach(k => { if (d[k]) X(5, 'D.' + k); }); if (d.d5o) txt(5, 'D.d5txt', d.d5txt, { larg: 240 }); }
    { const resto = bloco(5, 'D.texto', d.texto, { tam: 8.5, topo: 2 }); if (resto) anexos.push(['Secção D — Informação adicional (continuação)', resto]); }
    // ---- Página 6: Secção E ----
    if (c.completo) {
      const comb = c.comb === 'OUTRA' ? 'AB' : c.comb;
      X(6, 'E.' + comb);
      const num = (k, v) => txt(6, `E.${comb}.${k}`, v, { meio: true, tam: 12 });
      num('A', c.partes.A.pontos); num('B', c.partes.B.pontos); if (c.partes.C) num('C', c.partes.C.pontos); num('T', c.pontos);
      num('Ana', c.partes.A.na); num('Asi', c.partes.A.si); num('Bna', c.partes.B.na); num('Bsi', c.partes.B.si);
      if (c.partes.C) { num('Cna', c.partes.C.na); num('Csi', c.partes.C.si); }
      num('Tn', c.nasi);
      X(7, 'N.cot.' + c.nivel);
    }
    // ---- Página 7: nível atribuído, prazo e justificação ----
    if (b.nivelAval) X(7, 'N.aval.' + b.nivelAval);
    txt(7, 'N.dias', b.dias, { meio: true });
    { const resto = bloco(7, 'N.just', b.just, { tam: 9, topo: 3 }); if (resto) anexos.push(['Justificação do nível de risco (continuação)', resto]); }
    // ---- Páginas 7 e 8: medidas adotadas / a adotar ----
    (b.fA || []).forEach(n => X(PAG[`F.${n}.adot`], `F.${n}.adot`));
    (b.f || []).forEach(n => X(PAG[`F.${n}.aadotar`], `F.${n}.aadotar`));
    { const resto = bloco(8, 'F.outras', b.fOutras, { tam: 9, topo: 3 }); if (resto) anexos.push(['Outras medidas/orientações específicas (continuação)', resto]); }
    // ---- Anexo: textos que não couberam ----
    if (anexos.length) {
      doc.addPage(); doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
      let y = 50; doc.text('RVD-2L — Anexo (textos que não couberam nos campos)', 36, y); y += 22;
      anexos.forEach(([tit, t]) => {
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
        if (y > 780) { doc.addPage(); y = 50; }
        doc.text(tit, 36, y); y += 14;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
        doc.splitTextToSize(t, 523).forEach(l => { if (y > 800) { doc.addPage(); y = 50; } doc.text(l, 36, y); y += 12.5; });
        y += 10;
      });
    }
    return doc.output('blob');
  }
  async function pdfDe(ref, modo) {
    if (!window.jspdf || !window.jspdf.jsPDF) { mostrarToast('Biblioteca de PDF indisponível.'); return; }
    await carregarFichasSoltas();
    const a = dadosDe(ref); if (!a) return;
    try {
      const blob = await gerarPdf(a, ref);
      await entregarFicheiroGerado(blob, nomeFicheiroSeguro(`RVD-2L nº ${nRe(a)} - ${(a.vit || {}).nome || 'vitima'}`) + '.pdf', 'application/pdf', 'RVD-2L — Reavaliação de risco', modo);
    } catch (e) { console.warn(e); mostrarToast('Não foi possível gerar o PDF.'); }
  }
  async function pdfModal(modo) {
    if (!B) return;
    if (!window.jspdf || !window.jspdf.jsPDF) { mostrarToast('Biblioteca de PDF indisponível.'); return; }
    const faltas = faltasRvd2(B);
    const gerar = async () => {
      try {
        const ref = alvo && alvo.tipo === 'registo' ? { tipo: 'registo', id: alvo.id, uid: B.uid } : { tipo: 'solta' };
        const blob = await gerarPdf(B, ref);
        await entregarFicheiroGerado(blob, nomeFicheiroSeguro(`RVD-2L nº ${nRe(B)} - ${B.vit.nome || 'vitima'}`) + '.pdf', 'application/pdf', 'RVD-2L — Reavaliação de risco', modo);
      } catch (e) { console.warn(e); mostrarToast('Não foi possível gerar o PDF.'); }
    };
    if (faltas.length) {
      mostrarAvisoCentral('⚠️', 'A ficha ainda não está completa', [`Faltam ${faltas.length} resposta(s): ${faltas.slice(0, 3).map(f => f.txt).join(' · ')}${faltas.length > 3 ? ' …' : ''}`, 'O PDF sai com esses campos em branco.'],
        { tipo: 'erro', botoes: [{ txt: '✏️ Completar primeiro', cls: 'btn-primary', fn: () => irFalta() }, { txt: 'Gerar assim', cls: 'btn-neutral', fn: gerar }] });
      return;
    }
    gerar();
  }

  // ---------- Ajuda da página 📋 Fichas → RVD-2L ----------
  try {
    FICHAS_AJUDA.rvd2 = { passos: [
      'Uma vez só: preencha os <b>Dados profissionais</b> e o superior hierárquico (☰ Mais → Definições), como na RVD-1L.',
      'Se a RVD-1L foi feita neste telemóvel (ou a recebeu de outro utilizador), toque em <b>➕ Nova ficha RVD-2L</b> e escolha a vítima: os dados passam sozinhos e o nº da reavaliação e a data da última avaliação ficam escritos.',
      'O prazo conta-se sempre da <b>data escrita na ficha anterior</b> (não do dia em que a recebeu). O aviso aparece no <b>Início</b> nos últimos 7 dias do prazo.',
      'Na 1.ª reavaliação pergunte todas as questões. A partir da 2.ª, nos fatores marcados, o que foi <b>S</b> mantém-se <b>S</b> (🔒).',
      'Na Secção F marque as <b>medidas adotadas</b> e as <b>medidas a adotar</b>. As «a adotar» da avaliação anterior aparecem como sugestão nas adotadas.',
      'Grave e gere o <b>PDF</b> no modelo oficial. Também pode fazer a reavaliação no <b>Histórico</b>, no cartão da vítima.'
    ], fim: '<p>✍️ <b>Se a RVD-1L não estiver neste telemóvel</b> (ex.: foi feita no sistema oficial), toque em <b>➕ Nova ficha RVD-2L</b> → <b>Nova, em branco</b> e escreva o nº da reavaliação e a data da última avaliação.</p>' };
  } catch (_) {}

  // ---------- funções chamadas pelo index.html e pelos botões ----------
  Object.assign(window, {
    rvd2Nova: nova, rvd2EmBranco: emBranco, rvd2NovaDoRegisto: novaDoRegisto, rvd2NovaDeSolta: novaDeSolta, rvd2DoRegisto: doRegisto, rvd2AbrirRegisto: abrirRegisto, rvd2AbrirSolta: abrirSolta, rvd2FichaAberta: fichaAberta, rvd2AbrirRascunho: abrirRascunho,
    rvd2Escolher: escolher, rvd2Escrever: escrever, rvd2AltEsp: altEsp, rvd2AltD: altD, rvd2AltF: altF, rvd2MarcarSug: marcarSug, rvd2Fonte: fonte, rvd2JuntarTxt: juntarTxt, rvd2UsarDias: usarDias, rvd2Puxar: puxar,
    rvd2Passo: passoD, rvd2IrPasso: irPasso, rvd2IrFalta: irFalta, rvd2Gravar: gravar, rvd2Fechar: () => fechar(false), rvd2Apagar: apagar, rvd2Associar: associar, rvd2AssociarA: associarA, rvd2Desassociar: desassociar,
    rvd2Mais: mais, rvd2FecharMais: fecharMais, rvd2Pdf: pdfModal, rvd2PdfDe: pdfDe, rvd2Enviar: enviar,
    rvd2AvisosInicio: avisosInicio, rvd2AvisoAbrir: avisoAbrir, rvd2LinhasRecebido: linhasRecebido, botaoRvd2Historico: botaoHistorico, rvd2ItensFichas: itensFichas,
    // para os testes
    RVD2: { foraPrazo, MARCADOS, DIAS2, novaFicha, faltasRvd2, prazoDe, cadeiaRegisto, pendentes, aplicarMantidos, diasMax2, somarDias, gerarPdf, POS, mantido, sugAdotadas }
  });

})();
