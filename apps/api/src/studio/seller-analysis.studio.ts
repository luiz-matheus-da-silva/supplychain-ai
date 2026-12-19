import { createSellerAnalysisWorkflow } from '../composition/seller-analysis.composition.js';

/**
 * Ponto de entrada do LangGraph Studio para o grafo de vendedores
 * (ver `langgraph.json`: "./src/studio/seller-analysis.studio.ts:graph").
 *
 * É o mesmo grafo do endpoint HTTP, com PostgreSQL e Ollama reais. No Studio a entrada
 * é JSON, então as datas chegam como texto (ex.: "2018-01-01"), e `sellerId` é obrigatório:
 * { "request": { "sellerId": "..." } }
 */
export const graph = createSellerAnalysisWorkflow();
