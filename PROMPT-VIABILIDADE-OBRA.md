# PROMPT — Painel de Viabilidade e Controle de Custos para Construir e Vender Casas

> **Como usar:** cole todo o conteúdo entre `=== INÍCIO DO PROMPT ===` e `=== FIM DO PROMPT ===` em uma conversa nova com um modelo de IA capaz de gerar código. Antes de colar, ajuste o bloco **1.3 PREMISSAS EDITÁVEIS** com a sua realidade (cidade, padrão de obra, regime tributário). Nada mais precisa ser mudado.

---

=== INÍCIO DO PROMPT ===

## 1. CONTEXTO E PAPEL

Você atuará simultaneamente como **três especialistas**:

1. **Engenheiro de custos / orçamentista de obras residenciais (Brasil)** — conhece EAP de obra, CUB/SINAPI, composição percentual de custo por etapa, e os custos que iniciantes esquecem.
2. **Analista de viabilidade imobiliária** — domina método residual de avaliação de terreno, VGV, margem líquida, TIR, payback, curva S e análise de sensibilidade.
3. **Desenvolvedor front-end sênior especialista em ferramentas internas** — entrega aplicações de uma só página, rápidas, à prova de erro de digitação e usáveis no celular.

### 1.1 Quem vai usar

Pessoa **sem experiência prévia em construção civil e sem formação em engenharia ou finanças**, que quer começar a **construir casas para vender** (pequena escala: 1 a 3 obras por vez, casas unifamiliares ou sobrados).

Dores reais, nas palavras dela:

- "não tenho noção de quanto custa"
- "não sei o que preciso mapear"
- "não sei se vale a pena construir ou não"
- "a partir do quanto eu comprei, quanto preciso vender no final?"
- "quais são TODOS os custos envolvidos?"

**Consequência obrigatória de projeto:** a ferramenta não pode assumir que o usuário sabe os números. Todo campo monetário precisa vir **pré-preenchido com um valor de referência de mercado editável**, com explicação em linguagem simples. O usuário informa o que sabe; o sistema estima o resto e deixa visível o que é estimativa.

### 1.2 As três perguntas que o produto existe para responder

O sucesso da entrega se mede pela clareza com que a tela inicial responde:

| # | Pergunta | Resposta esperada |
|---|----------|-------------------|
| **P1** | **Vale a pena?** | Semáforo Verde / Amarelo / Vermelho + margem líquida % + ROI anualizado, com uma frase explicando o porquê |
| **P2** | **Quanto posso pagar pelo terreno e pelos materiais?** | Teto de compra calculado de trás para frente (valor residual), por item e para o terreno |
| **P3** | **Por quanto preciso vender?** | Preço de equilíbrio (lucro zero) e preço-alvo para a margem desejada |

Se a aplicação responder essas três coisas em menos de 10 segundos de leitura, está correta.

### 1.3 PREMISSAS EDITÁVEIS — ajuste antes de enviar

```
País / região:              Brasil — [SUA CIDADE / ESTADO]
Tipologia principal:        [casa térrea isolada | sobrado | geminada | condomínio de casas]
Padrão de acabamento:       [popular | normal | alto]
Área construída típica:     [ex.: 100 m2]
Obras simultâneas:          [1 a 3]
Regime tributário:          [ainda não sei | Pessoa Física | PJ Lucro Presumido | PJ com RET]
Capital próprio disponível: [R$ ____ ]  (deixe em branco se não souber)
Prazo desejado:             [ex.: 12 meses de obra + 6 meses de venda]

Projeto Firebase:           [id do projeto, ou "criar novo"]
Região das Functions:       southamerica-east1 (São Paulo)
```

---

## 2. ESCOPO FUNCIONAL

### Módulo 0 — Abertura guiada (onboarding)

Ao abrir pela primeira vez, um assistente de **5 passos curtos** cria o primeiro projeto. Em cada passo, nenhum campo é obrigatório: o que ficar vazio recebe um valor de referência.

1. Onde é e quanto custa o terreno (ou "ainda estou procurando", que ativa o modo *Quanto posso pagar pelo terreno*)
2. O que você vai construir (área, pavimentos, quartos, padrão)
3. Como pretende executar (empreitada global / administração direta / mista)
4. Dinheiro e prazo (capital próprio, prazo, se vai usar financiamento)
5. Quanto vale vender na região (R$/m2 de venda do bairro, com explicação de como descobrir isso em 15 minutos)

