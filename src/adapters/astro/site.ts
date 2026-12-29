import { createCatalog, type Catalog } from '../../application/catalog.ts';
import { astroContentRepository } from './content-repository.ts';
import { shouldIncludePrivate } from './runtime.ts';

/** 路由层/界面层的组合入口：选好 Astro 内容仓库和本次构建的可见性策略。 */
export function getSiteCatalog(): Catalog {
  return createCatalog(astroContentRepository, {
    includePrivate: shouldIncludePrivate(),
  });
}
