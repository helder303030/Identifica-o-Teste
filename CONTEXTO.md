# Contexto para uma conversa nova (resumo do que já foi falado)

Este ficheiro serve para uma conversa nova perceber logo **o que já se fez, as regras combinadas e o que falta**.
Lê-se ao começar, junto com o `CLAUDE.md` (regras de trabalho) e o `PENDENTES.md` (lista de ideias e tarefas).
Última atualização: 20-12-2026 (app na **v403**).

## 1. Onde está cada coisa
| Ficheiro | Para que serve |
|---|---|
| `CLAUDE.md` | Regras de trabalho (ramo, versões, testes, linguagem, segurança). **Manda sobre tudo.** |
| `PENDENTES.md` | Caderno de ideias: o que está combinado, por confirmar e feito (com a versão). |
| `TRANSITO_REGRAS.md` | Tudo o que se apurou sobre o trânsito: regras do procedimento, decisões do dono, pontos «a confirmar» lado a lado. |
| `GUIA_NOTAS.md` | Uma linha por versão (o que mudou). |
| `index.html` / `sw.js` | A app (ficheiro único) e a cache. |
| `transito.js` | Calculadora de procedimentos de trânsito, consulta, sinais, «📖 Código da Estrada». |
| `transito_qa.js` | «💬 Perguntas e respostas» de trânsito (~200, todas «em revisão»). |
| `transito_lei.js` | Texto dos artigos da lei usados na consulta (Diário da República). |
| `codigo_estrada.js` | Texto completo do Código da Estrada incluído na app (gerado do PDF; 199 artigos; Lei n.º 24/2025). |
| `codigo_estrada_pdf.js` | Lê o PDF do Código (no telemóvel e no computador): texto, verificação, diferenças, artigos usados pela calculadora. |
| `rvd2.js` | Ficha RVD-2L (reavaliação): ecrã, regras, prazos, avisos, PDF. Só lê a RVD-1L (no index.html), nunca a muda. |
| `legislacao.js` | 📚 Legislação: ecrã, pesquisa, remissões, natureza do procedimento (motor `LEG`, que o chat vai usar). |
| `leis/` | Uma lei por ficheiro (`leis/cp.js`, `leis/cpp.js`…), a lista (`leis/lista.js`) e o gerador (`node leis/gerar_lei.js <id>|todas`). Atualizar uma lei não mexe nas outras. |
| `testes/` | Testes automáticos (ver `testes/README.md`). |

## 2. Regras mais importantes (resumo; o texto completo está no `CLAUDE.md`)
- Falar com o dono em **português de Portugal**, simples (não é técnico). Na app: «utilizador(es)», nunca «colega(s)».
- **Pergunta ou sugestão do dono → dar opinião, não mexer no código sem ordem.** Pedido médio/grande → plano curto e esperar pelo «sim» (salvo «faz já»).
- Publicar só no ramo de testes `claude/index-code-changes-k8cjg3`. Não criar pull requests sem ele pedir.
- Cada atualização: subir `ATUALIZACAO_APP` e `sip-cache-vNN` (mesmo número), linha no `GUIA_NOTAS.md`, correr os testes.
- **Trânsito:** um erro muda o procedimento. Cruzar sempre os documentos do dono com o texto atual da lei (Diário da República). O que não bater certo fica **«a confirmar»**, mostra-se ao dono lado a lado, e **nada entra na app sem a confirmação dele**.
- **Ajuda do trânsito:** o dono pediu para **não mexer na Ajuda** a cada atualização do trânsito. Junta-se a lista em `PENDENTES.md` («Ajuda e notas do trânsito») e revê-se tudo com ele de uma vez.
- **O repositório é público:** os documentos, PDF e imagens que o dono envia **nunca** se guardam no projeto. Os PDF que se fazem para ele são enviados na conversa, não ficam no projeto.
- Dados inventados em prints e testes. Não mexer na chave do Firebase, nos fluxos do SICAE/Racius, nem subir `TERMOS_VERSAO` sozinho.

