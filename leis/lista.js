/* SIP — 📚 Legislação: lista das leis incluídas na app.
   Cada lei tem o seu próprio ficheiro (leis/<id>.js), gerado por leis/gerar_lei.js a partir da
   versão consolidada (PGD Lisboa), e conferido com o Diário da República.
   Para juntar uma lei nova: acrescentar uma linha aqui e gerar o ficheiro dela. As outras leis não mudam.
   - nome / curto: como aparece na app
   - nomes: formas como os outros diplomas se referem a esta lei (para seguir as remissões)
   - penal: tem crimes (mostra as normas sobre a natureza: queixa / acusação particular)
   - grupo: onde aparece na lista (sem grupo: leis principais; 'complementar'; 'patrulha'; 'veiculos')
   - pgd: número da lei no site da PGD Lisboa (para o gerador ir buscar a versão atualizada)
   - semAnexo: o anexo do diploma é um texto antigo, já sem valor (fica só esta nota no lugar dele)
   - soAnexo: o diploma só aprova um código, que está num anexo com artigos próprios: entra só esse anexo, artigo a artigo
   - drweb: não está na PGD: texto da página oficial do Diário da República (node leis/gerar_dr_web.js <id>)
   - ce: o Código da Estrada não tem ficheiro aqui: usa o texto do Trânsito (codigo_estrada.js)
   Para saber se estão todas atualizadas: node leis/verificar.js (compara com a versão consolidada, artigo a artigo). */
