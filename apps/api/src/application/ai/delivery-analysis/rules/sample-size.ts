export interface SampleSizeParams {
  /** Nível de confiança desejado: 0.9, 0.95 ou 0.99. */
  confidenceLevel: number;
  /** Proporção esperada (0 a 1, exclusivos). Use 0.5 quando não souber: é o pior caso. */
  expectedProportion: number;
  /** Margem de erro aceita (0 a 1, exclusivos). Ex.: 0.05 para ±5%. */
  marginOfError: number;
}

// Escore Z da distribuição normal para cada nível de confiança suportado.
const Z_SCORES: Record<number, number> = {
  0.9: 1.645,
  0.95: 1.96,
  0.99: 2.576,
};

/**
 * Tamanho mínimo de amostra para estimar uma proporção (ex.: taxa de atraso).
 *
 *   n = z² · p · (1 − p) / e²
 *
 * em que `z` vem do nível de confiança, `p` é a proporção esperada e `e` é a
 * margem de erro. O resultado é arredondado para cima. Exemplo: 95%, p = 0.5 e
 * ±5% resultam em 385 pedidos.
 *
 * Não aplica correção para população finita (a fórmula supõe população grande).
 *
 * @throws Error se os parâmetros estiverem fora dos limites suportados.
 */
export function calculateSampleSize({
  confidenceLevel,
  expectedProportion,
  marginOfError,
}: SampleSizeParams): number {
  const z = Z_SCORES[confidenceLevel];

  if (!z) {
    throw new Error('Unsupported confidence level.');
  }

  if (expectedProportion <= 0 || expectedProportion >= 1) {
    throw new Error('Expected proportion must be between 0 and 1.');
  }

  if (marginOfError <= 0 || marginOfError >= 1) {
    throw new Error('Margin of error must be between 0 and 1.');
  }

  const sampleSize = (z ** 2 * expectedProportion * (1 - expectedProportion)) / marginOfError ** 2;

  return Math.ceil(sampleSize);
}
