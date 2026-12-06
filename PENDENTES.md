# O que falta fazer na SIP

Lista combinada com o dono da app. Atualizar sempre que um ponto ficar feito.

## À espera de material do dono da app
1. **Assistente da "Descrição dos factos"** — sugestões de texto conforme o título da ocorrência, mais o texto dos profissionais com o total. Faltam os textos de exemplo por título.
2. **Ficha de Sinalização CPCJ** — falta o modelo em branco. Hoje a app só lembra que é preciso fazê-la.

## Pode ser feito já
3. **App Check (Firebase)** — só a própria app pode usar a ligação ao Firebase.
4. **Guias** — guia do administrador no Painel e "ℹ️ Ajuda e segurança" nas Definições. Apontamentos em `GUIA_NOTAS.md` (atualizar a cada versão).
5. **Tornar o repositório privado** — GitHub → Settings → Change visibility → Make private (feito pelo dono).

## Mais técnico, para mais tarde
6. Dividir o código em ficheiros mais pequenos.
7. Testes automáticos.

## A confirmar pelo dono da app
- **RVD-1L, fatores com +1**: a app conta N/A e S/I nesses fatores como 2 na soma N/A+S/I (o modelo mostra "+1" por baixo de N/A e S/I). Confirmar no Guia de Bolso / Manual de Aplicação do RVD-R.

## Aspeto Clássico / Novo (ponto de regresso)
- **v215 (commit 7d24cd1)** é a última versão ANTES de começar o aspeto novo. É o "como estava".
- O aspeto novo é uma camada opcional (Definições → Aspeto: Clássico / Novo). Com Clássico a app tem de ficar exatamente igual à v215 — não mexer no Clássico.
- Se o dono pedir "volta a ter tudo como estava" / "tira o aspeto novo": retirar a camada do aspeto novo (ou repor index.html e sw.js da v215 mantendo as funcionalidades feitas depois), subir a versão e publicar no teste.

## Regras a lembrar
- Modelos e capturas de ecrã sempre em branco ou com dados inventados.
- Na app escrever sempre "utilizador(es)", nunca "colega(s)" (exceto textos dos formulários oficiais).
- Fichas novas (ex.: CPCJ): cada ficha tem no separador Fichas o seu histórico completo, venha de onde vier (Registo, Histórico, feita à parte ou por acabar), com 👁️ Ver e ✏️ Editar, e entra em "Como fazer para sair já preenchida".
- Cada atualização aumenta ATUALIZACAO_APP (index.html) e sip-cache (sw.js) para o mesmo número.
