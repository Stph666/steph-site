import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// YAML parses unquoted YYYY-MM-DD as a Date; Sveltia writes unquoted dates,
// so accept both forms and normalize to a plain YYYY-MM-DD string.
const isoDate = z
  .union([z.string(), z.date()])
  .transform((value) =>
    value instanceof Date ? value.toISOString().slice(0, 10) : value
  )
  .refine((value) => /^\d{4}-\d{2}-\d{2}$/.test(value), 'Use YYYY-MM-DD');

const visibility = z.enum(['public', 'private']).default('public');

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    summary: z.string().optional(),
    publishedAt: isoDate,
    updatedAt: isoDate.optional(),
    visibility,
    cover: z.string().optional(),
    category: z.string().optional(),
    tags: z.array(z.string()).default([]),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    summary: z.string().optional(),
    publishedAt: isoDate,
    updatedAt: isoDate.optional(),
    visibility,
    cover: z.string().optional(),
    tags: z.array(z.string()).default([]),
    url: z.string().url().optional(),
    repo: z.string().url().optional(),
  }),
});

const fragments = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/fragments' }),
  schema: z.object({
    kind: z.enum(['essay', 'note']),
    title: z.string().optional(),
    summary: z.string().optional(),
    publishedAt: isoDate,
    updatedAt: isoDate.optional(),
    visibility,
    cover: z.string().optional(),
    image: z.string().optional(),
  }),
});

export const collections = { blog, projects, fragments };
