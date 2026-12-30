<template>
  <article class="post-row">
    <span class="p-date">{{ formatDate(post.publishedAt || post.updatedAt) }}</span>
    <NuxtLink :to="entryHref(post)" class="p-body">
      <div class="p-name">
        <span v-if="kindLabel" class="kind-chip">{{ kindLabel }}</span>{{ post.title }}
      </div>
      <div v-if="post.summary" class="p-sum">{{ post.summary }}</div>
      <div v-if="post.tags.length" class="p-tags">
        <span v-for="t in post.tags.slice(0, 4)" :key="t.id">#{{ t.name }}</span>
      </div>
    </NuxtLink>
    <div class="p-side">
      <NuxtLink :to="entryHref(post)" class="p-arrow" aria-label="查看详情">→</NuxtLink>
      <NuxtLink v-if="session.user.value" :to="`/admin?entry=${post.id}`" class="p-edit"
        >编辑</NuxtLink
      >
    </div>
  </article>
</template>

<script setup lang="ts">
import type { EntrySummary } from '~/composables/useSiteData';

const props = defineProps<{ post: EntrySummary }>();
const session = useSession();
const kindLabel = computed(() => {
  if (props.post.type !== 'FRAGMENT') return '';
  return props.post.fragmentKind === 'essay' ? '长文' : '短记';
});
</script>

<style scoped>
.post-row {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: 104px 1fr 32px;
  gap: 18px;
  padding: 18px 4px;
  border-bottom: 1px solid var(--border);
  align-items: start;
}
.post-row::before {
  content: '';
  position: absolute;
  inset: 4px -12px;
  border-radius: 14px;
  background: var(--surface-hover);
  opacity: 0;
  transform: scale(0.985);
  transition:
    opacity 0.3s var(--ease-out),
    transform 0.45s var(--ease-spring);
  z-index: -1;
  pointer-events: none;
}
.post-row:hover::before,
.post-row:focus-within::before {
  opacity: 1;
  transform: scale(1);
}
.post-row:hover {
  border-bottom-color: transparent;
}
.p-body::after {
  content: '';
  position: absolute;
  inset: 0;
}
.p-side {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
}
.p-edit {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--soft);
  padding: 1px 6px;
  border-radius: 6px;
  line-height: 1.4;
}
.p-edit:hover {
  color: var(--accent-deep);
  background: var(--accent-soft);
}
.post-row:hover .p-name {
  color: var(--accent-deep);
  translate: 6px 0;
}
.p-date {
  font-size: 13px;
  color: var(--soft);
  padding-top: 2px;
  font-variant-numeric: tabular-nums;
}
.p-name {
  font-size: 16.5px;
  font-weight: 680;
  margin-bottom: 5px;
  letter-spacing: -0.01em;
  line-height: 1.45;
  color: var(--ink);
  translate: 0 0;
  transition:
    translate 0.45s var(--ease-spring),
    color 0.25s var(--ease-out);
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.kind-chip {
  font-size: 11px;
  font-weight: 650;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent-deep);
}
.p-sum {
  font-size: 13.5px;
  color: var(--muted);
  line-height: 1.65;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.p-tags {
  margin-top: 7px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 11.5px;
  color: var(--soft);
}
.p-arrow {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--border);
  background: var(--card-bg);
  color: var(--muted);
  font-size: 16px;
  line-height: 1;
  transition:
    transform 0.55s var(--ease-overshoot),
    background-color 0.25s var(--ease-out),
    color 0.25s var(--ease-out),
    border-color 0.25s var(--ease-out);
}
.post-row:hover .p-arrow,
.p-arrow:focus-visible {
  transform: translateX(2px) scale(1.1);
  background: var(--accent);
  border-color: var(--accent);
  color: #19171c;
}
.p-arrow:hover {
  transform: translateX(4px) scale(1.14);
}
.p-arrow:active {
  transform: scale(0.92);
  transition-duration: 0.1s;
}
@media (max-width: 640px) {
  .post-row {
    grid-template-columns: 1fr 32px;
    gap: 10px;
  }
  .post-row::before {
    inset: 4px -8px;
  }
  .p-date {
    grid-column: 1 / -1;
  }
}
</style>