Ao concluir: orçamento-base completo já gerado por benchmark, mais o veredito de viabilidade. **O usuário vê um resultado útil antes de ter digitado qualquer custo de obra.**

### Módulo 1 — Projetos

Cadastro de múltiplos projetos (cada terreno/obra é um projeto), com status: `Prospecção` → `Viabilidade aprovada` → `Em obra` → `À venda` → `Vendido` → `Descartado`.

Campos: apelido, endereço, bairro, cidade, área do terreno, área construída, número de unidades, pavimentos, quartos e banheiros, padrão, zoneamento (taxa de ocupação e coeficiente de aproveitamento), datas previstas de início e fim.

### Módulo 2 — Aquisição do terreno

Linha a linha, cada uma com referência percentual típica pré-preenchida:

- Valor de compra e forma de pagamento (à vista / parcelado / permuta por unidade)
- **ITBI** (referência 2% a 3% do valor, varia por município)
- **Escritura e registro em cartório** (referência de 1% a 1,5%)
- Certidões, due diligence, advogado
- Corretagem na compra, se houver
- Demolição, limpeza, terraplanagem, muro de arrimo
- Sondagem do solo (SPT) — pode ficar aqui ou no pré-obra, mas **não pode ficar de fora**

### Módulo 3 — Pré-obra, projetos e legalização

Checklist acionável (cada item com previsto, pago, responsável, prazo e status). Deve incluir, no mínimo:

- Projeto arquitetônico, estrutural, hidrossanitário, elétrico e SPDA
- ART / RRT (CREA ou CAU) e responsável técnico
- Aprovação na prefeitura, taxas e **alvará de construção**
- Aprovação de concessionárias; ligações provisórias e definitivas de água, luz e esgoto
- **CNO (Cadastro Nacional de Obras) e INSS da obra por aferição indireta** — o custo mais esquecido por iniciantes; destaque-o
- **Habite-se / carta de habitação** e **averbação da construção na matrícula** (sem isso o imóvel não se vende bem nem se financia)
- AVCB / auto de vistoria do corpo de bombeiros, quando aplicável
- Desmembramento, unificação ou instituição de condomínio, quando aplicável

### Módulo 4 — Orçamento de obra por etapa (o núcleo)

Estrutura hierárquica **Etapa → Serviço → Insumo**, com as etapas abaixo e distribuição percentual típica pré-carregada e editável, usada para gerar o orçamento-base a partir apenas de `área construída × padrão`:

| Etapa | % típico do custo de obra (referência editável) |
|---|---|
| Serviços preliminares e canteiro | 2–3% |
| Movimento de terra e fundação | 6–9% |
| Estrutura e lajes | 14–18% |
| Alvenaria e vedações | 7–10% |
| Cobertura (estrutura, telhas, calhas, rufos) | 5–7% |
| Instalações hidrossanitárias | 5–7% |
| Instalações elétricas e dados | 5–8% |
| Impermeabilização | 1–2% |
| Esquadrias, portas, janelas e vidros | 6–9% |
| Revestimentos, contrapiso, reboco, gesso | 9–13% |
| Pisos e azulejos | 6–9% |
| Pintura | 4–6% |
| Louças, metais, bancadas e marmoraria | 4–6% |
| Área externa: calçada, muro, portão, paisagismo | 3–5% |
| Limpeza final e entrega | 1% |

Para cada linha, quatro colunas de acompanhamento que **nunca se confundem**:

- **Orçado** — o que planejei gastar
- **Comprometido** — já contratado ou pedido, mas ainda não pago
- **Realizado** — efetivamente pago
- **Avanço físico %** — quanto da etapa está fisicamente pronta

E dois alertas automáticos:

- `Realizado > Orçado` → **estouro de etapa**, em vermelho, com o valor do desvio
- `Avanço financeiro % > Avanço físico % + 15 pontos` → **aviso de que o dinheiro está saindo mais rápido do que a obra anda** (o sintoma precoce de orçamento furado)

### Módulo 5 — Mão de obra

