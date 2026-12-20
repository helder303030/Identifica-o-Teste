/* SIP — 📚 Legislação → 👮 Carreira e disciplina: lista dos documentos de cada instituição.
   Secção à parte das outras leis: cada utilizador só vê (e o telemóvel só descarrega) os documentos da
   instituição que escolheu nos Dados profissionais. Exceção aprovada pelo dono (CLAUDE.md): aqui podem
   aparecer os nomes da instituição do próprio utilizador. Os documentos são públicos.
   Cada documento tem o seu ficheiro (leis/carreira/<id>.js), gerado por leis/gerar_lei.js a partir da
   versão consolidada (PGD Lisboa); para atualizar: node leis/gerar_lei.js carreira (ou o id).
   - inst: valores da caixa «Instituição» dos Dados profissionais a que o documento se aplica
   - tipo: como aparece na lista (Lei orgânica, Estatuto, Disciplina, Regime geral…)
   - pgd: número do diploma no site da PGD Lisboa (gerado por leis/gerar_lei.js)
   - drweb: não está na PGD: texto da página oficial do Diário da República (versão consolidada, ou o original se nunca foi alterado), gerado por leis/gerar_dr_web.js
   - dr: sem versão consolidada na PGD: o texto vem do PDF oficial do Diário da República (gerado por leis/gerar_dr.js)
   FALTA: documentos que ainda não entraram (sem versão consolidada que a app consiga ler); aparecem
   na lista como «em preparação», sem texto. */
