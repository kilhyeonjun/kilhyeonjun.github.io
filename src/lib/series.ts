import type { CollectionEntry } from 'astro:content';

type Post = CollectionEntry<'blog'>;
export interface Series {
  name: string;
  label: string;
  about: string;
  posts: Post[];
  years: string;
}

/** 첫 화면에 놓는 순서와 한 줄 설명. 여기 없는 시리즈는 설명 없이 뒤에 붙는다. */
const about: Record<string, string> = {
  '사내 아키텍처 개선기': 'NestJS 서비스의 순환 참조를 줄이자는 제안',
  '가면사배 시리즈': '대규모 시스템 설계 책을 장마다 정리',
  'Node.js 디자인 패턴 시리즈': '이벤트 루프부터 스트림, 디자인 패턴까지',
  '가면사배2 시리즈': '대규모 시스템 설계 책 2권을 장마다 정리',
  '항해 플러스 백엔드 회고': '10주 과정의 주간 회고',
  'AWS SAA-C03': '자격증을 준비하며 적은 서버리스 정리',
};

export const seriesLabel = (name: string) => name.replace(/ 시리즈$/, '');
export const seriesHref = (name: string) => `/series/${encodeURIComponent(name)}/`;

/** 목록에서는 시리즈 이름과 번호가 옆에 있으므로 제목 앞의 [시리즈 #번호]를 뺀다. */
export function shortTitle(title: string): string {
  const rest = title.replace(/^\[[^\]]*시리즈[^\]]*\]\s*/, '');
  const [head, tail, ...more] = rest.split(' - ');
  return head === tail && more.length === 0 ? head : rest;
}

export function allSeries(posts: Post[]): Series[] {
  const groups = new Map<string, Post[]>();
  for (const post of posts) {
    const name = post.data.series?.name;
    if (name) groups.set(name, [...(groups.get(name) ?? []), post]);
  }
  const order = Object.keys(about);
  const rank = (name: string) => (order.includes(name) ? order.indexOf(name) : order.length);
  return [...groups]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([name, members]) => {
      const years = members.map((post) => post.data.publishDate.getFullYear());
      const [from, to] = [Math.min(...years), Math.max(...years)];
      return {
        name,
        label: seriesLabel(name),
        about: about[name] ?? '',
        posts: members.sort((a, b) => a.data.series!.order - b.data.series!.order),
        years: from === to ? `${from}` : `${from}~${to}`,
      };
    });
}