Permitir comparar os dois modelos lado a lado, porque a escolha muda o custo total:

- **Empreitada global**: valor fechado ou R$/m2, cronograma de desembolso por medição, retenção de INSS de 11% quando aplicável
- **Administração direta**: quadro de pessoas (função, diária ou salário, dias por mês), com **encargos sobre folha estimados entre 70% e 100%** (editável) — iniciantes orçam só o salário e erram em quase o dobro
- Mestre de obras e acompanhamento técnico mensal
- EPI, alimentação, transporte e ferramentas

### Módulo 6 — Custos indiretos e contingência

Seguro de risco de engenharia; IPTU do terreno durante a obra; água e luz da obra; caçambas e entulho; vigilância; contador; taxas bancárias; placa e tapume.

- **Contingência / reserva técnica de 8% a 12%** sobre obra mais indiretos, pré-marcada em **10%**. Mostre uma nota explicando que obra sem reserva é a causa número um de obra parada.
- **Custo financeiro do capital**: se houver financiamento ou capital de terceiros, calcular juros sobre o saldo devedor mês a mês e somar ao custo do projeto.

### Módulo 7 — Compras, cotações e teto de preço

- Cadastro de insumos: descrição, unidade, quantidade necessária, preço de referência, etapa vinculada
- **Cotação de até 3 fornecedores por insumo**, com destaque do melhor preço e do valor economizado
- **Teto de compra por insumo**, derivado do orçamento: *"não pague mais de R$ X por m2 de porcelanato, senão a etapa de pisos estoura"*
- Registro de pedidos e entregas, com nota fiscal e data
- Histórico de preços por fornecedor, para negociar melhor na próxima obra

### Módulo 8 — Custos de venda e tributos

- Corretagem na venda (referência de 5% a 6% do preço)
- Marketing: fotos, anúncios, placa, home staging
- Cartório e certidões da venda
- **Tributos sobre o resultado**, selecionáveis por regime, com todas as alíquotas como **parâmetros editáveis** e nunca fixas no código:
  - **Pessoa Física** — ganho de capital em faixas progressivas (15% / 17,5% / 20% / 22,5%), sobre `preço de venda menos custo de aquisição e benfeitorias comprovadas`
  - **PJ Lucro Presumido, atividade imobiliária** — IRPJ (presunção de 8%), adicional de IR de 10%, CSLL (presunção de 12%), PIS 0,65%, COFINS 3%; carga efetiva da ordem de **5,9% a 6,8% da receita bruta**
  - **RET / patrimônio de afetação** — alíquota única sobre a receita, para incorporação registrada
- Exibir um comparativo **"quanto você paga de imposto em cada regime neste projeto"**, com aviso visível: *valores de referência; confirme com seu contador antes de decidir*.

### Módulo 9 — Painel de viabilidade (tela inicial)

No topo, sem precisar rolar:

- **Semáforo de decisão** com critério explícito e editável:
  - Verde — margem líquida de 20% ou mais **e** ROI anualizado de 25% ou mais
  - Amarelo — margem entre 12% e 20%
  - Vermelho — margem abaixo de 12%, ou preço de equilíbrio acima do preço de mercado da região
- Uma frase em português claro explicando o veredito. Exemplo: *"Investindo R$ 520 mil e vendendo a R$ 780 mil em 18 meses, sobram R$ 118 mil líquidos, margem de 15%. Dá lucro, mas a folga é pequena: 10% de estouro na obra derruba para 8%."*

Indicadores obrigatórios, cada um com o nome técnico e uma explicação de uma linha:

- Custo total do projeto (terreno + pré-obra + obra + indiretos + contingência + custo financeiro)
- **Custo por m2 construído**, com comparação ao CUB/SINAPI de referência da região — é assim que se descobre que o orçamento está irreal
- VGV / preço de venda estimado, e preço estimado por m2
- Lucro bruto e **lucro líquido depois dos impostos**
- **Margem líquida sobre o preço de venda (%)**
- **ROI sobre o capital próprio investido (%)** e **ROI anualizado**
- **Payback** em meses
- **Preço de equilíbrio** (o preço em que o lucro é zero)
- **Preço-alvo** para a margem que o usuário digitar
- **Teto de pagamento pelo terreno** (valor residual), dado o preço de mercado da região e a margem desejada

