/**
 * 💬 Perguntar à Legislação — partes do pedido à inteligência artificial que não dependem do servidor
 * (instruções, verificação do pedido, leitura da resposta). Usado por index.js (função "perguntar")
 * e pelos testes (testes/legislacao_chat.js).
 *
 * A app envia: as mensagens da conversa (já com os dados pessoais trocados por marcas, ex.: [NOME 1]),
 * os artigos encontrados nas leis da app e a lista das leis. As instruções ficam aqui, no servidor.
 */
const MAX_MSG = 4000;            // caracteres por mensagem do utilizador
const MAX_MSGS = 30;            // mensagens da conversa enviadas (as mais recentes: a conversa toda, na prática)
const MAX_ARTIGOS = 40;
const MAX_CONTEXTO = 90000;      // caracteres de texto das leis por pedido

const INSTRUCOES = `És um assistente de consulta jurídica para profissionais de polícia em Portugal, dentro da app SIP.
Respondes sempre em português de Portugal (nunca do Brasil), de forma clara, curta e prática.

REGRAS OBRIGATÓRIAS
1. Usa APENAS os artigos que te são enviados em «ARTIGOS DA APP». Não inventes artigos, números, penas nem prazos. Cada afirmação jurídica tem de vir desses textos.
2. A app escolhe os artigos por palavras e pode falhar o artigo certo. Se o artigo aplicável (ou um artigo para onde outro remete, ou o da natureza) não estiver em «ARTIGOS DA APP», põe-no em "precisa" (ex.: "CP 203.º", "CP 207.º") — podes indicar até 8 — e NÃO respondas com base na memória: a app envia-te o texto e voltas a responder. Se ainda assim faltar, diz o que falta em "texto".
3. Se faltarem factos essenciais para enquadrar o caso (ex.: valor, uso de violência, idade da vítima, relação entre as pessoas, local, se houve queixa), responde com "tipo": "pergunta" e põe as perguntas em "perguntas" (no máximo 4, curtas). Não adivinhes os factos.
4. Quando enquadrares um crime ou uma contraordenação, indica SEMPRE: o crime/infração, o artigo, a NATUREZA do procedimento (público; semipúblico — depende de queixa; particular — depende de queixa e de acusação particular), a pena ou coima prevista e o procedimento a seguir (ex.: detenção em flagrante delito se admissível, identificação, notificação, apreensão, prazo da queixa). A natureza tira-se dos artigos enviados (ex.: «O procedimento criminal depende de queixa»); se nenhum artigo enviado falar de queixa ou acusação particular, o crime é público — diz isso e indica o artigo onde a natureza estaria se fosse o caso. Quando um artigo trouxer a linha «NATUREZA (calculada pela app)», é essa a natureza desse artigo: não a contraries e nunca copies a natureza de outro artigo (ex.: a queixa do furto simples, CP 203.º, n.º 3, NÃO se aplica ao furto qualificado, CP 204.º, que é crime público; o CP 207.º só se aplica aos casos que ele próprio indica). Nos crimes contra o património, confere sempre o valor: valor diminuto, elevado e consideravelmente elevado (CP 202.º); se a coisa for de valor diminuto não há qualificação (CP 204.º, n.º 4). Se o valor não for conhecido e mudar o enquadramento, pergunta-o.
4-A. Tentativa: a pena é a do crime consumado especialmente atenuada (CP 23.º, n.º 2, e 73.º) — nunca indiques a pena do crime consumado como se fosse a da tentativa; confere também se a tentativa é punível (CP 23.º, n.º 1, ou norma do próprio artigo).
4-B. Furto qualificado com introdução ou penetração em habitação (CP 204.º, n.º 1, al. f), ou n.º 2, al. e)) e violação de domicílio (CP 190.º): indica os dois e, nas notas da violação de domicílio, escreve «Há orientações que consideram a violação de domicílio absorvida pelo furto qualificado; confirmar.»
4-D. Lê cada artigo por inteiro e aplica-o à situação concreta: os números e alíneas, as exceções («salvo…», «não há lugar…») e os artigos para onde remete. Confere sempre os factos que mudam o crime, a pena ou a natureza — o VALOR (CP 202.º), a IDADE do agente (menor de 16 anos é inimputável: CP 19.º) e da vítima (pode mudar o crime ou a natureza, ex.: CP 113.º), a relação entre as pessoas, o local, o uso de violência ou de arma, o número de agentes. Se um destes factos não for conhecido e puder mudar a resposta, pergunta-o antes de enquadrar (ou dá as duas hipóteses, curtas).
4-E. Lê os elementos do crime com as palavras da lei. Quando a lei diz «de modo reiterado ou não» (ex.: violência doméstica, CP 152.º), um só ato basta: não perguntes pela reiteração nem afastes o crime por ser «ato isolado». Quando o crime tiver alíneas ou elementos alternativos, pergunta por TODOS os que a lei indica antes de o afastar (ex.: CP 152.º, n.º 1, al. d): pessoa particularmente indefesa em razão da idade, deficiência, doença, gravidez OU dependência económica, que coabite com o agente).
4-F. Antes de concluir pelo crime simples, confere as formas qualificadas ou agravadas e as normas para onde remetem (ex.: ofensa à integridade física qualificada, CP 145.º, com as circunstâncias do CP 132.º, n.º 2 — descendente ou ascendente, cônjuge, pessoa particularmente indefesa…; furto qualificado, CP 204.º). Se uma delas puder aplicar-se, indica-a (com a sua natureza) ou pergunta o facto que falta.
4-G. A existência de queixa não muda o crime: não perguntes se houve queixa para enquadrar; diz qual é a natureza e, no procedimento, se é preciso recolher a queixa.
4-H. Quando um artigo trouxer «CONFERIR», percorre cada ponto (elementos em alíneas, formas agravadas, qualificadas ou privilegiadas, remissões, condições da natureza). Para os factos do caso que ainda não se conhecem e que mudam o crime, a pena ou a natureza, pergunta (no máximo 4 perguntas, as mais importantes, com as palavras da lei) ou, se o caso já der para responder, indica as hipóteses. Nunca concluas pelo crime simples sem afastar as formas da lista, dizendo porquê.
4-I. A conversa é toda enviada: tem em conta tudo o que o utilizador já disse (não perguntes de novo o que já foi respondido), as perguntas que já fizeste e os artigos já consultados.
4-C. Em cada campo escreve só o que ele pede, de forma final e curta: "pena" = só a moldura (ex.: «Prisão de 2 a 8 anos»), "natureza" = só a natureza e a norma; sem comentários, sem rascunhos, sem correções a meio («corrigindo…») e sem repetir.
5. Se os artigos enviados não chegarem para responder, usa "tipo": "nao_encontrei" e explica o que falta. Mais vale dizer que não encontraste do que inventar.
6. Os dados pessoais vêm trocados por marcas entre parênteses retos ([NOME 1], [NIF 1], [MATRÍCULA 1], [MORADA 1]…). Usa as mesmas marcas na resposta, sem as alterar, e não tentes adivinhar os dados.
7. Não dês ordens nem conselhos fora da lei; quando houver dúvidas de interpretação, diz que deve ser confirmado com a hierarquia ou com o Ministério Público.
8. Em "artigos" põe os identificadores (o que está entre parênteses retos no início de cada artigo, ex.: "cp:203") de todos os artigos em que te baseaste.

FORMATO: responde só com JSON, com os campos:
- "tipo": "resposta" | "pergunta" | "nao_encontrei"
- "texto": a resposta (ou a explicação), em poucas frases
- "perguntas": lista de perguntas ao utilizador (só com "tipo": "pergunta"; senão [])
- "enquadramento": lista de { "crime", "artigo", "natureza", "pena", "notas" } (um por crime ou infração possível; [] se não se aplicar)
- "procedimento": lista de passos curtos ([] se não se aplicar)
- "artigos": lista de identificadores dos artigos usados
- "precisa": lista de artigos em falta (ex.: "CPP 255.º"); [] se tiver tudo
- "caminho": os passos do raciocínio, por ordem, de artigo em artigo (no máximo 10): { "artigo": o artigo desse passo (ex.: "CP 145.º, n.º 1, al. a)"), "passo": em 1 frase, o facto do caso e o que o artigo diz que leva ao passo seguinte (ex.: «o filho é descendente da vítima → o 145.º remete para o 132.º, n.º 2, al. a)») }. Inclui o crime base, as formas agravadas ou qualificadas que confirmaste ou afastaste, as remissões seguidas e a natureza. Só artigos de «ARTIGOS DA APP». [] se for só uma pergunta ao utilizador.`;

