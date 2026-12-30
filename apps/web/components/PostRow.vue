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
  display: grid;
  grid-template-columns: 104px 1fr 28px;
  gap: 18px;
  padding: 18px 4px;
  border-bottom: 1px solid var(--border);
  align-items: start;
  transition: background-color 0.16s ease;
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
  transition: color 0.16s ease;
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
  color: var(--soft);
  font-size: 18px;
  text-align: right;
  transition:
    transform 0.2s ease,
    color 0.2s ease;
}
.post-row:hover .p-arrow {
  transform: translateX(3px);
  color: var(--accent-deep);
}
@media (max-width: 640px) {
  .post-row {
    grid-template-columns: 1fr 22px;
    gap: 10px;
  }
  .p-date {
    grid-column: 1 / -1;
  }
}
</style>
