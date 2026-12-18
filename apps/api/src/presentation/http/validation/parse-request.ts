import type { ZodType } from 'zod';

import { ValidationError } from '../errors/http-errors.js';

interface ParseFailure {
  code: string;
  message: string;
}

/**
 * Valida uma entrada (query, params ou body) com um schema Zod.
 *
 * Devolve o dado já tipado e convertido, ou lança `ValidationError` (HTTP 400) com a
 * lista de problemas. Centraliza o que antes cada rota repetia com `safeParse` + `reply`.
 */
export function parseRequest<T>(schema: ZodType<T>, input: unknown, failure: ParseFailure): T {
  const result = schema.safeParse(input);

  if (result.success) {
    return result.data;
  }

  // Só campo + mensagem: o suficiente para o cliente corrigir, sem vazar detalhes internos.
  const details = result.error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));

  throw new ValidationError(failure.code, failure.message, details);
}
