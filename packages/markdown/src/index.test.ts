import { describe, expect, it } from 'vitest';
import { renderMarkdownSync } from './index';
import { renderMarkdown } from './server';

describe('packages/markdown', () => {
  it('strips script tags, inline handlers, javascript: links and unsafe images', () => {
    const md = [
      '# 标题一',
      '',
      '<script>alert(1)</script>',
      '<img src="javascript:alert(1)" onerror="alert(1)" alt="坏图">',
      '<img src="https://cdn.example.com/ok.png" onerror="alert(1)" alt="测试">',
      '<a href="javascript:alert(1)">恶意链接</a>',
      '<a href="https://example.com" onclick="evil()">安全外链</a>',
      '<iframe src="https://evil.com"></iframe>',
      '',
      '![危险SVG](data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=)',
      '![封面](/uploads/cover.png)',
    ].join('\n');
    const { html } = renderMarkdownSync(md);
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('onclick');
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('<iframe');
    expect(html).not.toMatch(/<img[^>]*data:image/);
    expect(html).not.toMatch(/<img[^>]*src="x"/);
    expect(html).not.toContain('src="javascript:');
    expect(html).toContain('src="https://cdn.example.com/ok.png"');
    expect(html).toContain('alt="测试"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('src="/uploads/cover.png"');
  });

  it('highlights fenced code blocks with Shiki and keeps pre background controlled by CSS', async () => {
    const { html } = await renderMarkdown('~~~ts\nconst x: number = 1;\n~~~\n');
    expect(html).toContain('class="shiki');
    expect(html).toContain('<span');
    expect(html).toContain('color:');
    expect(html).not.toMatch(/<pre[^>]*style=/);
  });

  it('builds a h2/h3 table of contents with unique matching DOM ids', () => {
    const { html, toc } = renderMarkdownSync(
      '## 重复标题\n\n### 子标题 A\n\n## 重复标题\n\n# 忽略一级标题',
    );
    expect(toc).toHaveLength(3);
    expect(toc.map((t) => t.id)).toEqual(['重复标题', '子标题-a', '重复标题-1']);
    for (const item of toc) {
      expect(html).toContain(`id="${item.id}"`);
    }
  });

  it('computes realistic reading time for CJK and returns 0 for empty content', () => {
    expect(renderMarkdownSync('').readingTimeMinutes).toBe(0);
    expect(renderMarkdownSync('   \n\n').readingTimeMinutes).toBe(0);
    const longCjk = '这是一段中文内容。'.repeat(150); // 150 * 8 = 1200 Chinese chars -> ~4 minutes
    const { readingTimeMinutes, wordCount } = renderMarkdownSync(longCjk);
    expect(wordCount).toBeGreaterThan(1000);
    expect(readingTimeMinutes).toBeGreaterThanOrEqual(3);
    expect(readingTimeMinutes).toBeLessThanOrEqual(5);
  });
});
