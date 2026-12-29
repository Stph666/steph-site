import type { Highlighter } from 'shiki';
import { renderMarkdownSync, SHIKI_THEME, type MarkdownRenderResult } from './index';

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

let highlighterPromise: Promise<Highlighter> | null = null;

/** Load Shiki once and share it across SSR requests. */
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

/** Async render with Shiki syntax highlighting (server / SSR entry). */
export async function renderMarkdown(markdown: string): Promise<MarkdownRenderResult> {
  const highlighter = await getHighlighter();
  return renderMarkdownSync(markdown, highlighter);
}