## 3. Trânsito — o que existe na app (v344 a v378)
- **Calculadora de procedimentos** (separador Trânsito): várias infrações num só caso; no fim diz autos, guias, documentos a apreender, artigo violado e que pune, coima, gravidade, inibição, pontos. Inclui velocidade, álcool, estupefacientes, telemóvel, cinto e crianças, seguro, documentos, inspeção, habilitação, capacete, detetor de radar, cintos instalados, sinais e marcas do RST, **bicicletas e trotinetas (v359)**.
- Infrações na calculadora (20): velocidade, álcool, estupefacientes, telemóvel, sinais/RST, detetor, cinto e crianças, capacete, cintos instalados, seguro, inspeção, documentos, carta, paragem e estacionamento, passageiros/portas/carga, pesos e dimensões, acidente/triângulo/colete, marcha-atrás/inversão/início, tratores e máquinas agrícolas, motociclos e ciclomotores. Códigos (`CODIGOS`, campo `cod`) e «Descrição para o auto» (`AUTO_TXT`, campo `auto`) nas mais recentes.
- **Consulta**, «Dúvidas rápidas» (rascunho, `ok: false`), **Perguntas e respostas** e **Ocorrências guardadas**.
- **📖 Código da Estrada (v360):** texto completo, igual ao PDF, com pesquisa (sem acentos), sombreado, ▲▼ e «ir ao artigo», sem Internet.
- **Painel → separador «📖 Código» (v360/v361):** o administrador carrega o PDF novo do Código. A app lê-o, verifica, mostra os artigos que mudaram e publica para todos. Também há «↩️ Voltar ao PDF anterior», «↩️ Repor o texto incluído na app» (o texto carregado fica como anterior) e «🗑️ Apagar tudo» (v362).
  - **Importante:** o PDF só atualiza **o texto da lei**. As **regras da calculadora** (coimas, gravidades, procedimentos) **só mudam com o Claude, no código**. Por isso, ao carregar o PDF, o Painel avisa «⚠️ Regras da calculadora a rever» com os artigos alterados que a calculadora ou as perguntas usam. O dono traz essa lista para uma conversa e revêem-se essas regras.
- Documentos do dono já lidos: Módulos de Rodoviária, Acessórios, Classificação, Inspeções, Seguro, Resumo LSR, casos práticos, Manual LSR, ecrãs de procedimentos, codificação ANSR de 2021 (50 páginas, 223 códigos), PDF do Código da Estrada (DL 114/94, versão da Lei n.º 24/2025). A lista completa está no `PENDENTES.md` e no `TRANSITO_REGRAS.md`.

## 4-F. 🚦 Codificação das infrações (v419, 21-12-2026)
- O dono enviou um documento do Código da Estrada (2022) com a codificação. Decisões: fazer tudo de forma a trocar facilmente a codificação (o CE muda em 2027); rotunda do art.º 14.º-A n.º 2 = **leve**; no «🔢 Procurar código» a descrição é a **frase da tabela**.
- Ficheiros: `transito_codigos.js` (gerado; nunca editar à mão), `codificacao/gerar.js` (relatório / `--gravar` / `--conferir`). O PDF não está no projeto.
- Na calculadora: `conferirCodigo` confere cada código com a tabela; `codVelocidade` dá o código da velocidade; `troca` muda códigos antigos para novos.
- Por esclarecer pelo dono: lista no `PENDENTES.md` («Codificação das infrações (v419)»): velocidade com limite próprio (outros veículos), erros do documento, artigos alterados, códigos preenchidos, 167 infrações ainda sem código.

