# SIP — regras do projeto

## O projeto
- App **SIP** (Sistema de Identificação Profissional): PWA num ficheiro único `index.html`, com `sw.js` e Firebase (projeto `sip-registos`).
- Os utilizadores são polícias. Escrever sempre **"utilizador(es)"**, nunca "colega(s)".
- Falar com o dono do projeto em **português de Portugal**, em linguagem simples (não é técnico).
- Todos os textos da app em **português de Portugal**, nunca do Brasil (ex.: «Repor» e não «Zerar», «ecrã» e não «tela», «telemóvel» e não «celular», «guardar» e não «salvar»).

## Como trabalhar
- **Ao começar cada sessão, ler o `PENDENTES.md`** (caderno de ideias e notas) **e o `CONTEXTO.md`** (resumo do que já foi falado, decisões e o que falta; atualizá-lo quando houver decisões ou tarefas novas). Sempre que se discutir uma ideia que fique para depois, acrescentá-la lá; quando ficar feita, passá-la para "Feito" com a versão.
- Quando o dono fizer uma **pergunta** ou uma **sugestão**: dar opinião e **não alterar o código sem ordem** ("discutimos antes de alterar").
- **Plano curto antes de pedidos médios ou grandes** (funcionalidade nova, várias mudanças juntas, mexer no aspeto de uma página): apresentar primeiro um plano de 5 a 10 linhas (o que vai mudar, onde fica, o que não muda) e só começar depois do "sim" do dono. Pedidos **pequenos e claros** (um texto, uma cor, um tamanho): fazer logo. Na dúvida sobre o tamanho, perguntar. Se o dono escrever **"faz já"**, saltar o plano.
- Trabalhar e publicar só no ramo de testes `claude/index-code-changes-k8cjg3` (publica sozinho na app de testes). A app oficial (`main`) só muda quando o dono fizer o merge. **Não criar pull requests** sem ele pedir.
  - **Este é sempre o ramo da app de testes**, mesmo que a sessão abra noutro ramo (ex.: `ccr-…`): no fim de cada atualização, enviar para `claude/index-code-changes-k8cjg3` (`git push origin HEAD:claude/index-code-changes-k8cjg3`). Se o ramo parecer não existir, é o clone que está incompleto: fazer `git fetch --unshallow origin` (o ramo existe sempre no servidor). Antes de enviar, juntar o que já lá estiver (`git merge origin/claude/index-code-changes-k8cjg3`), sem apagar o trabalho do dono.
- Em **cada atualização**:
  - aumentar `ATUALIZACAO_APP` (index.html) e `sip-cache-vNN` (sw.js), sempre com o mesmo número;
  - acrescentar uma linha no `GUIA_NOTAS.md` (a seguir à da versão anterior);
  - atualizar a Ajuda (FAQ dentro do index.html) quando houver novidades;
  - correr os testes (ver `testes/README.md`): pelo menos `node testes/classico.js`, `node testes/erros.js` e `node testes/fichas.js`.
- **No fim de cada atualização, dizer ao dono em que versão está cada app** (pedido do dono, 1-1-2027), ex.: «Testes: v447 · Oficial: v444 (faltam 3)». A versão da oficial vê-se no ramo `main`: `git fetch origin main && git show origin/main:index.html | grep -o "ATUALIZACAO_APP = [0-9]*"`. Dizer também no início da sessão, se houver versões por passar. A passagem para a oficial só se prepara (pull request) quando o dono pedir; é ele que faz o merge.
- Não deixar ficheiros soltos no projeto (prints, rascunhos de testes); os prints dos testes ficam em `testes/saida/`.
- Manter sempre as funções que já existem (não tirar nada sem o dono pedir).

