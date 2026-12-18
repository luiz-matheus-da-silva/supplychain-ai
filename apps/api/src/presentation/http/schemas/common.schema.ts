import { z } from 'zod';

/** Data de calendário no formato YYYY-MM-DD, rejeitando datas impossíveis (ex.: 2026-02-31). */
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use o formato YYYY-MM-DD.')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);

    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Data inválida.');

/** Campos de paginação, reutilizados por todas as listagens. */
export const paginationShape = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

/** Campos de período (início e fim inclusivos, em dias). */
export const dateRangeShape = {
  from: dateSchema.optional(),
  to: dateSchema.optional(),
};

export const sortOrderSchema = z.enum(['asc', 'desc']);

/** Regra comum: a data inicial não pode ser posterior à final. */
export function hasValidDateRange(value: { from?: string | undefined; to?: string | undefined }) {
  return !value.from || !value.to || value.from <= value.to;
}

export const INVALID_DATE_RANGE_ISSUE = {
  message: 'A data inicial não pode ser posterior à data final.',
  path: ['from'],
};
