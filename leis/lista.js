/* SIP — 📚 Legislação: lista das leis incluídas na app.
   Cada lei tem o seu próprio ficheiro (leis/<id>.js), gerado por leis/gerar_lei.js a partir da
   versão consolidada (PGD Lisboa), e conferido com o Diário da República.
   Para juntar uma lei nova: acrescentar uma linha aqui e gerar o ficheiro dela. As outras leis não mudam.
   - nome / curto: como aparece na app
   - nomes: formas como os outros diplomas se referem a esta lei (para seguir as remissões)
   - penal: tem crimes (mostra as normas sobre a natureza: queixa / acusação particular)
   - pgd: número da lei no site da PGD Lisboa (para o gerador ir buscar a versão atualizada)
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
      nomes: ['Código da Estrada', 'Decreto-Lei n.º 114/94'] }
  ];
  raiz.SIP_LEIS_LISTA = LISTA;
  if (typeof module !== 'undefined' && module.exports) module.exports = LISTA;
})(typeof window !== 'undefined' ? window : globalThis);
