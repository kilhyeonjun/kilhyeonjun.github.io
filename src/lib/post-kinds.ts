import type { CollectionEntry } from 'astro:content';

export const kinds = [
  { id: 'solve', label: '겪고 고친 글' },
  { id: 'book', label: '책 공부 정리' },
  { id: 'base', label: '개념과 입문' },
  { id: 'log', label: '회고와 행사' },
] as const;
export type Kind = (typeof kinds)[number]['id'];

const bookSeries = new Set(['가면사배 시리즈', '가면사배2 시리즈', 'Node.js 디자인 패턴 시리즈']);
const byCategory: Record<string, Kind> = {
  'Architecture & Design': 'solve',
  'Performance & Optimization': 'solve',
  'Career & Growth': 'log',
};

/** 글에 kind가 없으면 시리즈와 분류로 정한다. */
export function kindOf({ data }: CollectionEntry<'blog'>): Kind {
  if (data.kind) return data.kind;
  if (data.series && bookSeries.has(data.series.name)) return 'book';
  return byCategory[data.category] ?? 'base';
}

export const kindLabel = (id: Kind) => kinds.find((kind) => kind.id === id)!.label;
