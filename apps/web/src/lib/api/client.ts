import type { z } from 'zod';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
/** As agregações varrem o histórico inteiro; o limite é folgado de propósito. */
const TIMEOUT_MS = 30_000;

export type ApiErrorKind =
  | 'bad-request'
  | 'unauthorized'
  | 'not-found'
  | 'unavailable'
  | 'timeout'
  | 'invalid-response';

const MESSAGES: Record<ApiErrorKind, string> = {
  'bad-request': 'A API recusou a consulta. Revise ou limpe os filtros.',
  unauthorized: 'Você não tem autorização para acessar estes dados.',
  'not-found': 'O registro solicitado não foi encontrado.',
  unavailable: 'Não foi possível obter resposta da API. Verifique se o backend está em execução.',
  timeout: 'A API demorou demais para responder.',
  'invalid-response': 'A API respondeu em um formato inesperado.',
};

export class ApiError extends Error {
  readonly kind: ApiErrorKind;

  constructor(kind: ApiErrorKind) {
    super(MESSAGES[kind]);
    this.name = 'ApiError';
    this.kind = kind;
  }
}

function kindFromStatus(status: number): ApiErrorKind {
  if (status === 401 || status === 403) return 'unauthorized';
  if (status === 404) return 'not-found';
  if (status === 400) return 'bad-request';
  return 'unavailable';
}

export type QueryParams = Record<string, string | number | undefined>;

export async function apiGet<T>(
  path: string,
  schema: z.ZodType<T>,
  { params = {}, signal }: { params?: QueryParams; signal?: AbortSignal } = {},
): Promise<T> {
  const url = new URL(`${BASE_URL}${path}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
  }

  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
  } catch (error) {
    // Cancelamento do TanStack Query não é erro para o usuário.
    if (signal?.aborted) throw error;
    throw new ApiError(timeout.aborted ? 'timeout' : 'unavailable');
  }

  if (!response.ok) throw new ApiError(kindFromStatus(response.status));

  const parsed = schema.safeParse(await response.json().catch(() => undefined));
  if (!parsed.success) throw new ApiError('invalid-response');
  return parsed.data;
}