## Linguagem: sem associação a instituições
- A app **não se associa a nenhuma entidade oficial**, de forma direta ou explícita. O contexto deve perceber-se pelo assunto, sem o dizer.
- Nos textos (Termos, Aviso, Ajuda, mensagens) **não usar**: «instituição», «no exercício de funções», «força» ou «serviço de segurança», «da sua» (a construção «da responsabilidade do utilizador» é a preferida; «é da responsabilidade» também pode usar-se). Preferir: «regras e deveres funcionais aplicáveis», «a lei, as regras e os deveres funcionais», «entidade pública ou privada», «procedimentos oficiais em vigor».
- Termos legais (RGPD, leis) e temas da atividade (segredo de justiça, autos, prevenção criminal) podem manter-se, porque não nomeiam nenhuma entidade.
- Na dúvida, perguntar ao dono antes de escrever.
- **Exceção — matéria de trânsito** (a pedido do dono): nos textos sobre trânsito e contraordenações rodoviárias (ex.: calculadora de procedimentos) podem usar-se os nomes das entidades (ex.: PSP, GNR, SCOR, ANSR, IMT, ASF). No resto da app mantém-se a regra acima.
- **Exceção — «👮 Carreira e disciplina»** (a pedido do dono, 20-12-2026; os documentos são públicos): na secção «👮 Carreira e disciplina» da 📚 Legislação podem aparecer os nomes das entidades (ex.: Lei Orgânica da PSP, Estatuto dos Militares da GNR, PJ), **só os da instituição que o próprio utilizador escolheu** nos Dados profissionais. No resto da app mantém-se a regra acima.
- **Procedimentos legais (trânsito)**: um erro muda o procedimento. Cruzar sempre todos os documentos do dono e o texto atual da lei (Diário da República); o que não bater certo fica «a confirmar» e mostra-se ao dono lado a lado. Nada entra na app sem a confirmação do dono.

## Trânsito — regras de trabalho (decisões do dono; valem para todas as alterações futuras)
- **Prints da aplicação de codificação** (ecrãs «Detalhes»): para cada lote, (1) cruzar com o texto atual da lei (`codigo_estrada.js`, `transito_lei.js`, Diário da República); (2) juntar os prints que são a mesma infração em **perguntas** (não criar uma opção por print); (3) pôr código, gravidade, responsável e coima; (4) escrever a **«Descrição para o auto» com texto nosso** (constante `AUTO_TXT` ou campo `auto`), **nunca cópia** do texto da outra aplicação; (5) códigos deduzidos e não vistos em print ficam **«a confirmar»**; (6) testes novos em `testes/transito.js`.
- **Lei é lei:** quando o print e a lei atual não batem certo, a app segue a lei e mostra a diferença ao dono (ex.: pontos do art.º 148.º).
- **Não dizer de onde veio a informação:** nada de «Resumo LSR», módulos, documentos de formação, «Indicação do dono» nem a etiqueta «Orientação» (as constantes `ORI` e `DONO` estão vazias desde a v376). Só se citam diplomas e documentos oficiais. Nas divergências escreve-se «há orientações que…». Nas perguntas e respostas o campo chama-se «Referência».
- **Crime:** um só **«Auto de notícia por detenção pelo crime de: …»**, que inclui a constituição de arguido, o TIR e a notificação para tribunal. **Não** existe «Auto de detenção» à parte.
- **Condutor ausente** (estacionamento, seguro, inspeção): **«Auto de notícia por contraordenação indireto»**, um por cada infração, ao titular (art.º 171.º n.º 2); destacável deixado na viatura; reboque se for preciso; sem depósito, sem apreensões e sem perguntas da carta, do dono e das sanções antigas.
- **Ajuda do trânsito:** não se mexe a cada atualização; junta-se a lista no `PENDENTES.md` («Ajuda e notas do trânsito») e revê-se com o dono de uma vez.
- **Registo:** cada decisão nova do trânsito vai para o `TRANSITO_REGRAS.md` (secção `## vNNN — …`) e para o `CONTEXTO.md`; o que fica por esclarecer vai para o `PENDENTES.md` («Por esclarecer pelo dono»).

