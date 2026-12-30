<template>
  <div ref="hostRef" class="md-cm-host h-full w-full overflow-hidden" />
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import { basicSetup } from 'codemirror';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';

const props = withDefaults(
  defineProps<{
    modelValue: string;
    placeholderText?: string;
  }>(),
  { placeholderText: '从这里开始写作，支持完整 Markdown 语法…' },
);
const emit = defineEmits<{ 'update:modelValue': [string]; saveShortcut: [] }>();

const hostRef = ref<HTMLElement | null>(null);
let view: EditorView | null = null;

// CSS custom properties resolve live against html[data-theme], so switching the
// public light/dark theme restyles CodeMirror immediately without rebuilding it.
const mdHighlight = HighlightStyle.define([
  { tag: tags.heading1, fontWeight: '800', fontSize: '1.25em', color: 'var(--ink)' },
  {
    tag: [tags.heading2, tags.heading3],
    fontWeight: '700',
    fontSize: '1.1em',
    color: 'var(--ink)',
  },
  { tag: tags.strong, fontWeight: '700', color: 'var(--ink)' },
  { tag: tags.emphasis, fontStyle: 'italic', color: 'var(--muted)' },
  { tag: tags.link, color: 'var(--accent-deep)', textDecoration: 'underline' },
  { tag: tags.url, color: 'var(--accent-deep)' },
  {
    tag: [tags.monospace, tags.literal],
    fontFamily: 'Consolas, "JetBrains Mono", monospace',
    color: 'var(--accent-deep)',
    fontSize: '0.92em',
  },
  { tag: tags.quote, color: 'var(--muted)', fontStyle: 'italic' },
  { tag: tags.processingInstruction, color: 'var(--soft)' },
  { tag: tags.meta, color: 'var(--soft)' },
]);

onMounted(() => {
  if (!hostRef.value) return;
  view = new EditorView({
    doc: props.modelValue || '',
    extensions: [
      basicSetup,
      markdown({ base: markdownLanguage }),
      syntaxHighlighting(mdHighlight, { fallback: true }),
      placeholder(props.placeholderText),
      keymap.of([
        {
          key: 'Mod-s',
          preventDefault: true,
          run: () => {
            emit('saveShortcut');
            return true;
          },
        },
      ]),
      EditorView.lineWrapping,
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          emit('update:modelValue', update.state.doc.toString());
        }
      }),
      EditorView.theme({
        '&': { color: 'var(--ink)', backgroundColor: 'var(--card-bg)', height: '100%' },
        '.cm-content': {
          padding: '20px 28px 80px',
          fontFamily: 'Consolas, "JetBrains Mono", "PingFang SC", monospace',
          fontSize: '14px',
          caretColor: 'var(--accent-deep)',
        },
        '.cm-gutters': {
          borderRight: 'none',
          backgroundColor: 'var(--card-bg)',
          color: 'var(--soft)',
          paddingLeft: '12px',
        },
        '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--accent-deep)' },
        '.cm-activeLine': { backgroundColor: 'var(--surface)' },
        '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
          backgroundColor: 'var(--accent-soft) !important',
        },
        '.cm-cursor': { borderLeftColor: 'var(--accent-deep)', borderLeftWidth: '2px' },
      }),
    ],
    parent: hostRef.value,
  });
});

watch(
  () => props.modelValue,
  (next) => {
    if (!view) return;
    const current = view.state.doc.toString();
    // Only replace document on external programmatic replacement; never on typing/autosave
    if (next !== current && document.activeElement !== view.contentDOM && !view.hasFocus) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: next } });
    }
  },
);

onBeforeUnmount(() => {
  view?.destroy();
  view = null;
});
</script>

<style scoped>
.md-cm-host {
  background: var(--card-bg);
}
.md-cm-host :deep(.cm-editor) {
  height: 100%;
}
.md-cm-host :deep(.cm-scroller) {
  overflow: auto;
}
</style>