(function (raiz) {
  const LISTA = [
    { id: 'crp', nome: 'Constituição da República Portuguesa', curto: 'CRP', ic: '🏛️', pgd: 4,
      nomes: ['Constituição da República Portuguesa', 'Constituição da República', 'Constituição'] },
    { id: 'cp', nome: 'Código Penal', curto: 'CP', ic: '⚖️', pgd: 109, penal: true,
      nomes: ['Código Penal', 'Decreto-Lei n.º 400/82', 'Decreto-Lei n.º 48/95'] },
    { id: 'cpp', nome: 'Código de Processo Penal', curto: 'CPP', ic: '📘', pgd: 199,
      nomes: ['Código de Processo Penal', 'Decreto-Lei n.º 78/87'] },
    { id: 'rgco', nome: 'Regime Geral das Contraordenações', curto: 'RGCO', ic: '📄', pgd: 166,
      nomes: ['Decreto-Lei n.º 433/82', 'regime geral do ilícito de mera ordenação social', 'regime geral das contra-ordenações', 'regime geral das contraordenações', 'ilícito de mera ordenação social'] },
    { id: 'droga', nome: 'Lei da Droga (tráfico)', curto: 'DL 15/93', ic: '💊', pgd: 181, penal: true,
      nomes: ['Decreto-Lei n.º 15/93'] },
    { id: 'consumo', nome: 'Consumo de droga', curto: 'Lei 30/2000', ic: '🌿', pgd: 186,
      nomes: ['Lei n.º 30/2000'] },
    { id: 'armas', nome: 'Lei das Armas', curto: 'Lei 5/2006', ic: '🔫', pgd: 692, penal: true,
      nomes: ['Lei n.º 5/2006', 'regime jurídico das armas e suas munições', 'regime jurídico das armas e munições'] },
    { id: 'vd', nome: 'Violência Doméstica', curto: 'Lei 112/2009', ic: '🛡️', pgd: 1138,
      nomes: ['Lei n.º 112/2009'] },
    { id: 'ce', nome: 'Código da Estrada', curto: 'CE', ic: '🚗', ce: true, pgd: 349,
      nomes: ['Código da Estrada', 'Decreto-Lei n.º 114/94'] },
    { id: 'dl2', nome: 'Condução sem habilitação legal', curto: 'DL 2/98', ic: '🪪', pgd: 351, penal: true,
      semAnexo: '(O anexo deste diploma é o texto do Código da Estrada republicado em 1998, que já não está em vigor. O Código da Estrada atual está na lista das leis.)',
      nomes: ['Decreto-Lei n.º 2/98'] },
    // ---- Grupo 2: leis complementares ----
    { id: 'lsi', grupo: 'complementar', nome: 'Lei de Segurança Interna', curto: 'Lei 53/2008', ic: '🚨', pgd: 1012,
      nomes: ['Lei n.º 53/2008', 'Lei de Segurança Interna'] },
    { id: 'loic', grupo: 'complementar', nome: 'Organização da Investigação Criminal', curto: 'Lei 49/2008', ic: '🔍', pgd: 1021,
      nomes: ['Lei n.º 49/2008', 'Lei de Organização da Investigação Criminal'] },
    { id: 'ident', grupo: 'complementar', nome: 'Documento de identificação (obrigação de o trazer)', curto: 'Lei 5/95', ic: '🪪', pgd: 332,
      nomes: ['Lei n.º 5/95'] },
    { id: 'lpcjp', grupo: 'complementar', nome: 'Proteção de Crianças e Jovens em Perigo', curto: 'Lei 147/99', ic: '🧒', pgd: 545,
      nomes: ['Lei n.º 147/99', 'Lei de Proteção de Crianças e Jovens em Perigo', 'Lei de Protecção de Crianças e Jovens em Perigo'] },
    { id: 'lte', grupo: 'complementar', nome: 'Lei Tutelar Educativa', curto: 'Lei 166/99', ic: '🎒', pgd: 542,
      nomes: ['Lei n.º 166/99', 'Lei Tutelar Educativa'] },
    { id: 'vitima', grupo: 'complementar', nome: 'Estatuto da Vítima', curto: 'Lei 130/2015', ic: '🤝', pgd: 2394,
      nomes: ['Lei n.º 130/2015', 'Estatuto da Vítima'] },
    { id: 'vigilancia', grupo: 'complementar', nome: 'Vigilância eletrónica', curto: 'Lei 33/2010', ic: '📡', pgd: 1269,
      nomes: ['Lei n.º 33/2010'] },
    { id: 'estrangeiros', grupo: 'complementar', nome: 'Lei de Estrangeiros', curto: 'Lei 23/2007', ic: '🛂', pgd: 920, penal: true,
      nomes: ['Lei n.º 23/2007'] },
    { id: 'mde', grupo: 'complementar', nome: 'Mandado de Detenção Europeu', curto: 'Lei 65/2003', ic: '🇪🇺', pgd: 298,
      nomes: ['Lei n.º 65/2003'] },
    // ---- Grupo 3: dia a dia (patrulha) ----
    { id: 'ruido', grupo: 'patrulha', nome: 'Regulamento Geral do Ruído', curto: 'DL 9/2007', ic: '🔊', pgd: 1210,
      nomes: ['Decreto-Lei n.º 9/2007', 'Regulamento Geral do Ruído'] },
    { id: 'alcool', grupo: 'patrulha', nome: 'Álcool e menores', curto: 'DL 50/2013', ic: '🍺', pgd: 1902,
      nomes: ['Decreto-Lei n.º 50/2013'] },
    { id: 'desporto', grupo: 'patrulha', nome: 'Espetáculos desportivos (violência no desporto)', curto: 'Lei 39/2009', ic: '🏟️', pgd: 1326, penal: true,
      nomes: ['Lei n.º 39/2009'] },
    { id: 'jogo', grupo: 'patrulha', nome: 'Jogo ilícito', curto: 'DL 422/89', ic: '🎰', pgd: 242, penal: true,
      nomes: ['Decreto-Lei n.º 422/89'] },
    { id: 'segpriv', grupo: 'patrulha', nome: 'Segurança privada', curto: 'Lei 34/2013', ic: '🦺', pgd: 1924, penal: true,
      nomes: ['Lei n.º 34/2013'] },
    { id: 'ciber', grupo: 'patrulha', nome: 'Cibercrime', curto: 'Lei 109/2009', ic: '💻', pgd: 1137, penal: true,
      nomes: ['Lei n.º 109/2009', 'Lei do Cibercrime'] },
    { id: 'testemunhas', grupo: 'patrulha', nome: 'Proteção de testemunhas', curto: 'Lei 93/99', ic: '🗣️', pgd: 234, penal: true,
      nomes: ['Lei n.º 93/99'] },
    // ---- Veículos (v445): matrícula estrangeira, chapas, seguro e inspeção ----
    { id: 'cisv', grupo: 'veiculos', nome: 'Código do Imposto sobre Veículos (matrícula estrangeira)', curto: 'CISV', ic: '🌍', pgd: 976, soAnexo: 'ANEXO I',
      nomes: ['Código do Imposto sobre Veículos', 'Código do ISV'] },
    { id: 'matriculas', grupo: 'veiculos', nome: 'Regulamento do Número e Chapa de Matrícula', curto: 'DL 54/2005', ic: '🔢',
      drweb: { pagina: 'https://diariodarepublica.pt/dr/legislacao-consolidada/decreto-lei/2005-128021130', diploma: 'Decreto-Lei n.º 54/2005, de 3 de março', antes: 'Decreto-Lei n.º 54/2005', anexo: 'REGULAMENTO DO NÚMERO E CHAPA' },
      nomes: ['Decreto-Lei n.º 54/2005', 'Regulamento do Número e Chapa de Matrícula'] },
    { id: 'seguro', grupo: 'veiculos', nome: 'Seguro obrigatório automóvel', curto: 'DL 291/2007', ic: '🛡️', pgd: 973,
      nomes: ['Decreto-Lei n.º 291/2007'] },
    { id: 'inspecoes', grupo: 'veiculos', nome: 'Inspeções de veículos', curto: 'DL 144/2012', ic: '🔧', pgd: 1762,
      nomes: ['Decreto-Lei n.º 144/2012'] }
  ];
  raiz.SIP_LEIS_LISTA = LISTA;
  if (typeof module !== 'undefined' && module.exports) module.exports = LISTA;
})(typeof window !== 'undefined' ? window : globalThis);