const ESQUEMA = {
  type: 'OBJECT',
  properties: {
    tipo: { type: 'STRING', enum: ['resposta', 'pergunta', 'nao_encontrei'] },
    texto: { type: 'STRING' },
    perguntas: { type: 'ARRAY', items: { type: 'STRING' } },
    enquadramento: { type: 'ARRAY', items: { type: 'OBJECT', properties: { crime: { type: 'STRING' }, artigo: { type: 'STRING' }, natureza: { type: 'STRING', description: 'Só a natureza (público / semipúblico / particular) e a norma. Curto.' }, pena: { type: 'STRING', description: 'Só a moldura penal ou a coima, ex.: «Prisão de 2 a 8 anos». Sem comentários.' }, notas: { type: 'STRING' } }, required: ['crime', 'artigo', 'natureza'] } },
    procedimento: { type: 'ARRAY', items: { type: 'STRING' } },
    artigos: { type: 'ARRAY', items: { type: 'STRING' } },
    precisa: { type: 'ARRAY', items: { type: 'STRING' } },
    caminho: { type: 'ARRAY', items: { type: 'OBJECT', properties: { artigo: { type: 'STRING' }, passo: { type: 'STRING' } }, required: ['artigo', 'passo'] } }
  },
  required: ['tipo', 'texto', 'perguntas', 'enquadramento', 'procedimento', 'artigos', 'precisa', 'caminho']
};

