import type { TocItem } from '../components/SiteHeader.astro';
import { getPublishedPosts } from './utils';
import { allSeries } from './series';

type Place = 'solve' | 'series' | 'list';

/** 왼쪽 목차의 블로그 구역. 글이나 목록의 하위 항목은 지금 있는 자리 아래에 붙는다. */
export async function blogToc(place?: Place, items?: TocItem[]): Promise<TocItem[]> {
  const posts = await getPublishedPosts();
  const at = (here: Place) => (here === place ? { items } : {});
  return [
    { href: '/#top', label: '겪고 고친 글', ...at('solve') },
    { href: '/#series', label: '시리즈', note: allSeries(posts).length, ...at('series') },
    { href: '/#list', label: '전체 글', note: posts.length, ...at('list') },
    { href: '/blog/#q', label: '글 찾기' },
    { href: '/#about', label: '소개' },
  ];
}

/** 날짜순 목록은 '글 찾기'가 가리킨다. */
export const listPages: TocItem[] = [
  { href: '/categories/', label: '분류' },
  { href: '/tags/', label: '주제' },
];
