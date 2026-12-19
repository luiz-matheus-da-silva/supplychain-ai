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

export class InvalidDemandAnalysisOutputError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'InvalidDemandAnalysisOutputError';
  }
}

/** Lançado quando a categoria pedida não existe em `products`. A camada HTTP traduz para 404. */
export class DemandCategoryNotFoundError extends Error {
  constructor(category: string) {
    super(`Categoria não encontrada: ${category}.`);
    this.name = 'DemandCategoryNotFoundError';
  }
}
