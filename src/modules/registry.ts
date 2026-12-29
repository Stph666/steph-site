import { BLOG_MODULE } from './blog.ts';
import { FRAGMENTS_MODULE } from './fragments.ts';
import { PROJECTS_MODULE } from './projects.ts';

/**
 * 全站模块的唯一登记处。
 * 数组顺序即导航/入口顺序（order 从小到大）。
 * 模块定义不依赖 Astro、DOM 或任何样式，换一套前端不影响这里。
 */
export const SITE_MODULES = [
  BLOG_MODULE,
  PROJECTS_MODULE,
  FRAGMENTS_MODULE,
] as const;

export type SiteModule = (typeof SITE_MODULES)[number];
export type ModuleId = SiteModule['id'];
