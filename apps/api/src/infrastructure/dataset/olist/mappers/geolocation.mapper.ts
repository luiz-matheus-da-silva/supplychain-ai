import type { InferInsertModel } from 'drizzle-orm';

import { geolocation } from '../../../database/schema/geolocation.js';
import { requiredText } from './record-fields.js';

type GeolocationInsert = InferInsertModel<typeof geolocation>;

function requiredCoordinate(
  record: Record<string, string>,
  field: string,
  minimum: number,
  maximum: number,
): number {
  const value = requiredText(record, field);
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(`Campo de coordenada inválido: ${field}`);
  }

  return parsed;
}

export function mapGeolocation(record: Record<string, string>): GeolocationInsert {
  const zipCodePrefix = requiredText(record, 'geolocation_zip_code_prefix');

  if (!/^\d{5}$/.test(zipCodePrefix)) {
    throw new Error('Campo inválido: geolocation_zip_code_prefix');
  }

  const state = requiredText(record, 'geolocation_state');

  if (state.length !== 2) {
    throw new Error('Campo inválido: geolocation_state');
  }

  return {
    zipCodePrefix,
    latitude: requiredCoordinate(record, 'geolocation_lat', -90, 90),
    longitude: requiredCoordinate(record, 'geolocation_lng', -180, 180),
    city: requiredText(record, 'geolocation_city'),
    state,
  };
}
