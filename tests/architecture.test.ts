import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { createCatalog } from '../src/application/catalog.ts';
import type { ContentRepository } from '../src/application/ports.ts';
import { byPublishedAtDesc, estimateReadingMinutes } from '../src/domain/content.ts';
import { formatDate, formatShortDate } from '../src/domain/date.ts';
import {
  buildIncludesPrivate,
  filterByVisibility,
  isVisible,
} from '../src/domain/visibility.ts';
import type { FragmentEntry } from '../src/modules/fragments.ts';
import { groupFragmentsByYear } from '../src/modules/fragments.ts';
import { SITE_MODULES } from '../src/modules/registry.ts';

function fragment(
  slug: string,
  publishedAt: string,
  kind: FragmentEntry['kind'] = 'note',
  visibility: FragmentEntry['visibility'] = 'public'
): FragmentEntry {
  return {
    module: 'fragments',
    slug,
    kind,
    publishedAt,
    visibility,
    body: '正文',
    readingMinutes: 1,
    ...(kind === 'essay' ? { title: slug } : {}),
  };
}

test('可见性规则：只有 owner 构建与 dev 包含私密条目', () => {
  assert.equal(buildIncludesPrivate({ mode: 'static', dev: false }), false);
  assert.equal(buildIncludesPrivate({ mode: 'production', dev: false }), false);
  assert.equal(buildIncludesPrivate({ mode: 'owner', dev: false }), true);
  assert.equal(buildIncludesPrivate({ mode: 'development', dev: true }), true);

  const entries = [
    fragment('public-note', '2026-01-01'),
    fragment('private-note', '2026-01-02', 'note', 'private'),
  ];
  assert.equal(isVisible(entries[1], false), false);
  assert.equal(isVisible(entries[1], true), true);
  assert.deepEqual(
    filterByVisibility(entries, false).map((entry) => entry.slug),
    ['public-note']
  );
  assert.deepEqual(
    filterByVisibility(entries, true).map((entry) => entry.slug),
    ['public-note', 'private-note']
  );
});

test('日期与阅读时长规则保持确定性', () => {
  assert.equal(formatDate('2026-09-14'), '2026 年 9 月 14 日');
  assert.equal(formatShortDate('2026-09-14'), '2026.09.14');
  assert.equal(estimateReadingMinutes(''), 1);
  assert.equal(estimateReadingMinutes('字'.repeat(400)), 1);
  assert.equal(estimateReadingMinutes('字 '.repeat(400)), 1);
  assert.equal(estimateReadingMinutes('字'.repeat(800)), 2);

  const sorted = [
    fragment('z-old', '2025-12-31'),
    fragment('b-tie', '2026-01-01'),
    fragment('a-tie', '2026-01-01'),
  ].sort(byPublishedAtDesc);
  assert.deepEqual(
    sorted.map((entry) => entry.slug),
    ['a-tie', 'b-tie', 'z-old']
  );
});

test('个人随笔按年份分组，组内倒序且不修改输入', () => {
  const input = [
    fragment('old', '2025-01-01'),
    fragment('new', '2026-03-01'),
    fragment('mid', '2026-02-01'),
  ];
  const before = input.map((entry) => entry.slug);
  const groups = groupFragmentsByYear(input);

  assert.deepEqual(groups.map((group) => group.year), ['2026', '2025']);
  assert.deepEqual(
    groups[0].items.map((entry) => entry.slug),
    ['new', 'mid']
  );
  assert.deepEqual(
    input.map((entry) => entry.slug),
    before
  );
});

test('Catalog 绑定可见性选项，统一排序与时间线', async () => {
  const source = [
    fragment('older', '2025-05-01'),
    fragment('newer', '2026-06-01'),
    fragment('secret', '2026-07-01', 'note', 'private'),
  ];
  const calls: Array<{ method: string; module: string; includePrivate: boolean }> = [];
  const repository: ContentRepository = {
    async list(module, options) {
      calls.push({ method: 'list', module, includePrivate: options.includePrivate });
      return filterByVisibility(source, options.includePrivate) as any;
    },
    async find(module, slug, options) {
      calls.push({ method: 'find', module, includePrivate: options.includePrivate });
      return filterByVisibility(source, options.includePrivate).find(
        (entry) => entry.slug === slug
      ) as any;
    },
  };

  const catalog = createCatalog(repository, { includePrivate: false });
  assert.equal(catalog.includePrivate, false);

  const listed = await catalog.modules.fragments.list();
  assert.deepEqual(
    listed.map((entry) => entry.slug),
    ['newer', 'older']
  );
  const groups = await catalog.modules.fragments.timeline();
  assert.deepEqual(groups.map((group) => group.year), ['2026', '2025']);
  assert.equal(await catalog.modules.fragments.get('secret'), undefined);
  assert.equal((await catalog.modules.fragments.get('newer'))?.slug, 'newer');
  assert.ok(calls.every((call) => call.includePrivate === false));
  assert.ok(calls.some((call) => call.method === 'find'));
});

test('模块注册表有唯一 id、唯一路径并按 order 排列', () => {
  assert.deepEqual(
    SITE_MODULES.map((module) => module.id),
    ['blog', 'projects', 'fragments']
  );
  assert.deepEqual(
    SITE_MODULES.map((module) => module.path),
    ['/blog', '/projects', '/fragments']
  );
  assert.deepEqual(
    SITE_MODULES.map((module) => module.label),
    ['技术博客', '项目作品', '个人随笔']
  );
  assert.equal(new Set(SITE_MODULES.map((module) => module.id)).size, SITE_MODULES.length);
  const orders = SITE_MODULES.map((module) => module.order);
  assert.deepEqual(orders, [...orders].sort((a, b) => a - b));
});

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? sourceFiles(full) : [full];
  });
}

function importsOf(file: string): string[] {
  const text = fs.readFileSync(file, 'utf8');
  return [...text.matchAll(/(?:from|import)\s*['"]([^'"]+)['"]/g)].map(
    (match) => match[1]
  );
}

test('依赖方向：领域/应用/模块不依赖 Astro、界面或样式', () => {
  const root = path.join(process.cwd(), 'src');
  const layers = ['domain', 'modules', 'application'] as const;
  const forbidden = [/^astro:/, /^node:/, /\.astro$/, /(^|\/)(ui|adapters|styles)\//, /\.css$/];

  for (const layer of layers) {
    for (const file of sourceFiles(path.join(root, layer))) {
      for (const specifier of importsOf(file)) {
        assert.ok(
          !forbidden.some((pattern) => pattern.test(specifier)),
          `${path.relative(root, file)} 不应依赖 ${specifier}`
        );
      }
    }
  }
});

test('Astro 适配器的内容读取只经过 content-repository 这一个文件', () => {
  const root = path.join(process.cwd(), 'src');
  const allowed = path.join(root, 'adapters', 'astro', 'content-repository.ts');
  const offenders = sourceFiles(root)
    .filter((file) => /\.(astro|ts|mjs|js)$/.test(file))
    .filter((file) => path.resolve(file) !== path.resolve(allowed))
    .filter((file) => /\bgetCollection\s*\(/.test(fs.readFileSync(file, 'utf8')));
  assert.deepEqual(offenders, []);
});