## 4-E. 📚 Legislação e chat de pesquisa (v397, 20-12-2026)
- **Pedido do dono:** juntar legislação à app (Código Penal, Processo Penal, complementar) e um chat que responde **só com base nesses textos**: lê o artigo, segue as remissões (alíneas que remetem para outros artigos, ida e volta), filtra para o caso, **junta sempre a natureza** do crime e, se faltar um facto, pergunta primeiro ao utilizador. Informação correta de procedimentos. Depois: ajudar a pôr textos de expediente mais formais.
- **Decisões do dono:** separador próprio «📚 Legislação» no «Mais» (atalho no Início fica para depois); **o mais separado possível** (cada lei no seu ficheiro; mudar uma lei não mexe nas outras nem no que já funciona); sempre **a versão mais atualizada**; o dono dá só a lista das leis (o Claude vai buscar o texto); Internet pode ser precisa para o chat; **trocar os dados pessoais por marcas** antes de enviar à inteligência artificial.
- **Fase 1 (v397, feita):** grupo 1 (CRP, CP, CPP, RGCO, DL 15/93, Lei 30/2000, Lei 5/2006, Lei 112/2009) + o Código da Estrada do Trânsito. Fonte: versão consolidada da PGD Lisboa (página de impressão, todos os artigos); conferido o n.º de artigos de cada lei e o CPP 85.º-A com o PDF da Lei 34/2026 no Diário da República. O site do Diário da República não deixa ler a versão consolidada daqui (página feita em JavaScript): conferem-se os diplomas alterantes em PDF (`files.diariodarepublica.pt`).
- O que faz: pesquisa em todas as leis, leitor com ▲▼/índice/ir ao artigo, «🔗 Remete para» / «↩️ Referido em» (entre leis), «🧭 Seguir as remissões», «⚖️ Natureza do procedimento» (no próprio artigo, nos que o referem e nas normas «do presente capítulo»; sem norma → crime público, CPP 48.º; indicação automática).
- Permissão como o Trânsito: `sip_legislacao`, campo `legislacao` na conta, `legislacaoTodos` na configuração geral.
- **v398:** `node leis/verificar.js` compara todas as leis com a versão consolidada atual, artigo a artigo (pedido do dono: «verifica se está tudo atualizado» — procedimento no CLAUDE.md). Verificação de 20-12-2026: tudo atualizado. O dono aprovou a secção «👮 Carreira e disciplina» (só a instituição escolhida pelo utilizador; exceção no CLAUDE.md).
- **v399:** grupos 2 e 3 (16 leis; lista por grupos «Códigos e leis principais», «Leis complementares», «Dia a dia (patrulha)» — campo `grupo` em `leis/lista.js`). Artigos com quadro em imagem mostram aviso (ex.: Ruído, Anexo II; CE 27.º). Verificação de 20-12-2026: 25 de 25 atualizadas. Código Deontológico → «Carreira e disciplina».
- **v400 — 👮 Carreira e disciplina:** botão no topo da Legislação; `leis/carreira/lista.js` (campo `inst` = valores da caixa «Instituição»; `FALTA` = «em preparação»); ficheiros em `leis/carreira/`; só se descarregam os da instituição do utilizador (`cfg.dadosProf.instituicao`); pesquisa própria; nas outras leis não aparecem (pesquisa, «referido em», cadeia, natureza). GNR e Código Deontológico em preparação (fonte por decidir com o dono).
- **v401:** `leis/gerar_dr.js` (diplomas sem versão consolidada, a partir do PDF oficial do Diário da República; campo `dr` em `leis/carreira/lista.js`). Regulamento de férias da PSP (Despacho (extrato) 6231/2025) na Carreira (PSP), grupo «Regulamentos». **v402:** também o regulamento dos prémios de desempenho (Despacho n.º 769/2026, a pedido do dono). **v403:** Lei Orgânica da GNR (PGD n.º 939). Regra do dono: a fonte principal é sempre a PGD Lisboa (versões mais atualizadas); o PDF do Diário da República só para o que lá não estiver (procurar primeiro nas listas por área da PGD).
- **v404:** GNR completa (Estatuto DL 30/2017, Regulamento de Disciplina Lei 145/99 consolidado com a Lei 66/2014) e Código Deontológico (RCM 37/2002, PSP e GNR). Fonte: a página oficial do Diário da República, lida no Chromium (`leis/gerar_dr_web.js`, campo `drweb`): versão consolidada quando existe, senão o texto original (o separador «Modificações» confirma que não houve alterações). Ordem das fontes: PGD Lisboa → página do Diário da República → PDF do Diário da República.
- **v405:** Regulamento Disciplinar da Polícia Marítima (DL 97/99, sem alterações; página do Diário da República, conferido com o PDF). A «Carreira e disciplina» fica completa (nada em preparação).
- **v406 — 💬 Perguntar à Legislação (fase 2):** `leg_chat.js` + função do servidor `perguntar` (Gemini; `functions/ia.js` tem as instruções). Decisões: o dono deu o «sim» ao plano; serviço Gemini (API gratuita do Google AI Studio; a assinatura paga da aplicação Gemini do dono não serve para a API); chave colada pelo dono no Painel (nunca no chat); limites padrão 30 perguntas/dia por pessoa e 400/dia para a app; modelo padrão `gemini-flash-latest`; conversa só na memória; aviso no chat de que o texto enviado (com marcas) pode ser usado pelo fornecedor. **Falta:** o dono criar a chave e colá-la no Painel; testar com casos reais (inventados); ~~rever os Termos~~ feito na v407 (frase no ponto 5; o dono decidiu **não subir a versão**, continua 1.0).
- **v408:** chat por conta (padrão: só as contas escolhidas pelo dono no Painel; limite próprio por conta); linha de desligar o chat também no Clássico (só a quem tem acesso; exceção no CLAUDE.md); **o dono não quer o nome do serviço de IA nos textos dos utilizadores** (fica só no Painel, para saber onde criar a chave). Chave: criada no «Default Gemini Project» do AI Studio (não no sip-registos, que tem pagamento associado).
- **v409:** correções do 1.º teste do dono («10 Euros» trocado por nome; «demorou demasiado»: endereço direto da função, menos pensamento, menos texto).
- **v410:** «💾 Guardar conversa» (pedido do dono, com cópia de segurança e partilhar): só no telemóvel, encriptada, com os dados reais; lista «📁 Conversas guardadas» (abrir e continuar, nome, partilhar texto/PDF, apagar); entra no backup; segue as regras de apagar. Termos (ponto 5) e Ajuda atualizados, **sem subir `TERMOS_VERSAO`** — perguntar ao dono se quer subir. Por responder: aviso «mantenha a app aberta enquanto espera a resposta».
- **v411:** ⚡ modo de reserva (pedido do dono): quando o limite do modelo principal acaba (429/503), a pergunta vai automaticamente para o Flash-Lite (mesma chave; limite próprio). Nota na resposta; campo no Painel. O dono perguntou por várias chaves: explicado que o limite é por projeto e que criar projetos para fugir aos limites vai contra as regras da Google (não fazer). **Termos: o dono confirmou que não se sobe a versão (fica 1.0).**
- **v412:** o dono encontrou erros (todos em respostas do ⚡ Lite; com o modelo normal as respostas estavam boas): app passa a calcular e conferir a natureza, calcular a pena da tentativa, juntar valor (202.º) e idade (19.º, 113.º); regras mais firmes. Decisão do dono: furto qualificado em habitação + violação de domicílio → mostrar os dois com a nota de absorção («há orientações…»). Exigência do dono: «tem de ler a lei e interpretar tudo de acordo com a situação; atenção às remissões, ao valor e à idade». **Decisão (dono): manter o ⚡ modo de reserva ligado e testar; se o Lite continuar a errar, desliga-se no Painel.**
- **v413:** caso «filho bateu na mãe» (ver GUIA_NOTAS): o dono quer que a resposta pergunte por todos os elementos da lei «para despistar» (ex.: 152.º al. d) com a dependência económica) antes de afastar um crime.
- **v414:** a pedido do dono, a lista do que conferir em cada crime (alíneas, formas agravadas/qualificadas/privilegiadas, remissões, exceções da natureza) é tirada automaticamente da lei para todas as leis; «🔎 Confirme também» no ecrã; a conversa vai toda (até 30 mensagens) com os artigos já consultados.
- **v415:** decisão do dono: no chat, por defeito o texto vai sem troca (é só para perceber o procedimento); o 🔒 fica como opção. Termos atualizados sem subir a versão. Ideias novas do dono: caminho dos artigos até à resposta; «Tornar formal» nas Notas com os dois textos (copiar/colar/cortar).
- **v416:** feitos «🧭 Como chegou à resposta» e «✍️ Tornar formal» (decisões do dono: só contas com acesso ao chat; substitui só o texto e mantém as fotografias; deve estruturar melhor as frases e evitar repetições). Termos com a frase nova, sem subir a versão.
- **v417:** acesso próprio ao ✍️ Tornar formal no Painel (decisão do dono: «do género do trânsito» — ligado para todos ou só as contas escolhidas, interruptor em cada conta), separado do chat; mesmo limite diário.
- **v418:** DL 2/98 (condução sem habilitação legal) na 📚 Legislação (sem o anexo antigo); chat envia DL 2/98 3.º + CE 121.º/123.º/135.º quando se fala de conduzir sem carta; menos artigos de violência doméstica e de idade sem motivo. Dono mandou um documento de formação do Código da Estrada (2022, 5.ª ed.) para analisar: análise feita e mostrada ao dono (ver PENDENTES, «Documento do Código da Estrada»).
- **Próximos passos:** ver o `PENDENTES.md` («📚 Legislação + chat de pesquisa»): Painel para atualizar as leis, fase 2 (chat) e fase 3 (texto formal).