## 📚 Legislação — leis sempre certas e atualizadas
- Cada lei tem o seu ficheiro (`leis/<id>.js`) e uma linha em `leis/lista.js`. Juntar ou atualizar uma lei **não mexe nas outras** nem no resto da app.
- Texto tirado da versão consolidada (PGD Lisboa) com `node leis/gerar_lei.js <id>`; **nunca escrever o texto da lei à mão**. Os documentos de «👮 Carreira e disciplina» estão em `leis/carreira/` (lista própria; `node leis/gerar_lei.js carreira`) e o `verificar.js` também os confere. Diplomas sem versão consolidada (despachos, regulamentos): texto do PDF oficial do Diário da República com `node leis/gerar_dr.js <id>` (campo `dr` na lista); as alterações procuram-se no Diário da República. Documentos que só estão no site do Diário da República (versão consolidada ou original): `node leis/gerar_dr_web.js <id>` (campo `drweb`; lê a página no Chromium).
- **Quando o dono pedir «verifica se as leis estão atualizadas»:** (1) `node leis/verificar.js` (compara cada lei com a versão consolidada atual, artigo a artigo, e diz quais estão desatualizadas e que artigos mudaram); (2) procurar no Diário da República diplomas publicados **depois** da última alteração de cada lei (a versão consolidada pode atrasar-se alguns dias); (3) mostrar ao dono o resultado, lei a lei (✅ atualizada / ⚠️ desatualizada, com os artigos que mudaram). **Só se atualiza com o «sim» do dono:** `node leis/verificar.js --gravar` (o Código da Estrada atualiza-se pelo PDF, como antes), correr `node testes/legislacao.js` e, se mudarem artigos que o Trânsito usa, rever as regras da calculadora.
- Quando uma versão consolidada e o Diário da República não baterem certo, fica «a confirmar» e mostra-se ao dono lado a lado.

## Aspeto da app
- O aspeto **Clássico** fica exatamente como na **v215** ("sem alterar uma vírgula"), **exceto o cabeçalho e o ícone da app em todos os sítios onde aparece** (desde a v307, a pedido do dono: o cabeçalho é o mesmo nos dois aspetos). **Exceção (v343, a pedido do dono):** o «Tema SIP» também se aplica ao Clássico, só quando o utilizador o liga (a linha «✨ Tema SIP» aparece nas Definições dos dois aspetos). **Exceção (v408, a pedido do dono):** a linha «💬 Perguntar à Legislação» dos «Serviços externos» das Definições também aparece no Clássico, só às contas com acesso ao chat. Com o tema desligado (e sem acesso ao chat), o Clássico fica igual à v215. Confirmar com `node testes/classico.js` (compara sem o cabeçalho).
- Mudanças de **funcionamento** valem para os dois aspetos; mudanças só de **apresentação** são só para o aspeto Novo (`html.aspeto-novo`, classe `so-novo`).
- Por defeito a app fica no aspeto **Novo** (regra do administrador `so_novo`; muda-se no Painel de Administração).
- Os formulários oficiais mantêm o formato oficial.

## Segurança e privacidade
- Nunca pedir nem mexer na chave do Firebase (conta de serviço).
- Nunca pedir chaves ou palavras-passe no chat e nunca as escrever no código.
- Prints, exemplos e testes sempre com **dados inventados**.
- Não mexer nos fluxos do SICAE / Racius.
- Mudanças nos Termos: **não se sobe `TERMOS_VERSAO` sozinho.** Quando houver alteração aos Termos, lembrar o dono e perguntar se quer subir a versão. A versão só sobe quando o dono disser (ele decide, porque subir faz todos voltarem a aceitar). Enquanto não houver utilizadores, a versão pode ser reposta (atualmente 1.0).

## Outros
- Não gastar dinheiro: usar só serviços gratuitos.
- A app ainda não tem utilizadores: não é preciso migrar dados antigos.
