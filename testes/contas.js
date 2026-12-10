// Dados pessoais e personalização de cada conta (v309): duas contas inventadas no mesmo telemóvel.
// A conta «ana» personaliza (cabeçalho, cores, escala, modo noturno); ao entrar a «bruno» tudo tem de estar vazio / por defeito;
// a «bruno» escreve o seu cabeçalho; ao voltar a «ana» tem de encontrar tudo como deixou. Tem de acabar em «CONTAS: sem erros».
const { chromium, devices } = require('playwright');
const sessao = require('./sessao.js'), path = require('path');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['Pixel 5'], serviceWorkers: 'block' }); const p = await ctx.newPage();
  const erros = [], falhas = []; p.on('pageerror', e => erros.push(e.message));
  await sessao(p);
  await p.addInitScript(() => { if (!localStorage.getItem('teste_quem')) localStorage.setItem('teste_quem', 'ana'); });
  // Escolhe a conta de cada carregamento (a sessão simulada é sempre a «teste»)
  await p.addInitScript(() => { try { const q = localStorage.getItem('teste_quem'); if (q) localStorage.setItem('sip_acesso_v1', JSON.stringify({ uid: 'u_' + q, utilizador: q, nome: q.toUpperCase(), admin: false, verificadoEm: Date.now(), diasOffline: 7 })); localStorage.setItem('sip_aspeto_regra', 'escolha_novo'); } catch (_) {} });
  const entrar = async quem => { await p.evaluate(q => { localStorage.setItem('teste_quem', q); location.reload(); }, quem); await p.waitForTimeout(3000); await p.waitForLoadState('load'); };
  const estado = () => p.evaluate(() => ({ dono: localStorage.getItem('sip_perfil_dono'), cab: JSON.stringify((cfg.cabecalho) || {}), nome: (cfg.dadosProf || {}).nome || '', cor: localStorage.getItem('sip_cor_topo'),
    escala: localStorage.getItem('sip_escala_v1'), noturno: localStorage.getItem('sip_modo_noturno'), caixa: document.getElementById('hdrBoxInstituicao').textContent, termos: localStorage.getItem('sip_termos_aceites') }));
  const ver = (cond, txt) => { if (!cond) falhas.push(txt); console.log((cond ? 'OK    ' : 'FALHA ') + txt); };

  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { cfg.cabecalho = { instituicao: 'PSP ANA', divEsquadra: 'Esquadra Exemplo', agenteMat: 'Ana Inventada' }; cfg.dadosProf = { ...(cfg.dadosProf || {}), nome: 'Ana Inventada', matricula: '111111' }; salvarCfg();
    localStorage.setItem('sip_cor_topo', JSON.stringify({ id: 'vermelho', v: 80 })); localStorage.setItem('sip_escala_v1', JSON.stringify({ tipo: '8h', meu: 1, grupos: [], trocas: {} })); localStorage.setItem('sip_modo_noturno', '1'); });
  let e = await estado(); ver(e.dono === 'ana', 'a 1.ª conta fica dona do que está no telemóvel');

  await entrar('bruno'); e = await estado();
  ver(e.dono === 'bruno', 'entrou a bruno');
  ver(!/ANA|Ana/.test(e.cab) && !e.nome, 'bruno: cabeçalho e Dados profissionais vazios');
  ver(!e.caixa, 'bruno: a caixa do cabeçalho não mostra nada');
  ver(e.cor === null && e.escala === null && e.noturno === null, 'bruno: cores, escala e modo noturno por defeito');
  ver(e.termos === null, 'bruno: tem de aceitar os termos');
  await p.evaluate(() => { cfg.cabecalho = { instituicao: 'PSP BRUNO', divEsquadra: '', agenteMat: 'Bruno Fictício' }; salvarCfg(); });
  await p.screenshot({ path: path.join(sessao.SAIDA, 'v309_conta_bruno.png') });

  await entrar('ana'); e = await estado();
  ver(e.dono === 'ana', 'voltou a ana');
  ver(/PSP ANA/.test(e.cab) && e.nome === 'Ana Inventada', 'ana: cabeçalho e Dados profissionais como deixou');
  ver(e.caixa === 'PSP ANA', 'ana: a caixa do cabeçalho mostra o dela');
  ver(/vermelho/.test(e.cor || '') && !!e.escala && e.noturno === '1', 'ana: cores, escala e modo noturno como deixou');
  await p.screenshot({ path: path.join(sessao.SAIDA, 'v309_conta_ana.png') });

  await entrar('bruno'); e = await estado();
  ver(/PSP BRUNO/.test(e.cab) && !/ANA/.test(e.cab), 'bruno outra vez: encontra o dele, sem nada da ana');

  await entrar('bruno'); e = await estado();
  ver(/PSP BRUNO/.test(e.cab), 'a mesma conta ao recarregar não perde nada');
  console.log('erros da página:', erros);
  console.log(falhas.length || erros.length ? 'CONTAS: COM ERROS' : 'CONTAS: sem erros');
  process.exitCode = falhas.length || erros.length ? 1 : 0;
  await b.close();
})();
