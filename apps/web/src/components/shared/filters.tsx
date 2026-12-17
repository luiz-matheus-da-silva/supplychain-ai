import { Search } from 'lucide-react';
import { useId, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface TextField {
  name: string;
  label: string;
  placeholder?: string;
  maxLength?: number;
}

/** Campos de texto só consultam a API no envio, não a cada tecla. */
export function TextFilters({
  fields,
  values,
  onSubmit,
}: {
  fields: TextField[];
  values: (name: string) => string | undefined;
  onSubmit: (changes: Record<string, string | undefined>) => void;
}) {
  const id = useId();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onSubmit(
      Object.fromEntries(
        fields.map(({ name }) => [name, String(data.get(name) ?? '').trim() || undefined]),
      ),
    );
  };

  return (
    // A key recria o formulário quando a URL muda (limpar filtros, voltar).
    <form
      key={fields.map(({ name }) => values(name) ?? '').join('|')}
      onSubmit={submit}
      className="flex flex-wrap items-end gap-3"
    >
      {fields.map((field) => (
        <Field key={field.name} className="w-full gap-1 sm:w-56">
          <FieldLabel htmlFor={`${id}-${field.name}`}>{field.label}</FieldLabel>
          <Input
            id={`${id}-${field.name}`}
            name={field.name}
            className="bg-card"
            defaultValue={values(field.name) ?? ''}
            placeholder={field.placeholder}
            maxLength={field.maxLength ?? 100}
          />
        </Field>
      ))}
      <Button type="submit">
        <Search />
        Buscar
      </Button>
    </form>
  );
}

const ALL = 'all';

export function SelectFilter({
  label,
  allLabel,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  allLabel: string;
  value: string | undefined;
  options: { value: string; label: string }[];
  onChange: (value: string | undefined) => void;
  disabled?: boolean;
}) {
  const id = useId();

  return (
    <Field className="w-full gap-1 sm:w-48">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        value={value ?? ALL}
        onValueChange={(next) => onChange(next === ALL ? undefined : next)}
        disabled={disabled}
      >
        <SelectTrigger id={id} className="w-full bg-card">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          <SelectItem value={ALL}>{allLabel}</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
