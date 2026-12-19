# Estudando LangGraph com o SupplyChain AI

Este diretório é um **tutorial passo a passo** para aprender LangChain e LangGraph
usando um caso real deste projeto: o fluxo de análise de entregas.

A ideia: você lê um conceito, abre o arquivo indicado e vê o mesmo conceito
aplicado no código. Ao final de cada capítulo há um **exercício**.

---

## LangChain x LangGraph

| Ferramenta    | Pergunta que responde                                                        | Exemplo neste projeto                                      |
| ------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------- |
| **LangChain** | "Como falar com um modelo e formatar a entrada e a saída?"                   | `ChatPromptTemplate`, `ChatOllama`, `withStructuredOutput` |
| **LangGraph** | "Como organizar várias etapas que compartilham dados, com ordem e controle?" | `StateGraph` com os nós `collect` e `analyze`              |

Em resumo: o LangChain fornece **peças** (modelo, prompt, parser). O LangGraph
fornece **o fluxo** que conecta essas peças e as outras etapas da aplicação,
mantendo um **estado** compartilhado entre elas.

---

## Ordem sugerida de estudo

1. [01 - State: a memória do grafo](01-state.md)
2. [02 - Nós: funções que fazem o trabalho](02-nodes.md)
3. [03 - Arestas e o grafo: a ordem de execução](03-grafo-e-arestas.md)
4. [04 - Compilar e executar com `invoke`](04-compilar-e-executar.md)
5. [05 - Cadeia com LLM e saída estruturada](05-cadeia-llm-e-saida-estruturada.md)
6. [06 - Testando um grafo sem IA real](06-testes.md)
7. [07 - Próximos passos](07-proximos-passos.md)
8. [08 - Do grafo ao endpoint HTTP](08-endpoint-http.md)
9. [09 - Visualizando no LangGraph Studio](09-langgraph-studio.md)
10. [10 - Construindo o segundo grafo: análise de vendedor](10-grafo-de-vendedores.md)
11. [11 - Política de fallback](11-politica-de-fallback.md)
12. [12 - Recortes geográficos na análise de entregas](12-plano-recortes-geograficos.md)
13. [13 - Seller Intelligence com comparação, notas e tendência](13-plano-seller-intelligence.md) _(implementado)_
14. [14 - Demand Intelligence: comparação de demanda entre dois períodos](14-plano-demand-intelligence.md) _(implementado)_

---

## Glossário rápido

- **Grafo (graph):** conjunto de nós ligados por arestas. Executa do `START` até o `END`.
- **Estado (State):** objeto que todos os nós leem e atualizam.
- **Canal (channel):** cada campo do State. Tem um valor padrão e um reducer.
- **Reducer:** função que decide como um novo valor substitui (ou combina com) o anterior.
- **Nó (node):** função `(state) => atualização parcial`.
- **Aresta (edge):** ligação que diz qual nó executa depois de outro.
- **Compilar (`compile`):** valida o grafo e gera o objeto executável.
- **Invocar (`invoke`):** executa o grafo com uma entrada e devolve o State final.
- **Porta (port):** interface que a aplicação define e a infraestrutura implementa.
- **Saída estruturada:** resposta do modelo validada por um schema (aqui, Zod).

---

## Como rodar os exemplos deste projeto

Pré-requisitos e variáveis de ambiente estão no [README da raiz](../../README.md).

```bash
# Testes do grafo (não precisam de banco nem de Ollama)
npm test --workspace apps/api

# Execução real do grafo com o Ollama (precisa de OLLAMA_MODEL no .env)
npm run smoke:delivery-analysis --workspace apps/api
```

O código do módulo está em
[`apps/api/src/application/ai/delivery-analysis/`](../../apps/api/src/application/ai/delivery-analysis/README.md).

---

## Dica de estudo

Leia os capítulos **na ordem** e, em cada um, abra o arquivo real citado. Se quiser
testar seu entendimento, altere algo pequeno (um nome de nó, um reducer, um
teste) e rode os testes. Errar e ver a mensagem de erro é uma das formas mais
rápidas de aprender LangGraph.
