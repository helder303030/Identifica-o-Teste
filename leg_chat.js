/* SIP — 📚 Legislação: 💬 Perguntar à Legislação (chat).
   Ficheiro à parte (carregado só quando se abre o chat); usa o motor das leis (legislacao.js: LEG).
   1) A app procura nas leis do telemóvel os artigos ligados à pergunta (palavras, remissões e natureza);
   2) troca os dados pessoais por marcas ([NOME 1], [NIF 1], [MATRÍCULA 1]…) — os dados reais não saem do telemóvel;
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
    [/\b(marido|mulher|esposa|companheir\w*|namorad\w*|ex-\w+|cônjuge|filhos?|pais|mãe|pai)\b/i, 'violência doméstica'],
    [/\b(álcool|alcool|bêbad\w*|embriag\w*|alcoolizad\w*|taxa|g\/l|alcoolímetro|sopr\w*)\b/i, 'condução estado embriaguez taxa alcool sangue'],
    [/\b(navalha|faca|canivete|soqueira|bastão|taser|arma|pistola|caçadeira|munições?)\b/i, 'arma branca proibida detenção uso porte'],
    [/\b(droga|haxixe|erva|canábis|cannabis|cocaína|heroína|liamba|pólen|ecstasy|mdma|estupefac\w*|traficante|dealer)\b/i, 'estupefacientes tráfico consumo'],
    [/\b(carta|habilitação|habilitado|licença de condução)\b/i, 'condução sem habilitação legal'],
    [/\b(matou|mataram|morto|morte|assassin\w*)\b/i, 'homicídio'],
    [/\b(fugiu|fuga|desobedec\w*|não parou|recusou)\b/i, 'desobediência'],
    [/\b(identific\w*|documentos?|cartão de cidadão|bilhete de identidade)\b/i, 'identificação suspeito'],
    [/\b(deten\w*|detid\w*|prend\w*|preso|algem\w*)\b/i, 'detenção flagrante delito'],
    [/\b(queixa|participação|participar)\b/i, 'queixa procedimento criminal depende'],
    [/\b(menor|criança|jovem de \d+|anos de idade)\b/i, 'menor idade'],
    [/\b(casa|residência|entrou|invadiu|arrombou)\b/i, 'violação domicílio introdução lugar vedado'],
    [/\b(burla|enganou|esquema|fraude|mbway|mb way|phishing)\b/i, 'burla engano prejuízo patrimonial'],
    [/\b(barulho|ruído|música alta|festa)\b/i, 'ruído vizinhança'],
    [/\b(polícia|agente|militar|autoridade)\b/i, 'resistência coação funcionário autoridade pública']
  ];
  C.expandir = (texto) => TERMOS.filter(([rx]) => rx.test(texto)).map(([, t]) => t).join(' ');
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
  C.paraEnvio = (B, M, arts) => arts.map((a) => ({ id: a.lei + ':' + a.k, ref: refArt(B, M, a), tit: a.tit || '', texto: textoArt(a) }));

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
    sessao: 'A sessão terminou. Entre de novo na app.',
    conta: 'Esta conta não está ativa.',
    chave: 'A chave do serviço não é válida (o administrador deve confirmar no Painel).',
    grande: 'A pergunta é demasiado longa. Escreva-a de forma mais curta.',
    vazia: 'O serviço não deu resposta. Tente de novo.',
    tempo: 'O serviço demorou demasiado. Tente de novo (se a conversa já for longa, toque em «Nova conversa»).',
    servico: 'Não foi possível obter resposta. Tente de novo daqui a pouco.'
  };
  C.ERROS = ERROS;
  // Pode ser trocado nos testes
  C.pedir = async function (corpo) {
    let ligada = ''; try { ligada = localStorage.getItem('sip_ia_chave') || ''; } catch (_) {}
    if (!ligada) throw new Error('semchave');
    if (typeof chatPermitido === 'function' && !chatPermitido()) throw new Error('semacesso');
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

  // ---------- Conversa ----------
  // id / titulo / criadoEm: conversa guardada aberta; vista: 'chat' | 'lista'; lista: conversas guardadas (null = por ler)
  const S = { modo: 'geral', msgs: [], mapa: C.novoMapa(), aEnviar: false, erro: '', rascunho: '', id: null, titulo: '', criadoEm: 0, vista: 'chat', lista: null, bloqueado: false, menu: '', editar: '' };
  C.estado = () => S;
  C.limpar = function (modo) { S.modo = modo || S.modo; S.msgs = []; S.mapa = C.novoMapa(); S.aEnviar = false; S.erro = ''; S.rascunho = ''; S.id = null; S.titulo = ''; S.criadoEm = 0; S.vista = 'chat'; S.menu = ''; S.editar = ''; };
  const ctx = () => window.lgChatCtx();
  const filtroDe = (X) => (S.modo === 'carreira' ? X.eCarr : X.naoCarr);

  C.enviar = async function (texto) {
    texto = String(texto || '').trim();
    if (!texto || S.aEnviar) return;
    const X = ctx(); const { B, M } = X; const filtro = filtroDe(X);
    if (S.modo === 'carreira' && !B.ordem.some(filtro)) { S.erro = 'Não há documentos da Carreira e disciplina (escolha a instituição em Definições → Dados profissionais).'; desenhar(); return; }
    const env = C.anonimizar(texto, S.mapa);
    S.msgs.push({ papel: 'u', texto, env }); S.aEnviar = true; S.erro = ''; S.rascunho = '';
    desenhar();
    try {
      // Os artigos procuram-se com o texto real (não sai do telemóvel) de toda a conversa do utilizador
      // Os artigos procuram-se pela última pergunta; se for curta («e se fosse de noite?»), junta as anteriores
      const us = S.msgs.filter((m) => m.papel === 'u').map((m) => m.texto);
      const ultima = us[us.length - 1];
      const conversa = ultima.split(/\s+/).length < 8 ? us.slice(-3).join('\n') : ultima;
      let arts = C.recolher(B, M, conversa, filtro, []);
      const leis = B.ordem.filter(filtro).map((id) => { const i = B.leis[id].info; return i.curto && i.curto !== i.nome ? `${i.curto} = ${i.nome}` : i.nome; });
      const msgs = S.msgs.slice(-7).map((m) => ({ papel: m.papel, texto: m.env }));
      const corpo = () => ({ modo: S.modo, mensagens: msgs, artigos: C.paraEnvio(B, M, arts), leis });
      let r = await C.pedir(corpo());
      // A resposta pediu artigos que não foram enviados: junta-os e pergunta outra vez (uma vez)
      if (r.precisa && r.precisa.length) {
        const antes = new Set(arts.map((a) => a.lei + ':' + a.k));
        const mais = C.recolher(B, M, conversa, filtro, r.precisa).filter((a) => !antes.has(a.lei + ':' + a.k));
        const pedidos = []; r.precisa.forEach((q) => M.irArtigo(B, q, filtro).slice(0, 1).forEach((a) => { if (!antes.has(a.lei + ':' + a.k)) pedidos.push(a); }));
        const novos = pedidos.concat(mais.filter((a) => !pedidos.includes(a))).slice(0, 10);
        if (novos.length) { arts = novos.concat(arts).slice(0, 40); r = await C.pedir(corpo()); }
      }
      // Na conversa que volta ao servidor, a resposta vai resumida (menos texto = mais rápido)
      const resumo = [r.texto, ...(r.perguntas || []).map((q) => 'Pergunta: ' + q), ...(r.enquadramento || []).map((e) => `${e.crime} (${e.artigo}) — natureza: ${e.natureza}`)].filter(Boolean).join('\n');
      S.msgs.push({ papel: 'ia', resp: r, env: resumo.slice(0, 2500) || '(sem texto)', lidos: arts.map((a) => a.lei + ':' + a.k) });
      if (S.id) guardarAtual(true);   // conversa já guardada: a resposta nova também fica guardada
    } catch (e) {
      S.erro = ERROS[e && e.message] || ERROS.servico;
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
    if (r.enquadramento && r.enquadramento.length) h += r.enquadramento.map((e) => `<div class="lgc-e"><b>${real(e.crime)}</b>${e.artigo ? ` <small>(${real(e.artigo)})</small>` : ''}
      ${e.natureza ? `<div class="lgc-nat">⚖️ Natureza: ${real(e.natureza)}</div>` : ''}${e.pena ? `<div>📏 ${real(e.pena)}</div>` : ''}${e.notas ? `<div class="lgc-n">${real(e.notas)}</div>` : ''}</div>`).join('');
    if (r.procedimento && r.procedimento.length) h += `<div class="lgc-h">📋 Procedimento</div><ol class="lgc-l">${r.procedimento.map((p) => `<li>${real(p)}</li>`).join('')}</ol>`;
    // Artigos em que a resposta se baseou (só os que existem na app); os outros enviados ficam numa lista à parte
    const existe = (id) => { const i = id.indexOf(':'); return i > 0 && X.B.leis[id.slice(0, i)] && X.M.artigo(X.B, id.slice(0, i), id.slice(i + 1)); };
    const chip = (id) => { const a = existe(id); return a ? `<button type="button" class="lg-chip" onclick="lgIr('${esc(a.lei)}','${esc(a.k)}')">${esc(X.B.leis[a.lei].info.curto)} ${esc(a.num)}</button>` : ''; };
    const usados = (r.artigos || []).filter(existe);
    if (usados.length) h += `<div class="lgc-h">📖 Artigos em que se baseou (toque para ler)</div><div class="lg-chips">${usados.map(chip).join('')}</div>`;
    const outros = (m.lidos || []).filter((id) => !usados.includes(id));
    if (outros.length) h += `<details class="lg-det"><summary>Outros artigos enviados (${outros.length})</summary><div class="lg-chips">${outros.map(chip).join('')}</div></details>`;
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
      <div class="lg-aviso">🤖 Resposta de apoio, gerada automaticamente a partir dos artigos da app: <b>confirme sempre no texto da lei</b> (toque nos artigos). Antes de enviar, a app troca nomes, NIF, documentos, matrículas, moradas e telefones por marcas ([NOME 1]…); mesmo assim, evite escrever dados pessoais. O texto enviado (já com as marcas) pode ser usado pelo fornecedor do serviço para melhorar os seus produtos. A conversa só fica guardada se tocar em «💾 Guardar conversa» (só neste telemóvel, nunca no servidor).</div>
      <div class="lgc-conv">${conv || `<div class="lg-sub">Descreva o caso ou faça a pergunta. A resposta junta o crime, o artigo, a natureza, a pena e o procedimento, e diz se faltar algum facto.</div>`}</div>
      ${S.aEnviar ? '<div class="lgc-esp">⏳ A procurar nos artigos e a preparar a resposta (pode levar até 30 segundos)…</div>' : ''}
      ${S.erro ? `<div class="lg-aviso lgc-erro">⚠️ ${esc(S.erro)}</div>` : ''}
      <textarea id="lgChatQ" class="lg-q lgc-q" rows="3" placeholder="${esc(ex)}" oninput="LegChat.escrever(this.value)" ${S.aEnviar ? 'disabled' : ''}>${esc(S.rascunho)}</textarea>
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
      (r.enquadramento || []).forEach((e) => {
        L.push({ t: '⚖️ ' + R(e.crime) + (e.artigo ? ` (${R(e.artigo)})` : ''), b: 1 });
        if (e.natureza) L.push({ t: 'Natureza: ' + R(e.natureza) });
        if (e.pena) L.push({ t: 'Pena: ' + R(e.pena) });
        if (e.notas) L.push({ t: R(e.notas) });
      });
      if (r.procedimento && r.procedimento.length) { L.push({ t: '📋 Procedimento', b: 1 }); r.procedimento.forEach((p, i) => L.push({ t: `${i + 1}. ${R(p)}` })); }
      const arts = (r.artigos || []).filter((id) => id.indexOf(':') > 0);
      if (arts.length) L.push({ t: '📖 Artigos em que se baseou: ' + arts.map(ref).join(', ') });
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
    if (!t || !t.trim()) return '';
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
