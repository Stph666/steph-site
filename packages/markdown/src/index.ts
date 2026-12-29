import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';
import type { Highlighter } from 'shiki';

export interface TocItem {
  level: number;
  text: string;
  id: string;
}

export interface MarkdownRenderResult {
  html: string;
  toc: TocItem[];
  /** Estimated reading time in minutes; 0 for empty content. */
  readingTimeMinutes: number;
  plainText: string;
  /** CJK characters + Latin word count (meaningful metric for Chinese tech posts). */
  wordCount: number;
}

const SHIKI_LANGS = [
  'plaintext',
  'markdown',
  'javascript',
  'typescript',
  'jsx',
  'tsx',
  'vue',
  'html',
  'css',
  'json',
  'yaml',
  'bash',
  'shell',
  'sql',
  'java',
  'python',
  'c',
  'cpp',
  'csharp',
  'go',
  'rust',
  'diff',
  'xml',
] as const;

const SHIKI_THEME = 'github-dark-default';

let highlighterPromise: Promise<Highlighter> | null = null;

/** Load Shiki once and share it across requests/previews. */
export function getHighlighter(): Promise<Highlighter> {
  if (!highlighterPromise) {
    highlighterPromise = import('shiki')
      .then(({ createHighlighter }) =>
        createHighlighter({
          themes: [SHIKI_THEME],
          langs: [...SHIKI_LANGS],
        }),
      )
      .catch((err) => {
        highlighterPromise = null;
        throw err;
      });
  }
  return highlighterPromise;
}

function decodeEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function stripInlineMarkdown(md: string): string {
  return md
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_~>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function slugifyHeading(text: string): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}_-]/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base || 'section';
}

