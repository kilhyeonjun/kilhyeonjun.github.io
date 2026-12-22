# kilhyeonjun.github.io

백엔드 개발 기술 블로그입니다. Astro로 만들었고 [blog.kilpenguin.com](https://blog.kilpenguin.com)에서 볼 수 있습니다.

## 주요 경로

| 경로 | 설명 |
|---|---|
| `src/content/blog/` | 블로그 MD/MDX 글 |
| `src/content.config.ts` | Astro content collection schema |
| `scripts/verify-blog-post.py` | frontmatter/SEO/MDX hazard/series 중복 검증 |
| `dist/` | `npm run build` 결과물 |

## Commands

```bash
npm run dev
npm run build
npm run verify:blog
npm run verify:blog:post -- src/content/blog/<post>.mdx
```
