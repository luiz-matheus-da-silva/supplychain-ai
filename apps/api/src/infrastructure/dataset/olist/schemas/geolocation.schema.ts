
import { z } from 'zod';
import { requiredText } from './csv-fields.js';

export const geolocationSchema = z.object({
  geolocation_zip_code_prefix: z
    .string()
    .trim()
    .regex(/^\d{5}$/, 'CEP deve conter 5 dígitos.'),

  geolocation_lat: z.preprocess(
    (value) =>
      value === '' || value === null || value === undefined
        ? Number.NaN
        : Number(value),
    z.number().min(-90).max(90),
  ),

  geolocation_lng: z.preprocess(
    (value) =>
      value === '' || value === null || value === undefined
        ? Number.NaN
        : Number(value),
    z.number().min(-180).max(180),
  ),

  geolocation_city: requiredText('geolocation_city'),

  geolocation_state: z
    .string()
    .trim()
    .length(2, 'Estado deve conter 2 caracteres.'),
});

export type GeolocationInput = z.infer<typeof geolocationSchema>;
