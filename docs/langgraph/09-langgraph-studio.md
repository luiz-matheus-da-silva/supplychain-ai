# 09 - Visualizando no LangGraph Studio

Até aqui você entendeu o grafo lendo código. O **LangGraph Studio** permite
_ver_ o mesmo grafo: os nós, as transições e o State mudando a cada passo. É a
melhor ferramenta para estudar e depurar.

## Como funciona

O Studio é uma interface web. Ela não executa o seu código: ela se conecta a um
**servidor local** que o CLI do LangGraph sobe a partir do seu projeto.

```
Seu código (grafo compilado)
        │  lido por
        ▼
servidor local: langgraphjs dev   ◄── http://localhost:2024
        ▲
        │  consulta nós, executa, lê o State
Studio (página web)
```

Para isso, precisamos de três coisas: **exportar o grafo compilado**, **descrevê-lo
em um `langgraph.json`** e **subir o servidor**.

## Passo 1: exportar o grafo compilado

O Studio precisa importar um arquivo e encontrar o grafo já compilado (o resultado
de `.compile()` do capítulo 04). Arquivo:
[`delivery-analysis.studio.ts`](../../apps/api/src/studio/delivery-analysis.studio.ts).

```ts
import { createDeliveryAnalysisWorkflow } from '../composition/delivery-analysis.composition.js';

export const graph = createDeliveryAnalysisWorkflow();
```

Reaproveitamos a **raiz de composição** do capítulo 08. Por isso o grafo no Studio é
exatamente o mesmo da API, com o PostgreSQL e o Ollama reais. Nenhum código do grafo
foi duplicado.

## Passo 2: o `langgraph.json`

Arquivo: [`apps/api/langgraph.json`](../../apps/api/langgraph.json).

```json
{
  "node_version": "24",
  "graphs": {
    "delivery_analysis": {
      "path": "./src/studio/delivery-analysis.studio.ts:graph",
      "description": "Coleta métricas de entrega no PostgreSQL e gera um diagnóstico com o Ollama."
    }
  }
}
```

- **`graphs`**: um dicionário. A chave (`delivery_analysis`) é o nome que aparece no Studio.
- **`path`**: no formato `arquivo:export`. Aqui, o arquivo do passo 1 e o export `graph`.
- **`node_version`**: versão do Node usada se você empacotar o projeto em Docker. Em
  desenvolvimento local vale a que está instalada.

Você pode declarar vários grafos, um por chave.

## Passo 3: instalar e iniciar

O CLI é a dependência de desenvolvimento `@langchain/langgraph-cli` (já instalada na API).
O comando fica no `package.json`:

```json
"studio": "langgraphjs dev"
```

Rode com o PostgreSQL ativo e o Ollama funcionando:

```bash
npm run studio --workspace apps/api
```

A saída informa os endereços:

```
- API: http://localhost:2024
- Studio UI: https://smith.langchain.com/studio?baseUrl=http://localhost:2024
```

O comando precisa rodar **dentro de `apps/api`** (o `npm run ... --workspace` já faz isso),
porque o `env.ts` procura o `.env` dois níveis acima da pasta atual.

## Passo 4: abrir e executar no Studio

1. Abra o endereço **Studio UI**. É necessário entrar com uma conta do LangSmith
   (gratuita). O navegador se conecta ao seu servidor local.
2. Escolha o grafo `delivery_analysis`.
3. Na entrada (_Input_), informe o State inicial em JSON:

```json
{
  "request": {
    "from": "2018-01-01",
    "to": "2018-07-01"
  }
}
```

4. Execute e acompanhe cada nó.

Atenção a duas diferenças em relação ao endpoint HTTP:

- No Studio a entrada é o **State** do grafo (`request`), e não o corpo do POST.
- O campo `to` aqui é o **limite final exclusivo**, igual ao tipo `AnalyticsDateFilter`.
  O endpoint HTTP é que converte o `to` inclusivo (`2018-06-30`) para o dia seguinte.
  As datas entram como texto, e o PostgreSQL as aceita.

## O que você deve ver

**Nós e transições**, exatamente como definidos no capítulo 03:

```
__start__ ──► collect_delivery_metrics ──► analyze_delivery_metrics ──► __end__
```

**O State a cada passo.** Cada execução grava um _checkpoint_ por etapa. Na execução
real que usei para validar este capítulo, o histórico foi:

| Passo (checkpoint)      | `status`            | `metrics`    | `analysis`   | Próximo nó                 |
| ----------------------- | ------------------- | ------------ | ------------ | -------------------------- |
| Entrada                 | `pending`           | vazio (null) | vazio (null) | `__start__`                |
| Antes da coleta         | `pending`           | vazio (null) | vazio (null) | `collect_delivery_metrics` |
| Depois da coleta        | `metrics_collected` | preenchido   | vazio (null) | `analyze_delivery_metrics` |
| Depois da análise (fim) | `completed`         | preenchido   | preenchido   | nenhum                     |

Esta tabela é a visão prática do capítulo 01: cada nó devolve uma **atualização parcial**
e o LangGraph mescla no State. Clique em cada passo no Studio para ver os campos
mudando.

## O que foi e não foi validado

- **Validado:** o servidor local sobe, lista o grafo `delivery_analysis`, devolve os
  nós e as arestas acima, executa o grafo de ponta a ponta (cerca de 26 segundos com
  o `qwen2.5vl:7b`) e registra o histórico de estados da tabela. Esses são os mesmos
  endpoints que o Studio consome.
- **Não validado:** a interface web em si, que exige login no LangSmith e abrir o
  navegador. Se algo se comportar diferente do descrito aqui, confie no que ela mostra.

## Problemas comuns

| Sintoma                                  | Causa provável                                                                                                         |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Erro de variáveis de ambiente ao iniciar | O comando não rodou dentro de `apps/api`, então o `.env` não foi encontrado.                                           |
| `OLLAMA_MODEL não foi configurado`       | Falta a variável no `.env`. O grafo é criado ao iniciar o servidor (diferente da API HTTP, que cria só na 1ª chamada). |
| A execução falha na coleta               | PostgreSQL desligado ou `DATABASE_URL` incorreta.                                                                      |
| A execução falha na análise              | Ollama desligado ou o modelo informado não está instalado (`ollama list`).                                             |
| Porta 2024 ocupada                       | Outro servidor do LangGraph aberto. Use `--port` ou encerre o anterior.                                                |
| A pasta `.langgraph_api/` aparece        | É o estado local do servidor de desenvolvimento. Já está no `.gitignore`.                                              |

**Privacidade:** se você definir variáveis `LANGSMITH_*` (como a chave de API e o
rastreamento), as execuções podem ser enviadas ao LangSmith, incluindo as métricas e o
texto gerado. Só faça isso se for intencional.

## Exercícios

1. Execute o grafo no Studio e clique no checkpoint "Depois da coleta". Confirme que
   `analysis` ainda está vazio.
2. Altere o `request` para um período sem pedidos (por exemplo, o ano 2000). O que o
   nó de análise recebe? Como a IA responde a uma amostra vazia?
3. Adicione um terceiro nó no grafo (exercício do capítulo 03) e reinicie o servidor.
   O novo nó aparece no desenho?
4. Compare duas execuções com a mesma entrada. O `riskLevel` mudou? Nas execuções
   deste projeto, períodos quase idênticos já resultaram em `low` e em `moderate`,
   o que mostra que a saída de um LLM não é totalmente determinística.

Anterior: [08 - Do grafo ao endpoint HTTP](08-endpoint-http.md). Voltar ao [índice](README.md).
