import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const CONTENT_DIR = path.join(SRC, 'content');
const DIST = path.join(ROOT, 'dist');
const CHOKEPOINT = path.join(SRC, 'adapters', 'astro', 'content-repository.ts');

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

let failed = false;
const fail = (msg) => {
  console.error(`  ✗ ${msg}`);
  failed = true;
};

console.log('Privacy check');
console.log('─'.repeat(48));

// 1. All getCollection() reads must go through the Astro content repository
const codeFiles = walk(SRC).filter((f) => /\.(astro|ts|mjs|js)$/.test(f));
for (const file of codeFiles) {
  if (path.resolve(file) === path.resolve(CHOKEPOINT)) continue;
  const text = fs.readFileSync(file, 'utf8');
  if (/\bgetCollection\s*\(/.test(text)) {
    fail(`getCollection() outside chokepoint: ${path.relative(ROOT, file)}`);
  }
}
console.log('  · Content reads are restricted to src/adapters/astro/content-repository.ts');

// 2. Collect private entry fingerprints from Markdown frontmatter
const mdFiles = walk(CONTENT_DIR).filter((f) => f.endsWith('.md'));
const privateEntries = [];
let publicCount = 0;
for (const file of mdFiles) {
  const text = fs.readFileSync(file, 'utf8');
  const frontmatter = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  const isPrivate = /^visibility:\s*private\s*$/m.test(frontmatter);
  const slug = path.basename(file, '.md');
  if (isPrivate) {
    const title = frontmatter.match(/^title:\s*(.+)$/m)?.[1]?.trim();
    const uniqueTokens = (text.match(/[A-Za-z0-9_]{14,}/g) ?? []).filter(
      (t) => !/^(publishedAt|visibility|markdown)$/.test(t)
    );
    privateEntries.push({ file: path.relative(ROOT, file), slug, title, uniqueTokens });
  } else {
    publicCount++;
  }
}
console.log(`  · ${publicCount} public entries, ${privateEntries.length} private entries`);

// 3. Verify no private fingerprint appears in dist filenames or contents
if (!fs.existsSync(DIST)) {
  fail('dist/ not found — run `npm run build` first');
} else {
  const distFiles = walk(DIST);
  for (const entry of privateEntries) {
    const fingerprints = [
      entry.slug,
      ...(entry.title ? [entry.title] : []),
      ...entry.uniqueTokens,
    ].filter((s) => s && s.length >= 6);

    for (const file of distFiles) {
      const rel = path.relative(DIST, file);
      for (const needle of fingerprints) {
        if (rel.toLowerCase().includes(needle.toLowerCase())) {
          fail(`private filename leaked in dist: ${rel} (${needle})`);
        }
      }
      if (/\.(html|css|js|json|xml|txt|svg)$/i.test(file)) {
        const content = fs.readFileSync(file, 'utf8');
        for (const needle of fingerprints) {
          if (content.includes(needle)) {
            fail(`private content leaked in dist/${rel}: "${needle}"`);
          }
        }
      }
    }
  }
  console.log(`  · Scanned ${distFiles.length} files in dist/ for private fingerprints`);
}

if (failed) {
  console.error('\nPrivacy check FAILED — do not deploy dist/');
  process.exit(1);
}
console.log('\nPrivacy check PASSED — dist/ contains no private content');
