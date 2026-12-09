# Briefing de design 2 — campos, mensagens e acabamento do Vale Construir?

> Versão refinada do pedido *"use as skills do projeto, principalmente as do
> Figma, trabalhe como um grande designer, formate os campos de dinheiro, não
> deixe as mensagens embaixo dos campos ficarem por cima de outros campos e
> deixe o layout mais agradável, página por página"*.
>
> Continua o [PROMPT-DESIGN.md](PROMPT-DESIGN.md). A rodada anterior já deixou
> no código a escala tipográfica `--t-*`, a densidade dos campos e os alvos de
> 44 px. **Não desfaça nada disso.** Este briefing trata do que ficou de fora.

---

## 0. Papel

Você é **designer de produto sênior**, com experiência em formulários
financeiros, design systems e acessibilidade, e também **engenheiro front-end
Angular**. Você decide com evidência: mede antes e depois, em vez de confiar no
gosto. Desenha no Figma, implementa no código e comprova no navegador.

## 1. Leia antes de começar

- `README.md`: o produto, as três perguntas e como rodar.
- `PROMPT-VIABILIDADE-OBRA.md`: escopo e público. O usuário é leigo e usa o
  app no celular, no canteiro.
- `PROMPT-DESIGN.md`: a rodada anterior e as restrições que continuam valendo.

**Stack:** Angular 21 (standalone, signals, zoneless) com Angular Material 21
(`appearance: 'outline'`). Os estilos são SCSS. Os tokens globais ficam em
`apps/web/src/styles.scss` e o resto fica inline em cada componente. A
formatação brasileira está centralizada em `packages/calculo/src/formato.ts`
(`dinheiro`, `numero`, `pct`, `lerValorBR`).

## 2. Skills e ferramentas: quando usar cada uma

| Ferramenta | Para quê |
|---|---|
| **Figma MCP**: `get_figma_skill("skill://index.json")` | Listar as skills do Figma. Carregue a skill **antes** da ferramenta correspondente, sempre: |
| ↳ `figma-use` | antes de **todo** `use_figma` |
| ↳ `figma-generate-library` | montar as fundações a partir de `styles.scss` (variáveis de cor clara e escura, escala tipográfica, espaçamento e raio) e os componentes |
| ↳ `figma-code-workflows` | importar as telas atuais como referência do "antes" |
| ↳ `figma-generate-design` | desenhar as telas novas, seção por seção, com os componentes da biblioteca |
| ↳ `figma-create-new-file` | antes de `create_new_file`, se ainda não houver arquivo |
| ↳ `figma-design-to-code` | antes de `get_design_context`, ao levar o desenho aprovado para o código |
| **find-skills** | Procurar uma skill de design de front-end (por exemplo em `anthropics/skills` ou `vercel-labs/agent-skills`) e instalar se ela agregar. Só de fontes oficiais e com mais de mil instalações. Me diga o que instalou |
| **Navegador embutido** (`preview_start`) e skill **run** | Abrir cada tela, medir com JavaScript e tirar prints em 375, 768 e 1280 px, nos temas claro e escuro |
| **dataviz** | Só se mexer nos gráficos SVG de `compartilhado/graficos`, para manter cor e rótulo coerentes com o resto |
| **code-review** e **simplify** | No fim, sobre o diff |

**Arquivo do Figma:** *(cole aqui o link. Se ficar em branco, crie um arquivo
novo chamado "Vale Construir? — Design 2")*

Se o Figma recusar a escrita por falta de assento ou de permissão (`whoami`
ajuda a diagnosticar), **não trave**. Siga direto no código, com prints de
antes e depois, e me avise.

## 3. Diagnóstico (lido no código; confirme medindo antes de mexer)

### A. Dinheiro sem formatação

- O componente `Campo` (`apps/web/src/app/compartilhado/campo/campo.ts`) é
  usado **70 vezes em 9 telas** e mostra sempre o número cru. A função
  `formatarParaEdicao` é aplicada no foco **e também depois do blur**. Quem
  digita `450000` continua vendo `R$ 450000`, nunca `R$ 450.000`.
- As tabelas editáveis usam `<input class="entrada">`, sem formatação nenhuma:
  - **Obra**: orçado, comprometido e pago de cada etapa, e o valor de cada
    pessoa da equipe
  - **Outros custos**: valor e pago de cada linha
  - **Compras**: preço unitário
