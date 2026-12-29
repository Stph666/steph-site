import { buildIncludesPrivate } from '../../domain/visibility.ts';

/** 把构建环境翻译成领域规则；只在适配器层读取 import.meta.env。 */
export function shouldIncludePrivate(): boolean {
  return buildIncludesPrivate({
    mode: import.meta.env.MODE,
    dev: import.meta.env.DEV,
  });
}
