# Redesign do Vale Construir: entrega

Branch `claude/quizzical-elion-75cb13`, com 27 commits sobre `main` (4f31ea5).

## O que tem aqui

- **Figma:** https://www.figma.com/design/nDgzTRgZ0598zsk0VmiTUE. Tem Fundações, Componentes e duas telas: Terreno em 1280 e 375, e Obra. As outras 13 telas não foram desenhadas, porque o limite do plano Starter barrou (veja "Ficou de fora").
- **Prints:** 60 de antes e 60 de depois em `prints/`, das 15 telas em 1280 e 375 px, nos temas claro e escuro. Os pares ficam lado a lado em `antes-e-depois.html`.
- **Medição:** o mesmo script mede o build de `main`, que é o antes, e o do branch, que é o depois, com a mesma régua. Cada número abaixo soma as 60 medições (15 telas × 4 variantes).

## Tabela de aceite

| Item | Antes | Depois | Meta |
|---|---|---|---|
| Campos de dinheiro que formatam | 0 de 24 campos e 0 de 103 células de tabela | 24 de 24 e 103 de 103 | todos |
| Mensagens sobrepostas | 74 | **0** | 0 |
| Mensagens de apoio com mais de 2 linhas | 26 | **0** | 0 |
| Desenhos de campo | 2 (`app-campo` + 25 `input.entrada` soltos) | **1** em duas densidades (`app-campo` e `.campo-compacto`) | 1 em duas densidades |
| `prompt()` / `confirm()` nativos | 2 e 6 (o prompt original estimava 4) | **0 e 0** | 0 |
| Dica ligada ao campo para leitor de tela (`aria-describedby` quebrado) | 192 | **0** | sempre |
| Alvos de toque menores que 44 px | 540 | **0** | 0 |
| Fonte fora da escala `--t-*` | 0 | 0 | 0 |
| Rolagem horizontal em 375 px | 0 | 0 | 0 |
| Testes | 67 | **138** (67 do motor + 71 da máscara) | 67 + máscara |
| Build de produção | — | **sem avisos** | sem avisos |

Notas da medição:
- O total de células de tabela mudou junto com o desenho das tabelas. Em Outros custos foi de 48 para 42, e em Compras de 2 para 1.
- No Diário, os dois campos numéricos estavam soltos e agora ficam dentro do formulário do Material, então não contam mais como célula de tabela.
- O motor de cálculo não mudou. O diff em `packages/` mexe só em `formato.ts` e no novo `formato.spec.ts`.

## Ficou de fora, e por quê

1. **Figma das 13 telas restantes, e a conferência da Obra.** A conta é Starter e o limite de chamadas do MCP do Figma estourou em 7/12. Em 8/12 estourou de novo na segunda chamada. Dá para retomar quando o limite renovar, ou com um plano pago.
2. **Certidões (R$ 1.500) e Sondagem (R$ 2.800).** A tela mostra esses valores como referência, mas o motor usa 0 quando o campo está vazio. Isso é decisão de produto e mexe em número, por isso não mudei.
3. **Rótulo "PIS (0,65%)".** Esse rótulo é montado dentro do motor, então ficou como está.
4. **Seed.** O `scripts/seed.mjs` falha em `referencias/vigente` porque as faixas do IR são lista de listas, que o Firestore não aceita. O defeito é anterior ao redesign. Projetos, diário e compras são gravados antes do erro.
5. **Achado da revisão que não corrigi.** Campo sem dica não tem o painel de ajuda que explica como voltar à referência. A linha de apoio já mostra a referência, e pôr um botão de ajuda em todo campo seria ruído.

## Defeitos antigos corrigidos no caminho

- As referências ajustadas na tela não persistiam. Agora persistem campo a campo, e apagar um campo desfaz só aquele ajuste.
- O RET corrompia a faixa do IR salva no navegador.
- A data do Diário vinha em UTC: depois das 21h, no Brasil, o registro saía com a data de amanhã.
- "1 registros" agora é "1 registro".
- Colar "500" depois de "1.000" num campo de dinheiro gravava R$ 1. Esse defeito era desta mudança e foi pego na revisão.
