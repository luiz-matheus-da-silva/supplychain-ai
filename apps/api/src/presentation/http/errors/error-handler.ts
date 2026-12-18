import type { FastifyError, FastifyInstance } from 'fastify';

import { HttpError } from './http-errors.js';

/** Formato ÚNICO de erro da API. Todo erro, de qualquer rota, sai assim. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
    /** Identificador da requisição: o usuário informa e achamos o log correspondente. */
    requestId: string;
  };
}

/**
 * Registra o tratamento central de erros.
 *
 * Regra de segurança: erros inesperados (5xx) NUNCA expõem a mensagem original nem a
 * stack trace ao cliente. Eles são gravados no log, com o requestId, e o cliente recebe
 * uma mensagem genérica.
 */
export function registerErrorHandling(app: FastifyInstance): void {
  app.setErrorHandler((error: FastifyError | HttpError, request, reply) => {
    // 1. Erros que nós mesmos lançamos: mensagem e detalhes já são seguros.
    if (error instanceof HttpError) {
      request.log.warn({ code: error.code }, error.message);

      const body: ApiErrorBody = {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details !== undefined && { details: error.details }),
          requestId: request.id,
        },
      };

      return reply.status(error.statusCode).send(body);
    }

    // 2. Erros do próprio Fastify causados pelo cliente (ex.: JSON malformado no body).
    const statusCode = typeof error.statusCode === 'number' ? error.statusCode : 500;

    if (statusCode >= 400 && statusCode < 500) {
      request.log.warn({ code: error.code }, error.message);

      const body: ApiErrorBody = {
        error: {
          code: 'BAD_REQUEST',
          message: 'A requisição é inválida.',
          requestId: request.id,
        },
      };

      return reply.status(statusCode).send(body);
    }

    // 3. Qualquer outra coisa é bug ou falha de infraestrutura: log completo, resposta genérica.
    request.log.error({ err: error }, 'Erro inesperado ao processar a requisição');

    const body: ApiErrorBody = {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Erro interno do servidor.',
        requestId: request.id,
      },
    };

    return reply.status(500).send(body);
  });

  // Rotas inexistentes seguem o mesmo formato (em vez do JSON padrão do Fastify).
  app.setNotFoundHandler((request, reply) => {
    const body: ApiErrorBody = {
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Rota não encontrada.',
        requestId: request.id,
      },
    };

    return reply.status(404).send(body);
  });
}