### Módulo 10 — Sensibilidade e cenários

- Três controles deslizantes com recálculo imediato: **custo de obra ±30%**, **preço de venda ±30%**, **prazo +12 meses**
- Tabela de cenários **Pessimista / Realista / Otimista** gerada automaticamente
- **Ponto de ruptura**: "este projeto deixa de dar lucro se o custo subir mais de 14% ou se o preço de venda cair mais de 11%"
- Comparação de até 3 projetos lado a lado, na mesma régua de indicadores

### Módulo 11 — Fluxo de caixa e cronograma

- Cronograma físico-financeiro mês a mês (curva S), distribuindo cada etapa no tempo
- **Pico de necessidade de caixa**: "em abril você precisa ter R$ 180 mil disponíveis"
- Alerta quando a necessidade de caixa projetada passa do capital próprio informado
- Saldo acumulado por mês, com as entradas de venda quando houver

### Módulo 12 — Diário de obra

Registro por data: etapa, o que foi feito, % de avanço, pessoas presentes, clima, fotos opcionais, pendências e ocorrências. Simples o bastante para ser preenchido no celular, em pé, no canteiro.

### Módulo 13 — Guia embutido

- Tooltip em **todo** campo, em linguagem de leigo, com a ordem de grandeza esperada
- Página **"Os 10 custos que quase todo iniciante esquece"**: INSS/CNO, habite-se, averbação, ligações definitivas, contingência, custo do capital parado, corretagem, imposto sobre o lucro, IPTU durante a obra, seguro
- Página **"Como descobrir o preço de venda do seu bairro em 15 minutos"**: método prático de comparáveis
- Checklist de legalização na ordem cronológica correta

---

## 3. MOTOR DE CÁLCULO — implemente exatamente estas fórmulas

Não improvise matemática. Centralize tudo em um único módulo de cálculo, puro e testável.

```
CUSTO_TERRENO      = preço + ITBI + escritura_registro + certidões + corretagem_compra
                     + demolição_limpeza + terraplanagem
CUSTO_PRE_OBRA     = projetos + ART_RRT + taxas_prefeitura + sondagem + alvará
                     + ligações_provisórias
CUSTO_OBRA_DIRETO  = soma das etapas (material + mão de obra + equipamento)
CUSTO_INDIRETO     = administração + seguros + IPTU_obra + utilidades + entulho
                     + vigilância + contador + CNO_INSS + habite_se + averbação
CONTINGENCIA       = pct_contingência × (CUSTO_OBRA_DIRETO + CUSTO_INDIRETO)
CUSTO_FINANCEIRO   = soma, mês a mês, de (saldo_devedor_mês × taxa_mensal)

CUSTO_TOTAL        = CUSTO_TERRENO + CUSTO_PRE_OBRA + CUSTO_OBRA_DIRETO
                     + CUSTO_INDIRETO + CONTINGENCIA + CUSTO_FINANCEIRO

CUSTO_VENDA_FIXO   = marketing + cartório_venda
pct_venda          = pct_corretagem + pct_tributo_efetivo      // ambos são % do preço

LUCRO_LIQUIDO      = PREÇO_VENDA × (1 − pct_venda) − CUSTO_VENDA_FIXO − CUSTO_TOTAL
MARGEM_LIQUIDA     = LUCRO_LIQUIDO / PREÇO_VENDA
ROI                = LUCRO_LIQUIDO / CAPITAL_PRÓPRIO_INVESTIDO
ROI_ANUALIZADO     = (1 + ROI) ^ (12 / prazo_total_meses) − 1
PAYBACK_MESES      = primeiro mês em que o saldo de caixa acumulado volta a ser >= 0
CUSTO_POR_M2       = (CUSTO_OBRA_DIRETO + CUSTO_INDIRETO + CONTINGENCIA) / área_construída
```

**Resolver de trás para frente** — é aqui que está o valor da ferramenta. Atenção: corretagem e tributo são percentuais do próprio preço, portanto isto é uma equação, não uma soma.