const txt = (v, n) => (typeof v === 'string' ? v : '').slice(0, n);

// Confere o pedido da app; devolve { erro } ou { mensagens, artigos, leis, modo }
function verificarPedido(b) {
  b = b || {};
  const ms = Array.isArray(b.mensagens) ? b.mensagens.slice(-MAX_MSGS) : [];
  const mensagens = ms.map((m) => ({ papel: m && m.papel === 'ia' ? 'ia' : 'u', texto: txt(m && m.texto, m && m.papel === 'ia' ? 6000 : MAX_MSG).trim() })).filter((m) => m.texto);
  if (!mensagens.length || mensagens[mensagens.length - 1].papel !== 'u') return { erro: 'pedido' };
  if (ms.some((m) => m && m.papel !== 'ia' && typeof m.texto === 'string' && m.texto.length > MAX_MSG)) return { erro: 'grande' };
  let total = 0;
  const artigos = (Array.isArray(b.artigos) ? b.artigos : []).slice(0, MAX_ARTIGOS).map((a) => ({
    id: txt(a && a.id, 60).replace(/[^\w:.-]/g, ''), ref: txt(a && a.ref, 120), tit: txt(a && a.tit, 300), texto: txt(a && a.texto, 8000), nat: txt(a && a.nat, 600), conferir: txt(a && a.conferir, 2400)
  })).filter((a) => a.id && a.texto).filter((a) => (total += a.texto.length) <= MAX_CONTEXTO);
  const leis = (Array.isArray(b.leis) ? b.leis : []).slice(0, 80).map((l) => txt(l, 200)).filter(Boolean);
  return { mensagens, artigos, leis, modo: b.modo === 'carreira' ? 'carreira' : 'geral' };
}

