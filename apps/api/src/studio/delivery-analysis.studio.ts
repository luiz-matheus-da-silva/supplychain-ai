import { createDeliveryAnalysisWorkflow } from '../composition/delivery-analysis.composition.js';

/**
 * Ponto de entrada do LangGraph Studio.
 *
 * O `langgraph.json` aponta para este arquivo com o texto
 * "./src/studio/delivery-analysis.studio.ts:graph", que significa
 * "arquivo : nome do export". O Studio importa o arquivo, lê o export `graph`
 * e passa a desenhar os nós e as transições do grafo compilado.
 *
 * Reaproveitamos a raiz de composição: é exatamente o mesmo grafo que atende
 * o endpoint HTTP, com o PostgreSQL e o Ollama reais.
 *
 * Observação: no Studio a entrada é JSON, então as datas chegam como texto
 * (ex.: "2018-01-01"). O PostgreSQL aceita esse formato nos filtros.
 */
export const graph = createDeliveryAnalysisWorkflow();
