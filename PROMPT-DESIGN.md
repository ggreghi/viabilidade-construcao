# Briefing de design — revisão das telas do Vale Construir?

> Versão refinada do pedido "trabalhe como designer, revise todas as telas e
> otimize a visibilidade e o layout". A diferença entre este briefing e o
> pedido original é que aqui os problemas estão **medidos**, não supostos.

---

## 1. O que o produto precisa que a tela faça

Esta não é uma ferramenta de contemplação, é uma ferramenta de **decisão**.
Quem abre o app está com um terreno na mão e uma pergunta na cabeça: *dá para
comprar?* O desenho tem que responder isso antes de qualquer outra coisa.

Três perguntas, em ordem de importância:

1. **Vale a pena?** — semáforo e margem
2. **Quanto posso pagar pelo terreno?** — teto residual
3. **Por quanto preciso vender?** — preço de equilíbrio e preço-alvo

**Regra de ouro:** se um elemento não ajuda a responder uma das três, ele não
disputa a primeira tela.

Contexto de uso que mudam o desenho:
- Metade das sessões acontece **no celular, em pé, no canteiro**, às vezes com
  luva e sol na tela.
- Quem usa **não tem formação em finanças nem em engenharia**. Número sem
  legenda não ajuda ninguém a decidir.
- A tela é consultada **muitas vezes ao longo de 18 meses**. O que é útil na
  primeira visita vira ruído na trigésima.

---

## 2. Diagnóstico medido (estado atual)

| # | Problema | Evidência |
|---|---|---|
| **A** | **Hierarquia invertida no painel.** Os alertas ficam entre o veredito e os números | Alertas ocupam **309 px** (6 itens); a grade de indicadores só começa em **664 px** — fora da primeira tela em notebook |
| **B** | **As respostas 2 e 3 estão enterradas** | "Resolvendo de trás para frente" começa em **964 px**, abaixo de tudo |
| **C** | **12 indicadores com peso visual idêntico** | "Margem líquida" (decisão) e "Prazo total" (contexto) têm o mesmo tamanho e a mesma caixa |
| **D** | **Tipografia sem escala** | **12 tamanhos distintos** numa tela; cinco entre 16 e 18,4 px — diferença invisível, inconsistência real. Texto de **9,6 px** |
| **E** | **Formulário dominando a página** | Campo Material tem **76 px** de altura. Ajustes tem 12 campos = **912 px** só de formulário |
| **F** | **Navegação mobile ilegível** | 11 abas viram **11 ícones sem rótulo** numa faixa de 550 px rolando em tela de 375 px |
| **G** | **Alvos de toque pequenos** | **27 elementos abaixo de 44 px**; a seta de voltar tem 30×30 |
| **H** | **Alertas repetitivos** | Três avisos "Estouro em X" empilhados em vez de um agrupado |

O que **já está bom** e não deve ser mexido: contraste (todos os tokens
passam de 4,5:1), ausência de rolagem horizontal em 375 px, tema claro/escuro
coerente, e a linguagem dos textos.

---

## 3. O que fazer

### 3.1 Reordenar o painel pela pergunta, não pela estrutura de dados

Ordem nova, de cima para baixo:

1. **Veredito** — semáforo, frase, margem. Inalterado, já funciona.
2. **As três respostas** — promovidas para logo abaixo do veredito, em
   destaque. São o produto.
3. **Indicadores** — em dois níveis (ver 3.2).
4. **Alertas** — depois dos números, agrupados (ver 3.3).
5. Gráficos e relatório.

Meta: **os três números-resposta visíveis sem rolagem em uma tela de 800 px.**

### 3.2 Dois níveis de indicador

- **Primário** (4): custo total, margem líquida, retorno anualizado, caixa
  máximo. Cartão maior, número grande.
- **Secundário** (os demais): linha compacta, rótulo e valor na mesma altura,
  sem caixa própria.

Hierarquia se faz com **tamanho e espaço**, não com cor — a cor aqui já está
reservada para o semáforo e não pode competir.

### 3.3 Agrupar alertas e deixá-los recolhíveis

- Avisos do mesmo tipo viram **um só**: "3 etapas estouraram o orçamento",
  expansível para ver quais.
- O bloco inteiro é recolhível, e vem **recolhido quando há mais de dois**.
- Ordem: erro, atenção, informação.

### 3.4 Escala tipográfica fechada

Seis tamanhos, em tokens, e nada fora disso:

| Token | px | Uso |
|---|---|---|
| `--t-titulo` | 22 | título de página |
| `--t-secao` | 16 | título de cartão |
| `--t-corpo` | 14 | texto corrido |
| `--t-apoio` | 13 | notas e explicações |
| `--t-rotulo` | 11 | rótulo em caixa alta |
| `--t-numero` | 26 | número de indicador primário |

**Piso de 11 px.** Nada de 9,6 px.

### 3.5 Densidade dos formulários

Campo de 76 px para digitar um número é desperdício. Reduzir para **~56 px**
com densidade do Material, e agrupar campos relacionados em linha quando
couber. Meta: **Ajustes e Terreno cabendo em uma tela e meia**, não três.

### 3.6 Navegação mobile com rótulo

11 ícones mudos não são navegação. Opções, em ordem de preferência:

1. Manter rótulo ao lado do ícone e deixar rolar na horizontal — rolagem com
   rótulo é melhor que ícone sem rótulo.
2. Barra inferior com as 5 abas mais usadas e um "mais".

### 3.7 Alvos de toque

Mínimo de **44×44 px** em tudo que se toca. Vale aumentar a área de clique sem
aumentar o desenho, com padding.

---

## 4. Restrições

- **Não mexer no motor de cálculo.** Nenhum número muda. Isto é layout.
- **Os 67 testes continuam passando**, e o build de produção sem avisos.
- **Sem biblioteca de gráficos nova** — o SVG escrito à mão fica.
- **Tema claro e escuro** continuam ambos corretos.
- **Zero rolagem horizontal** em 375 px, em todas as telas.
- Manter a linguagem dos textos: já está no tom certo.

## 5. Como medir se deu certo

| Indicador | Hoje | Meta |
|---|---|---|
| Altura até o primeiro número-resposta | 964 px | < 500 px |
| Tamanhos de fonte distintos | 12 | 6 |
| Menor fonte | 9,6 px | 11 px |
| Altura do campo de formulário | 76 px | ~56 px |
| Abas com rótulo no celular | 0 de 11 | 11 de 11 |
| Alvos abaixo de 44 px | 27 | 0 |
| Alertas no painel (caso cheio) | 6 blocos | 1 bloco recolhível |
