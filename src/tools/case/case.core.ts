export interface CaseConversion {
  name: string;
  value: string;
}

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

export function splitWords(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[\s_-]+/)
    .filter(Boolean);
}

const CASE_CONVERTERS: readonly { name: string; convert: (words: readonly string[]) => string }[] = [
  {
    name: 'camelCase',
    convert: (words) => words.map((word, index) => (index ? capitalize(word) : word.toLowerCase())).join(''),
  },
  { name: 'PascalCase', convert: (words) => words.map(capitalize).join('') },
  { name: 'snake_case', convert: (words) => words.map((word) => word.toLowerCase()).join('_') },
  { name: 'kebab-case', convert: (words) => words.map((word) => word.toLowerCase()).join('-') },
  { name: 'CONSTANT_CASE', convert: (words) => words.map((word) => word.toUpperCase()).join('_') },
  { name: 'Title Case', convert: (words) => words.map(capitalize).join(' ') },
  { name: 'UPPER CASE', convert: (words) => words.map((word) => word.toUpperCase()).join(' ') },
  { name: 'lower case', convert: (words) => words.map((word) => word.toLowerCase()).join(' ') },
];

export function convertCases(input: string): CaseConversion[] {
  const words = splitWords(input.trim());
  return CASE_CONVERTERS.map((converter) => ({
    name: converter.name,
    value: words.length ? converter.convert(words) : '—',
  }));
}
