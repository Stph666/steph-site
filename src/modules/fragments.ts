import { byPublishedAtDesc, type ContentBase } from '../domain/content.ts';
import { defineModule } from '../domain/module.ts';

export type FragmentKind = 'essay' | 'note';

export interface FragmentEntry extends ContentBase {
  readonly module: 'fragments';
  kind: FragmentKind;
  title?: string;
  summary?: string;
  cover?: string;
  image?: string;
}

export interface FragmentYearGroup {
  year: string;
  items: FragmentEntry[];
}

export const FRAGMENTS_MODULE = defineModule({
  id: 'fragments',
  path: '/fragments',
  label: '个人随笔',
  summary: '随手记下一些想法，偶尔写长一点。',
  order: 30,
} as const);

/** 个人随笔按年份分组；同一组内按发布日期倒序。 */
export function groupFragmentsByYear(
  entries: readonly FragmentEntry[]
): FragmentYearGroup[] {
  const groups: FragmentYearGroup[] = [];

  for (const entry of [...entries].sort(byPublishedAtDesc)) {
    const year = entry.publishedAt.slice(0, 4);
    let group = groups.find((item) => item.year === year);
    if (!group) {
      group = { year, items: [] };
      groups.push(group);
    }
    group.items.push(entry);
  }

  return groups;
}
