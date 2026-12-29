import { byPublishedAtDesc } from '../domain/content.ts';
import type { ReadOptions } from '../domain/visibility.ts';
import {
  groupFragmentsByYear,
  type FragmentEntry,
  type FragmentYearGroup,
} from '../modules/fragments.ts';
import type { ModuleId } from '../modules/registry.ts';
import type { ContentRepository, ModuleEntryMap } from './ports.ts';

/** 单个模块对表现层暴露的只读能力。 */
export interface ModuleCatalog<K extends ModuleId> {
  list(): Promise<ModuleEntryMap[K][]>;
  get(slug: string): Promise<ModuleEntryMap[K] | undefined>;
}

export interface FragmentsCatalog extends ModuleCatalog<'fragments'> {
  /** 「个人随笔」使用的按年时间线。 */
  timeline(): Promise<FragmentYearGroup[]>;
}

/**
 * 读取侧用例的组合根。构造时绑定仓库与可见性策略，调用方拿不到写权限，
 * 也无法绕过过滤；所有排序与分组规则都在应用/领域层完成。
 */
export interface Catalog {
  readonly includePrivate: boolean;
  readonly modules: {
    blog: ModuleCatalog<'blog'>;
    projects: ModuleCatalog<'projects'>;
    fragments: FragmentsCatalog;
  };
}

export function createCatalog(
  repository: ContentRepository,
  options: ReadOptions
): Catalog {
  const list = async <K extends ModuleId>(
    module: K
  ): Promise<ModuleEntryMap[K][]> => {
    const entries = await repository.list(module, options);
    return [...entries].sort(byPublishedAtDesc);
  };

  const moduleCatalog = <K extends ModuleId>(module: K): ModuleCatalog<K> => ({
    list: () => list(module),
    get: (slug) => repository.find(module, slug, options),
  });

  return {
    includePrivate: options.includePrivate,
    modules: {
      blog: moduleCatalog('blog'),
      projects: moduleCatalog('projects'),
      fragments: {
        ...moduleCatalog('fragments'),
        async timeline(): Promise<FragmentYearGroup[]> {
          const entries: FragmentEntry[] = await list('fragments');
          return groupFragmentsByYear(entries);
        },
      },
    },
  };
}