## 4-D. Ficha RVD-2L (v388, 19-12-2026)
- Modelo oficial RVD-2L enviado pelo dono (não fica no projeto; só as imagens das páginas em `modelos/rvd2-1..8.png`). Código à parte em `rvd2.js` (pedido do dono: «separar as RVD para não baralhar»).
- **Decisões do dono:** quem faz a 2L costuma ser outra equipa; pode receber a RVD-1L ou a ocorrência toda pelo «📤 Enviar a outro utilizador»; o prazo conta **sempre da data escrita na ficha**, não do dia em que se recebe. Na 1.ª reavaliação pergunta-se tudo; **a partir da 2.ª o S fica bloqueado** nos 13 fatores marcados (A1, A2, A5, A6, B1, B2, B4, B5, B6, C1.5, C2.3, C2.4, C3.4). Prazos: após a 1.ª 3/7/30/60; após a 2.ª (e seguintes) 6/14/60/120. Na Secção F as «a adotar» anteriores aparecem **só como sugestão** nas «adotadas». RVD-2L nas Fichas ao lado da RVD-1L. A RVD-1L do email é do sistema oficial → começa-se «em branco».
- Gravada no registo da vítima (`r.rvd2`, lista) ou à parte em 📋 Fichas (tipo `rvd2`). Teste: `node testes/rvd2.js`.
- v389 (dono): aviso também no Clássico, no topo do Histórico; ao juntar a ocorrência de outro tipo as RVD-2L vão para 📋 Fichas como a RVD-1L e voltam ao desassociar.
- v390 (dono): rascunhos em 📝 Por acabar como a RVD-1L; aviso «fora do prazo» ao abrir (dias de atraso contados da data da ficha; explicar o motivo na Secção D). Feita antes do prazo: sem aviso.
- Para depois: passar a RVD-1L para `rvd1.js` só quando for preciso mexer outra vez na 1L (decisão do dono, 19-12-2026: fica como está por agora).

