/* SIP — 📚 Legislação: 💬 Perguntar à Legislação (chat).
   Ficheiro à parte (carregado só quando se abre o chat); usa o motor das leis (legislacao.js: LEG).
   1) A app procura nas leis do telemóvel os artigos ligados à pergunta (palavras, remissões e natureza);
   2) com o 🔒 ligado (desligado por defeito), troca os dados pessoais por marcas ([NOME 1], [NIF 1], [MATRÍCULA 1]…) — os dados reais não saem do telemóvel;
   3) envia a pergunta e esses artigos ao servidor da SIP (função «perguntar»), que pede a resposta à inteligência artificial
      com a ordem de responder só com esses artigos e de juntar sempre a natureza do procedimento;
   4) se a resposta pedir artigos que faltam, a app junta-os e pergunta outra vez (uma vez);
   5) mostra a resposta com os dados reais repostos e os artigos lidos (abrem no leitor).
   A conversa fica só na memória, a não ser que o utilizador toque em «💾 Guardar conversa»: aí fica só no telemóvel,
   protegida como os registos (funções carregarConversasChat / gravarConversasChat do index.html), entra na cópia de
   segurança e segue as regras de apagar (modo só preencher e registos antigos). Nunca vai para o servidor. */
(function (raiz) {
  'use strict';
  const C = {};

  // ---------- Dados pessoais → marcas ----------
  const MAI = 'A-ZÀ-ÖØ-Ý', MIN = 'a-zà-öø-ÿ';
  const PAL = `[${MAI}][${MIN}]+(?:-[${MAI}][${MIN}]+)?`;
  const LIG = '(?:de|da|do|dos|das|d\'|di|van|von)';
  const RX_SEQ = new RegExp(`${PAL}(?:\\s+(?:${LIG}\\s+)?${PAL})*`, 'g');
  // Palavras com maiúscula que não são nomes de pessoas (leis, entidades, datas, início de frase…)
  const NAO_NOME = new Set(('Código Penal Processo Civil Lei Leis Decreto Decreto-Lei Artigo Artigos Constituição República Portuguesa Portugal Português Portuguesa ' +
    'Ministério Público Tribunal Tribunais Juiz Juíza Polícia Guarda Nacional Republicana Segurança Pública Judiciária Marítima Municipal Florestal Prisional ' +
    'Estrada Diário Estado Câmara Junta Freguesia Serviço Serviços Hospital Escola Centro Comando Esquadra Posto Divisão Secção Capítulo Título Anexo ' +
    'Regulamento Estatuto Despacho Portaria Resolução Conselho Ministros Assembleia Governo União Europeia Europeu Europeia ' +
    'Janeiro Fevereiro Março Abril Maio Junho Julho Agosto Setembro Outubro Novembro Dezembro Segunda Terça Quarta Quinta Sexta Sábado Domingo Feira Natal Páscoa ' +
    'Ontem Hoje Amanhã Agora Depois Antes Após Durante Quando Enquanto Então Entretanto Mas Porém Contudo Também Ainda Já Não Sim Se Caso Para Por Pelo Pela Com Sem Sobre Entre Até Desde ' +
    'Um Uma Uns Umas Ele Ela Eles Elas Este Esta Estes Estas Esse Essa Isto Isso Aquele Aquela Eu Nós Você Vocês Meu Minha Seu Sua Nosso Nossa ' +
    'Na No Nas Nos Em De Da Do Das Dos Ao Aos À Às Que Qual Quais Quem Como Onde Quanto Porque Porquê ' +
    'Posso Pode Podem Devo Deve Devem Tenho Tem Têm Temos Houve Há Foi Foram Era Estava Estavam Está Estão Fica Ficou Sou É São Fiz Fez Vi Viu Chegou Chegámos Disse ' +
    'Indivíduo Individuo Suspeito Suspeita Arguido Arguida Vítima Ofendido Ofendida Denunciante Testemunha Condutor Condutora Agente Agentes Senhor Senhora Sr Sra Dr Dra ' +
    'Rua Avenida Travessa Largo Praça Bairro Urbanização Lugar Concelho Distrito Lisboa Porto ' +
    'Polícia PSP GNR PJ SEF AIMA ASAE IMT ANSR ASF SCOR MP CP CPP CRP CE RGCO NUIPC TIR ' +
    'Obrigado Obrigada Olá Bom Boa Dia Tarde Noite Pergunta Resposta Exemplo Nota Atenção ' +
    'Euro Euros Eur EUR Cêntimos Kg Km Cm Mm Gr Lda Unipessoal Multibanco MB WhatsApp Facebook Instagram TikTok Google Internet Supermercado Hipermercado Café Restaurante Loja Centro Comercial Shopping Natal Carnaval').split(/\s+/));
  // Nomes próprios frequentes: apanham-se também no início da frase («Pedro bateu…»)
  const NOMES = new Set(('Ana Maria Marta Joana Inês Beatriz Mariana Sofia Carolina Rita Catarina Leonor Matilde Francisca Margarida Laura Sara Patrícia Cláudia Sandra Susana Paula Teresa Isabel Helena Luísa Raquel Diana Andreia Vânia Filipa Daniela Mónica Sónia Fátima Rosa Lúcia Graça Conceição Fernanda Cristina Alice Clara Eva Lara Bruna Carla Vera Tânia ' +
    'João José António Manuel Francisco Pedro Luís Paulo Carlos Jorge Rui Miguel Tiago Nuno Ricardo Bruno Diogo Rodrigo Gonçalo Duarte Martim Tomás Afonso Henrique Santiago Gabriel Rafael Daniel André Hugo Fábio Sérgio Vítor Fernando Mário Joaquim Alberto Armando Artur Hélder Helder Filipe Marco Marcos Vasco Simão Lucas Leonardo Guilherme Dinis Samuel David Abel Adriano Álvaro Amadeu Américo Ivo Óscar Renato Rúben Sebastião Silva Santos Ferreira Pereira Oliveira Costa Rodrigues Martins Jesus Sousa Fernandes Gonçalves Gomes Lopes Marques Alves Almeida Ribeiro Pinto Carvalho Teixeira Moreira Correia Mendes Nunes Soares Vieira Monteiro Cardoso Rocha Raposo Neves Coelho Cruz Cunha Pires Ramos Reis Simões Antunes Matos Fonseca Machado Araújo Barbosa Tavares Lourenço Castro Figueiredo Azevedo Freitas Henriques').split(/\s+/));

  // Cada tipo de dado pessoal: [marca, expressão]. A ordem conta (o mais específico primeiro).
  const PADROES = [
    ['EMAIL', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
    ['IBAN', /\b[A-Z]{2}\d{2}(?:\s?\d{4}){4,7}(?:\s?\d{1,4})?\b/g],
    ['MATRÍCULA', /\b(?:[A-Z]{2}[-\s]?\d{2}[-\s]?(?:\d{2}|[A-Z]{2})|\d{2}[-\s]?(?:\d{2}[-\s]?[A-Z]{2}|[A-Z]{2}[-\s]?\d{2}))\b/g],
    ['MATRÍCULA', /\b(?:[a-z]{2}-\d{2}-(?:\d{2}|[a-z]{2})|\d{2}-(?:\d{2}-[a-z]{2}|[a-z]{2}-\d{2}))\b/g],
    ['CÓDIGO POSTAL', /\b\d{4}-\d{3}\b/g],
    ['DOCUMENTO', /\b\d{7,8}\s?\d\s?[A-Z]{2}\d\b/g],
    ['NIF', /(?<=\b(?:NIF|NIPC|contribuinte)\s*(?:n\.?\s?º\s*)?:?\s*)\d{3}\s?\d{3}\s?\d{3}\b/gi],
    ['TELEFONE', /(?:\+\s?351\s?)?\b(?:9[1236]\d|2\d{2})(?:\s?\d{3}){2}\b/g],
    ['DOCUMENTO', /\b[A-Z]{1,2}\d{6,}\b/g],
    ['NÚMERO', /\b\d{3}\s\d{3}\s\d{3}\b|\b\d{6,}\b/g],
    ['MORADA', new RegExp(`\\b(?:Rua|Avenida|Av\\.|Travessa|Tv\\.|Largo|Praça|Estrada|Calçada|Beco|Alameda|Bairro|Urbanização|Urb\\.|Quinta|Rotunda|Caminho|Vila)\\s+(?:${LIG}\\s+)?[${MAI}0-9][\\w${MIN}${MAI}.'’-]*(?:\\s+(?:${LIG}\\s+|e\\s+)?[${MAI}0-9][\\w${MIN}${MAI}.'’-]*)*(?:,?\\s*(?:n\\.?\\s?º|nº|n\\.|número|lote)\\s*\\d+[A-Za-z]?)?(?:,?\\s*\\d{1,2}\\s*\\.?\\s*º\\s*(?:andar\\s*)?(?:esq\\w*\\.?|dt\\w*\\.?|drt\\w*\\.?|frente)?)?`, 'g')]
  ];
  const RX_MARCA = /\[(?:NOME|EMAIL|IBAN|MATRÍCULA|CÓDIGO POSTAL|DOCUMENTO|NIF|TELEFONE|NÚMERO|MORADA) \d+\]/g;

  C.novoMapa = () => ({ porValor: {}, porMarca: {}, n: {} });
  function marcaPara(mapa, tipo, valor) {
    const k = tipo + '|' + valor.replace(/\s+/g, ' ').trim().toLowerCase();
    if (mapa.porValor[k]) return mapa.porValor[k];
    mapa.n[tipo] = (mapa.n[tipo] || 0) + 1;
    const m = `[${tipo} ${mapa.n[tipo]}]`;
    mapa.porValor[k] = m; mapa.porMarca[m] = valor;
    return m;
  }
  // Troca os dados pessoais por marcas; o mesmo dado tem sempre a mesma marca na conversa
  C.anonimizar = function (texto, mapa) {
    let t = String(texto || '');
    PADROES.forEach(([tipo, rx]) => { t = t.replace(rx, (v) => marcaPara(mapa, tipo, v)); });
    // Nomes: sequências de palavras com maiúscula, sem as palavras que não são nomes (nas pontas)
    t = t.replace(RX_SEQ, (seq, pos, todo) => {
      const ws = seq.split(/\s+/);
      let i = 0, j = ws.length;
      while (i < j && (NAO_NOME.has(ws[i]) || new RegExp(`^${LIG}$`).test(ws[i]))) i++;
      while (j > i && (NAO_NOME.has(ws[j - 1]) || new RegExp(`^${LIG}$`).test(ws[j - 1]))) j--;
      const nome = ws.slice(i, j);
      if (!nome.length || nome.some((w) => NAO_NOME.has(w) && !NOMES.has(w))) return seq;
      // Uma só palavra: só se estiver a meio da frase ou for um nome próprio frequente
      if (nome.length === 1) {
        const antes = todo.slice(0, pos + ws.slice(0, i).join(' ').length + (i ? 1 : 0)).replace(/\s+$/, '');
        const meio = antes && !/[.!?:;\n"«(]$/.test(antes);
        if (/\d\s*$/.test(antes)) return seq;
        if (!NOMES.has(nome[0]) && !meio) return seq;
      }
      return [ws.slice(0, i).join(' '), marcaPara(mapa, 'NOME', nome.join(' ')), ws.slice(j).join(' ')].filter(Boolean).join(' ');
    });
    return t;
  };
  // Repõe os dados reais (na resposta e no ecrã)
  C.repor = (texto, mapa) => String(texto || '').replace(RX_MARCA, (m) => (mapa.porMarca[m] != null ? mapa.porMarca[m] : m));

  // ---------- Artigos a enviar ----------
  const raizP = (p) => p.length <= 4 ? p : p.slice(0, Math.max(4, p.length - (p.length > 6 ? 2 : 1)));
  const MAX_ART = 10, MAX_TXT = 4000, MAX_TOTAL = 45000;   // menos texto = resposta mais rápida
  function textoArt(a) { const t = a.txt.join('\n'); return t.length > MAX_TXT ? t.slice(0, MAX_TXT) + ' […]' : t; }
  // Palavras do dia a dia → termos da lei (só para procurar os artigos; não muda o texto enviado)
  const TERMOS = [
    [/\b(levou|levaram|roub\w*|tirou|tiraram|furt\w*|subtra\w*|carteiris\w*|gamou|surripi\w*)\b/i, 'furto subtrair coisa móvel alheia roubo'],
    [/\b(partiu|partiram|estrag\w*|danific\w*|riscou|riscaram|vandaliz\w*|grafit\w*|destru\w*)\b/i, 'dano destruir danificar coisa alheia'],
    [/\b(bateu|bateram|agred\w*|murro\w*|soco\w*|pontapé\w*|estalo\w*|bofetada\w*|esmurr\w*|feriu|feridos?)\b/i, 'ofensa integridade física'],
    [/\b(insult\w*|chamou|ofend\w*|ladrão|filho da|cabrão|puta)\b/i, 'injúria difamação honra'],
    [/\b(ameaç\w*|vou-te matar|vou te matar)\b/i, 'ameaça'],
    // só com agressão, ameaça ou maus-tratos: «o carro é do pai» não é violência doméstica
    [/\b(marido|mulher|esposa|companheir\w*|namorad\w*|ex-\w+|cônjuge|filhos?|pais|mãe|pai)\b/i, 'violência doméstica', /\bbat(?:eu|eram|er|e)\b|agred|agress|murr|soco|pontap|estalo|bofetad|empurr|maus[- ]tratos|amea[çc]|insult|humilh|viol[êe]ncia|obrig|proib|control|persegu/i],
    [/\b(álcool|alcool|bêbad\w*|embriag\w*|alcoolizad\w*|taxa|g\/l|alcoolímetro|sopr\w*)\b/i, 'condução estado embriaguez taxa alcool sangue'],
    [/\b(navalha|faca|canivete|soqueira|bastão|taser|arma|pistola|caçadeira|munições?)\b/i, 'arma branca proibida detenção uso porte'],
    [/\b(droga|haxixe|erva|canábis|cannabis|cocaína|heroína|liamba|pólen|ecstasy|mdma|estupefac\w*|traficante|dealer)\b/i, 'estupefacientes tráfico consumo'],
    [/\b(carta|habilitação|habilitado|licença de condução)\b/i, 'condução sem habilitação legal conduzir veículo motor'],
    [/\b(matou|mataram|morto|morte|assassin\w*)\b/i, 'homicídio'],
    [/\b(fugiu|fuga|desobedec\w*|não parou|recusou)\b/i, 'desobediência'],
    [/\b(identific\w*|documentos?|cartão de cidadão|bilhete de identidade)\b/i, 'identificação suspeito'],
    [/\b(deten\w*|detid\w*|prend\w*|preso|algem\w*)\b/i, 'detenção flagrante delito'],
    [/\b(queixa|participação|participar)\b/i, 'queixa procedimento criminal depende'],
    [/\b(menor|criança|(?:[0-9]|1[0-5]) anos)\b/i, 'menor idade'],
    [/\b(casa|residência|entrou|invadiu|arrombou)\b/i, 'violação domicílio introdução lugar vedado'],
    [/\b(burla|enganou|esquema|fraude|mbway|mb way|phishing)\b/i, 'burla engano prejuízo patrimonial'],
    [/\b(barulho|ruído|música alta|festa)\b/i, 'ruído vizinhança'],
    // veículos (v445): matrícula estrangeira, chapas, seguro e inspeção
    [/matr[íi]culas?[^.?!]{0,25}(?:estrangeir|importa|provis[óo]ri|tempor[áa]ri|outro pa[íi]s)|(?:carro|ve[íi]culo|viatura|mota)[^.?!]{0,20}(?:estrangeir|importad)|ve[íi]culo de fora/i, 'admissão temporária matrícula estrangeira circulação alfândega prazo residência normal'],
    [/\b(polícia|agente|militar|autoridade)\b/i, 'resistência coação funcionário autoridade pública']
  ];
  C.expandir = (texto) => TERMOS.filter(([rx, , cond]) => rx.test(texto) && (!cond || cond.test(texto))).map(([, t]) => t).join(' ');
  // Procura os artigos mais ligados ao texto (palavras raras pesam mais), mais os artigos citados («203 CP»),
  // as remissões e as normas da natureza dos primeiros
  C.recolher = function (B, M, texto, filtro, extra) {
    const ids = B.ordem.filter(filtro || (() => true));
    const arts = []; ids.forEach((id) => B.leis[id].arts.forEach((a) => arts.push(a)));
    arts.forEach((a) => { if (a._d == null) { a._dt = M.dobrar(a.tit); a._d = M.dobrar(a.txt.join(' \n ')); } });
    const rz = [...new Set(M.palavras(texto + ' ' + C.expandir(texto)).filter((p) => p.length >= 3 && !/^\d+$/.test(p)).map(raizP))];
    const N = arts.length || 1;
    const peso = {}; rz.forEach((r) => { let df = 0; arts.forEach((a) => { if (a._d.includes(r) || a._dt.includes(r)) df++; }); peso[r] = df ? Math.log(N / df) : 0; });
    const res = [];
    arts.forEach((a) => {
      if (/^\(?revogado/i.test(a.txt[0] || '')) return;
      let s = 0, tem = 0;
      rz.forEach((r) => { const t = a._dt.includes(r), x = a._d.includes(r); if (t || x) tem++; if (t) s += peso[r] * 3; if (x) s += peso[r]; });
      if (tem < Math.min(2, rz.length)) return;
      if (M.eCrime(B, a)) s *= 1.3;
      res.push({ a, s });
    });
    res.sort((x, y) => y.s - x.s);
    const lista = [], vistos = new Set();
    const pôr = (a) => { if (!a) return; const id = a.lei + ':' + a.k; if (vistos.has(id) || lista.length >= MAX_ART + 20) return; vistos.add(id); lista.push(a); };
    // Artigos citados na conversa ou pedidos pela resposta anterior
    const citados = [];
    (String(texto).match(/\b(?:art(?:igo|\.)?\.?\s*)?\d{1,4}\s*\.?\s*º?(?:-[A-Z])?\s+(?:do\s+|da\s+)?[A-Za-zÀ-ú.]{2,}(?:\s+[A-Za-zÀ-ú]{2,}){0,3}/g) || []).forEach((q) => M.irArtigo(B, q, filtro).slice(0, 2).forEach((a) => citados.push(a)));
    (extra || []).forEach((q) => M.irArtigo(B, q, filtro).slice(0, 2).forEach((a) => citados.push(a)));
    citados.forEach(pôr);
    res.slice(0, MAX_ART).forEach((r) => pôr(r.a));
    // Remissões e natureza dos primeiros
    lista.slice(0, 10).filter((a, i) => i < 4 || M.eCrime(B, a)).forEach((a) => {
      M.cadeia(B, a.lei, a.k, 1).filter((c) => c.tipo === 'remete' && (!filtro || filtro(c.a.lei))).slice(0, 4).forEach((c) => pôr(c.a));
      const nat = M.natureza(B, a.lei, a.k, filtro); if (nat) nat.itens.forEach((i) => pôr(M.artigo(B, i.lei, i.k)));
    });
    let total = 0;
    return lista.filter(Boolean).filter((a) => (total += textoArt(a).length) <= MAX_TOTAL);
  };
  const refArt = (B, M, a) => `${B.leis[a.lei].info.curto} art.º ${a.num}`;
  // Cada artigo vai com a natureza calculada pela app (normas de queixa / acusação particular), para a resposta não a deduzir
  C.paraEnvio = (B, M, arts, filtro) => arts.map((a) => {
    const o = { id: a.lei + ':' + a.k, ref: refArt(B, M, a), tit: a.tit || '', texto: textoArt(a) };
    const n = C.natApp(B, M, a, filtro); if (n) o.nat = n.texto;
    const v = C.verificar(B, M, a, filtro); if (v) o.conferir = v.texto;
    return o;
  });

  // ---------- O que conferir em cada crime (tirado do texto da lei, para todas as leis) ----------
  const curtoDe = (B, a) => `${B.leis[a.lei].info.curto} ${a.num}`;
  // Formas agravadas, qualificadas ou privilegiadas: artigos que remetem para este numa norma de agravação / qualificação,
  // ou artigos da mesma lei com o mesmo nome e «qualificado», «agravado», «grave», «privilegiado», «menor gravidade»
  const RX_FORMA = /qualificad|agravad|agravac|privilegiad|menor gravidade|\bgrave\b/;
  C.formas = function (B, M, a, filtro) {
    const res = [], vistos = new Set([a.lei + ':' + a.k]);
    const base = M.dobrar(a.tit || '').replace(/\b(simples|comum)\b/g, '').replace(/\s+/g, ' ').trim();
    const p5 = base.length >= 5 ? base.slice(0, 5) : '';
    const pôr = (src) => { if (!src || vistos.has(src.lei + ':' + src.k) || (filtro && !filtro(src.lei))) return; if (/^\(?revogado/i.test(src.txt[0] || '')) return; vistos.add(src.lei + ':' + src.k); res.push(src); };
    (a.inv || []).forEach((r) => {
      const src = B.leis[r.lei] && B.leis[r.lei].porChave[r.k]; if (!src) return;
      const tit = M.dobrar(src.tit || ''), linha = M.dobrar(src.txt[r.linha] || '');
      // só formas do mesmo crime (o título começa pela mesma palavra) ou normas gerais de agravação («Agravação»…)
      const mesmo = p5 && tit.slice(0, 5) === p5, geral = /^(agravac|qualificac|atenuac)/.test(tit);
      if ((mesmo || geral) && (RX_FORMA.test(tit) || /agravad|qualificad|(?:pena|limites)[^.;]{0,40}elevad/.test(linha))) pôr(src);
    });
    if (base.length >= 5) B.leis[a.lei].arts.forEach((src) => { const t = M.dobrar(src.tit || ''); if (src !== a && t.startsWith(base) && RX_FORMA.test(t.slice(base.length))) pôr(src); });
    return res.slice(0, 6);
  };
  C.verificar = function (B, M, a, filtro) {
    if (!M.eCrime(B, a)) return null;
    const partes = [];
    // Elementos em alíneas (cada uma pode mudar o crime)
    const G = M.grupos(a), als = [];
    G.forEach((g) => { const ls = a.txt.slice(g.ini, g.fim + 1).filter((l) => /^[a-z]\)\s/.test(l)); if (ls.length >= 2) als.push(`${g.n ? 'n.º ' + g.n + ': ' : ''}${ls.map((l) => (l.length > 150 ? l.slice(0, 148) + '…' : l)).join(' | ')}`); });
    if (als.length) partes.push('Elementos (alíneas) — confirmar qual se verifica: ' + als.join(' || '));
    const f = C.formas(B, M, a, filtro);
    if (f.length) partes.push('Formas agravadas, qualificadas ou privilegiadas a afastar ou confirmar: ' + f.map((x) => `${curtoDe(B, x)} (${x.tit || ''})`).join('; '));
    const rem = (a.refs || []).filter((r) => r.lei && (!filtro || filtro(r.lei)) && B.leis[r.lei].porChave[r.k]).map((r) => refCurta(B, r.lei, r.k, r.n));
    if (rem.length) partes.push('Remete para: ' + [...new Set(rem)].slice(0, 6).join('; '));
    const N = M.natureza(B, a.lei, a.k, filtro || null);
    const exc = N ? N.itens.map((i) => ({ i, t: i.linhas.join(' ') })).filter((x) => /\b(salvo|exceto|excepto|quando|se o|se a|se for|desde que)\b/i.test(x.t)) : [];
    if (exc.length) partes.push('Condições que mudam a natureza: ' + exc.map((x) => `${refCurta(B, x.i.lei, x.i.k, x.i.n)}: «${x.t.length > 230 ? x.t.slice(0, 228) + '…' : x.t}»`).join(' || '));
    if (!partes.length) return null;
    const texto = partes.join('\n');
    return { texto: texto.length > 2400 ? texto.slice(0, 2398) + '…' : texto, formas: f };
  };

  // ---------- Conferência da resposta pela app (natureza, tentativa, concurso) ----------
  const refCurta = (B, lei, k, n) => `${B.leis[lei] ? B.leis[lei].info.curto : lei} ${(B.leis[lei] && B.leis[lei].porChave[k] ? B.leis[lei].porChave[k].num : k + '.º')}${n ? ', n.º ' + n : ''}`;
  // Natureza segundo as normas da lei: 'publico' | 'semi' (queixa ou participação) | 'acusacao' (há norma de acusação particular)
  C.natApp = function (B, M, a, filtro) {
    if (!M.eCrime(B, a)) return null;
    const N = M.natureza(B, a.lei, a.k, filtro || null); if (!N) return null;
    const refs = N.itens.map((i) => refCurta(B, i.lei, i.k, i.n)).join('; ');
    if (N.tipo === 'nenhuma') return { cls: 'publico', refs: '', texto: 'crime público — nenhuma norma da lei exige queixa ou acusação particular para este artigo (CPP, art.º 48.º); não usar a natureza de outro artigo' };
    if (N.tipo === 'acusacao') return { cls: 'acusacao', refs, texto: `há normas de ${N.tipos.length > 2 ? N.tipos.slice(0, -1).join(', ') + ' e ' + N.tipos[N.tipos.length - 1] : N.tipos.join(' e ')} (${refs}): ver em que casos se aplicam` };
    return { cls: 'semi', refs, texto: `semipúblico — depende de ${N.tipos.join(' ou ')} (${refs})` };
  };
  // Artigo citado no enquadramento («CP 204.º n.º 2 al. e)», «CP art.º 203.º») → { a, n }
  C.artigoDe = function (B, M, texto, filtro) {
    const t = String(texto || '');
    const limpo = t.split(/,|;|\(|\bn\.?\s*º/)[0].replace(/\bart(?:igo|\.)?\s*\.?\s*º?\s*/gi, ' ').replace(/\s+/g, ' ').trim();
    const n0 = (t.match(/\bn\.?\s*º\s*(\d+)/) || [])[1] || '';
    const a0 = limpo && M.irArtigo(B, limpo, filtro || null)[0];
    if (a0) return { a: a0, n: n0 };
    const m = t.match(/\b([A-Za-zÀ-ú]{2,12})\s*(?:art(?:igo|\.)?\.?\s*º?\s*)?(\d{1,4})\s*\.?\s*º?(?:\s*-\s*([A-Z]{1,2})\b)?/);
    if (!m) return null;
    const a = M.irArtigo(B, m[1] + ' ' + m[2] + (m[3] ? '-' + m[3] : ''), filtro || null)[0];
    if (!a) return null;
    const n = (t.slice(m.index + m[0].length).match(/^[^A-Za-zÀ-ú]*n\.?\s*º\s*(\d+)/) || [])[1] || '';
    return { a, n };
  };
  const classeDita = (t) => {
    const d = String(t || '').toLowerCase().replace(/semi-?p[uú]blic\w*/g, ' SEMI ').replace(/n[ãa]o (?:é|e) (?:um )?(?:crime )?p[uú]blic\w*/g, ' ');
    return { pub: /p[uú]blic/.test(d), semi: /SEMI|queixa|participa/.test(d), part: /particular/.test(d) };
  };
  // Moldura penal → meses; «dois», «três», «vinte e cinco», «8»
  const NUMS = { um: 1, uma: 1, dois: 2, duas: 2, 'três': 3, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quinze: 15, dezasseis: 16, dezassete: 17, dezoito: 18, dezanove: 19, vinte: 20, trinta: 30 };
  const numPT = (w) => { if (/^\d+$/.test(w)) return +w; return String(w).toLowerCase().split(/\s+e\s+/).reduce((t, p) => (NUMS[p] != null && t != null ? t + NUMS[p] : null), 0); };
  const mesesDe = (n, u) => (n == null ? null : /^m/i.test(u) ? n : n * 12);
  const NUM = '(\\d+|[a-zêé]+(?: e [a-zêé]+)?)', UNI = '(meses|mês|anos|ano)';
  const RX_DE_A = new RegExp(`prisão de ${NUM}\\s*${UNI}?\\s+a\\s+${NUM}\\s+${UNI}`, 'i');
  const RX_ATE = new RegExp(`prisão até ${NUM}\\s+${UNI}`, 'i');
  C.moldura = function (texto) {
    let m = String(texto || '').match(RX_DE_A);
    if (m) { const max = mesesDe(numPT(m[3]), m[4]), min = mesesDe(numPT(m[1]), m[2] || m[4]); return min != null && max != null ? { min, max } : null; }
    m = String(texto || '').match(RX_ATE);
    if (m) { const max = mesesDe(numPT(m[1]), m[2]); return max != null ? { min: 1, max } : null; }
    return null;
  };
  const fmtMeses = (m) => {
    const tot = Math.round(m * 30), anos = Math.floor(tot / 360), meses = Math.floor((tot % 360) / 30), dias = tot % 30;
    const p = []; if (anos) p.push(anos + (anos === 1 ? ' ano' : ' anos')); if (meses) p.push(meses + (meses === 1 ? ' mês' : ' meses')); if (dias) p.push(dias + (dias === 1 ? ' dia' : ' dias'));
    return p.length > 1 ? p.slice(0, -1).join(', ') + ' e ' + p[p.length - 1] : p[0] || '1 mês';
  };
  // Tentativa: pena do crime consumado especialmente atenuada (CP 23.º, n.º 2, e 73.º)
  C.tentativa = function (M, a, n) {
    const G = M.grupos(a);
    const g = n ? G.find((x) => x.n === n) : null;
    const textoG = (x) => a.txt.slice(x.ini, x.fim + 1).join(' ');
    let mold = g ? C.moldura(textoG(g)) : null, nUsado = g && mold ? n : '';
    // Sem número indicado: a pena do n.º 1 (o crime base); se não houver, a única pena do artigo
    if (!mold && !n) { const g1 = G.find((x) => x.n === '1'); const m1 = g1 && C.moldura(textoG(g1)); if (m1) { mold = m1; nUsado = '1'; } }
    if (!mold) { const ms = G.map((x) => C.moldura(textoG(x))).filter(Boolean); if (ms.length === 1 || (ms.length && ms.every((x) => x.min === ms[0].min && x.max === ms[0].max))) mold = ms[0]; }
    if (!mold) return null;
    const punivel = /tentativa é punível/i.test(a.txt.join(' '));
    if (mold.max <= 36 && !punivel) return { texto: (nUsado && G.length > 1 ? `Pena do n.º ${nUsado}: até ${fmtMeses(mold.max)}. ` : '') + 'A tentativa só é punível se a pena for superior a 3 anos, salvo disposição em contrário (CP, art.º 23.º, n.º 1); neste artigo não se encontrou essa disposição: em princípio, a tentativa não é punível.' };
    const maxA = mold.max * 2 / 3, minA = mold.min >= 36 ? mold.min / 5 : 1;
    const de = nUsado && G.length > 1 ? ` (pena do n.º ${nUsado})` : '';
    return { texto: `Na tentativa${de} (CP, art.º 23.º, n.º 2, e art.º 73.º, cálculo da app): prisão de ${fmtMeses(minA)} a ${fmtMeses(maxA)}${/multa/i.test(a.txt.join(' ')) ? ' (a multa, se prevista, também é atenuada: art.º 73.º, n.º 1, al. c))' : ''}.` };
  };
  // Passos do caminho, com o artigo de cada um conferido: existe na app? foi enviado?
  C.caminho = function (X, m) {
    const r = m.resp || {}, filtro = S.modo === 'carreira' ? X.eCarr : X.naoCarr, lidos = new Set(m.lidos || []);
    return (r.caminho || []).map((c) => {
      const ra = c.artigo ? C.artigoDe(X.B, X.M, c.artigo, filtro) : null;
      const aviso = !c.artigo ? '' : !ra ? '⚠️ Este artigo não foi encontrado nas leis da app: confirme.' : lidos.size && !lidos.has(ra.a.lei + ':' + ra.a.k) ? '⚠️ Este artigo não foi enviado com a pergunta: a resposta pode estar a citá-lo de memória — confirme.' : '';
      return { artigo: c.artigo, passo: c.passo, a: ra && ra.a, aviso };
    });
  };
  // Devolve, para cada linha do enquadramento, os avisos da app
  C.conferir = function (X, enq, caso) {
    const { B, M } = X, filtro = S.modo === 'carreira' ? X.eCarr : X.naoCarr;
    const res = (enq || []).map((e) => ({ e, r: C.artigoDe(B, M, e.artigo, filtro) || C.artigoDe(B, M, e.crime, filtro) }));
    const tem = (lei, k) => res.some((x) => x.r && x.r.a.lei === lei && x.r.a.k === k);
    return res.map(({ e, r }) => {
      const av = [];
      if (!r) return av;
      const a = r.a, ref = refCurta(B, a.lei, a.k, '');
      const nat = C.natApp(B, M, a, filtro);
      if (nat && e.natureza) {
        const d = classeDita(e.natureza);
        if (nat.cls === 'publico' && (d.semi || d.part) && !d.pub) av.push({ t: 'nat', x: `⚠️ Natureza segundo a lei: nenhuma norma exige queixa ou acusação particular para o ${ref}, por isso é, em princípio, crime público (CPP, art.º 48.º). A resposta diz outra coisa: confirme no texto da lei${a.lei === 'cp' && a.k === '204' ? ' (atenção: se a coisa for de valor diminuto, não há qualificação — CP, art.º 204.º, n.º 4 — e volta a ser furto simples, semipúblico)' : ''}.` });
        else if (nat.cls === 'semi' && d.pub && !d.semi && !d.part) av.push({ t: 'nat', x: `⚠️ Natureza segundo a lei: o procedimento depende de queixa (${nat.refs}). A resposta diz «público»: confirme no texto da lei.` });
        else if (nat.cls === 'acusacao' && d.pub && !d.semi && !d.part) av.push({ t: 'nat', x: `⚠️ Natureza segundo a lei: há normas de queixa ou de acusação particular (${nat.refs}). A resposta diz «público»: confirme no texto da lei.` });
      }
      if (/tentad|tentativa/i.test([e.crime, e.artigo, e.pena].join(' '))) { const t = C.tentativa(M, a, r.n); if (t) av.push({ t: 'tent', x: '📏 ' + t.texto }); }
      // Agressão entre familiares / pessoas que vivem juntas enquadrada só como ofensa simples
      if (a.lei === 'cp' && a.k === '143' && caso && RX_FAM.test(caso) && !tem('cp', '152') && !tem('cp', '145'))
        av.push({ t: 'conc', x: 'ℹ️ Confirme também: violência doméstica (CP, art.º 152.º — basta um só ato: «de modo reiterado ou não»; veja as alíneas do n.º 1, ex.: pessoa particularmente indefesa em razão da idade, deficiência, doença, gravidez ou dependência económica, que coabite) e ofensa à integridade física qualificada (CP, art.º 145.º, com o art.º 132.º, n.º 2 — ex.: ser descendente ou ascendente da vítima), que são crimes públicos.' });
      // Formas agravadas / qualificadas / privilegiadas da lei que a resposta não tratou
      const nf = C.formas(B, M, a, filtro).filter((x) => !tem(x.lei, x.k));
      if (nf.length) av.push({ t: 'formas', x: '🔎 Confirme também: ' + nf.map((x) => `${curtoDe(B, x)} (${x.tit || ''})`).join(' · '), arts: nf });
      // Condução sem habilitação legal: o que muda o enquadramento
      if (a.lei === 'dl2' && a.k === '3') av.push({ t: 'conc', x: 'ℹ️ Confirme também: o tipo de veículo (n.º 1, ou n.º 2 se for motociclo ou automóvel: prisão até 2 anos ou multa até 240 dias); se a carta está caducada, apreendida, suspensa, cassada ou é estrangeira (CE, art.os 125.º e 130.º); e quem facultou o veículo (CE, art.º 135.º, n.º 7, al. e)). Há orientações que consideram que quem facultou o veículo sabendo que o condutor não tem carta pode responder também pelo crime, como cúmplice (CP, art.º 27.º); confirmar.' });
      if (a.lei === 'cp' && a.k === '190' && tem('cp', '204')) av.push({ t: 'conc', x: 'ℹ️ Há orientações que consideram a violação de domicílio absorvida pelo furto qualificado com introdução ou penetração em habitação (CP, art.º 204.º, n.º 1, al. f), e n.º 2, al. e)); confirmar.' });
      return av;
    });
  };

  // ---------- Pedido ao servidor ----------
  const URL_DIRETO = 'https://europe-west1-sip-registos.cloudfunctions.net/perguntar';
  const ERROS = {
    semchave: 'O chat ainda não está ligado: falta a configuração do administrador.',
    semacesso: 'Esta conta não tem acesso ao chat (pode pedir ao administrador).',
    desligado: 'O chat está desligado (pelo administrador ou em ☰ Mais → Definições).',
    semrede: 'Sem Internet. O chat precisa de Internet; as leis e a pesquisa funcionam sem Internet.',
    limite: 'Chegou-se ao limite de perguntas de hoje para toda a app. Volte a tentar amanhã.',
    limitepessoal: 'Chegou ao limite de perguntas de hoje. Volte a tentar amanhã.',
    ocupado: 'O serviço está ocupado (demasiados pedidos por minuto). Tente de novo daqui a um minuto.',
    sobrecarregado: 'O serviço de respostas está sobrecarregado neste momento (não é um problema da app). Tente de novo daqui a 1 ou 2 minutos.',
    sessao: 'A sessão terminou. Entre de novo na app.',
    conta: 'Esta conta não está ativa.',
    chave: 'A chave do serviço não é válida (o administrador deve confirmar no Painel).',
    grande: 'A pergunta é demasiado longa. Escreva-a de forma mais curta.',
    vazia: 'O serviço não deu resposta. Tente de novo.',
    tempo: 'O serviço demorou demasiado. Tente de novo (se a conversa já for longa, toque em «Nova conversa»).',
    servico: 'Não foi possível obter resposta. Tente de novo daqui a pouco.'
  };
  C.ERROS = ERROS;
  // Erros passageiros: o aviso mostra «🔁 Tentar de novo» (envia outra vez a mesma pergunta)
  const REPETIVEIS = ['sobrecarregado', 'ocupado', 'servico', 'tempo', 'vazia', 'semrede'];
  // Pode ser trocado nos testes
  C.pedir = async function (corpo) {
    let ligada = ''; try { ligada = localStorage.getItem('sip_ia_chave') || ''; } catch (_) {}
    if (!ligada) throw new Error('semchave');
    if (corpo && corpo.modo === 'formal') { if (typeof formalPermitido === 'function' && !formalPermitido()) throw new Error('semacesso'); }
    else if (typeof chatPermitido === 'function' && !chatPermitido()) throw new Error('semacesso');
    if (typeof extAtivo === 'function' && !extAtivo('ia')) throw new Error('desligado');
    if (!navigator.onLine) throw new Error('semrede');
    const user = typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser;
    if (!user) throw new Error('sessao');
    const token = await user.getIdToken();
    const ctrl = new AbortController(); const tm = setTimeout(() => ctrl.abort(), 140000);
    try {
      const op = { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(corpo), signal: ctrl.signal };
      // Primeiro o endereço direto da função: o endereço da app (/api/…) corta os pedidos ao fim de 60 segundos,
      // e uma resposta pode demorar mais. Só se o direto não der (bloqueio de rede) se usa o da app.
      let r;
      try { r = await fetch(URL_DIRETO, op); }
      catch (e) { if (e && e.name === 'AbortError') throw e; if (!/^https:$/.test(location.protocol)) throw e; r = await fetch('/api/perguntar', op); }
      if (r.status === 504 || r.status === 502) throw new Error('tempo');
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) throw new Error('sessao');
      if (r.status === 403) throw new Error('conta');
      if (!j || !j.ok || !j.resposta) { const e = new Error((j && j.erro) || 'servico'); e.detalhe = j && j.detalhe; throw e; }
      if (j.reserva) j.resposta.reserva = true;   // respondeu o modelo de reserva (o principal estava sem limite)
      return j.resposta;
    } catch (e) { if (e && e.name === 'AbortError') throw new Error('tempo'); throw e; }
    finally { clearTimeout(tm); }
  };

  // ---------- ✍️ Tornar formal (📝 Notas) ----------
  // Aqui a troca por marcas está SEMPRE ligada (o expediente tem nomes e moradas reais); os dados voltam ao texto no fim.
  C.formal = async function (texto) {
    texto = String(texto || '').trim();
    if (!texto) throw new Error('pedido');
    const mapa = C.novoMapa(), env = C.anonimizar(texto, mapa);
    const r = await C.pedir({ modo: 'formal', texto: env });
    return { texto: C.repor(r.texto || '', mapa), alteracoes: (r.alteracoes || []).map((x) => C.repor(x, mapa)), reserva: !!r.reserva, enviado: env, trocados: Object.keys(mapa.porMarca).length };
  };

  // ---------- Conversa ----------
  // id / titulo / criadoEm: conversa guardada aberta; vista: 'chat' | 'lista'; lista: conversas guardadas (null = por ler)
  const S = { modo: 'geral', msgs: [], mapa: C.novoMapa(), aEnviar: false, erro: '', rascunho: '', id: null, titulo: '', criadoEm: 0, vista: 'chat', lista: null, bloqueado: false, menu: '', editar: '' };
  C.estado = () => S;
  C.limpar = function (modo) { S.modo = modo || S.modo; S.msgs = []; S.mapa = C.novoMapa(); S.aEnviar = false; S.erro = ''; S.rascunho = ''; S.id = null; S.titulo = ''; S.criadoEm = 0; S.vista = 'chat'; S.menu = ''; S.editar = ''; };
  const ctx = () => window.lgChatCtx();
  const RX_TENT = /\btentativa\b|\btent(?:ou|aram|ar|ando|ado|ada)\b|sem (?:levar|conseguir|chegar)|n[ãa]o (?:chegou|chegaram|conseguiu|conseguiram)|fugi\w* sem/i;
  C.RX_TENT = RX_TENT;
  C.MAX_CONV = 30;
  const CH_MARCAS = 'sip_chat_marcas';
  C.marcasLigadas = () => { try { return localStorage.getItem(CH_MARCAS) === '1'; } catch (_) { return false; } };
  C.alternarMarcas = (lig) => { try { localStorage.setItem(CH_MARCAS, lig ? '1' : '0'); } catch (_) {} desenhar(); };
  // Factos que mudam o crime ou a natureza: valor (CP 202.º), idade do agente (CP 19.º) e da vítima (CP 113.º), tentativa
  const RX_PATR = /furt|roub|levou|levaram|subtra|apropri|burl|dano|partiu|estrag|€|euros?\b|valor/i;
  // Idade: só quando pode mudar o crime ou a natureza (menos de 16 anos: CP 19.º; vítima menor: CP 113.º); «20 anos» ou «jovem» não chegam
  const RX_IDADE = /\b(?:[0-9]|1[0-5])\s*anos\b|\bmenor|\bcrian[çc]a|\bbeb[ée]|\badolescente|\binimput/i;
  // Condução sem habilitação legal (DL 2/98, art.º 3.º) e quem facultou o veículo (CE, art.º 135.º, n.º 7, al. e))
  const RX_COND = /conduz|condu[çc][ãa]o|conduzi|ao volante|a guiar/i;
  const RX_SEMHAB = /sem (?:a |ter |estar |possuir )?(?:carta|habilita|licen[çc]a|t[íi]tulo)|n[ãa]o (?:tem|tinha|possui|possu[íi]a|est[aá]|estava|era|é) (?:carta|habilitad|encartad)|n[ãa]o habilitad|inabilitad|carta (?:caducad|apreendid|cassad|suspens|estrangeir)|n[ãa]o encartad/i;
  const RX_DONO = /\bdono\b|propriet[áa]ri|\bdo pai\b|\bda m[ãa]e\b|empresta|emprest|facult|deixou conduzir|deixou-o conduzir|deixou-a conduzir|autoriz|cedeu|titular/i;
  C.semHab = (t) => RX_COND.test(t) && RX_SEMHAB.test(t);
  // Agressões: o crime simples, o qualificado (145.º → 132.º, n.º 2) e, entre familiares ou pessoas que vivem juntas, a violência doméstica e os maus tratos
  const RX_AGR = /\bbat(?:eu|eram|er|ido|ida)\b|agred|agress|murr|soco|pontap|estalo|bofetad|empurr|esbofete|ofend\w* (?:o|a) corpo|ofensa/i;
  const RX_FAM = /\bm[ãa]e\b|\bpai\b|\bfilh[oa]s?\b|\bmarido\b|\bmulher\b|\besposa?\b|companheir|namorad|\bex[- ]|\bav[óô]s?\b|\birm[ãa]o?s?\b|\bnet[oa]s?\b|\bsogr|\bpadrast|\bmadrast|\benteado|coabit|vive(?:m)? (?:junt|com)|mesma casa/i;
  C.RX_FAM = RX_FAM;
  // Veículos (v445): os artigos certos do CISV, das chapas, do seguro e da inspeção, e os do Código da Estrada que os acompanham
  const RX_MESTR = /matr[íi]culas?[^.?!]{0,25}(?:estrangeir|importa|provis[óo]ri|tempor[áa]ri|alem|espanh|franc|belg|su[íi][çc]|inglesa|outro pa[íi]s)|(?:carro|ve[íi]culo|viatura|mota|autom[óo]ve(?:l|is))[^.?!]{0,20}(?:estrangeir|importad)/i;
  const RX_CHAPA = /(?:chapas?|matr[íi]culas?)[^.?!]{0,60}(?:vis[íi]ve|leg[íi]ve|ileg[íi]ve|gast|desgast|apagad|descolorad|cor\b|tapad|encobert|sem se ler|n[ãa]o se l[êe]|vermelh|amarel|dobrad|partid|suj|ca[íi]d|falsa)|sem (?:as )?(?:chapas?|matr[íi]culas?)/i;
  const RX_VEIC = /\b(?:carros?|ve[íi]culos?|viaturas?|motas?|motociclos?|autom[óo]ve(?:l|is)|matr[íi]culas?|condut|conduz)/i;
  C.extrasVeic = (t) => [...new Set([].concat(RX_MESTR.test(t) ? ['CISV 30.º', 'CISV 31.º', 'CISV 22.º', 'CISV 20.º', 'CE 162.º'] : [],
    RX_CHAPA.test(t) ? ['CE 118.º', 'DL 54/2005 5.º', 'DL 54/2005 6.º', 'DL 54/2005 7.º', 'CE 161.º', 'CE 162.º'] : [],
    RX_VEIC.test(t) && /\bseguros?\b|carta verde/i.test(t) ? ['CE 85.º', 'CE 150.º', 'DL 291/2007 28.º', 'CE 162.º'] : [],
    RX_VEIC.test(t) && /inspe[çc]/i.test(t) ? ['CE 85.º', 'CE 116.º', 'DL 144/2012 7.º', 'DL 144/2012 9.º', 'DL 144/2012 14.º'] : []))];
  C.extrasCaso = (t) => [].concat(C.extrasVeic(t), RX_TENT.test(t) ? ['CP 22.º', 'CP 23.º', 'CP 73.º'] : [], RX_PATR.test(t) ? ['CP 202.º'] : [], RX_IDADE.test(t) ? ['CP 19.º', 'CP 113.º'] : [],
    RX_AGR.test(t) ? ['CP 143.º', 'CP 145.º', 'CP 132.º'] : [], RX_FAM.test(t) && (RX_AGR.test(t) || /maus[- ]tratos|amea[çc]|insult|humilh|viol[êe]ncia/i.test(t)) ? ['CP 152.º', 'CP 152.º-A'] : [],
    C.semHab(t) ? ['DL 2/98 3.º', 'CE 121.º', 'CE 123.º', 'CE 135.º'].concat(RX_DONO.test(t) ? ['CP 26.º', 'CP 27.º'] : []) : []);
  // Artigos citados num texto da resposta («CP 143.o», «art.º 145.º do CP»)
  C.refsNoTexto = function (B, M, texto, filtro) {
    const res = [], vistos = new Set();
    const rx = /\b([A-Z][A-Za-z]{1,7})\s*(?:art(?:igo|\.)?\s*\.?\s*[ºo°]?\s*)?(\d{1,4})\s*\.?\s*[ºo°]?(?:\s*-\s*([A-Z]{1,2})\b)?/g;
    let m;
    while ((m = rx.exec(String(texto || '')))) {
      const lei = B.ordem.find((id) => B.leis[id].info.curto && B.leis[id].info.curto.toLowerCase() === m[1].toLowerCase());
      if (!lei || (filtro && !filtro(lei))) continue;
      const a = M.artigo(B, lei, m[2] + (m[3] ? '-' + m[3] : ''));
      if (a && !vistos.has(lei + ':' + a.k)) { vistos.add(lei + ':' + a.k); res.push(a); }
    }
    return res.slice(0, 8);
  };
  const filtroDe = (X) => (S.modo === 'carreira' ? X.eCarr : X.naoCarr);

  C.tentarDeNovo = function () { const q = document.getElementById('lgChatQ'); return C.enviar((q && q.value) || S.rascunho); };
  C.enviar = async function (texto) {
    texto = String(texto || '').trim();
    if (!texto || S.aEnviar) return;
    const X = ctx(); const { B, M } = X; const filtro = filtroDe(X);
    if (S.modo === 'carreira' && !B.ordem.some(filtro)) { S.erro = 'Não há documentos da Carreira e disciplina (escolha a instituição em Definições → Dados profissionais).'; desenhar(); return; }
    // 🔒 Troca dos dados pessoais por marcas: só com o cadeado ligado (por defeito vai o texto tal como está)
    const env = C.marcasLigadas() ? C.anonimizar(texto, S.mapa) : texto;
    S.msgs.push({ papel: 'u', texto, env }); S.aEnviar = true; S.erro = ''; S.rascunho = '';
    desenhar();
    try {
      // Os artigos procuram-se com o texto real (não sai do telemóvel) de toda a conversa do utilizador
      // Os artigos procuram-se pela última pergunta; se for curta («e se fosse de noite?»), junta as anteriores
      const us = S.msgs.filter((m) => m.papel === 'u').map((m) => m.texto);
      const ultima = us[us.length - 1];
      // Junta sempre as últimas perguntas (a resposta a uma pergunta da app — «a mãe tem 40 anos» — não fala do crime)
      const conversa = us.slice(-3).join('\n');
      void ultima;
      // Tentativa: juntam-se sempre as normas da tentativa e da atenuação especial
      const extraT = S.modo === 'carreira' ? [] : C.extrasCaso(conversa);
      // e os artigos em que a resposta anterior se baseou (a conversa continua sobre o mesmo caso)
      const antIa = [...S.msgs].reverse().find((m) => m.papel === 'ia');
      void antIa;
      const usadosAnt = [...new Set(S.msgs.filter((m) => m.papel === 'ia' && m.resp).slice(-2).reverse().flatMap((m) => m.resp.artigos || []))]
        .map((id) => { const i = id.indexOf(':'); return i > 0 && B.leis[id.slice(0, i)] ? `${B.leis[id.slice(0, i)].info.curto} ${id.slice(i + 1)}` : ''; }).filter(Boolean).slice(0, 6);
      let arts = C.recolher(B, M, conversa, filtro, extraT.concat(usadosAnt));
      const leis = B.ordem.filter(filtro).map((id) => { const i = B.leis[id].info; return i.curto && i.curto !== i.nome ? `${i.curto} = ${i.nome}` : i.nome; });
      // A conversa toda (até 30 mensagens): o que o utilizador já disse, o que a resposta já perguntou e os artigos já consultados
      const msgs = S.msgs.slice(-C.MAX_CONV).map((m) => ({ papel: m.papel, texto: m.env }));
      const corpo = () => ({ modo: S.modo, mensagens: msgs, artigos: C.paraEnvio(B, M, arts, filtro), leis });
      let r = await C.pedir(corpo());
      // «Não encontrei» a citar artigos que não foram enviados («os artigos não contêm o CP 143.º»): pede-os
      if ((!r.precisa || !r.precisa.length) && (r.tipo === 'nao_encontrei' || /n[ãa]o (?:cont[eê]m|incluem|foram enviados|est[aá]o)/i.test(r.texto || ''))) {
        const ja = new Set(arts.map((a) => a.lei + ':' + a.k));
        r.precisa = C.refsNoTexto(B, M, [r.texto].concat(r.perguntas || []).join(' '), filtro).filter((a) => !ja.has(a.lei + ':' + a.k)).map((a) => `${B.leis[a.lei].info.curto} ${a.k}`);
      }
      // A resposta pediu artigos que não foram enviados: junta-os e pergunta outra vez (uma vez)
      if (r.precisa && r.precisa.length) {
        const antes = new Set(arts.map((a) => a.lei + ':' + a.k));
        const mais = C.recolher(B, M, conversa, filtro, r.precisa).filter((a) => !antes.has(a.lei + ':' + a.k));
        const pedidos = []; r.precisa.forEach((q) => M.irArtigo(B, q, filtro).slice(0, 1).forEach((a) => { if (!antes.has(a.lei + ':' + a.k)) pedidos.push(a); }));
        const novos = pedidos.concat(mais.filter((a) => !pedidos.includes(a))).slice(0, 10);
        if (novos.length) { arts = novos.concat(arts).slice(0, 40); r = await C.pedir(corpo()); }
      }
      // Na conversa que volta ao servidor, a resposta vai resumida (menos texto = mais rápido)
      const resumo = [r.texto, ...(r.perguntas || []).map((q) => 'Perguntei: ' + q), ...(r.enquadramento || []).map((e) => `${e.crime} (${e.artigo}) — natureza: ${e.natureza}${e.pena ? ' — pena: ' + e.pena : ''}`),
        (r.artigos || []).length ? 'Artigos consultados: ' + r.artigos.join(', ') : ''].filter(Boolean).join('\n');
      S.msgs.push({ papel: 'ia', resp: r, env: resumo.slice(0, 2500) || '(sem texto)', lidos: arts.map((a) => a.lei + ':' + a.k), caso: conversa });
      if (S.id) guardarAtual(true);   // conversa já guardada: a resposta nova também fica guardada
    } catch (e) {
      S.erro = ERROS[e && e.message] || ERROS.servico;
      S.repetir = REPETIVEIS.includes((e && e.message) || 'servico') || !ERROS[e && e.message];
      // Erro sem explicação: junta um código curto (para se perceber a causa)
      if (!ERROS[e && e.message] || (e && e.message) === 'servico') { const cod = String((e && (e.detalhe || (ERROS[e.message] ? '' : e.message))) || '').replace(/\s+/g, ' ').trim().slice(0, 80); if (cod) S.erro += ` (código: ${cod})`; }
      S.msgs.pop(); S.rascunho = texto;   // a pergunta volta para a caixa, para tentar de novo
    } finally { S.aEnviar = false; desenhar(); }
  };

  // ---------- Ecrã ----------
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const marcas = (s) => esc(s).replace(/\[(NOME|EMAIL|IBAN|MATRÍCULA|CÓDIGO POSTAL|DOCUMENTO|NIF|TELEFONE|NÚMERO|MORADA) (\d+)\]/g, '<span class="lgc-m">[$1 $2]</span>');
  const real = (s) => esc(C.repor(s, S.mapa));
  function htmlResp(m) {
    const X = ctx(), r = m.resp;
    let h = r.texto ? `<div class="lgc-t">${real(r.texto)}</div>` : '';
    if (r.perguntas && r.perguntas.length) h += `<div class="lgc-h">❓ Para responder, preciso de saber:</div><ul class="lgc-l">${r.perguntas.map((p) => `<li>${real(p)}</li>`).join('')}</ul>`;
    const conf = r.enquadramento && r.enquadramento.length ? C.conferir(X, r.enquadramento, m.caso) : [];
    if (r.enquadramento && r.enquadramento.length) h += r.enquadramento.map((e, i) => `<div class="lgc-e"><b>${real(e.crime)}</b>${e.artigo ? ` <small>(${real(e.artigo)})</small>` : ''}
      ${e.natureza ? `<div class="lgc-nat">⚖️ Natureza: ${real(e.natureza)}</div>` : ''}${(conf[i] || []).filter((c) => c.t === 'nat').map((c) => `<div class="lgc-av">${esc(c.x)}</div>`).join('')}${e.pena ? `<div>📏 ${real(e.pena)}</div>` : ''}${(conf[i] || []).filter((c) => c.t !== 'nat').map((c) => c.t === 'formas'
        ? `<div class="lgc-av lgc-av-formas">🔎 Confirme também: ${c.arts.map((x) => `<button type="button" class="lg-chip" onclick="lgIr('${esc(x.lei)}','${esc(x.k)}')">${esc(curtoDe(X.B, x))}</button> <small>${esc(x.tit || '')}</small>`).join(' ')}</div>`
        : `<div class="lgc-av lgc-av-${c.t}">${esc(c.x)}</div>`).join('')}${e.notas ? `<div class="lgc-n">${real(e.notas)}</div>` : ''}</div>`).join('');
    if (r.procedimento && r.procedimento.length) h += `<div class="lgc-h">📋 Procedimento</div><ol class="lgc-l">${r.procedimento.map((p) => `<li>${real(p)}</li>`).join('')}</ol>`;
    // Artigos em que a resposta se baseou (só os que existem na app); os outros enviados ficam numa lista à parte
    const existe = (id) => { const i = id.indexOf(':'); return i > 0 && X.B.leis[id.slice(0, i)] && X.M.artigo(X.B, id.slice(0, i), id.slice(i + 1)); };
    const chip = (id) => { const a = existe(id); return a ? `<button type="button" class="lg-chip" onclick="lgIr('${esc(a.lei)}','${esc(a.k)}')">${esc(X.B.leis[a.lei].info.curto)} ${esc(a.num)}</button>` : ''; };
    const usados = (r.artigos || []).filter(existe);
    if (usados.length) h += `<div class="lgc-h">📖 Artigos em que se baseou (toque para ler)</div><div class="lg-chips">${usados.map(chip).join('')}</div>`;
    const outros = (m.lidos || []).filter((id) => !usados.includes(id));
    if (outros.length) h += `<details class="lg-det"><summary>Outros artigos enviados (${outros.length})</summary><div class="lg-chips">${outros.map(chip).join('')}</div></details>`;
    // 🧭 Caminho até à resposta (de artigo em artigo), com os artigos conferidos pela app
    const cam = C.caminho(X, m);
    if (cam.length) h += `<details class="lg-det lgc-cam"><summary>🧭 Como chegou à resposta (${cam.length} passo${cam.length === 1 ? '' : 's'})</summary><ol class="lgc-l">${cam.map((c) =>
      `<li>${c.a ? `<button type="button" class="lg-chip" onclick="lgIr('${esc(c.a.lei)}','${esc(c.a.k)}')">${real(c.artigo) || esc(curtoDe(X.B, c.a))}</button>` : `<b>${real(c.artigo)}</b>`} ${real(c.passo)}${c.aviso ? `<div class="lgc-av">${esc(c.aviso)}</div>` : ''}</li>`).join('')}</ol></details>`;
    if (r.tipo === 'nao_encontrei') h = `<div class="lgc-nf">🔎 Não encontrei nos artigos da app uma resposta segura.</div>` + h;
    if (r.reserva) h += `<div class="lgc-res">⚡ Resposta do modo de reserva (o limite de hoje do modo normal acabou): confirme com mais cuidado no texto da lei.</div>`;
    return h;
  }
  C.html = function () {
    if (S.lista === null) carregarLista();
    if (S.vista === 'lista') return htmlLista();
    const X = ctx();
    const titulo = S.modo === 'carreira' ? `💬 Perguntar · Carreira e disciplina${X.nomeInst ? ' (' + esc(X.nomeInst) + ')' : ''}` : '💬 Perguntar à Legislação';
    const ex = S.modo === 'carreira' ? 'ex.: quantos dias de férias tenho? qual é o prazo para a defesa num processo disciplinar?' : 'ex.: um indivíduo partiu o vidro de um carro e levou uma mala que estava lá dentro. Que crime é e qual a natureza?';
    const conv = S.msgs.map((m) => m.papel === 'u'
      ? `<div class="lgc-u"><div>${esc(m.texto)}</div>${m.env !== m.texto ? `<small>🔒 Enviado assim: ${marcas(m.env)}</small>` : ''}</div>`
      : `<div class="lgc-ia">${htmlResp(m)}</div>`).join('');
    const nG = (S.lista || []).length;
    const temResp = S.msgs.some((m) => m.papel === 'ia');
    return `<div class="card-title" style="margin:0 0 4px 0;">${titulo}</div>
      ${nG || S.id ? `<div class="lgc-topo"><button type="button" class="btn btn-neutral btn-sm" onclick="LegChat.verLista()">📁 Conversas guardadas (${nG})</button>${S.id ? `<span class="lgc-gd">💾 Guardada: «${esc(S.titulo)}»</span>` : ''}</div>` : ''}
      <div class="lg-aviso">🤖 Resposta de apoio, gerada automaticamente a partir dos artigos da app: <b>confirme sempre no texto da lei</b> (toque nos artigos). <b>Não escreva dados pessoais</b> (use «o suspeito», «a vítima», «o filho»…): o texto é enviado tal como está e pode ser usado pelo fornecedor do serviço para melhorar os seus produtos. Se precisar de escrever dados, ligue o 🔒 (a app troca nomes, NIF, documentos, matrículas, moradas e telefones por marcas antes de enviar). A conversa só fica guardada se tocar em «💾 Guardar conversa» (só neste telemóvel, nunca no servidor).</div>
      <div class="lgc-conv">${conv || `<div class="lg-sub">Descreva o caso ou faça a pergunta. A resposta junta o crime, o artigo, a natureza, a pena e o procedimento, e diz se faltar algum facto.</div>`}</div>
      ${S.aEnviar ? '<div class="lgc-esp">⏳ A procurar nos artigos e a preparar a resposta (pode levar até 30 segundos)…</div>' : ''}
      ${S.erro ? `<div class="lg-aviso lgc-erro">⚠️ ${esc(S.erro)}${S.repetir && S.rascunho && !S.aEnviar ? '<div style="margin-top:8px;"><button type="button" class="btn btn-neutral btn-sm" onclick="LegChat.tentarDeNovo()">🔁 Tentar de novo</button></div>' : ''}</div>` : ''}
      <textarea id="lgChatQ" class="lg-q lgc-q" rows="3" placeholder="${esc(ex)}" oninput="LegChat.escrever(this.value)" ${S.aEnviar ? 'disabled' : ''}>${esc(S.rascunho)}</textarea>
      <label class="lgc-cad"><input type="checkbox" ${C.marcasLigadas() ? 'checked' : ''} onchange="LegChat.alternarMarcas(this.checked)" /> 🔒 Trocar nomes e dados pessoais por marcas antes de enviar</label>
      <div id="lgChatPrev" class="lgc-prev">${htmlPrevia(S.rascunho)}</div>
      <div class="lg-topo lgc-bt">
        <button type="button" class="btn btn-primary" onclick="LegChat.enviar(document.getElementById('lgChatQ').value)" ${S.aEnviar ? 'disabled' : ''}>📨 Enviar</button>
        ${temResp && !S.aEnviar ? (S.id ? '' : '<button type="button" class="btn btn-neutral" onclick="LegChat.guardar()">💾 Guardar conversa</button>')
          + '<button type="button" class="btn btn-neutral" onclick="LegChat.abrirMenu(\'atual\')">📤 Partilhar</button>' : ''}
        ${S.msgs.length ? '<button type="button" class="btn btn-neutral" onclick="LegChat.limpar(); lgRenderizar();">🗑️ Nova conversa</button>' : ''}
        <button type="button" class="btn btn-neutral" onclick="lgVoltar()">↩️ Voltar</button>
      </div>
      ${S.menu === 'atual' ? htmlMenu('') : ''}`;
  };

  // ---------- 💾 Conversas guardadas (só no telemóvel) ----------
  const temArmazem = () => typeof window.carregarConversasChat === 'function' && typeof window.gravarConversasChat === 'function';
  let aLer = null;
  function carregarLista() {
    if (aLer) return aLer;
    if (!temArmazem()) { S.lista = []; return Promise.resolve(); }
    aLer = window.carregarConversasChat().then((l) => {
      S.bloqueado = l === null; S.lista = Array.isArray(l) ? l.slice() : [];
      if (S.id && !S.lista.some((c) => c && c.id === S.id)) { S.id = null; S.titulo = ''; }   // foi apagada (prazo ou noutro sítio)
    }).catch(() => { S.lista = []; }).finally(() => { aLer = null; desenhar(); });
    return aLer;
  }
  C.recarregar = () => { S.lista = null; return carregarLista(); };
  const tituloDe = (msgs) => { const u = (msgs.find((m) => m.papel === 'u') || {}).texto || 'Conversa'; const t = u.replace(/\s+/g, ' ').trim(); return t.length > 70 ? t.slice(0, 67) + '…' : t; };
  const copia = (o) => JSON.parse(JSON.stringify(o));
  async function gravarLista(lista) {
    if (!temArmazem()) return false;
    const ok = await window.gravarConversasChat(lista);
    if (ok) S.lista = lista;
    return ok;
  }
  async function guardarAtual(calado) {
    if (!temArmazem() || !S.msgs.some((m) => m.papel === 'ia')) return false;
    if (S.lista === null) await carregarLista();
    if (S.bloqueado) { if (!calado && window.mostrarToast) window.mostrarToast('Abra primeiro os registos (impressão digital ou palavra-passe).'); return false; }
    const agora = Date.now(), lista = (S.lista || []).slice();
    const i = S.id ? lista.findIndex((c) => c && c.id === S.id) : -1;
    const base = i >= 0 ? lista[i] : { id: 'cv_' + agora.toString(36) + Math.random().toString(36).slice(2, 6), titulo: S.titulo || tituloDe(S.msgs), criadoEm: agora,
      spAte: typeof window.prazoConversaChat === 'function' ? window.prazoConversaChat() || undefined : undefined };
    const c = Object.assign({}, base, { modo: S.modo, msgs: copia(S.msgs), mapa: copia(S.mapa), atualizadoEm: agora });
    if (!c.spAte) delete c.spAte;
    if (i >= 0) lista[i] = c; else lista.unshift(c);
    const ok = await gravarLista(lista);
    if (ok) { S.id = c.id; S.titulo = c.titulo; S.criadoEm = c.criadoEm; }
    if (!calado && window.mostrarToast) window.mostrarToast(ok ? (c.spAte ? '💾 Conversa guardada neste telemóvel (modo só preencher: é apagada no fim do prazo).' : '💾 Conversa guardada neste telemóvel.') : 'Não foi possível guardar a conversa.');
    desenhar();
    return ok;
  }
  C.guardar = () => guardarAtual(false);
  C.verLista = () => { S.vista = 'lista'; S.menu = ''; S.editar = ''; C.recarregar(); desenhar(); window.scrollTo && window.scrollTo(0, 0); };
  C.voltarChat = () => { S.vista = 'chat'; S.menu = ''; S.editar = ''; desenhar(); };
  C.abrir = function (id) {
    const c = (S.lista || []).find((x) => x && x.id === id); if (!c || S.aEnviar) return;
    S.modo = c.modo === 'carreira' ? 'carreira' : 'geral';
    if (typeof window.lgChatModo === 'function') window.lgChatModo(S.modo);
    S.msgs = copia(c.msgs || []); S.mapa = c.mapa ? copia(c.mapa) : C.novoMapa();
    S.id = c.id; S.titulo = c.titulo || ''; S.criadoEm = c.criadoEm || 0;
    S.erro = ''; S.rascunho = ''; S.vista = 'chat'; S.menu = ''; S.editar = '';
    desenhar(); window.scrollTo && window.scrollTo(0, 0);
  };
  C.abrirMenu = (k) => { S.menu = S.menu === k ? '' : k; S.editar = ''; desenhar(); };
  C.editarNome = (id) => { S.editar = S.editar === id ? '' : id; S.menu = ''; desenhar(); setTimeout(() => { const e = document.getElementById('lgcNome'); if (e) { e.focus(); e.select(); } }, 50); };
  C.renomear = async function (id, valor) {
    const t = String(valor || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!t) { if (window.mostrarToast) window.mostrarToast('O nome não pode ficar vazio.'); return; }
    const lista = (S.lista || []).map((c) => (c && c.id === id ? Object.assign({}, c, { titulo: t }) : c));
    if (await gravarLista(lista)) { if (S.id === id) S.titulo = t; S.editar = ''; desenhar(); }
  };
  C.apagar = function (id) {
    const c = (S.lista || []).find((x) => x && x.id === id); if (!c) return;
    const fazer = async () => {
      if (await gravarLista((S.lista || []).filter((x) => x && x.id !== id))) {
        if (S.id === id) { S.id = null; S.titulo = ''; }
        if (window.mostrarToast) window.mostrarToast('Conversa apagada deste telemóvel.');
        desenhar();
      }
    };
    if (typeof window.abrirModalConfirmar === 'function') window.abrirModalConfirmar('Apagar conversa', `A conversa «${c.titulo || 'Conversa'}» vai ser apagada deste telemóvel. Não é possível desfazer (só por cópia de segurança).`, 'Apagar', fazer);
    else fazer();
  };
  const dataPT = (t) => { try { return new Date(t).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }); } catch (_) { return ''; } };
  const nomeModo = (m) => (m === 'carreira' ? '👮 Carreira e disciplina' : '📚 Legislação');
  function htmlMenu(id) {
    return `<div class="lgc-menu">📤 Partilhar como:
      <button type="button" class="btn btn-neutral btn-sm" onclick="LegChat.partilhar('${esc(id)}','texto')">📝 Texto</button>
      <button type="button" class="btn btn-neutral btn-sm" onclick="LegChat.partilhar('${esc(id)}','pdf')">📄 PDF</button></div>`;
  }
  function htmlLista() {
    const l = S.lista || [];
    const falta = (c) => { if (!c.spAte) return ''; const min = Math.max(1, Math.ceil((c.spAte - Date.now()) / 60000)); return ` · ⏳ apagada daqui a ${min < 60 ? min + ' min' : Math.floor(min / 60) + ' h' + (min % 60 ? ' ' + (min % 60) + ' min' : '')}`; };
    const itens = l.filter(Boolean).map((c) => {
      const nP = (c.msgs || []).filter((m) => m.papel === 'u').length;
      return `<div class="lgc-g">
        ${S.editar === c.id
          ? `<input id="lgcNome" class="lg-q" type="text" maxlength="120" value="${esc(c.titulo)}" onkeydown="if(event.key==='Enter')LegChat.renomear('${esc(c.id)}',this.value)" />
             <div class="lg-topo lgc-bt"><button type="button" class="btn btn-primary btn-sm" onclick="LegChat.renomear('${esc(c.id)}',document.getElementById('lgcNome').value)">Guardar nome</button><button type="button" class="btn btn-neutral btn-sm" onclick="LegChat.editarNome('')">Cancelar</button></div>`
          : `<button type="button" class="lgc-gt" onclick="LegChat.abrir('${esc(c.id)}')"><b>${esc(c.titulo || 'Conversa')}</b><small>${nomeModo(c.modo)} · ${esc(dataPT(c.atualizadoEm || c.criadoEm))} · ${nP} pergunta(s)${falta(c)}</small></button>
             <div class="lg-topo lgc-bt">
               <button type="button" class="btn btn-neutral btn-sm" onclick="LegChat.abrir('${esc(c.id)}')">▶️ Abrir e continuar</button>
               <button type="button" class="btn btn-neutral btn-sm" onclick="LegChat.editarNome('${esc(c.id)}')">✏️ Nome</button>
               <button type="button" class="btn btn-neutral btn-sm" onclick="LegChat.abrirMenu('${esc(c.id)}')">📤 Partilhar</button>
               <button type="button" class="btn btn-neutral btn-sm" onclick="LegChat.apagar('${esc(c.id)}')">🗑️ Apagar</button>
             </div>${S.menu === c.id ? htmlMenu(c.id) : ''}`}
      </div>`;
    }).join('');
    return `<div class="card-title" style="margin:0 0 4px 0;">📁 Conversas guardadas</div>
      <div class="lg-sub">Ficam só neste telemóvel (protegidas como os registos), entram na cópia de segurança e seguem as regras de apagar dos registos. Nunca vão para o servidor.</div>
      ${S.bloqueado ? '<div class="lg-aviso">Abra primeiro os registos (impressão digital ou palavra-passe) para ver as conversas guardadas.</div>' : ''}
      <div class="lgc-lista">${itens || (S.bloqueado ? '' : '<div class="lg-sub">Ainda não guardou nenhuma conversa. Depois de uma resposta, toque em «💾 Guardar conversa».</div>')}</div>
      <div class="lg-topo lgc-bt"><button type="button" class="btn btn-neutral" onclick="LegChat.voltarChat()">↩️ Voltar ao chat</button></div>`;
  }

  // ---------- 📤 Partilhar (texto ou PDF), com os dados reais ----------
  // Linhas da conversa: { t: texto, b: negrito, s: espaço antes }
  function linhasConversa(c) {
    const X = ctx(), mapa = c.mapa || C.novoMapa(), R = (t) => C.repor(t, mapa);
    const ref = (id) => { const i = id.indexOf(':'); const lei = id.slice(0, i), a = i > 0 && X.B.leis[lei] && X.M.artigo(X.B, lei, id.slice(i + 1)); return a ? `${X.B.leis[lei].info.curto} ${a.num}` : id; };
    const L = [{ t: `💬 Perguntar à Legislação — ${c.titulo || tituloDe(c.msgs || [])}`, b: 1 },
      { t: `${nomeModo(c.modo)} · ${dataPT(c.atualizadoEm || c.criadoEm || Date.now())}` },
      { t: '⚠️ Resposta de apoio, gerada automaticamente a partir dos artigos da app: confirmar sempre no texto da lei. A decisão é da responsabilidade do utilizador.' }];
    (c.msgs || []).forEach((m) => {
      if (m.papel === 'u') { L.push({ t: '👤 Pergunta', b: 1, s: 1 }, { t: m.texto }); return; }
      const r = m.resp || {};
      L.push({ t: '💬 Resposta', b: 1, s: 1 });
      if (r.tipo === 'nao_encontrei') L.push({ t: '🔎 Não encontrei nos artigos da app uma resposta segura.' });
      if (r.texto) L.push({ t: R(r.texto) });
      if (r.perguntas && r.perguntas.length) { L.push({ t: '❓ Para responder, preciso de saber:', b: 1 }); r.perguntas.forEach((q) => L.push({ t: '• ' + R(q) })); }
      const conf = (r.enquadramento || []).length ? C.conferir(X, r.enquadramento, m.caso) : [];
      (r.enquadramento || []).forEach((e, i) => {
        L.push({ t: '⚖️ ' + R(e.crime) + (e.artigo ? ` (${R(e.artigo)})` : ''), b: 1 });
        if (e.natureza) L.push({ t: 'Natureza: ' + R(e.natureza) });
        if (e.pena) L.push({ t: 'Pena: ' + R(e.pena) });
        (conf[i] || []).forEach((c) => L.push({ t: c.x }));
        if (e.notas) L.push({ t: R(e.notas) });
      });
      if (r.procedimento && r.procedimento.length) { L.push({ t: '📋 Procedimento', b: 1 }); r.procedimento.forEach((p, i) => L.push({ t: `${i + 1}. ${R(p)}` })); }
      const arts = (r.artigos || []).filter((id) => id.indexOf(':') > 0);
      if (arts.length) L.push({ t: '📖 Artigos em que se baseou: ' + arts.map(ref).join(', ') });
      const cam = C.caminho(X, m);
      if (cam.length) { L.push({ t: '🧭 Como chegou à resposta', b: 1 }); cam.forEach((c, i) => L.push({ t: `${i + 1}. ${R(c.artigo)}: ${R(c.passo)}${c.aviso ? ' ' + c.aviso : ''}` })); }
      if (r.reserva) L.push({ t: '⚡ Resposta do modo de reserva: confirmar com mais cuidado no texto da lei.' });
    });
    return L;
  }
  C.textoConversa = (c) => linhasConversa(c).map((l) => (l.s ? '\n' : '') + l.t).join('\n');
  // O PDF usa as letras normais (sem emojis)
  const semEmoji = (t) => String(t || '').replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{27BF}\u{2B00}-\u{2BFF}\uFE0F\u200D]/gu, '')
    .replace(/[^\x00-\xFF‘’“”–—…€•]/g, '').replace(/^\s+/, '');
  C.pdfConversa = function (c) {
    const J = window.jspdf && window.jspdf.jsPDF; if (!J) throw new Error('pdf');
    const doc = new J({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const W = 210, M = 18, LARG = W - 2 * M, BAIXO = 280;
    let y = 20;
    linhasConversa(c).forEach((l, i) => {
      const tam = i === 0 ? 13 : l.b ? 10.5 : 10, alt = tam * 0.3528 * 1.45;
      if (l.s) y += 3;
      doc.setFont('helvetica', l.b ? 'bold' : 'normal'); doc.setFontSize(tam); doc.setTextColor(i === 1 || i === 2 ? 90 : 0);
      doc.splitTextToSize(semEmoji(l.t), LARG).forEach((t) => { if (y > BAIXO) { doc.addPage(); y = 18; } doc.text(t, M, y); y += alt; });
      if (i === 2) { y += 1; doc.setDrawColor(160); doc.setLineWidth(0.2); doc.line(M, y, W - M, y); y += 5; }
    });
    return doc.output('blob');
  };
  C.partilhar = async function (id, formato) {
    const c = id ? (S.lista || []).find((x) => x && x.id === id) : { titulo: S.titulo || tituloDe(S.msgs), modo: S.modo, msgs: S.msgs, mapa: S.mapa, criadoEm: S.criadoEm || Date.now(), atualizadoEm: Date.now() };
    if (!c) return;
    S.menu = ''; desenhar();
    const titulo = 'Perguntar à Legislação — ' + (c.titulo || 'Conversa');
    try {
      if (formato === 'pdf') {
        const d = new Date(c.atualizadoEm || Date.now()), dia = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const blob = C.pdfConversa(c);
        if (typeof window.entregarFicheiroGerado === 'function') await window.entregarFicheiroGerado(blob, `conversa_legislacao_${dia}.pdf`, 'application/pdf', titulo, 'share');
      } else if (typeof window.partilharTextoSimples === 'function') await window.partilharTextoSimples(titulo, C.textoConversa(c));
    } catch (e) { console.warn('Partilhar conversa', e); if (window.mostrarToast) window.mostrarToast('Não foi possível partilhar a conversa.'); }
  };
  // Mostra, enquanto escreve, o que vai ser enviado (com as marcas)
  function htmlPrevia(t) {
    if (!t || !t.trim() || !C.marcasLigadas()) return '';
    const m = C.anonimizar(t, JSON.parse(JSON.stringify(S.mapa)));
    return m !== t ? `🔒 Vai ser enviado assim: ${marcas(m)}` : '';
  }
  let tempo = null;
  C.escrever = function (v) {
    S.rascunho = v; clearTimeout(tempo);
    tempo = setTimeout(() => { const el = document.getElementById('lgChatPrev'); if (el) el.innerHTML = htmlPrevia(S.rascunho); }, 250);
  };
  const desenhar = () => { if (typeof window.lgRenderizar === 'function') window.lgRenderizar(); };

  raiz.LegChat = C;
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