```
PREÇO_DE_EQUILÍBRIO = (CUSTO_TOTAL + CUSTO_VENDA_FIXO) / (1 − pct_venda)

PREÇO_ALVO(m)       = (CUSTO_TOTAL + CUSTO_VENDA_FIXO) / (1 − pct_venda − m)
                      onde m = margem líquida desejada

TETO_DO_TERRENO     = [ PREÇO_MERCADO × (1 − pct_venda − margem_alvo)
                        − CUSTO_VENDA_FIXO
                        − CUSTO_PRE_OBRA − CUSTO_OBRA_DIRETO
                        − CUSTO_INDIRETO − CONTINGENCIA − CUSTO_FINANCEIRO
                        − custos_fixos_de_aquisição ]
                      ÷ (1 + pct_ITBI + pct_registro + pct_corretagem_compra)
```

Regras de robustez obrigatórias:

- Se `1 − pct_venda − m <= 0`, não divida: exiba *"margem desejada inviável com estes percentuais"*
- Se `TETO_DO_TERRENO <= 0`, exiba *"com o preço de venda praticado na região, não existe preço de terreno que viabilize este projeto"*
- Nunca mostre `NaN`, `Infinity` ou `undefined` — mostre um travessão e a explicação
- Todo percentual é parâmetro nomeado e editável; **zero números mágicos no código**

---

## 4. REQUISITOS DE EXPERIÊNCIA DE USO

1. **Nenhum campo obrigatório.** Vazio significa "use a referência". Diferencie visualmente, com um ícone discreto, o que é **valor estimado** e o que é **valor informado pelo usuário** — e mostre no painel a porcentagem do orçamento que ainda é estimativa.
2. **Recálculo instantâneo.** Qualquer alteração atualiza todos os indicadores na mesma hora, sem botão de "calcular".
3. **Português do Brasil e formatação brasileira.** `R$ 1.234.567,89`, datas `dd/mm/aaaa`, vírgula decimal. Aceite o usuário digitando `450k`, `450 mil`, `1,2mi`, `450.000` ou `450000` e interprete corretamente.
4. **Mobile-first de verdade.** Vai ser usado no canteiro, com uma das mãos. Alvos de toque grandes, teclado numérico nos campos de valor, tabelas que rolam na horizontal sem quebrar a página.
5. **Linguagem de negócio, não de engenharia.** Escreva "quanto você vai gastar", não "dispêndio orçamentário". Termo técnico sempre com tradução ao lado: *VGV (o total que você espera receber vendendo)*.
6. **Nunca perder dados.** Salvamento automático; nada de botão "salvar" que o usuário esquece. Confirmação antes de qualquer exclusão, com opção de desfazer.
7. **Exportar e importar.** Exportar o projeto em JSON (backup e migração), o orçamento em CSV, e um resumo de viabilidade de uma página imprimível em PDF — para levar ao banco, ao sócio ou ao contador.
8. **Entrar em um clique e funcionar sem sinal.** Login com Google sem formulário. Depois do primeiro acesso, o app abre e opera offline, sincronizando sozinho quando a conexão volta — com o estado da sincronização sempre visível.
9. **Acessível e legível** em tema claro e escuro, com contraste adequado e fontes que não exigem esforço.

---

## 5. REQUISITOS TÉCNICOS

### 5.1 Stack obrigatória

**Angular + Firebase, usando a plataforma Firebase inteira.**

- **Angular** na versão mais recente estável: **standalone components** (sem NgModules), **signals e `computed`** para reatividade, **TypeScript em modo `strict`**, rotas com lazy loading por funcionalidade, **Typed Reactive Forms**.
- **Angular Material 3 + CDK** com tema próprio (claro e escuro), pelos componentes acessíveis e pelo comportamento já resolvido em telas pequenas.
- **`@angular/fire`** para toda a integração com o Firebase.
- **Locale pt-BR registrado** (`registerLocaleData(localePt)`, `LOCALE_ID: 'pt-BR'`), com pipes `currency: 'BRL'` e `date` em português.
- **Gráficos em SVG escrito à mão** dentro de componentes Angular (curva S, composição de custos, cenários, fluxo de caixa). Sem biblioteca de gráficos.

### 5.2 Serviços Firebase e para que serve cada um

