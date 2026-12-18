/**
 * Erros que a camada HTTP sabe traduzir para uma resposta.
 *
 * As rotas LANÇAM estes erros em vez de montar a resposta de erro na mão. Assim o
 * formato do erro fica definido num lugar só (o error handler) e todas as rotas
 * respondem do mesmo jeito (DRY), com o código HTTP certo (SRP).
 */
export class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    /** Código estável e legível por máquina (ex.: INVALID_QUERY). Não muda com o texto. */
    readonly code: string,
    message: string,
    /** Informação extra segura para o cliente, como os campos inválidos. */
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

/** 400: a entrada (query, params ou body) não passou na validação. */
export class ValidationError extends HttpError {
  constructor(code: string, message: string, details?: unknown) {
    super(400, code, message, details);
    this.name = 'ValidationError';
  }
}

/** 404: o recurso pedido não existe. */
export class NotFoundError extends HttpError {
  constructor(code: string, message: string) {
    super(404, code, message);
    this.name = 'NotFoundError';
  }
}

/** 503: uma dependência necessária (ex.: o modelo de IA) não está disponível. */
export class ServiceUnavailableError extends HttpError {
  constructor(code: string, message: string) {
    super(503, code, message);
    this.name = 'ServiceUnavailableError';
  }
}
