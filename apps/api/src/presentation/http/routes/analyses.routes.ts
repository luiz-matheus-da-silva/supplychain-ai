import type { FastifyPluginAsync } from 'fastify';

import type { AnalysisHistoryFilters } from '../../../application/ai/history/analysis-history.types.js';
import type { AnalysisHistoryRepository } from '../../../application/ai/ports/analysis-history.repository.js';

import { NotFoundError } from '../errors/http-errors.js';
import { analysesQuerySchema, analysisParamsSchema } from '../schemas/analyses-query.schema.js';
import { parseRequest } from '../validation/parse-request.js';

/** Histórico de execuções dos workflows de IA: listar e abrir uma análise anterior. */
export function createAnalysesRoutes(history: AnalysisHistoryRepository): FastifyPluginAsync {
  return async (app) => {
    app.get('/ai/analyses', async (request) => {
      const query = parseRequest(analysesQuerySchema, request.query, {
        code: 'INVALID_QUERY',
        message: 'Parâmetros de consulta inválidos.',
      });

      const filters: AnalysisHistoryFilters = {
        page: query.page,
        limit: query.limit,
        ...(query.workflow !== undefined && { workflow: query.workflow }),
        ...(query.status !== undefined && { status: query.status }),
      };

      return history.list(filters);
    });

    app.get('/ai/analyses/:id', async (request) => {
      const { id } = parseRequest(analysisParamsSchema, request.params, {
        code: 'INVALID_PARAMS',
        message: 'Identificador inválido.',
      });

      const analysis = await history.findById(id);
      if (!analysis) {
        throw new NotFoundError('ANALYSIS_NOT_FOUND', 'Análise não encontrada.');
      }

      return analysis;
    });
  };
}
