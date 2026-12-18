import { randomUUID } from 'node:crypto';

import type { FastifyInstance, FastifyRequest } from 'fastify';

/** Nome do cabeçalho que carrega o identificador de correlação. */
export const REQUEST_ID_HEADER = 'x-request-id';

/** Só aceitamos ids simples e curtos, para ninguém injetar lixo (ou quebra de linha) no log. */
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,64}$/;

/**
 * Define o id da requisição (correlation ID).
 *
 * Se quem chamou já mandou `x-request-id` (um gateway, o frontend), reaproveitamos para
 * rastrear a mesma requisição entre sistemas. Caso contrário geramos um UUID.
 * Passe esta função na opção `genReqId` do Fastify.
 */
export function generateRequestId(request: { headers: FastifyRequest['headers'] }): string {
  const incoming = request.headers[REQUEST_ID_HEADER];

  if (typeof incoming === 'string' && SAFE_REQUEST_ID.test(incoming)) {
    return incoming;
  }

  return randomUUID();
}

/**
 * Devolve o id na resposta. O Fastify já inclui `reqId` em todos os logs da requisição;
 * com o cabeçalho, o cliente consegue citar o mesmo id ao reportar um problema.
 */
export function registerRequestIdHeader(app: FastifyInstance): void {
  app.addHook('onSend', async (request, reply) => {
    reply.header(REQUEST_ID_HEADER, request.id);
  });
}
