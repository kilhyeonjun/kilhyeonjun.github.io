---
name: verify-astro-components
description: Astro 컴포넌트, 레이아웃, 페이지의 구조적 패턴과 규칙을 검증합니다. 새 페이지/컴포넌트 추가 또는 레이아웃 변경 후 사용.
---

# Astro 컴포넌트 검증

## Purpose

1. **레이아웃 계층 구조** — 모든 페이지가 BaseLayout을 사용하고, 블로그 포스트가 BlogPostLayout을 사용하는지 검증
2. **컴포넌트 Props 인터페이스** — 컴포넌트가 타입 안전한 Props 인터페이스를 정의하는지 검증
3. **SEO 메타 태그** — 페이지가 적절한 title, description, OG 메타 태그를 포함하는지 검증
4. **다크모드 지원** — 색을 `src/styles/theme.css`의 변수로만 써서 두 화면에 모두 맞는지 검증
5. **공통 파일** — 이력서 저장소와 같은 파일에 블로그 전용 수정이 없는지 검증

## When to Run

- 새 Astro 페이지 또는 컴포넌트를 추가한 후
- BaseLayout 또는 BlogPostLayout을 수정한 후
- 스타일(`src/styles/*.css`)을 변경한 후
- 네비게이션 또는 SEO 관련 코드를 변경한 후

## Related Files

| File | Purpose |
|------|---------|
| `src/layouts/BaseLayout.astro` | 기본 레이아웃 (HTML head, 공통 머리글, 연락처) |
| `src/layouts/BlogPostLayout.astro` | 블로그 포스트 레이아웃 (JSON-LD, 글 머리, 댓글) |
| `src/components/SiteHeader.astro` | 공통 머리글, 목차, 화면 밝기 단추 |
| `src/components/PostFinder.astro` | 글 찾기 (낱말, 주제, 종류) |
| `src/components/PostRows.astro` | 글 목록의 줄 |
| `src/components/FixedProblems.astro` | 첫 화면의 대표 문제 표 |
| `src/components/SeriesList.astro` | 시리즈 목록 |
| `src/components/PageNumbers.astro` | 쪽 번호 |
| `src/components/Comments.astro` | Giscus 댓글 컴포넌트 |
| `src/components/PostNavigation.astro` | 이전/다음 포스트 네비게이션 |
| `src/pages/index.astro` | 홈페이지 |
| `src/pages/blog/[...slug].astro` | 블로그 포스트 상세 페이지 |
| `src/pages/blog/[...page].astro` | 블로그 목록 페이지 (페이지네이션) |
| `src/pages/categories/index.astro` | 카테고리 목록 |
| `src/pages/categories/[category].astro` | 카테고리별 포스트 목록 |
| `src/pages/tags/index.astro` | 태그 목록 |
| `src/pages/tags/[tag].astro` | 태그별 포스트 목록 |
| `src/pages/series/index.astro` | 시리즈 목록 |
| `src/pages/series/[name].astro` | 시리즈별 포스트 목록 |
| `src/pages/404.astro` | 404 에러 페이지 |
| `src/pages/og/[...slug].png.ts` | OG 이미지 생성 엔드포인트 |
| `src/pages/rss.xml.ts` | RSS 피드 엔드포인트 |
| `src/styles/theme.css` | 이력서 저장소와 함께 쓰는 테마 |
| `src/markdown/*.mjs` | 본문 제목, 다이어그램, 문장과 근거 배치 |
| `astro.config.mjs` | Astro 설정 (remark/rehype 플러그인, Shiki, sitemap) |

## Workflow

### Step 1: 레이아웃 계층 구조 검증

**파일:** `src/pages/**/*.astro`

**검사:** 모든 .astro 페이지 파일이 BaseLayout 또는 BlogPostLayout을 import하여 사용하는지 확인합니다.

```
Grep: pattern="import BaseLayout" path="src/pages" include="*.astro"
Grep: pattern="import BlogPostLayout" path="src/pages" include="*.astro"
```

모든 페이지가 두 레이아웃 중 하나를 사용해야 합니다. BlogPostLayout은 내부적으로 BaseLayout을 사용합니다.

**PASS:** 모든 페이지가 BaseLayout 또는 BlogPostLayout을 사용
**FAIL:** 레이아웃 없이 직접 HTML을 렌더링하는 페이지 존재