## 4-C. Ficha RVD-1L (v387, 19-12-2026)
- O dono enviou o modelo RVD-1L completo (revisto, abr. 2025; não fica no projeto). Conferido tudo com a app: textos dos 31 fatores, opções, notas, dados, Secção D, as 3 tabelas de cotação, regras (homicídio no A1 → Extremo; N/A+S/I > 10 → Médio e reavaliar logo), prazos e as 28 medidas — iguais.
- **Corrigido (dono: «isso não pode falhar nada»):** nos fatores com +1 só o S vale 2; N/A e S/I contam 1 cada (antes 2). Prova no modelo: o «+1» está por baixo das 4 caixas, incluindo o N, e a Secção E pede «Nº (N/A)» e «Nº (S/I)». Teste `node testes/rvd.js` (correr sempre que se mexer na RVD).

## 4-B. Leitor do Cartão de Cidadão (v379, 13-12-2026)
- Pedido do dono: melhorar a leitura (filiação mal preenchida, acentos, modelo novo do cartão), botão «📷 Ler Cartão», Verso/Frente a vermelho (falta) e verde (lido), pergunta «Guardar fotografias? Sim/Não» (Não por defeito).
- Com «Sim», as fotografias da leitura vão para «📎 Fotografias do documento» ao «Preencher Formulário»; ao ler outra vez, as anteriores do leitor são trocadas (as tiradas à mão ficam); «Recomeçar» apaga as dessa leitura.
- Modelo novo do cartão (diagnóstico do dono): rótulos «Nº IDENTIFICAÇÃO FISCAL / TAX ID NO» por baixo da filiação, NIF, Segurança Social e Utente na mesma linha, cabeçalho «PORTUGAL» na frente. Tudo tratado no código (`RX_ROTULOS_NUMEROS`, `gruposNumericos`, `indiceLinha1TD1`, `NOMES_COMUNS`, `corrigirPalavraNome`).
- v380: modelo antigo testado pelo dono — tudo certo menos o pai («CITIZEN CARD» entrava no nome; corrigido com `RX_CABECALHO_CC`).
- v381: no modelo novo as linhas `<<<` não foram lidas no verso (diagnóstico do dono); a app lia rótulos/números como MRZ. Agora só aceita MRZ com um controlo próprio certo (`mrzAceitavel`) e tira nome, n.º e datas da frente. Perguntado ao dono onde ficam as linhas `<<<` no cartão novo.
- v382: cartão antigo confirmado bom pelo dono (não mexer). Modelo novo quase perfeito: corrigidos o n.º do documento (início «L1EOP» mal lido → nacionalidade PRT decide) e a última letra do 2.º nome (nome cortado na MRZ, `completarNomeCortado`). As linhas `<<<` do modelo novo estão no fundo do verso.
- v383: verso novo lido de novo com nome e n.º errados: o recorte automático cortava as linhas `<<<` (agora mais margem em baixo só quando não foram lidas) e `mrzAceitavel` aceitava um n.º «certo» por acaso (agora exige as duas datas, ou n.º do CC + outro controlo, ou n.º + composto + data).
- v384–v386: «Guardar fotografias?» (era «Anexar fotografia?»); botão «Ler Verso»/«Ler Frente»/«Ler de novo» pelo lado detetado; «Leitura rigorosa (mais lenta)?» (`leitorRigoroso`, `sip_leitor_rigoroso`, `votarNome`; com imagens extra da câmara só contam essas, sem elas contam as releituras da filiação).
- **13-12-2026 — dono: «ficou bom, por enquanto fica assim».** Leitor do cartão fechado na v386. Só se volta a mexer se o dono trouxer novos erros (pedir sempre o «📋 Copiar diagnóstico» da frente e do verso). Cuidado pedido pelo dono: **não alterar o que funciona no cartão antigo**.

