import type { z } from 'zod';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
/** As agregações varrem o histórico inteiro; o limite é folgado de propósito. */
const TIMEOUT_MS = 30_000;

export type ApiErrorKind =
  'bad-request' | 'unauthorized' | 'not-found' | 'unavailable' | 'timeout' | 'invalid-response';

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

  /** `message` só para erros conhecidos e seguros da API (ver `KNOWN_API_ERRORS`). */
  constructor(kind: ApiErrorKind, message?: string) {
    super(message ?? MESSAGES[kind]);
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

/** Códigos de erro da API com texto próprio para o usuário. Os demais usam a mensagem do tipo. */
const KNOWN_API_ERRORS: Record<string, string> = {
  AI_NOT_CONFIGURED: 'O modelo de IA não está configurado no servidor (OLLAMA_MODEL).',
  SELLER_NOT_FOUND: 'Vendedor não encontrado. Confira o ID informado.',
  CATEGORY_NOT_FOUND: 'Categoria não encontrada. Escolha uma categoria da lista.',
};

/** A análise roda um modelo local e leva dezenas de segundos. */
const AI_TIMEOUT_MS = 180_000;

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

/** POST com corpo JSON, para os endpoints de IA (execução, não consulta). */
export async function apiPost<T>(
  path: string,
  body: unknown,
  schema: z.ZodType<T>,
  { signal }: { signal?: AbortSignal } = {},
): Promise<T> {
  const timeout = AbortSignal.timeout(AI_TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(new URL(`${BASE_URL}${path}`), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(timeout.aborted ? 'timeout' : 'unavailable');
  }

  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => undefined);
    const code = (payload as { error?: { code?: unknown } } | undefined)?.error?.code;
    throw new ApiError(
      kindFromStatus(response.status),
      typeof code === 'string' ? KNOWN_API_ERRORS[code] : undefined,
    );
  }

  const parsed = schema.safeParse(await response.json().catch(() => undefined));
  if (!parsed.success) throw new ApiError('invalid-response');
  return parsed.data;
}
