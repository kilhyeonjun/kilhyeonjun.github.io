import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    publishDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    category: z.string(),
    kind: z.enum(['solve', 'book', 'base', 'log']).optional(),
    tags: z.array(z.string()).default([]),
    series: z
      .object({
        name: z.string(),
        order: z.number(),
      })
      .optional(),
    draft: z.boolean().default(false),
    cover: z.string().optional(),
    source: z.enum(['tistory', 'gatsby', 'original']).default('original'),
    originalUrl: z.string().optional(),
  }),
});

export const collections = { blog };
