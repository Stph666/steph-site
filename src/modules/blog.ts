import type { ContentBase } from '../domain/content.ts';
import { defineModule } from '../domain/module.ts';

export interface BlogEntry extends ContentBase {
  readonly module: 'blog';
  title: string;
  summary?: string;
  cover?: string;
  category?: string;
  tags: string[];
}

export const BLOG_MODULE = defineModule({
  id: 'blog',
  path: '/blog',
  label: '技术博客',
  summary: '代码、工具与工程实践，写给以后的自己。',
  order: 10,
} as const);

export function collectCategories(entries: readonly BlogEntry[]): string[] {
  return [...new Set(entries.flatMap((entry) => (entry.category ? [entry.category] : [])))];
}

export function collectTags(entries: readonly BlogEntry[]): string[] {
  return [...new Set(entries.flatMap((entry) => entry.tags))];
}