(function (raiz) {
  const PSP = 'Polícia', GNR = 'GNR', PJ = 'Polícia Judiciária', PMAR = 'Polícia Marítima', GP = 'Guarda Prisional',
    PMUN = 'Polícia Municipal', PMLP = 'Polícia Municipal (Lisboa / Porto)', GF = 'Polícia Florestal', ASAE = 'ASAE';
  const LISTA = [
    // ---- PSP ----
    { id: 'psp_organica', inst: [PSP], tipo: 'Lei orgânica', nome: 'Lei Orgânica da PSP', curto: 'Lei 53/2007', ic: '🏛️', pgd: 1079,
      nomes: ['Lei n.º 53/2007', 'Lei Orgânica da PSP'] },
    { id: 'psp_estatuto', inst: [PSP], tipo: 'Estatuto', nome: 'Estatuto Profissional do Pessoal com Funções Policiais da PSP', curto: 'DL 243/2015', ic: '📗', pgd: 2471,
      nomes: ['Decreto-Lei n.º 243/2015', 'EPPFPPSP'] },
    { id: 'psp_disciplinar', inst: [PSP], tipo: 'Disciplina', nome: 'Estatuto Disciplinar da PSP', curto: 'Lei 37/2019', ic: '⚖️', pgd: 3081,
      nomes: ['Lei n.º 37/2019', 'Estatuto Disciplinar da PSP', 'Estatuto Disciplinar da Polícia de Segurança Pública'] },
    { id: 'psp_ferias', inst: [PSP], tipo: 'Regulamentos', nome: 'Regulamento do direito a férias do pessoal com funções policiais', curto: 'Desp. 6231/2025', ic: '🏖️',
      dr: { pdf: 'https://files.diariodarepublica.pt/gratuitos/2s/2025/06/2S106A0000S00.pdf', inicio: 'Despacho (extrato) n.º 6231/2025',
        diploma: 'Despacho (extrato) n.º 6231/2025, de 3 de junho', publicacao: '2.ª série, n.º 106, de 3 de junho de 2025' },
      nomes: ['Despacho (extrato) n.º 6231/2025', 'regulamento relativo ao direito a férias'] },
    { id: 'psp_premios', inst: [PSP], tipo: 'Regulamentos', nome: 'Regulamento da distinção do mérito e prémios de desempenho', curto: 'Desp. 769/2026', ic: '🏅',
      dr: { pdf: 'https://files.diariodarepublica.pt/gratuitos/2s/2026/01/2S016A0000S00.pdf', inicio: 'Despacho n.º 769/2026',
        diploma: 'Despacho n.º 769/2026, de 23 de janeiro', publicacao: '2.ª série, n.º 16, de 23 de janeiro de 2026' },
      nomes: ['Despacho n.º 769/2026'] },
    { id: 'psp_sindical', inst: [PSP], tipo: 'Outros', nome: 'Liberdade sindical do pessoal da PSP', curto: 'Lei 14/2002', ic: '🤝', pgd: 3236,
      nomes: ['Lei n.º 14/2002'] },
    // ---- GNR ----
    { id: 'gnr_organica', inst: [GNR], tipo: 'Lei orgânica', nome: 'Lei Orgânica da GNR', curto: 'Lei 63/2007', ic: '🏛️', pgd: 939,
      nomes: ['Lei n.º 63/2007', 'Lei Orgânica da GNR'] },
    { id: 'gnr_estatuto', inst: [GNR], tipo: 'Estatuto', nome: 'Estatuto dos Militares da GNR', curto: 'DL 30/2017', ic: '📗',
      drweb: { pagina: 'https://diariodarepublica.pt/dr/detalhe/decreto-lei/30-2017-106642828', diploma: 'Decreto-Lei n.º 30/2017, de 22 de março' },
      nomes: ['Decreto-Lei n.º 30/2017', 'Estatuto dos Militares da Guarda Nacional Republicana', 'Estatuto dos Militares da GNR'] },
    { id: 'gnr_disciplina', inst: [GNR], tipo: 'Disciplina', nome: 'Regulamento de Disciplina da GNR', curto: 'Lei 145/99', ic: '⚖️',
      drweb: { pagina: 'https://diariodarepublica.pt/dr/legislacao-consolidada/lei/1999-877342916', diploma: 'Lei n.º 145/99, de 1 de setembro', antes: 'Lei n.º 145/99' },
      nomes: ['Lei n.º 145/99', 'Regulamento de Disciplina da Guarda Nacional Republicana', 'Regulamento de Disciplina da GNR'] },
    { id: 'codigo_deont', inst: [PSP, GNR], tipo: 'Outros', nome: 'Código Deontológico do Serviço Policial', curto: 'RCM 37/2002', ic: '🧭',
      drweb: { pagina: 'https://diariodarepublica.pt/dr/detalhe/resolucao-conselho-ministros/37-2002-254790', diploma: 'Resolução do Conselho de Ministros n.º 37/2002, de 28 de fevereiro', antes: 'Resolução' },
      nomes: ['Resolução do Conselho de Ministros n.º 37/2002', 'Código Deontológico do Serviço Policial'] },
    // ---- Polícia Judiciária ----
    { id: 'pj_organica', inst: [PJ], tipo: 'Lei orgânica', nome: 'Estrutura organizacional da Polícia Judiciária', curto: 'DL 137/2019', ic: '🏛️', pgd: 3215,
      nomes: ['Decreto-Lei n.º 137/2019'] },
    { id: 'pj_estatuto', inst: [PJ], tipo: 'Estatuto', nome: 'Estatuto Profissional do Pessoal da Polícia Judiciária', curto: 'DL 138/2019', ic: '📗', pgd: 3217,
      nomes: ['Decreto-Lei n.º 138/2019'] },
    // ---- Polícia Marítima ----
    { id: 'pmar_estatuto', inst: [PMAR], tipo: 'Estatuto', nome: 'Estatuto do Pessoal da Polícia Marítima', curto: 'DL 248/95', ic: '📗', pgd: 659,
      nomes: ['Decreto-Lei n.º 248/95'] },
    // ---- Guarda Prisional ----
    { id: 'pmar_disciplina', inst: [PMAR], tipo: 'Disciplina', nome: 'Regulamento Disciplinar da Polícia Marítima', curto: 'DL 97/99', ic: '⚖️',
      drweb: { pagina: 'https://diariodarepublica.pt/dr/detalhe/decreto-lei/97-1999-141671', diploma: 'Decreto-Lei n.º 97/99, de 24 de março', antes: 'Decreto-Lei n.º 97/99' },
      nomes: ['Decreto-Lei n.º 97/99', 'Regulamento Disciplinar da Polícia Marítima', 'RDPM'] },
    { id: 'gp_estatuto', inst: [GP], tipo: 'Estatuto', nome: 'Estatuto do Pessoal do Corpo da Guarda Prisional', curto: 'DL 3/2014', ic: '📗', pgd: 2059,
      nomes: ['Decreto-Lei n.º 3/2014'] },
    // ---- Polícia Municipal ----
    { id: 'pmun_lei', inst: [PMUN, PMLP], tipo: 'Lei orgânica', nome: 'Lei da Polícia Municipal', curto: 'Lei 19/2004', ic: '🏛️', pgd: 227,
      nomes: ['Lei n.º 19/2004'] },
    { id: 'pmun_deveres', inst: [PMUN, PMLP], tipo: 'Estatuto', nome: 'Direitos e deveres dos agentes de polícia municipal', curto: 'DL 239/2009', ic: '📗', pgd: 3113,
      nomes: ['Decreto-Lei n.º 239/2009'] },
    { id: 'pmun_lxporto', inst: [PMLP], tipo: 'Lei orgânica', nome: 'Regime especial das polícias municipais de Lisboa e do Porto', curto: 'DL 13/2017', ic: '🏙️', pgd: 2635,
      nomes: ['Decreto-Lei n.º 13/2017'] },
    // ---- Guarda Florestal ----
    { id: 'gf_estatuto', inst: [GF], tipo: 'Estatuto', nome: 'Estatuto da carreira de guarda-florestal', curto: 'DL 247/2015', ic: '🌲', pgd: 2457,
      nomes: ['Decreto-Lei n.º 247/2015'] },
    // ---- ASAE ----
    { id: 'asae_organica', inst: [ASAE], tipo: 'Lei orgânica', nome: 'Lei orgânica da ASAE', curto: 'DL 194/2012', ic: '🏛️', pgd: 1781,
      nomes: ['Decreto-Lei n.º 194/2012'] },
    { id: 'asae_carreira', inst: [ASAE], tipo: 'Estatuto', nome: 'Carreira especial de inspeção da ASAE', curto: 'DL 74/2018', ic: '📗', pgd: 2942,
      nomes: ['Decreto-Lei n.º 74/2018'] },
    // ---- Regime geral (trabalhadores em funções públicas; inclui o estatuto disciplinar geral) ----
    { id: 'ltfp', inst: [PSP, PJ, PMAR, GP, PMUN, PMLP, GF, ASAE], tipo: 'Regime geral', nome: 'Lei Geral do Trabalho em Funções Públicas', curto: 'LTFP', ic: '🗂️', pgd: 2171,
      nomes: ['Lei n.º 35/2014', 'LTFP', 'Lei Geral do Trabalho em Funções Públicas'] }
  ];
  const FALTA = [
  ];
  raiz.SIP_CARREIRA_LISTA = LISTA;
  raiz.SIP_CARREIRA_FALTA = FALTA;
  if (typeof module !== 'undefined' && module.exports) module.exports = { LISTA, FALTA };
})(typeof window !== 'undefined' ? window : globalThis);
