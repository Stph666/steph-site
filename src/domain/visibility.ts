export type Visibility = 'public' | 'private';

export interface ReadOptions {
  includePrivate: boolean;
}

/**
 * 构建产物是否允许包含私密条目。
 * - production（默认公开构建）：永不包含
 * - owner（本地归档构建）：包含
 * - dev：包含，供站长视图预览；访客视图只是前端预览，不是安全边界
 */
export function buildIncludesPrivate(env: {
  mode: string;
  dev: boolean;
}): boolean {
  return env.dev || env.mode === 'owner';
}

export function isVisible(
  entry: { visibility: Visibility },
  includePrivate: boolean
): boolean {
  return includePrivate || entry.visibility === 'public';
}

export function filterByVisibility<T extends { visibility: Visibility }>(
  entries: readonly T[],
  includePrivate: boolean
): T[] {
  return entries.filter((entry) => isVisible(entry, includePrivate));
}
