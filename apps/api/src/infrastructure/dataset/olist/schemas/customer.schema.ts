
import { z } from 'zod';

export const customerSchema = z.object({
  customer_id: z.string().trim().min(1, 'customer_id é obrigatório.'),

  customer_unique_id: z
    .string()
    .trim()
    .min(1, 'customer_unique_id é obrigatório.'),

  customer_zip_code_prefix: z
    .string()
    .trim()
    .regex(/^\d{5}$/, 'CEP deve conter 5 dígitos.'),

  customer_city: z
    .string()
    .trim()
    .min(1, 'customer_city é obrigatório.'),

  customer_state: z
    .string()
    .trim()
    .length(2, 'customer_state deve conter 2 caracteres.'),
});

export type CustomerInput = z.infer<typeof customerSchema>;
