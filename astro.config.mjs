// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import remarkCjkFriendly from 'remark-cjk-friendly';
import remarkGfm from 'remark-gfm';
import { rehypeEvidenceLayout } from './src/markdown/evidence-layout.mjs';
import { remarkBodyHeadings, remarkHalfBold, remarkMermaid } from './src/markdown/post-source.mjs';

export default defineConfig({
  site: 'https://blog.kilpenguin.com',
  image: {
    service: {
      entrypoint: 'astro/assets/services/sharp',
    },
  },
  integrations: [mdx(), sitemap()],
  prefetch: { prefetchAll: true },
  markdown: {
    // Why: 표준 규칙은 `**굵게(괄호)**가`처럼 조사가 붙은 굵은 글씨를 별표 그대로 내보낸다.
    remarkPlugins: [remarkBodyHeadings, remarkMermaid, remarkGfm, remarkCjkFriendly, remarkHalfBold],
    rehypePlugins: [rehypeEvidenceLayout],
    shikiConfig: {
      // 색은 src/styles/code.css에서 테마 변수로 정한다.
      theme: 'css-variables',
      langAlias: {
        jsp: 'html',
        arduino: 'cpp',
        actionscript: 'javascript',
        livescript: 'javascript',
        livecodeserver: 'plaintext',
        reasonml: 'ocaml',
        vbnet: 'vb',
        pgsql: 'sql',
        delphi: 'pascal',
        dts: 'plaintext',
        fix: 'plaintext',
        clean: 'plaintext',
        maxima: 'plaintext',
        isbl: 'plaintext',
        crmsh: 'plaintext',
      },
    },
  },
});
