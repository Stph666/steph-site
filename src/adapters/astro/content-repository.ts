import { getCollection, type CollectionEntry } from 'astro:content';
import type {
  ContentRepository,
  ModuleEntryMap,
  AnyEntry,
} from '../../application/ports.ts';
import { estimateReadingMinutes } from '../../domain/content.ts';
import { filterByVisibility, type ReadOptions } from '../../domain/visibility.ts';
import type { BlogEntry } from '../../modules/blog.ts';
import type { FragmentEntry } from '../../modules/fragments.ts';
import type { ProjectEntry } from '../../modules/projects.ts';
import type { ModuleId } from '../../modules/registry.ts';

type RawEntry =
  | CollectionEntry<'blog'>
  | CollectionEntry<'projects'>
  | CollectionEntry<'fragments'>;

const rawByEntry = new WeakMap<AnyEntry, RawEntry>();

function toSlug(id: string): string {
  return id.replace(/\.mdx?$/, '');
}

function remember<T extends AnyEntry>(entry: T, raw: RawEntry): T {
  rawByEntry.set(entry, raw);
  return entry;
}

/** 正文渲染器通过这个入口取回 Astro 原始条目；领域对象本身不携带框架细节。 */
export function getRawEntry(entry: AnyEntry): RawEntry {
  const raw = rawByEntry.get(entry);
  if (!raw) {
    throw new Error(`No raw source attached to ${entry.module}/${entry.slug}`);
  }
  return raw;
}

function toBlogEntry(entry: CollectionEntry<'blog'>): BlogEntry {
  const body = entry.body ?? '';
  return remember(
    {
      module: 'blog',
      slug: toSlug(entry.id),
      title: entry.data.title,
      summary: entry.data.summary,
      publishedAt: entry.data.publishedAt,
      updatedAt: entry.data.updatedAt,
      visibility: entry.data.visibility,
      cover: entry.data.cover,
      category: entry.data.category,
      tags: entry.data.tags,
      body,
      readingMinutes: estimateReadingMinutes(body),
    },
    entry
  );
}

function toProjectEntry(entry: CollectionEntry<'projects'>): ProjectEntry {
  const body = entry.body ?? '';
  return remember(
    {
      module: 'projects',
      slug: toSlug(entry.id),
      title: entry.data.title,
      summary: entry.data.summary,
      publishedAt: entry.data.publishedAt,
      updatedAt: entry.data.updatedAt,
      visibility: entry.data.visibility,
      cover: entry.data.cover,
      tags: entry.data.tags,
      url: entry.data.url,
      repo: entry.data.repo,
      body,
      readingMinutes: estimateReadingMinutes(body),
    },
    entry
  );
}

function toFragmentEntry(
  entry: CollectionEntry<'fragments'>
): FragmentEntry {
  const body = entry.body ?? '';
  return remember(
    {
      module: 'fragments',
      slug: toSlug(entry.id),
      kind: entry.data.kind,
      title: entry.data.title,
      summary: entry.data.summary,
      publishedAt: entry.data.publishedAt,
      updatedAt: entry.data.updatedAt,
      visibility: entry.data.visibility,
      cover: entry.data.cover,
      image: entry.data.image,
      body,
      readingMinutes: estimateReadingMinutes(body),
    },
    entry
  );
}

async function listEntries<K extends ModuleId>(
  module: K,
  options: ReadOptions
): Promise<ModuleEntryMap[K][]> {
  if (module === 'blog') {
    const entries = (await getCollection('blog')).map(toBlogEntry);
    return filterByVisibility(entries, options.includePrivate) as unknown as ModuleEntryMap[K][];
  }
  if (module === 'projects') {
    const entries = (await getCollection('projects')).map(toProjectEntry);
    return filterByVisibility(entries, options.includePrivate) as unknown as ModuleEntryMap[K][];
  }
  if (module === 'fragments') {
    const entries = (await getCollection('fragments')).map(toFragmentEntry);
    return filterByVisibility(entries, options.includePrivate) as unknown as ModuleEntryMap[K][];
  }
  throw new Error(`Unknown content module: ${String(module)}`);
}

async function findEntry<K extends ModuleId>(
  module: K,
  slug: string,
  options: ReadOptions
): Promise<ModuleEntryMap[K] | undefined> {
  const entries = await listEntries(module, options);
  return entries.find((entry) => entry.slug === slug);
}

/**
 * 全站唯一读取 Astro 内容集合的文件（隐私 chokepoint）。
 * 领域对象不暴露 Astro 类型；原始条目只保留在弱引用表中供渲染器使用。
 */
export const astroContentRepository: ContentRepository = {
  list: listEntries,
  find: findEntry,
};
