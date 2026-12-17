function readField(record: Record<string, string>, field: string): string {
  return record[field]?.trim() ?? '';
}

export function requiredText(record: Record<string, string>, field: string): string {
  const value = readField(record, field);

  if (!value) {
    throw new Error(`Campo obrigatório ausente: ${field}`);
  }

  return value;
}

export function optionalText(record: Record<string, string>, field: string): string | null {
  const value = readField(record, field);

  return value || null;
}

export function requiredInteger(
  record: Record<string, string>,
  field: string,
  minimum = 0,
): number {
  const value = requiredText(record, field);
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < minimum) {
    throw new Error(`Campo numérico inválido: ${field}`);
  }

  return parsed;
}

export function optionalInteger(record: Record<string, string>, field: string): number | null {
  const value = readField(record, field);

  if (!value) {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`Campo numérico inválido: ${field}`);
  }

  return parsed;
}

export function requiredDecimal(record: Record<string, string>, field: string): string {
  const value = requiredText(record, field);
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`Campo decimal inválido: ${field}`);
  }

  return value;
}

export function requiredDate(record: Record<string, string>, field: string): Date {
  const value = requiredText(record, field);
  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Campo de data inválido: ${field}`);
  }

  return parsed;
}

export function optionalDate(record: Record<string, string>, field: string): Date | null {
  const value = readField(record, field);

  if (!value) {
    return null;
  }

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Campo de data inválido: ${field}`);
  }

  return parsed;
}