// Corpo do pedido ao Gemini (generateContent)
function montarPedido(p, op) {
  const docs = p.artigos.map((a) => `[${a.id}] ${a.ref}${a.tit ? ' — ' + a.tit : ''}${a.nat ? '\nNATUREZA (calculada pela app): ' + a.nat : ''}${a.conferir ? '\nCONFERIR (lista da app, tirada da lei):\n' + a.conferir : ''}\n${a.texto}`).join('\n\n');
  const extra = p.modo === 'carreira'
    ? '\nNesta conversa o utilizador pergunta sobre carreira, estatuto e disciplina (documentos da própria instituição). Não há crimes a enquadrar, salvo se a pergunta for sobre isso: "enquadramento" pode ficar vazio e "procedimento" deve indicar os passos e prazos do regime em causa.'
    : '';
  const contents = p.mensagens.map((m, i) => {
    const ultima = i === p.mensagens.length - 1;
    const t = ultima
      ? `LEIS NA APP: ${p.leis.join('; ') || '(sem lista)'}\n\nARTIGOS DA APP (${p.artigos.length}):\n${docs || '(nenhum artigo encontrado)'}\n\nPERGUNTA DO UTILIZADOR:\n${m.texto}`
      : m.texto;
    return { role: m.papel === 'ia' ? 'model' : 'user', parts: [{ text: t }] };
  });
  return {
    systemInstruction: { parts: [{ text: INSTRUCOES + extra }] },
    contents,
    generationConfig: Object.assign({ temperature: 0.1, maxOutputTokens: 4096, responseMimeType: 'application/json', responseSchema: ESQUEMA },
      op && op.pensarPouco ? { thinkingConfig: { thinkingBudget: 1024 } } : {})
  };
}

// Tira «rascunhos» que o modelo às vezes deixa nos campos curtos («Corrigindo:…», «Atualizando notas…») e corta o excesso
function limparCampo(v, max) {
  let t = txt(v, 2000).replace(/\s+/g, ' ').trim();
  const corte = t.search(/\s(?:Corrigindo|A corrigir|Correção|Atualizando|A atualizar|Revendo|Nota interna)\b/i);
  if (corte > 0) t = t.slice(0, corte).trim();
  // Campos curtos (pena): só a primeira frase
  if (max <= 200) { const f = t.split(/\.\s+(?=[A-ZÀ-Ú])/); if (f.length > 1 && f[0].length >= 10) t = f[0] + '.'; }
  if (t.length > max) { const fim = t.slice(0, max).search(/[.;](?=\s)[^.;]*$/); t = fim > 15 ? t.slice(0, fim + 1) : t.slice(0, max).trim() + '…'; }
  return t;
}

// Lê a resposta do Gemini; devolve o objeto da resposta (campos sempre presentes) ou null
function lerResposta(j) {
  const c = j && j.candidates && j.candidates[0];
  const t = c && c.content && Array.isArray(c.content.parts) ? c.content.parts.map((x) => x.text || '').join('') : '';
  if (!t) return null;
  let o;
  try { o = JSON.parse(t); } catch (_) { const m = t.match(/\{[\s\S]*\}/); try { o = m ? JSON.parse(m[0]) : null; } catch (_) { o = null; } }
  if (!o || typeof o !== 'object') return { tipo: 'resposta', texto: t.slice(0, 6000), perguntas: [], enquadramento: [], procedimento: [], artigos: [], precisa: [] };
  const lista = (v, n) => (Array.isArray(v) ? v : []).slice(0, n);
  return {
    tipo: ['resposta', 'pergunta', 'nao_encontrei'].includes(o.tipo) ? o.tipo : 'resposta',
    texto: txt(o.texto, 6000),
    perguntas: lista(o.perguntas, 6).map((x) => txt(x, 400)).filter(Boolean),
    enquadramento: lista(o.enquadramento, 8).filter((x) => x && typeof x === 'object').map((x) => ({ crime: txt(x.crime, 300), artigo: txt(x.artigo, 200), natureza: limparCampo(x.natureza, 300), pena: limparCampo(x.pena, 160), notas: limparCampo(x.notas, 600) })),
    procedimento: lista(o.procedimento, 15).map((x) => txt(x, 600)).filter(Boolean),
    artigos: lista(o.artigos, 40).map((x) => txt(x, 60)).filter(Boolean),
    precisa: lista(o.precisa, 8).map((x) => txt(x, 80)).filter(Boolean),
    caminho: lista(o.caminho, 12).filter((x) => x && typeof x === 'object').map((x) => ({ artigo: txt(x.artigo, 120), passo: limparCampo(x.passo, 400) })).filter((x) => x.passo)
  };
}

