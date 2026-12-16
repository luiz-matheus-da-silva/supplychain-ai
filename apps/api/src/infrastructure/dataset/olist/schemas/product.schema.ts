
import { z } from 'zod';

// Converte campos numéricos vazios em null.
// Os demais valores são convertidos para número.
const nullableInteger = z.preprocess(
  (value) => {
    if (value === '' || value === null || value === undefined) {
      return null;
    }

    return Number(value);
  },
  z.number().int().nonnegative().nullable(),
);

const nullableString = z.preprocess(
  (value) => {
    if (value === '' || value === undefined) {
      return null;
    }

    return value;
  },
  z.string().trim().nullable(),
);

export const productSchema = z.object({
  product_id: z
    .string()
    .trim()
    .min(1, 'product_id é obrigatório.'),

  product_category_name: nullableString,

  product_name_lenght: nullableInteger,

  product_description_lenght: nullableInteger,

  product_photos_qty: nullableInteger,

  product_weight_g: nullableInteger,

  product_length_cm: nullableInteger,

  product_height_cm: nullableInteger,

  product_width_cm: nullableInteger,
});

export type ProductInput = z.infer<typeof productSchema>;