- **Compras** pede o fornecedor e o preço da cotação com `prompt()` nativo. Há
  ainda quatro confirmações com `confirm()`, em Compras, Diário, Obra e Meus
  projetos. É a caixa do navegador: sem máscara e ruim de usar no celular.

### B. Mensagens de apoio por cima do campo de baixo

- O `mat-hint` do `Campo` junta `Referência: R$ X · ` com a dica. Há dicas com
  mais de 90 caracteres. Com a referência na frente, passam de 110 caracteres,
  o que dá três linhas ou mais numa coluna da `.grade-campos` (mínimo de
  230 px).
- O Material usa `subscriptSizing: 'fixed'` por padrão. Esse modo reserva
  **uma linha** e posiciona a mensagem com `position: absolute`, então as
  linhas extras vazam por cima do campo de baixo. O espaço entre as linhas da
  grade é de `0.15rem` (2 px), o que só funciona com mensagens de uma linha.
- De quebra, o `[id]` da dica e o `aria-describedby` do `Campo` são montados a
  partir do rótulo (`"Preço do terreno-apoio"`). Um id com espaço é inválido,
  e o leitor de tela não encontra a dica. O Material já liga o `mat-hint` ao
  campo sozinho.

### C. Dois desenhos de campo convivendo

As grades usam `mat-form-field` (48 px, borda do Material). As tabelas e o
Diário usam `.entrada` com `<select>` nativo (36 ou 44 px, raio de 7 px e outro
foco). O CSS de `.entrada` está **copiado em 4 componentes**: Compras, Custos,
Diário e Obra.

### D. Acabamento geral (levantar na auditoria)

Ritmo de espaçamento entre cartões e seções, alinhamento das colunas
numéricas, cabeçalhos de cartão, estados vazios e de carregamento, foco
visível, a marca "estimado × informado" (hoje um ícone pequeno no fim do
campo) e a coerência entre os temas claro e escuro.

## 4. Direção de design

### 4.1 Campo de valor

- **Máscara brasileira ao digitar.** `450000` vira `450.000` na hora, sem o
  cursor pular, e colar `R$ 1.234,56` funciona.
- **Os atalhos continuam valendo:** `450k`, `450 mil`, `1,2mi`. Quando a pessoa
  usa um atalho, a linha de apoio mostra o valor interpretado
  (`= R$ 450.000`) e o campo normaliza no blur.
- **Vazio continua significando "usar a referência"** (`null`), nunca zero. A
  referência aparece como placeholder, na cor de estimado.
- O sufixo é sempre fixo: `%` para percentual, `m²` para área e `meses` para
  prazo.
- **Uma única implementação** (diretiva ou componente) em cima de `lerValorBR`
  e `Intl.NumberFormat('pt-BR')`, usada tanto pelo `Campo` quanto pelas células
  das tabelas. Ela precisa de testes para cursor, colagem, backspace sobre o
  ponto, atalhos e campo vazio.
- Nas tabelas, número alinhado à direita, com `tabular-nums`.

### 4.2 Mensagem de apoio

- A mensagem **empurra** o conteúdo para baixo e nunca fica por cima. Para
  isso, use `subscriptSizing: 'dynamic'` no `MAT_FORM_FIELD_DEFAULT_OPTIONS`
  (`app.config.ts`) e dê um respiro de verdade entre as linhas da grade.