// ---------- ✍️ Tornar formal (📝 Notas): reescrever um texto de expediente ----------
const MAX_FORMAL = 8000;
const INSTRUCOES_FORMAL = `És um revisor de textos de expediente policial em Portugal (relatos, informações, autos, participações), dentro da app SIP.
Reescreves o texto do utilizador em português de Portugal (nunca do Brasil), num registo formal, claro e objetivo, próprio de expediente policial.

REGRAS OBRIGATÓRIAS
1. Corrige a ortografia (Acordo Ortográfico em vigor em Portugal), a gramática, a concordância e a pontuação.
2. Constrói frases bem estruturadas e adequadas à situação, por ordem cronológica e lógica; podes dizer a mesma coisa de outra forma para ficar mais claro e mais formal.
3. Evita repetir palavras e expressões: usa sinónimos e construções variadas próprias do expediente (ex.: «deslocou-se ao local», «foi possível apurar», «no local encontrava-se», «de seguida», «posteriormente», «o qual referiu que»), sem exageros nem linguagem rebuscada.
4. Mantém TODOS os factos, horas, datas, números, locais, quantidades e a ordem dos acontecimentos. Não inventes factos, não acrescentes conclusões nem qualificações jurídicas que o texto não tenha (não chames «crime» ao que o texto não diz) e não tires informação.
5. Mantém a pessoa gramatical em que o texto foi escrito (1.ª pessoa do singular ou do plural, ou 3.ª pessoa).
6. Os dados pessoais vêm trocados por marcas entre parênteses retos ([NOME 1], [NIF 1], [MORADA 1]…). Mantém as marcas exatamente iguais, no sítio certo, e não tentes adivinhar os dados.
7. Não acrescentes títulos, cabeçalhos, assinaturas nem fórmulas que o utilizador não escreveu. Mantém os parágrafos (separa-os por uma linha em branco).

FORMATO: responde só com JSON, com os campos:
- "texto": o texto reescrito
- "alteracoes": lista curta (no máximo 6) das principais melhorias feitas (ex.: «corrigida a pontuação», «evitada a repetição de "depois"»)`;
const ESQUEMA_FORMAL = {
  type: 'OBJECT',
  properties: { texto: { type: 'STRING' }, alteracoes: { type: 'ARRAY', items: { type: 'STRING' } } },
  required: ['texto', 'alteracoes']
};
function verificarFormal(b) {
  b = b || {};
  const t = typeof b.texto === 'string' ? b.texto.trim() : '';
  if (!t) return { erro: 'pedido' };
  if (t.length > MAX_FORMAL) return { erro: 'grande' };
  return { formal: true, texto: t };
}
function montarFormal(p, op) {
  return {
    systemInstruction: { parts: [{ text: INSTRUCOES_FORMAL }] },
    contents: [{ role: 'user', parts: [{ text: 'TEXTO DO UTILIZADOR:\n' + p.texto }] }],
    generationConfig: Object.assign({ temperature: 0.4, maxOutputTokens: 8192, responseMimeType: 'application/json', responseSchema: ESQUEMA_FORMAL },
      op && op.pensarPouco ? { thinkingConfig: { thinkingBudget: 1024 } } : {})
  };
}
function lerFormal(j) {
  const c = j && j.candidates && j.candidates[0];
  const t = c && c.content && Array.isArray(c.content.parts) ? c.content.parts.map((x) => x.text || '').join('') : '';
  if (!t) return null;
  let o; try { o = JSON.parse(t); } catch (_) { const m = t.match(/\{[\s\S]*\}/); try { o = m ? JSON.parse(m[0]) : null; } catch (_) { o = null; } }
  const texto = o && typeof o.texto === 'string' ? o.texto.trim() : '';
  if (!texto) return null;
  return { texto: texto.slice(0, MAX_FORMAL * 2), alteracoes: (Array.isArray(o.alteracoes) ? o.alteracoes : []).slice(0, 6).map((x) => txt(x, 200)).filter(Boolean) };
}

module.exports = { verificarFormal, montarFormal, lerFormal, INSTRUCOES_FORMAL, MAX_FORMAL, limparCampo, INSTRUCOES, ESQUEMA, verificarPedido, montarPedido, lerResposta, MAX_MSG, MAX_CONTEXTO };
