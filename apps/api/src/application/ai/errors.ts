/**
 * Lançado quando a camada de IA não pode ser usada porque falta configuração
 * (por exemplo, `OLLAMA_MODEL` não foi definido).
 *
 * Fica na camada de aplicação para que a infraestrutura possa lançá-lo e a
 * camada HTTP possa traduzi-lo em uma resposta 503, sem que uma conheça a outra.
 */
export class AiServiceNotConfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiServiceNotConfiguredError';
  }
}

export class InvalidDeliveryAnalysisOutputError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'InvalidDeliveryAnalysisOutputError';
  }
}

export class InvalidSellerAnalysisOutputError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'InvalidSellerAnalysisOutputError';
  }
}

/** Lançado quando o vendedor pedido não existe na base. A camada HTTP traduz para 404. */
export class SellerNotFoundError extends Error {
  constructor(sellerId: string) {
    super(`Vendedor não encontrado: ${sellerId}.`);
    this.name = 'SellerNotFoundError';
  }
}

/**
 * Lançado quando o grafo de análise termina em `failed`: o modelo não
 * produziu resultado (indisponível, saída inválida após retentativas etc.).
 *
 * A camada HTTP traduz para 503, da mesma forma que `AiServiceNotConfiguredError`.
 */
export class AiAnalysisFailedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiAnalysisFailedError';
  }
}
