
import { z } from 'zod';

export const sellerSchema = z.object({
  seller_id: z
    .string()
    .trim()
    .min(1, 'seller_id é obrigatório.'),

  seller_zip_code_prefix: z
    .string()
    .trim()
    .regex(/^\d{5}$/, 'CEP deve conter 5 dígitos.'),

  seller_city: z
    .string()
    .trim()
    .min(1, 'seller_city é obrigatório.'),

  seller_state: z
    .string()
    .trim()
    .length(2, 'seller_state deve conter 2 caracteres.'),
});

export type SellerInput = z.infer<typeof sellerSchema>;
