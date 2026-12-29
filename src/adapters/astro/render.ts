import { render, type CollectionEntry } from 'astro:content';
import type { AnyEntry } from '../../application/ports.ts';
import { getRawEntry } from './content-repository.ts';

/** 把领域条目交给 Astro 渲染成 Content 组件与标题大纲；UI 层只调用这个函数。 */
export async function renderEntryBody(entry: AnyEntry) {
  const raw = getRawEntry(entry);

  if (raw.collection === 'blog') {
    return render(raw as CollectionEntry<'blog'>);
  }
  if (raw.collection === 'projects') {
    return render(raw as CollectionEntry<'projects'>);
  }
  return render(raw as CollectionEntry<'fragments'>);
}