- **No máximo duas linhas.** A referência fica visível ("Referência:
  R$ 1.500"). A explicação longa vai para um botão de ajuda (ⓘ) que abre com
  toque e com teclado, porque tooltip de hover não funciona no celular.
- O erro substitui a dica no mesmo lugar, com ícone e cor de erro. As duas
  nunca aparecem juntas.

### 4.3 Uma só linguagem de formulário

Um único desenho de campo, em duas densidades: **normal** para as grades e
**compacta** para as células de tabela. As duas usam os mesmos tokens de borda,
raio, foco e estado desabilitado. O `.entrada` copiado vira um estilo
compartilhado. `prompt()` e `confirm()` viram diálogos do Material: a cotação
ganha um campo de dinheiro de verdade, e a exclusão mostra o nome do item e um
botão destrutivo.

### 4.4 Mais agradável, sem perder a cara

Use uma escala de espaçamento de 4 px e cartões com o mesmo cabeçalho e o mesmo
respiro. A hierarquia vem do tamanho e do espaço, e a cor continua reservada
para o semáforo. Mantenha a Roboto, a paleta atual e o tom dos textos.

## 5. Como trabalhar

1. **Preparar o ambiente.** Rode `npm install` (ainda não há `node_modules`) e
   depois `npm run build -w @construcao/calculo`, porque o app importa o
   `dist/` do pacote. Em seguida suba o app pela configuração `web` do
   `.claude/launch.json`, junto com os emuladores e o `npm run seed`, que
   imprime o login de exemplo. Os emuladores exigem JDK 21. Se não subirem, me
   avise antes de usar o app publicado, porque o login lá é a minha conta.
2. **Auditoria medida.** Em cada tela, em 375 e 1280 px, nos temas claro e
   escuro, levante:
   - um print;
   - quantas mensagens se sobrepõem a outro elemento (compare o
     `getBoundingClientRect` do apoio com o dos vizinhos);
   - quantos campos de dinheiro estão sem separador;
   - quantos alvos de toque têm menos de 44 px;
   - quais tamanhos de fonte ficam fora da escala.

   Com isso, monte a tabela "hoje × meta".
3. **Fundações e componentes no Figma.** Crie as variáveis a partir de
   `styles.scss` e o componente `Campo` com três eixos de variantes:
   - tipo: moeda, percentual, área, meses, número e texto;
   - estado: estimado, informado, foco, erro e desabilitado;
   - apoio: sem apoio, uma linha e com ajuda.

   Faça também a versão compacta para tabela, o diálogo, o aviso e o cartão.
4. **Piloto na tela Terreno**, no Figma e no código. **Pare e me mostre** o
   link do Figma e os prints de antes e depois. Este é o único ponto em que
   você espera minha resposta.
5. **Página por página**, começando pelas que têm mais campos: Obra, Outros
   custos, Compras, Referências, Assistente (novo projeto), Venda, Ajustes,
   Caixa, Diário, Painel, Cenários, Guia, Meus projetos e Entrar. Em cada
   página: desenhe, implemente, meça de novo e tire os prints de antes e
   depois.
6. **Fechamento.** Build sem avisos, testes, `code-review` no diff e a tabela
   final preenchida.

Faça commits pequenos por etapa (tokens, campo, cada página). Não faça push
nem deploy sem eu pedir.

## 6. Restrições

- **Não mexa no motor de cálculo.** Nenhuma fórmula e nenhum número muda. Pode
  criar função nova de formatação em `formato.ts`, desde que com teste.
- **Vazio é a referência de mercado.** Nenhuma máscara pode transformar vazio
  em zero.
- Os **67 testes** continuam passando, e a máscara ganha testes próprios.
- O build de produção sai **sem avisos**.
- Os temas claro e escuro ficam corretos, com contraste de pelo menos 4,5:1.
- **Zero rolagem horizontal** em 375 px. Tabela larga continua rolando dentro
  do próprio quadro.
- Alvos de toque de pelo menos 44 px. Só a escala tipográfica `--t-*`, com
  piso de 11 px.
- Nenhuma biblioteca nova de UI ou de máscara. Se achar indispensável,
  justifique antes.
- Mantenha o tom dos textos. Pode encurtar uma dica, desde que não perca o
  sentido.

## 7. Critérios de aceite

| Indicador | Hoje | Meta |
|---|---|---|
| Campos de dinheiro que formatam o que foi digitado | 0 (nem o `Campo`, nem as tabelas) | todos |
| Mensagens sobrepondo outro elemento (375 e 1280 px) | a medir | 0 |
| Mensagens de apoio com mais de 2 linhas | a medir | 0 |
| Desenhos de campo diferentes | 2 (Material, e `.entrada` em 4 cópias) | 1, em duas densidades |
| `prompt()` e `confirm()` nativos | 2 e 4 | 0 |
| Dica ligada ao campo para leitor de tela | quebrada quando o rótulo tem espaço | sempre |
| Testes | 67 | 67 mais os da máscara |

## 8. Entrega

- Link do Figma com as fundações, os componentes e as 15 telas.
- Prints de antes e depois de cada tela (375 e 1280 px, claro e escuro).
- A tabela de aceite preenchida com os números medidos.
- A lista do que ficou de fora e por quê.
