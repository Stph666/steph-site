export interface ContentBase {
  slug: string;
  publishedAt: string;
  updatedAt?: string;
  visibility: 'public' | 'private';
  body: string;
  readingMinutes: number;
}

/** 中文按字符数估算；400 字约 1 分钟。 */
export function estimateReadingMinutes(body: string): number {
  const characters = body.replace(/\s+/g, '').length;
  return Math.max(1, Math.round(characters / 400));
}

/** 按发布日期倒序；同日期按 slug 正序，保证构建结果稳定。 */
export function byPublishedAtDesc<
  T extends { publishedAt: string; slug: string },
>(a: T, b: T): number {
  return (
    b.publishedAt.localeCompare(a.publishedAt) ||
    a.slug.localeCompare(b.slug)
  );
}