## 4-C. Relatório Carro Patrulha (v391, 19-12-2026)
- Problema do dono: ao começar um relatório novo e juntar ocorrências apareciam as dos turnos anteriores. Causa: o relatório anterior ficava «Em curso» (ex.: km finais escritos e «Só gerar o PDF» sem «Terminar») e o «Nova ocorrência» escreve sempre no em curso.
- **Decisões do dono:** (1) com os km finais o relatório fica terminado; (2) «Novo relatório» é sempre novo — o em curso vai para a lista como «Por terminar» com o que tinha (exceção: relatório de um turno que já passou fica na lista e o em curso continua, como desde a v321); (3) um relatório de hoje não aceita ocorrências de outra data (folga de **2 h antes e 5 h depois** do turno, v393).
- **v392 (dono):** nada do que se junta ao relatório pode ter horas em comum (ocorrências, visibilidade, preservação de imagens, diligências), porque é sempre o mesmo utilizador; o início pode ser à hora do fim de outro.
- **v393:** turno proposto pela Escala só se já decorre ou começa dentro de 2 h (senão pelo relógio; o dono pode trabalhar em dia de folga ou noutro horário — «Outro horário»); ao gravar um turno que ainda não começou a app pergunta; aviso com «✏️ Corrigir a data e o turno».
- **v394 (dono):** data → turno da Escala desse dia; km iniciais nunca vêm da última vez (ficam a vermelho); vermelho com sombreado; «Nova ocorrência» funciona sempre (fora do turno abre com as horas em branco); saiu «➕ Ocorrência (outras horas)». Corrigido também: depois de ver um relatório anterior, a ocorrência gravada no em curso ia para o anterior (outra causa das «ocorrências de turnos anteriores»).
- **v395:** «Diligências / Outras Situações» pode ficar «Sem hora» (sai só o texto).
- **v396:** «Terminar ocorrência» num relatório de outro dia já não põe a hora de agora (não gravava e o botão ficava vermelho): pede a hora de fim.
- Também na v391: campos a vermelho/verde (condutor, n.º de agente, matrícula, tipo, km iniciais, rádio portátil; no fim do turno km finais e condutor), «👁️ Ver o PDF antes de gerar», motivo sem «por» acrescentado, «📹 Notificação de Preservação de Imagens» (sai em «Ocorrências ou observações durante o serviço»), «Diligências / Outras Situações» com hora de fim.