function plainTextOf(md: string): string {
  return decodeEntities(md.replace(/<[^>]+>/g, ' '))
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*`_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'p',
    'a',
    'ul',
    'ol',
    'li',
    'blockquote',
    'pre',
    'code',
    'span',
    'strong',
    'b',
    'em',
    'i',
    'del',
    's',
    'hr',
    'br',
    'table',
    'thead',
    'tbody',
    'tr',
    'th',
    'td',
    'img',
    'figure',
    'figcaption',
    'sup',
    'sub',
    'mark',
    'kbd',
    'samp',
    'details',
    'summary',
    'input',
  ],
  disallowedTagsMode: 'discard',
  allowedAttributes: {
    h1: ['id'],
    h2: ['id'],
    h3: ['id'],
    h4: ['id'],
    h5: ['id'],
    h6: ['id'],
    a: ['href', 'title', 'target', 'rel'],
    img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
    code: ['class'],
    pre: ['class'],
    span: ['class', 'style'],
    ol: ['start'],
    th: ['align'],
    td: ['align'],
    input: ['type', 'checked', 'disabled'],
  },
  allowedStyles: {
    span: {
      color: [/^#[0-9a-fA-F]{3,8}$/],
    },
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: {
    img: ['http', 'https'],
    a: ['http', 'https', 'mailto'],
  },
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => {
      const href = (attribs.href || '').trim();
      const safeHref =
        /^https?:\/\//i.test(href) ||
        /^mailto:/i.test(href) ||
        (href.startsWith('/') && !href.startsWith('//')) ||
        href.startsWith('#') ||
        /^\.\.?\//.test(href);
      if (/^https?:\/\//i.test(href)) {
        return {
          tagName,
          attribs: {
            href,
            target: '_blank',
            rel: 'noopener noreferrer',
            ...(attribs.title ? { title: attribs.title } : {}),
          },
        };
      }
      const clean: Record<string, string> = {};
      if (safeHref) clean.href = href;
      if (attribs.title) clean.title = attribs.title;
      return { tagName, attribs: clean };
    },
    img: (tagName, attribs) => {
      const src = (attribs.src || '').trim();
      // transformTags output bypasses allowedSchemes, so enforce src whitelist explicitly here.
      const safeSrc =
        /^https?:\/\//i.test(src) || ((src.startsWith('/') || /^\.\.?\//.test(src)) && !src.startsWith('//'));
      if (!safeSrc) {
        return { tagName: 'span', attribs: {} };
      }
      const clean: Record<string, string> = {
        src,
        alt: attribs.alt || '',
        loading: 'lazy',
      };
      if (attribs.title) clean.title = attribs.title;
      if (attribs.width && /^\d+$/.test(attribs.width)) clean.width = attribs.width;
      if (attribs.height && /^\d+$/.test(attribs.height)) clean.height = attribs.height;
      return { tagName, attribs: clean };
    },
    pre: (tagName, attribs) => {
      // Strip Shiki inline pre background so CSS controls exact dark surface in light/dark themes.
      const cls = (attribs.class || 'shiki')
        .split(/\s+/)
        .filter((c) => /^[a-zA-Z0-9_-]+$/.test(c))
        .join(' ');
      return { tagName, attribs: { class: cls || 'shiki' } };
    },
    input: (tagName, attribs) => {
      if ((attribs.type || '').toLowerCase() !== 'checkbox') {
        return { tagName: 'span', attribs: {} };
      }
      const clean: Record<string, string> = { type: 'checkbox', disabled: 'disabled' };
      if ('checked' in attribs) clean.checked = 'checked';
      return { tagName, attribs: clean };
    },
  },
  exclusiveFilter: (frame) => {
    return frame.tag === 'span' && Object.keys(frame.attribs).length === 0 && frame.text.trim() === '';
  },
};

function buildMarkdownIt(highlighter: Highlighter | null): MarkdownIt {
  const md = new MarkdownIt({
    html: true, // Raw HTML parsed then strictly filtered by sanitize-html (defense in depth)
    linkify: true,
    breaks: false,
    highlight: (code: string, rawLang: string) => {
      const safeRaw = (rawLang || '').trim().split(/\s+/)[0]?.toLowerCase() || 'plaintext';
      const lang =
        safeRaw && /^[a-z0-9+#-]+$/.test(safeRaw) && highlighter && highlighter.getLoadedLanguages().includes(safeRaw as never)
          ? safeRaw
          : 'plaintext';
      if (highlighter) {
        return highlighter.codeToHtml(code, { lang, theme: SHIKI_THEME });
      }
      const escaped = md.utils.escapeHtml(code);
      return `<pre class="shiki"><code>${escaped}</code></pre>`;
    },
  });

  // GitHub-style task lists: "- [ ] task"
  md.core.ruler.push('task-lists', (state) => {
    const tokens = state.tokens;
    for (let i = 2; i < tokens.length; i++) {
      const inline = tokens[i];
      if (inline.type !== 'inline' || !inline.content) continue;
      if (tokens[i - 1]?.type !== 'list_item_open') continue;
      const m = inline.content.match(/^\[([ xX])\]\s+(.*)$/s);
      if (!m) continue;
      const checked = m[1].toLowerCase() === 'x';
      inline.content = m[2];
      const firstChild = inline.children?.[0];
      if (firstChild && firstChild.type === 'text') {
        firstChild.content = firstChild.content.replace(/^\[([ xX])\]\s+/, '');
      }
      const box = `<input type="checkbox" disabled${checked ? ' checked' : ''}> `;
      inline.content = box + inline.content;
      // Render checkbox raw HTML token at start of children (html_inline allowed by markdown-it then filtered)
      if (inline.children) {
        const token = new state.Token('html_inline', '', 0);
        token.content = box;
        inline.children.unshift(token);
      }
    }
  });

  return md;
}

/**
 * Render Markdown synchronously. If highlighter is omitted, Shiki plain-escape code blocks are used.
 * Always applies strict HTML sanitization afterwards.
 */
export function renderMarkdownSync(markdown: string, highlighter: Highlighter | null = null): MarkdownRenderResult {
  const source = typeof markdown === 'string' ? markdown : '';
  const md = buildMarkdownIt(highlighter);
  const tokens = md.parse(source, {});
  const toc: TocItem[] = [];
  const slugCounts = new Map<string, number>();

  for (let i = 0; i < tokens.length; i++) {
    const open = tokens[i];
    if (open.type !== 'heading_open') continue;
    const level = Number(open.tag.slice(1));
    const inline = tokens[i + 1];
    if (!inline || inline.type !== 'inline') continue;
    if (level !== 2 && level !== 3) continue;
    const text = stripInlineMarkdown(inline.content);
    if (!text) continue;
    const base = slugifyHeading(text);
    const count = slugCounts.get(base) ?? 0;
    slugCounts.set(base, count + 1);
    const id = count === 0 ? base : `${base}-${count}`;
    open.attrSet('id', id);
    toc.push({ level, text, id });
  }

  const rawHtml = md.renderer.render(tokens, md.options, {});
  const html = sanitizeHtml(rawHtml, SANITIZE_OPTIONS);

  // Plain text from rendered HTML for accurate word count (excludes markdown punctuation noise)
  const textFromHtml = decodeEntities(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  const cjkMatches = textFromHtml.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g) ?? [];
  const withoutCjk = textFromHtml.replace(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g, ' ');
  const latinWords = withoutCjk.match(/[A-Za-z0-9_]+(?:[-'][A-Za-z0-9_]+)*/g) ?? [];
  const wordCount = cjkMatches.length + latinWords.length;
  const readingTimeMinutes =
    wordCount === 0 ? 0 : Math.max(1, Math.ceil(cjkMatches.length / 350 + latinWords.length / 200));

  const plainText = plainTextOf(source);
  return { html, toc, plainText, readingTimeMinutes, wordCount };
}

/** Async convenience that ensures Shiki is ready for syntax-highlighted rendering. */
export async function renderMarkdown(markdown: string): Promise<MarkdownRenderResult> {
  const highlighter = await getHighlighter();
  return renderMarkdownSync(markdown, highlighter);
}
