import { useSearchParams } from 'react-router-dom';

const isDay = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** Filtros e página vivem na URL: voltar, recarregar e compartilhar mantêm o recorte. */
export function useUrlFilters() {
  const [params, setParams] = useSearchParams();

  const get = (key: string) => params.get(key) || undefined;
  /** Datas digitadas à mão na URL só valem no formato que a API aceita. */
  const getDay = (key: 'from' | 'to') => {
    const value = get(key);
    return value && isDay(value) ? value : undefined;
  };
  const page = Math.max(1, Math.trunc(Number(params.get('page'))) || 1);

  const set = (changes: Record<string, string | undefined>) => {
    setParams((current) => {
      const next = new URLSearchParams(current);
      // Mudar o filtro invalida a posição na paginação.
      next.delete('page');
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    });
  };

  const setPage = (target: number) => {
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('page', String(target));
      return next;
    });
  };

  const clear = () => setParams({});
  const hasFilters = [...params.keys()].some((key) => key !== 'page');

  return { get, getDay, set, setPage, clear, page, hasFilters, search: params.toString() };
}
