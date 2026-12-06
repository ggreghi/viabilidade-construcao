# Vale Construir?

Painel de viabilidade e controle de custos para quem quer **construir casas para vender**.

Responde três perguntas, e é por elas que a aplicação deve ser julgada:

| | Pergunta | Onde |
|---|---|---|
| **1** | **Vale a pena?** | Semáforo verde / amarelo / vermelho, com a frase explicando o porquê |
| **2** | **Quanto posso pagar pelo terreno?** | Teto calculado de trás para frente, pelo método residual |
| **3** | **Por quanto preciso vender?** | Preço de equilíbrio e preço para a margem desejada |

A premissa de projeto é que **o usuário não sabe os preços**. Todo campo vazio
entra com uma referência de mercado, e a tela sempre mostra o que é estimativa
e o que foi informado.

---

## Como rodar

```bash
npm install
```

### Desenvolvimento

```bash
npm run dev
```

Sobe o compilador do pacote de cálculo em modo observação e o servidor do
Angular em <http://localhost:4200>.

Em paralelo, em outro terminal, o Firebase local:

```bash
npm run emuladores
```

E, uma vez, os dados de exemplo:

```bash
npm run seed
```

O seed cria dois projetos — um em obra com uma etapa estourada, outro em
prospecção de terreno — e imprime o login de exemplo.

> **Pré-requisito:** o Emulator Suite exige **JDK 21 ou superior**
> (`java -version`). O restante do projeto roda só com Node 20.19+.

### Testes

```bash
npm run testes
```

Roda os 67 testes do motor de cálculo e, em seguida, os testes das regras de
segurança contra o emulador.

Só o motor, sem precisar de Java:

```bash
npm test -w @construcao/calculo
```

### Conferir as regras já publicadas

```bash
npm run conferir:producao
```

Confirma, contra o projeto de verdade, que o banco não ficou aberto: nove
operações anônimas que precisam ser todas recusadas. É a checagem que pega o
erro mais caro de todos — Firestore publicado em modo de teste, que nada no
app denuncia, porque para quem está logado continua funcionando igual.

Não cria conta nem escreve nada. O isolamento *entre* usuários fica a cargo de
`npm run test:regras`, no emulador.

### Publicar

O projeto já está apontado para `viabilidade-obra-bf366` em `.firebaserc` e em
`apps/web/src/environments/environment.ts`.

```bash
npm run deploy
```

`npm run preview` publica em um canal temporário antes de ir para produção.

> **Use os scripts npm, não `firebase deploy` direto.** O `firebase.json` não
> tem hooks `predeploy`, porque o `$RESOURCE_DIR` deles não sobrevive ao shell
> do Windows. Quem compila o pacote de cálculo, empacota as Functions e gera o
> bundle do Angular são os scripts — `firebase deploy` sozinho publicaria o
> que estiver em `dist/` e `lib/` de uma build anterior, sem avisar.

### Primeira publicação: o que precisa existir no console

O `deploy` falha se algum destes não estiver pronto. A ordem importa.

| # | Passo | Onde | Plano |
|---|---|---|---|
| 1 | Entrar no CLI **com a conta dona do projeto** | `firebase login` | — |
| 2 | Criar o banco do Firestore em `southamerica-east1` | Console → Build → Firestore Database | Spark |
| 3 | Ativar o provedor **Google** | Console → Build → Authentication → Sign-in method | Spark |
| 4 | Criar o bucket do Storage | Console → Build → Storage | **Blaze** |
| 5 | Mudar para o plano Blaze | Console → ⚙ → Uso e faturamento | **Blaze** |

Criar o banco no passo 2 também liga a API do Firestore, que é o que o CLI
precisa para publicar regras e índices.

**Sem o plano Blaze o app funciona assim mesmo**, porque o motor de cálculo
roda no cliente: site, login, projetos, orçamento, viabilidade, cenários,
fluxo de caixa e diário continuam inteiros. O que fica de fora é só o que
depende de Cloud Functions e Storage:

- relatório de viabilidade em PDF
- consolidação dos indicadores no servidor
- avisos por push e os resumos agendados
- convidar membro por e-mail
- fotos no diário e anexo de nota fiscal

Para subir só a parte que funciona no Spark:

```bash
npm run deploy:web && firebase deploy --only firestore
```

Dois campos de `environment.ts` ficam vazios por padrão e cada um desliga um
recurso enquanto estiver assim:

| Campo | Onde pegar | O que destrava |
|---|---|---|
| `recaptchaSiteKey` | Console → App Check → reCAPTCHA v3 | App Check |
| `vapidKey` | Console → Cloud Messaging → Web Push certificates | Avisos no aparelho |