## 4-A. Ponto de situação (12-12-2026, fim da conversa — ler primeiro)
- O dono vai **testar a app** e volta numa conversa nova com as próximas alterações.
- Foi-lhe enviado o PDF **«SIP — O que falta fazer e esclarecer»** (4 páginas, não fica no projeto). A mesma lista está no `PENDENTES.md`, secção **«Por esclarecer pelo dono (PDF de 12-12-2026)»**. Quando ele trouxer respostas, acertar a app, o `TRANSITO_REGRAS.md` e riscar os pontos.
- As regras de trabalho do trânsito (prints, fontes, crime, condutor ausente, Ajuda) estão no `CLAUDE.md`, secção «Trânsito — regras de trabalho».
- Último trabalho: v372 a v378 (tratores, motos, capacete, cinto, crime, fontes, condutor ausente). Testes: 205 casos no `testes/transito.js`.

## 4. O que está por fazer / à espera do dono (12-12-2026)
1. **Teste das codificações — ADIADO (12-12-2026):** a codificação de 2021 não tem todos os artigos; o dono vai tentar arranjar as codificações completas primeiro. Depois: o dono pergunta «qual é a infração para…», o Claude responde com o código da codificação ANSR de 2021 e o dono confirma. **Os códigos ainda não entraram na app.** A transcrição (resumida) dos 223 códigos foi enviada ao dono em PDF («Codificação de infrações — Código da Estrada», 12 páginas). Divergências marcadas: art.º 50.º-A (autocaravanas), art.º 85.º n.º 5 (pune n.º 8), art.º 85.º n.º 3 em velocípedes, carta T de outro «tipo» (leve), Viena 1949→1968, «apreensão imediata» riscada no 112.º.
   - A transcrição não está no projeto (repositório público). Numa conversa nova, pedir ao dono para enviar de novo o PDF da codificação ou o PDF da transcrição.
2. **Dúvidas para perguntar «a quem de direito»:** enviado ao dono o PDF «Trânsito — dúvidas por esclarecer», com **66 perguntas** (gravidades, crime ou contraordenação, coimas, avisos e guias, bicicletas e trotinetas, outros, documentos de formação desatualizados) e espaço para a resposta. Quando o dono trouxer as respostas: acertar a app, o `TRANSITO_REGRAS.md` e o `PENDENTES.md`.
   - **Pesquisa feita (12-12-2026):** 24 respondidas nas fontes oficiais (ver o fim do `TRANSITO_REGRAS.md`); enviado o PDF «dúvidas por esclarecer (atualizado)» com as 46 que faltam. Feito na v363: carta estrangeira caducada (Acórdão STJ 13/2025). Motociclos: não se altera (decisão do dono). Ainda por decidir: veículo histórico, avisos das mercadorias e competição.
