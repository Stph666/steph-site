<template>
  <div ref="hostRef" class="md-cm-host h-full w-full overflow-hidden bg-white" />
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

const mdHighlight = HighlightStyle.define([
  { tag: tags.heading1, fontWeight: '800', fontSize: '1.25em', color: '#181622' },
  { tag: [tags.heading2, tags.heading3], fontWeight: '700', fontSize: '1.1em', color: '#181622' },
  { tag: tags.strong, fontWeight: '700', color: '#181622' },
  { tag: tags.emphasis, fontStyle: 'italic', color: '#3b354d' },
  { tag: tags.link, color: '#7a40ed', textDecoration: 'underline' },
  { tag: tags.url, color: '#7a40ed' },
  { tag: [tags.monospace, tags.literal], fontFamily: '"JetBrains Mono", Consolas, monospace', color: '#b42318', fontSize: '0.9em' },
  { tag: tags.quote, color: '#6f6a7d', fontStyle: 'italic' },
  { tag: tags.processingInstruction, color: '#9c94b3' },
  { tag: tags.meta, color: '#a89fc2' },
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
        '&': { color: '#24212f', backgroundColor: '#ffffff', height: '100%' },
        '.cm-content': { padding: '20px 28px 80px', fontFamily: '"JetBrains Mono", Consolas, "PingFang SC", monospace', fontSize: '14px' },
        '.cm-gutters': { borderRight: 'none', backgroundColor: '#ffffff', color: '#c7c3d1', paddingLeft: '12px' },
        '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#7a40ed' },
        '.cm-activeLine': { backgroundColor: '#faf9fc' },
        '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': { backgroundColor: '#ece4ff !important' },
        '.cm-cursor': { borderLeftColor: '#7a40ed', borderLeftWidth: '2px' },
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
.md-cm-host :deep(.cm-editor) {
  height: 100%;
}
</style>
