import type { FastifyServerOptions } from 'fastify';

/**
 * Configuração do logger estruturado (pino, embutido no Fastify).
 *
 * - Cada linha é um JSON com nível, horário e `reqId` (o correlation ID).
 * - Em teste o log é desligado para não poluir a saída.
 * - `redact` remove credenciais caso algum cabeçalho seja logado no futuro.
 */
/** Tipo da opção `logger` do Fastify, sem `undefined` (o projeto usa exactOptionalPropertyTypes). */
export type LoggerOptions = NonNullable<FastifyServerOptions['logger']>;

export function buildLoggerOptions(nodeEnv: string): LoggerOptions {
  if (nodeEnv === 'test') {
    return false;
  }

  return {
    level: 'info',
    redact: {
      paths: ['req.headers.authorization', 'req.headers.cookie'],
      censor: '[REDACTED]',
    },
  };
}
