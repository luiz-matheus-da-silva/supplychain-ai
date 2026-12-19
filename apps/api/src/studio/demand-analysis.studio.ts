import { createDemandAnalysisWorkflow } from '../composition/demand-analysis.composition.js';

/**
 * Ponto de entrada do LangGraph Studio para o grafo de demanda
 * (ver `langgraph.json`: "./src/studio/demand-analysis.studio.ts:graph").
 *
 * É o mesmo grafo do endpoint HTTP, com PostgreSQL e Ollama reais. No Studio a entrada é JSON,
 * então as datas chegam como texto e `to` é EXCLUSIVO (dia seguinte ao último dia analisado):
 * { "request": { "current": { "from": "2018-01-01", "to": "2018-07-01" },
 *                "comparison": { "from": "2017-01-01", "to": "2017-07-01" } } }
 */
export const graph = createDemandAnalysisWorkflow();
