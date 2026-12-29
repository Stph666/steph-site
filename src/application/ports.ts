import type { ReadOptions } from '../domain/visibility.ts';
import type { BlogEntry } from '../modules/blog.ts';
import type { FragmentEntry } from '../modules/fragments.ts';
import type { ProjectEntry } from '../modules/projects.ts';
import type { ModuleId } from '../modules/registry.ts';

/** 模块 id 到条目类型的映射：端口和用例层据此保持类型安全。 */
export interface ModuleEntryMap {
  blog: BlogEntry;
  projects: ProjectEntry;
  fragments: FragmentEntry;
}

export type AnyEntry = ModuleEntryMap[ModuleId];

/**
 * 内容仓库端口（由 adapters 实现）。
 * 实现方负责按 ReadOptions 过滤可见性；上层只消费已经过隐私过滤的数据。
 */
export interface ContentRepository {
  list<K extends ModuleId>(
    module: K,
    options: ReadOptions
  ): Promise<ModuleEntryMap[K][]>;
  find<K extends ModuleId>(
    module: K,
    slug: string,
    options: ReadOptions
  ): Promise<ModuleEntryMap[K] | undefined>;
}
