/** Só palavras cuja grafia em nomes de cidades é inequívoca. */
const ACCENTS: Record<string, string> = Object.fromEntries(
  `São João José André Antônio Luís Ribeirão Goiânia Brasília Maringá Jundiaí Niterói Maceió Belém
  Vitória Florianópolis Cuiabá Macapá Avaré Jaú Mauá Itaú Suzano Uberlândia Ribeirão Taubaté
  Guarujá Sorocaba Petrópolis Teresópolis Anápolis Divinópolis Sebastião Conceição Gonçalo Jacareí
  Barueri Carapicuíba Paraná Ceará Pará Amapá Goiás`
    .split(/\s+/)
    .map((word) => [word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), word]),
);

const LOWERCASE = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/**
 * Nome de cidade para exibição. O dado bruto do Olist é digitado livremente; aqui só se limpa a
 * apresentação. Retorna null quando o conteúdo não é uma cidade (CEP, e-mail, só a UF).
 */
export function formatCity(city: string | null, state: string | null): string | null {
  if (!city) return null;

  // Descarta o que vem depois da cidade: "lages - sc", "maua/sao paulo", "x, rs, brasil".
  let name = city
    .toLowerCase()
    .split(/[/\\,(]| - /)[0]!
    .replace(/´/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  const uf = state?.toLowerCase();
  if (uf && name.endsWith(` ${uf}`)) name = name.slice(0, -uf.length - 1);

  if (name.length < 3 || /[\d@]/.test(name)) return null;

  return name
    .split(' ')
    .map((word, index) => {
      if (index > 0 && LOWERCASE.has(word)) return word;
      if (word.startsWith("d'")) return `d'${capitalize(word.slice(2))}`;
      return ACCENTS[word] ?? word.split('-').map(capitalize).join('-');
    })
    .join(' ');
}

/** A base grava as cidades sem acento; "São Paulo" precisa ser buscado como "sao paulo". */
export const stripAccents = (value: string | undefined) =>
  value?.normalize('NFD').replace(/\p{M}/gu, '');