| Serviço | Uso obrigatório neste projeto |
|---|---|
| **Authentication** | Login com Google em um clique, e e-mail/senha como alternativa. Sem formulário longo de cadastro. |
| **Firestore** | Banco de dados dos projetos, orçamentos, lançamentos, cotações e diário de obra. Com **persistência offline habilitada**. |
| **Cloud Functions** | Gatilhos que recalculam e gravam os totais consolidados do projeto a cada escrita; geração do PDF de viabilidade de uma página; snapshot mensal dos indicadores; disparo dos alertas. |
| **Cloud Firestore Security Rules** | Isolamento por usuário e por papel. Ninguém lê ou escreve projeto de outra pessoa. As regras são parte da entrega, não um detalhe. |
| **Cloud Storage** | Fotos do diário de obra e notas fiscais anexadas aos lançamentos, com regras de acesso equivalentes. |
| **Remote Config** | **Tabela de referências de mercado** (CUB por padrão, percentuais por etapa, alíquotas tributárias, percentuais de ITBI e corretagem) servida de fora do código, para atualizar os benchmarks **sem precisar de deploy**, com valores padrão embutidos como fallback. |
| **Cloud Messaging (FCM)** | Avisos de estouro de etapa e de pico de necessidade de caixa chegando. |
| **Cloud Scheduler + Scheduled Functions** | Resumo semanal do andamento das obras e verificação de necessidade de caixa do mês seguinte. |
| **App Check** | Proteção das chamadas, com reCAPTCHA v3 na web. |
| **Analytics** | Eventos das ações centrais: projeto criado, viabilidade calculada, projeto descartado, projeto vendido. |
| **Hosting** | Publicação em produção, com canal de preview para validar antes de subir. |
| **Emulator Suite** | Desenvolvimento e testes locais de Auth, Firestore, Functions e Storage, com script de dados de exemplo. |

### 5.3 Arquitetura — o motor de cálculo é uma biblioteca separada

Esta é uma exigência de arquitetura, não uma sugestão. O motor de cálculo vive em um pacote **puro, em TypeScript, com zero importação de Angular e zero importação de Firebase**, e é consumido **tanto pelo app Angular quanto pelas Cloud Functions**. Fonte única de verdade das fórmulas: o número que aparece na tela e o número que vai para o PDF nunca podem divergir.

```
construcao/
├─ firebase.json  .firebaserc  firestore.rules  firestore.indexes.json  storage.rules
├─ packages/calculo/        ← motor puro em TypeScript, sem dependências
│   └─ src/*.ts  +  *.spec.ts      (≥ 15 casos de teste)
├─ apps/web/                ← Angular (PWA)
└─ functions/               ← Cloud Functions, importa packages/calculo
```

Organização por `npm workspaces`. Não use Nx nem monorepo complexo.

### 5.4 Offline e PWA

- **PWA instalável** com `@angular/service-worker`.
- Depois do primeiro login, o app **funciona por completo sem sinal de internet** — lançar gasto, medir avanço, escrever no diário — e **sincroniza sozinho** quando a conexão volta, usando a persistência offline do Firestore.
- Indicador visível de estado: `sincronizado` / `salvo no aparelho, aguardando sinal`.

### 5.5 Modelo de dados no Firestore

```
usuarios/{uid}
projetos/{projetoId}
    membros: { "<uid>": "dono" | "editor" | "leitor" }
    consolidado: { ...indicadores gravados pela Function... }
  projetos/{projetoId}/etapas/{etapaId}
  projetos/{projetoId}/preObra/{itemId}
  projetos/{projetoId}/indiretos/{itemId}
  projetos/{projetoId}/insumos/{insumoId}/cotacoes/{cotacaoId}
  projetos/{projetoId}/lancamentos/{lancamentoId}
  projetos/{projetoId}/diario/{registroId}
  projetos/{projetoId}/snapshots/{aaaamm}
```

Compartilhamento por papel: **dono** administra e convida, **editor** lança custos e mede avanço, **leitor** só vê — para mostrar a obra ao sócio, ao engenheiro ou ao contador sem dar controle.

### 5.6 Qualidade

- **Testes unitários do pacote de cálculo** com no mínimo **15 casos**, cobrindo: cada regime tributário, as fórmulas resolvidas de trás para frente, divisão por zero, margem inviável, valores negativos, campos vazios, e a verificação de que o resultado da busca numérica coincide com a fórmula fechada no caso linear.
- **Testes das Security Rules** com o emulador: provar que um usuário não alcança o projeto de outro.
- Código comentado em português e nomes de domínio em português (`custoTotal`, `margemLiquida`, `tetoDoTerreno`), ainda que as palavras-chave sejam em inglês.
- `npm run` com os atalhos: `dev`, `emuladores`, `testes`, `build`, `deploy`.

