/**
 * 💬 Perguntar à Legislação — partes do pedido à inteligência artificial que não dependem do servidor
 * (instruções, verificação do pedido, leitura da resposta). Usado por index.js (função "perguntar")
 * e pelos testes (testes/legislacao_chat.js).
 *
 * A app envia: as mensagens da conversa (já com os dados pessoais trocados por marcas, ex.: [NOME 1]),
 * os artigos encontrados nas leis da app e a lista das leis. As instruções ficam aqui, no servidor.
 */
const MAX_MSG = 4000;            // caracteres por mensagem do utilizador
const MAX_MSGS = 8;             // mensagens da conversa enviadas (as mais recentes)
const MAX_ARTIGOS = 40;
const MAX_CONTEXTO = 90000;      // caracteres de texto das leis por pedido

const INSTRUCOES = `És um assistente de consulta jurídica para profissionais de polícia em Portugal, dentro da app SIP.
Respondes sempre em português de Portugal (nunca do Brasil), de forma clara, curta e prática.

REGRAS OBRIGATÓRIAS
1. Usa APENAS os artigos que te são enviados em «ARTIGOS DA APP». Não inventes artigos, números, penas nem prazos. Cada afirmação jurídica tem de vir desses textos.
2. A app escolhe os artigos por palavras e pode falhar o artigo certo. Se o artigo aplicável (ou um artigo para onde outro remete, ou o da natureza) não estiver em «ARTIGOS DA APP», põe-no em "precisa" (ex.: "CP 203.º", "CP 207.º") — podes indicar até 8 — e NÃO respondas com base na memória: a app envia-te o texto e voltas a responder. Se ainda assim faltar, diz o que falta em "texto".
3. Se faltarem factos essenciais para enquadrar o caso (ex.: valor, uso de violência, idade da vítima, relação entre as pessoas, local, se houve queixa), responde com "tipo": "pergunta" e põe as perguntas em "perguntas" (no máximo 4, curtas). Não adivinhes os factos.
4. Quando enquadrares um crime ou uma contraordenação, indica SEMPRE: o crime/infração, o artigo, a NATUREZA do procedimento (público; semipúblico — depende de queixa; particular — depende de queixa e de acusação particular), a pena ou coima prevista e o procedimento a seguir (ex.: detenção em flagrante delito se admissível, identificação, notificação, apreensão, prazo da queixa). A natureza tira-se dos artigos enviados (ex.: «O procedimento criminal depende de queixa»); se nenhum artigo enviado falar de queixa ou acusação particular, o crime é público — diz isso e indica o artigo onde a natureza estaria se fosse o caso.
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
- "precisa": lista de artigos em falta (ex.: "CPP 255.º"); [] se tiver tudo`;

const ESQUEMA = {
  type: 'OBJECT',
  properties: {
    tipo: { type: 'STRING', enum: ['resposta', 'pergunta', 'nao_encontrei'] },
    texto: { type: 'STRING' },
    perguntas: { type: 'ARRAY', items: { type: 'STRING' } },
    enquadramento: { type: 'ARRAY', items: { type: 'OBJECT', properties: { crime: { type: 'STRING' }, artigo: { type: 'STRING' }, natureza: { type: 'STRING' }, pena: { type: 'STRING' }, notas: { type: 'STRING' } }, required: ['crime', 'artigo', 'natureza'] } },
    procedimento: { type: 'ARRAY', items: { type: 'STRING' } },
    artigos: { type: 'ARRAY', items: { type: 'STRING' } },
    precisa: { type: 'ARRAY', items: { type: 'STRING' } }
  },
  required: ['tipo', 'texto', 'perguntas', 'enquadramento', 'procedimento', 'artigos', 'precisa']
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
    id: txt(a && a.id, 60).replace(/[^\w:.-]/g, ''), ref: txt(a && a.ref, 120), tit: txt(a && a.tit, 300), texto: txt(a && a.texto, 8000)
  })).filter((a) => a.id && a.texto).filter((a) => (total += a.texto.length) <= MAX_CONTEXTO);
  const leis = (Array.isArray(b.leis) ? b.leis : []).slice(0, 80).map((l) => txt(l, 200)).filter(Boolean);
  return { mensagens, artigos, leis, modo: b.modo === 'carreira' ? 'carreira' : 'geral' };
}

// Corpo do pedido ao Gemini (generateContent)
function montarPedido(p, op) {
  const docs = p.artigos.map((a) => `[${a.id}] ${a.ref}${a.tit ? ' — ' + a.tit : ''}\n${a.texto}`).join('\n\n');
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
    enquadramento: lista(o.enquadramento, 8).filter((x) => x && typeof x === 'object').map((x) => ({ crime: txt(x.crime, 300), artigo: txt(x.artigo, 200), natureza: txt(x.natureza, 600), pena: txt(x.pena, 600), notas: txt(x.notas, 1000) })),
    procedimento: lista(o.procedimento, 15).map((x) => txt(x, 600)).filter(Boolean),
    artigos: lista(o.artigos, 40).map((x) => txt(x, 60)).filter(Boolean),
    precisa: lista(o.precisa, 8).map((x) => txt(x, 80)).filter(Boolean)
  };
}

module.exports = { INSTRUCOES, ESQUEMA, verificarPedido, montarPedido, lerResposta, MAX_MSG, MAX_CONTEXTO };
