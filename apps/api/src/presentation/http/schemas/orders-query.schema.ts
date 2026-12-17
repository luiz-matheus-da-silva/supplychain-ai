
import { z } from 'zod';

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use o formato YYYY-MM-DD')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);

    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  }, 'Data inválida');

export const ordersQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),

    limit: z.coerce.number().int().min(1).max(100).default(20),

    search: z.string().trim().min(1).max(100).optional(),

    status: z.string().trim().min(1).max(50).optional(),

    from: dateSchema.optional(),

    to: dateSchema.optional(),
  })
  .superRefine((filters, context) => {
    if (filters.from && filters.to && filters.from > filters.to) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'A data inicial não pode ser posterior à data final.',
        path: ['from'],
      });
    }
  });

export const orderParamsSchema = z.object({
  // Os IDs do Olist são 32 caracteres hexadecimais, sem o formato de UUID.
  id: z.string().regex(/^[0-9a-f]{32}$/i, 'ID do pedido inválido'),
});

export type OrdersQueryInput = z.infer<typeof ordersQuerySchema>;
