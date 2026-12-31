import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR, getBaseEnv } from './lib/env.mjs';

const env = getBaseEnv();
const API_BASE = (
  process.env.API_BASE || `http://127.0.0.1:${env.BACKEND_PORT || 8080}/api/v1`
).replace(/\/+$/, '');
const SRC_DIR = process.argv.includes('--src')
  ? path.resolve(process.argv[process.argv.indexOf('--src') + 1])
  : path.join(ROOT_DIR, 'src', 'content');

let cookies = new Map();

function cookieHeader() {
  return Array.from(cookies.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

function storeCookies(res) {
  const setCookies =
    typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  for (const line of setCookies) {
    const first = line.split(';')[0];
    const eq = first.indexOf('=');
    if (eq > 0) cookies.set(first.slice(0, eq).trim(), first.slice(eq + 1).trim());
  }
}

async function request(method, pathAndQuery, body) {
  const headers = { Cookie: cookieHeader() };
  const csrf = cookies.get('XSRF-TOKEN');
  if (method !== 'GET' && csrf) headers['X-XSRF-TOKEN'] = csrf;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API_BASE}${pathAndQuery}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  storeCookies(res);
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

function deriveNoteTitle(body) {
  const plain =
    (body || '')
      .split(/\r?\n/)
      .map((s) =>
        s
          .replace(/^#+\s*/, '')
          .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
          .replace(/[*_`~]/g, '')
          .trim(),
      )
      .find(Boolean) || '';
  if (!plain) return '未命名随笔';
  const firstSentence = plain.split(/[。！？]/)[0] || plain;
  return firstSentence.length > 26 ? firstSentence.slice(0, 26) + '…' : firstSentence;
}

function unquote(s) {
  const t = s.trim();
  if ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"')))
    return t.slice(1, -1);
  return t;
}

function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { data: {}, body: raw.trim() };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    const val = kv[2].trim();
    if (val.startsWith('[') && val.endsWith(']')) {
      const inner = val.slice(1, -1).trim();
      data[key] = inner
        ? inner
            .split(',')
            .map((part) => unquote(part.trim()))
            .filter(Boolean)
        : [];
    } else {
      data[key] = unquote(val);
    }
  }
  return { data, body: m[2].trim() };
}

async function existingSlugs(type) {
  const slugs = new Set();
  let page = 1;
  while (true) {
    const { json } = await request(
      'GET',
      `/admin/entries?type=${type}&status=ALL&visibility=ALL&size=100&page=${page}`,
    );
    const list = json?.data?.list || [];
    list.forEach((item) => slugs.add(item.slug));
    if (list.length < 100) break;
    page += 1;
  }
  return slugs;
}

async function main() {
  if (!fs.existsSync(SRC_DIR)) {
    console.log(`[migrate] 源目录不存在（${SRC_DIR}），跳过迁移。`);
    return;
  }
  await request('GET', '/auth/csrf');
  const username = env.ADMIN_INITIAL_USERNAME || 'admin';
  const password = env.ADMIN_INITIAL_PASSWORD;
  if (!password) throw new Error('.env 缺少 ADMIN_INITIAL_PASSWORD');
  const login = await request('POST', '/auth/login', { username, password });
  if (login.status !== 200)
    throw new Error(
      `登录后端失败: ${login.status} ${login.json?.message || ''}（请确认后端已启动且 .env 初始密码正确）`,
    );
  await request('GET', '/auth/csrf');

  const collections = [
    { dir: 'blog', type: 'BLOG' },
    { dir: 'projects', type: 'PROJECT' },
    { dir: 'fragments', type: 'FRAGMENT' },
  ];

  let created = 0;
  let skipped = 0;

  for (const col of collections) {
    const dir = path.join(SRC_DIR, col.dir);
    if (!fs.existsSync(dir)) continue;
    const slugs = await existingSlugs(col.type);
    const files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.md'))
      .map((f) => ({ file: f, slug: f.replace(/\.md$/i, '') }))
      .map((entry) => ({ ...entry, raw: fs.readFileSync(path.join(dir, entry.file), 'utf8') }))
      .map((entry) => ({ ...entry, parsed: parseFrontmatter(entry.raw) }))
      .sort((a, b) =>
        String(a.parsed.data.publishedAt || '').localeCompare(
          String(b.parsed.data.publishedAt || ''),
        ),
      );

    for (const { slug, parsed } of files) {
      if (slugs.has(slug)) {
        skipped++;
        continue;
      }
      const fm = parsed.data;
      const tags = Array.isArray(fm.tags) ? [...fm.tags] : [];
      if (
        fm.category &&
        !tags.some((t) => String(t).toLowerCase() === String(fm.category).toLowerCase())
      ) {
        tags.unshift(String(fm.category));
      }
      const isPrivate = String(fm.visibility || 'public').toLowerCase() === 'private';
      const payload = {
        type: col.type,
        slug,
        title: fm.title || (isPrivate ? '私密随笔草稿' : deriveNoteTitle(parsed.body)),
        summary: fm.summary || '',
        contentMd: parsed.body,
        status: 'PUBLISHED',
        visibility: isPrivate ? 'PRIVATE' : 'PUBLIC',
        featured: col.type === 'PROJECT',
        coverUrl: fm.cover || fm.coverUrl || '',
        projectUrl: fm.projectUrl || fm.demo || '',
        repoUrl: fm.repoUrl || fm.repo || '',
        fragmentKind: col.type === 'FRAGMENT' ? (fm.kind === 'essay' ? 'essay' : 'note') : '',
        tags,
        primaryTag: fm.category ? String(fm.category) : tags[0] || null,
        saveSnapshot: true,
      };
      const res = await request('POST', '/admin/entries', payload);
      if (res.status !== 200 || res.json?.code !== 'OK') {
        throw new Error(`迁移失败 ${slug}: ${res.status} ${res.json?.message || ''}`);
      }
      created++;
      console.log(`[migrate] + ${col.type.padEnd(8)} ${slug} ${isPrivate ? '(PRIVATE)' : ''}`);
    }
  }
  console.log(
    `[migrate] 完成：新增 ${created} 篇，已存在跳过 ${skipped} 篇（全部写入 MySQL，未提交任何 Markdown 源文件到 Git）。`,
  );
}

main().catch((err) => {
  console.error(`[migrate] ${err.message}`);
  process.exit(1);
});
