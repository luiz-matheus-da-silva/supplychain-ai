/**
 * Marca uma análise cuja interpretação por IA não foi concluída (modelo indisponível ou
 * saída inválida após as tentativas). O relatório ainda traz as métricas determinísticas.
 *
 * `reason` é uma mensagem controlada, segura para o cliente. O detalhe técnico (erro do
 * Ollama, validação do schema) vai só para o log, via `onDegraded`.
 */
export interface AnalysisDegradation {
  reason: string;
}

export const AI_INTERPRETATION_NOT_COMPLETED: AnalysisDegradation = {
  reason:
    'A interpretação por IA não foi concluída. Os indicadores abaixo foram calculados normalmente.',
};

/** Recebe o detalhe técnico da falha, para registro (nunca vai na resposta HTTP). */
export type DegradedLogger = (detail: string) => void;