Ao preencher `vapidKey`, repita a configuração do Firebase em
`apps/web/public/firebase-messaging-sw.js` — um service worker não consegue
importar o bundle do app, então essa duplicação é inevitável.

---

## Arquitetura

```
construcao/
├─ packages/calculo/     motor de viabilidade — TypeScript puro
├─ apps/web/             Angular 21 (PWA, standalone, signals)
├─ functions/            Cloud Functions (southamerica-east1)
├─ scripts/              seed do emulador e testes de regras
└─ firestore.rules  storage.rules  firebase.json
```

### O motor de cálculo é um pacote separado

`@construcao/calculo` não importa Angular nem Firebase. É consumido pelo app e
pelas Cloud Functions — as Functions o levam dentro do bundle, via esbuild.
Fonte única de verdade das fórmulas: o número da tela, o do relatório em PDF e
o do alerta por push são o mesmo número.

### Reatividade

A tela edita um rascunho local em signal; `resultado` é um `computed` sobre
ele. Por isso não existe botão "calcular" — mexer em qualquer campo já atualiza
o semáforo, a margem, a curva S e o fluxo de caixa. A gravação no Firestore
acontece 700 ms depois da última tecla, separada do recálculo.

### Resolver de trás para frente

Os três cálculos que dão valor à ferramenta são resolvidos por busca numérica
(bissecção) em vez de fórmula fechada, porque o Lucro Presumido tem o adicional
de IR com limite e a pessoa física tem faixas progressivas — os dois quebram a
linearidade. Os testes provam que, no caso linear (RET), o resultado coincide
com a fórmula fechada:

```
PREÇO_DE_EQUILÍBRIO = (CUSTO_TOTAL + CUSTO_VENDA_FIXO) / (1 − pct_venda)
PREÇO_ALVO(m)       = (CUSTO_TOTAL + CUSTO_VENDA_FIXO) / (1 − pct_venda − m)
TETO_DO_TERRENO     = resíduo, após custos e margem alvo, dividido pelo
                      acréscimo de ITBI, registro e corretagem de compra
```

### Mão de obra é ajuste, não soma

O orçamento por etapa já embute material **e** mão de obra, porque é assim que
o CUB e o R$/m² de mercado funcionam. A mão de obra que o usuário informa é
comparada com a implícita no orçamento, e só a diferença entra no custo. Somar
seria contar duas vezes — e é o erro mais comum em planilha de obra.

### Dados

```
usuarios/{uid}
projetos/{projetoId}                    projeto inteiro + membros + consolidado
  projetos/{projetoId}/insumos/{id}
  projetos/{projetoId}/diario/{id}
snapshots/{projetoId}/meses/{aaaamm}    só as Functions escrevem
referencias/vigente
```

Etapas, checklist de pré-obra e indiretos ficam **dentro** do documento do
projeto: são conjuntos pequenos e de tamanho fixo, sempre lidos juntos, e em
documento único a leitura é uma só e a escrita é atômica. Só as coleções que
crescem sem limite viraram subcoleções.

`snapshots` fica fora de `/projetos` de propósito: a regra de subcoleção
deixaria qualquer editor reescrever o histórico.

### Serviços Firebase

| Serviço | Papel |
|---|---|
| Authentication | Google em um clique — único provedor ativo |
| Firestore | Dados, com persistência offline ligada |
| Cloud Functions | Consolida indicadores a cada escrita, gera o PDF, dispara alertas, resumo semanal e snapshot mensal |
| Security Rules | Isolamento por usuário e por papel — dono, editor, leitor |
| Storage | Fotos do diário, notas fiscais, relatórios em PDF |
| Remote Config | Referências de mercado atualizáveis **sem deploy**, com padrão embutido como fallback |
| Cloud Messaging | Aviso de estouro de etapa e de necessidade de caixa |
| Cloud Scheduler | Resumo semanal, checagem de caixa no dia 25, snapshot mensal no dia 1º |
| App Check | reCAPTCHA v3, ligado quando há chave configurada |
| Hosting | Produção e canais de preview |

---

## Aviso

As referências de custo, CUB, preços de venda e alíquotas tributárias são
**pontos de partida editáveis**, não aconselhamento. A escolha entre pessoa
física, Lucro Presumido e RET muda o resultado em dezenas de milhares de reais
e depende de fatores que a ferramenta não conhece. Confirme o orçamento com um
engenheiro ou arquiteto responsável e a parte tributária com um contador antes
de comprar terreno ou assinar contrato.
