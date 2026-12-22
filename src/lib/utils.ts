import { getCollection, type CollectionEntry } from 'astro:content';

export function getReadingTime(content: string): number {
  const CHARS_PER_MINUTE = 500;
  const charCount = content.replace(/\s/g, '').length;
  return Math.max(1, Math.ceil(charCount / CHARS_PER_MINUTE));
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

/** 목록과 글 머리에 쓰는 고정폭 날짜 */
export const isoDay = (date: Date) => date.toISOString().slice(0, 10);

export function sortPostsByDate(posts: CollectionEntry<'blog'>[]): CollectionEntry<'blog'>[] {
  // Why: 같은 날 올린 글의 순서가 빌드마다 바뀌면 이전·다음 글도 달라진다.
  return [...posts].sort(
    (a, b) => b.data.publishDate.valueOf() - a.data.publishDate.valueOf() || b.id.localeCompare(a.id, 'ko', { numeric: true })
  );
}

export async function getPublishedPosts(): Promise<CollectionEntry<'blog'>[]> {
  return getCollection('blog', ({ data }) => !data.draft);
}