---

## 6. CRITÉRIOS DE ACEITE

A entrega só está pronta quando **todos** passarem:

1. Abro o arquivo e, em até 2 minutos no assistente inicial, vejo um veredito de viabilidade completo, sem ter digitado nenhum custo de obra.
2. Informo apenas `área construída` e `padrão` e recebo um orçamento-base distribuído pelas 15 etapas, com custo por m2 coerente com a referência de mercado.
3. Digito a margem que quero e vejo imediatamente o preço de venda necessário.
4. Digito o preço de venda praticado no bairro e vejo o valor máximo que posso pagar pelo terreno.
5. Mexo no controle de custo de obra e todos os indicadores, o semáforo e a frase de veredito mudam juntos, sem travar.
6. Lanço um pagamento acima do orçado em uma etapa e recebo o alerta de estouro com o valor do desvio.
7. Troco o regime tributário e o lucro líquido muda de forma coerente, com o comparativo entre regimes visível.
8. Lanço um gasto no celular e ele aparece no computador sem eu recarregar a página.
9. Coloco o celular em modo avião, lanço um gasto e escrevo no diário, volto a ter sinal, e tudo sobe sozinho sem duplicar nada.
10. Exporto o resumo de viabilidade de uma página e ele é compreensível por alguém que nunca abriu o sistema.
11. `npm run testes` passa, com no mínimo 15 casos no pacote de cálculo e os testes de Security Rules no emulador.
12. Entro com uma segunda conta e **não consigo** ler nem escrever o projeto da primeira.
13. Altero um percentual de referência no Remote Config e o app passa a usar o valor novo **sem deploy**.
14. `npm run emuladores` sobe Auth, Firestore, Functions e Storage, com dados de exemplo carregados.
15. Em uma tela de 375 px de largura, nada fica cortado e nenhuma rolagem horizontal da página aparece.
16. Não existe nenhuma tela com `NaN`, `R$ undefined`, `Infinity` ou campo em branco sem explicação.

---

## 7. O QUE NÃO FAZER

- Não fazer formulário de cadastro: login com Google em um clique, e pronto.
- Não bloquear a tela quando falta sinal. O app é offline-first; quem está no canteiro continua trabalhando.
- Não deixar regra de segurança aberta "para resolver depois". Projeto de um usuário é invisível para os outros desde o primeiro commit.
- Não deixar as referências de mercado fixas no código: elas vêm do Remote Config, com padrão embutido como fallback.
- Não apresentar alíquotas de imposto, CUB ou preços de insumo como verdade absoluta: são **referências editáveis, com data e aviso de conferir com o contador**.
- Não construir um ERP de construtora. Esta é uma ferramenta de decisão para uma pessoa com até 3 obras.
- Não esconder os indicadores atrás de abas e cliques: o veredito mora na primeira tela.
- Não usar jargão sem tradução ao lado.
- Não entregar um protótipo visual sem o motor de cálculo funcionando de verdade.

---

## 8. COMO VOCÊ DEVE RESPONDER

1. **Não me faça perguntas antes de começar.** Assuma os padrões de mercado brasileiros, construa a coisa completa e, no final, liste em um bloco curto **"Premissas que adotei"** e **"O que você deve conferir com um contador ou engenheiro local"**.
2. Antes do código, mostre em no máximo 15 linhas: a lista de telas, o modelo de dados em uma frase e as referências percentuais que você vai usar como ponto de partida.
3. Depois, entregue o **arquivo completo e funcional de uma vez** — sem trechos omitidos, sem `// resto do código aqui`, sem "implemente você esta parte".
4. Depois do código, entregue um **roteiro de primeiro uso em 5 passos numerados**, escrito para quem nunca viu o sistema.
5. Por fim, liste **as 5 melhorias mais valiosas que ficaram de fora**, em ordem de impacto no negócio, para eu decidir o que pedir em seguida.

=== FIM DO PROMPT ===
