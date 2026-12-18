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