3. **Feito na v378:** nome certo: «Auto de notícia por contraordenação indireto» (indicação do dono).
3. **Feito na v377 (decisão do dono):** condutor ausente (estacionamento, seguro, inspeção): auto indireto por cada infração ao titular, destacável na viatura, reboque se necessário; sem perguntas de carta/dono/depósito/sanções antigas; **sem apreensões** (nem o veículo sem seguro — opção «a» do dono).
3. **Feito na v376 (decisões do dono):** em caso de crime, o nome do auto é «Auto de notícia por detenção pelo crime de: …» e inclui a constituição de arguido, o TIR e a notificação para tribunal — **não** há «Auto de detenção» à parte. **Não se diz de onde veio a informação** (nada de «Resumo LSR», módulos, «Orientação», «Indicação do dono»); só se podem citar diplomas e documentos oficiais. As divergências «a confirmar» dizem só «há orientações que…».
3. **Feito na v375:** confirmado pelo print o código 1.90.082.06.05 (máquina agrícola, condutor).
3. **Feito na v374:** capacete (todos os 32 códigos dos prints) e cinto/dispositivos de segurança (códigos 1.90.082.01.01 a 14) com perguntas novas e descrição para o auto. Divergência mostrada ao dono: a codificação dá 3 pontos ao menor sem cinto; o art.º 148.º dá 2 (a app segue a lei).
3. **Feito na v373:** nova infração «🏍️ Motociclos e ciclomotores» (20 prints do dono juntos em 12 opções). Dono: «Lei é lei desde que atualizado» — aplica-se o art.º 146.º c) em autoestrada (muito grave), com código a confirmar.
3. **Feito na v372:** nova infração «🚜 Tratores e máquinas agrícolas» (25 prints do dono; leitura da estrutura contra capotagem confirmada: não montada → proprietário, baixada ou mal usada → condutor); países na pergunta da carta estrangeira (listas OCDE/CPLP a confirmar); táxi nas crianças fica «a confirmar» (dono sem certeza).
3. **Feito na v371:** crianças (art.º 55.º) acertadas com os prints do dono.
3. **Feito na v370:** piscas (art.º 21.º) nas manobras.
3. **Feito na v369:** «✍️ Descrição para o auto» (texto próprio, na letra da lei, **nunca igual ao da outra aplicação** — pedido do dono) nas infrações novas, constante `AUTO_TXT`; 2.ª fase (infrações antigas) por fazer. Rotundas (14.º-A). Telemóvel parado no semáforo = infração (dono).
3. **Feito na v368:** infração «↩️ Marcha-atrás, inversão, início e marcha lenta»; **os códigos dos prints da app de codificação entram na app** (o dono disse que estão corretos, 12-12-2026): constante `CODIGOS` no `transito.js`. Triângulo e colete acertados com os prints.
3. **Feito na v367:** infração «💥 Acidente, triângulo e colete» (art.º 88.º, 89.º; crime de omissão de auxílio CP 200.º).
3. **Feito na v366:** infrações «🧍 Passageiros, portas e carga» e «⚖️ Pesos, dimensões e transportes especiais» (prints da codificação do dono; pontos «a confirmar» na secção «v366» do `TRANSITO_REGRAS.md`).
   **Feito na v364:** infração «🅿️ Paragem e estacionamento» na calculadora (plano aprovado pelo dono). Pontos «a confirmar» na secção «v364» do `TRANSITO_REGRAS.md`; v365: acertado com as respostas do dono (prints da codificação). Os códigos das infrações ficam para depois, todos de uma vez (pedido do dono).
   **Feito na v362:** resposta da bicicleta elétrica sem corte corrigida para grave; no Painel «📖 Código», «↩️ Voltar ao PDF anterior» e «🗑️ Apagar tudo».
4. Rever a **Ajuda do trânsito** de uma vez (lista em `PENDENTES.md`).
5. Outros por confirmar: lista «A confirmar» das secções 10, v355, v358 e v359 do `TRANSITO_REGRAS.md`; tabela dos códigos das entidades autuantes (ex.: Madeira); «Dúvidas rápidas» (passar a `ok: true` as que o dono confirmar); lista completa dos códigos atuais (2025), sem pagar.

## 5. Como se atualiza o Código da Estrada (para explicar ao dono)
1. Painel de Administração → «📖 Código» → «📂 Carregar PDF…» (o PDF consolidado, ex.: do site da PGD Lisboa).
2. A app mostra o que mudou e, se for o caso, «⚠️ Regras da calculadora a rever: art.os …».
3. «Publicar»: todos os utilizadores passam a ver o texto novo na próxima abertura.
4. Se houver artigos «a rever», abrir uma conversa com o Claude, dizer quais são e rever as regras da calculadora.
- Para a app trazer o texto novo de origem (sem o Painel), gera-se o `codigo_estrada.js` a partir do PDF: `node codigo_estrada_pdf.js Codigo.pdf AAAA-MM-DD > codigo_estrada.js` (precisa do `pdfjs-dist@3.11.174` instalado fora do projeto).

## 6. Notas técnicas rápidas
- Testes habituais: `node testes/classico.js`, `erros.js`, `fichas.js`; na Legislação `legislacao.js`; no trânsito também `transito.js`, `codigo.js`, `listatel.js`, `tatica.js` (este demora mais de 2 minutos). `testes/boletim-modelos.js` já falhava antes da v360 (não é das mudanças do trânsito).
- Código da Estrada no Firebase: `codigoEstrada/meta` + `p0`…`p9` (partes de 250 000 caracteres), versão em `config/geral.codigoEstradaV`; no telemóvel fica no IndexedDB (`codigo_estrada`).
- Envio: trabalhar no ramo da sessão, juntar `origin/claude/index-code-changes-k8cjg3` e enviar com `git push origin HEAD:claude/index-code-changes-k8cjg3`.
