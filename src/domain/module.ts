/**
 * 模块的语义描述。只描述「是什么」，不描述颜色、图标、布局等前端设计。
 * 新增模块时在 src/modules 下声明定义，再登记到 src/modules/registry.ts。
 */
export interface SiteModule {
  readonly id: string;
  readonly path: `/${string}`;
  readonly label: string;
  readonly summary: string;
  readonly order: number;
}

export function defineModule<const T extends SiteModule>(module: T): T {
  return module;
}