**수정:** 해당 페이지에서 BaseLayout을 import하고 감싸줍니다.

### Step 2: BaseLayout Props 전달 검증

**파일:** `src/pages/**/*.astro`

**검사:** BaseLayout을 사용하는 모든 페이지가 필수 prop인 `title`을 전달하는지 확인합니다.

```
Grep: pattern="<BaseLayout" path="src/pages" include="*.astro"
```

각 매칭에서 `title=` prop이 포함되어 있는지 확인합니다.

**PASS:** 모든 BaseLayout 사용처에 title prop이 존재
**FAIL:** title prop이 누락된 BaseLayout 사용처 존재

### Step 3: 색 변수 검증

**파일:** `src/styles/{blog,article,code}.css`, `src/figures/*.html`, `src/**/*.astro`

**검사:** 색을 직접 적은 곳이 없는지 확인합니다.

```
Grep: pattern="#[0-9a-fA-F]{3,8}\b|rgba?\(" path="src/styles/{blog,article,code}.css"
```

**PASS:** 색이 모두 `var(--...)`
**FAIL:** 직접 적은 색 발견

**수정:** `src/styles/theme.css`에 있는 변수로 바꿉니다.

### Step 4: 공통 파일 검증

**파일:** `src/styles/theme.css`, `src/components/SiteHeader.astro`

**검사:** 두 파일이 이력서 저장소의 같은 파일과 내용이 같은지 `diff`로 확인합니다.

**PASS:** 차이 없음
**FAIL:** 한쪽만 바뀜

**수정:** 블로그에만 필요한 모양은 `blog.css`나 `article.css`로 옮깁니다.

### Step 5: getStaticPaths 존재 검증

**파일:** `src/pages/**/*.astro` (동적 경로만)

**검사:** 동적 경로 파일(`[...slug]`, `[tag]`, `[category]`, `[name]`, `[...page]`)이 `getStaticPaths`를 export하는지 확인합니다.

```
Glob: pattern="src/pages/**/*[*.astro"
```

각 동적 경로 파일에서:
```
Grep: pattern="getStaticPaths" path="<file>"
```

**PASS:** 모든 동적 경로 파일이 getStaticPaths를 export
**FAIL:** getStaticPaths가 누락된 동적 경로 파일 존재

### Step 6: 목록 컴포넌트 일관성 검증

**파일:** `src/pages/**/*.astro`

**검사:** 글 목록을 보여 주는 `blog/[...page].astro`, `categories/[category].astro`, `tags/[tag].astro`가 `PostRows` 또는 `PostFinder`를 쓰는지 확인합니다.

```
Grep: pattern="import Post(Rows|Finder)" path="src/pages" include="*.astro"
```

**PASS:** 모든 목록 페이지가 두 컴포넌트 중 하나를 사용
**FAIL:** 목록 마크업을 직접 작성한 페이지 존재

### Step 7: Astro 설정 일관성 검증

**파일:** `astro.config.mjs`

**검사:** 필수 설정이 올바르게 구성되어 있는지 확인합니다.

```
Read: astro.config.mjs
```

확인 항목:
- `site` 설정이 존재하고 유효한 URL인지
- `mdx()` 통합이 포함되어 있는지
- `sitemap()` 통합이 포함되어 있는지
- Shiki 테마가 `css-variables`인지
- `rehypeEvidenceLayout`이 포함되어 있는지

**PASS:** 모든 필수 설정이 올바르게 구성
**FAIL:** 필수 설정이 누락되거나 잘못됨

## Output Format

| # | 파일 | 검사 | 상태 | 상세 |
|---|------|------|------|------|
| 1 | `src/pages/new-page.astro` | 레이아웃 사용 | FAIL | BaseLayout import 없음 |
| 2 | `src/components/New.astro` | 색 변수 | FAIL | `#fff`를 직접 적음 |

## Exceptions

1. **API 엔드포인트 파일** — `.ts` 파일인 `rss.xml.ts`, `og/[...slug].png.ts`는 HTML을 렌더링하지 않으므로 레이아웃 사용 검증에서 면제
2. **BlogPostLayout의 BaseLayout 포함** — BlogPostLayout이 내부적으로 BaseLayout을 사용하므로, BlogPostLayout을 사용하는 페이지는 BaseLayout을 직접 import하지 않아도 됨
