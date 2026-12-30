<template>
  <article class="project-card">
    <NuxtLink
      :to="`/projects/${encodeURIComponent(project.slug)}`"
      class="cover-link"
      :aria-label="project.title"
    >
      <div class="cover">
        <img
          v-if="project.coverUrl"
          :src="project.coverUrl"
          :alt="project.title"
          loading="lazy"
          class="cover-img"
        />
        <div v-else class="cover-fallback">
          <span class="cover-kicker">{{ primaryLabel }}</span>
          <span class="cover-monogram">{{ monogram }}</span>
        </div>
      </div>
    </NuxtLink>

    <div class="p-meta">{{ metaLine }}</div>
    <h3 class="p-title">
      <NuxtLink :to="`/projects/${encodeURIComponent(project.slug)}`" class="weight-hover">{{
        project.title
      }}</NuxtLink>
    </h3>
    <p v-if="project.summary" class="p-desc">{{ project.summary }}</p>

    <div class="p-foot">
      <div class="tags">
        <NuxtLink
          v-for="t in project.tags.slice(0, 3)"
          :key="t.id"
          :to="`/blog?tag=${encodeURIComponent(t.slug)}`"
          class="tag"
          >#{{ t.name }}</NuxtLink
        >
      </div>
      <div class="p-links">
        <NuxtLink v-if="session.user.value" :to="`/admin?entry=${project.id}`" class="edit-link"
          >编辑</NuxtLink
        >
        <NuxtLink :to="`/projects/${encodeURIComponent(project.slug)}`" class="detail-link"
          >详情</NuxtLink
        >
        <a
          v-if="project.repoUrl"
          :href="project.repoUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="repo-link"
          >源码 ↗</a
        >
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import type { EntrySummary } from '~/composables/useSiteData';

const props = defineProps<{ project: EntrySummary }>();
const session = useSession();

const primaryLabel = computed(() => {
  const primary = props.project.tags.find((t) => t.primary) || props.project.tags[0];
  return primary ? `# ${primary.name}` : 'PROJECT';
});
const monogram = computed(() => props.project.title.trim().slice(0, 1).toUpperCase());
const metaLine = computed(() => {
  const parts = [
    primaryLabel.value !== 'PROJECT' ? primaryLabel.value.replace('# ', '') : '项目作品',
    formatDate(props.project.updatedAt || props.project.publishedAt).slice(0, 4),
  ];
  return parts.filter(Boolean).join(' · ');
});
</script>

<style scoped>
.project-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  transition:
    border-color 0.22s ease,
    box-shadow 0.25s ease,
    transform 0.25s ease;
}
.project-card:hover {
  border-color: var(--border-strong);
  box-shadow: var(--shadow-soft);
  transform: translateY(-2px);
}
.cover-link {
  display: block;
}
.cover {
  height: 148px;
  border-radius: 14px;
  background: var(--accent-soft);
  overflow: hidden;
  margin-bottom: 16px;
  position: relative;
}
.cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.project-card:hover .cover-img {
  transform: scale(1.03);
}
.cover-fallback {
  height: 100%;
  width: 100%;
  background: linear-gradient(135deg, var(--accent-soft), var(--surface-strong));
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 16px 18px;
  transition: transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.project-card:hover .cover-fallback {
  transform: scale(1.03);
}
.cover-kicker {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--accent-deep);
}
.cover-monogram {
  align-self: flex-end;
  font-family: 'Inter Tight Variable', sans-serif;
  font-size: 44px;
  font-weight: 800;
  line-height: 0.9;
  letter-spacing: -0.05em;
  color: var(--accent);
}
.p-meta {
  font-size: 12px;
  color: var(--soft);
  margin-bottom: 7px;
}
.p-title {
  font-size: 17.5px;
  font-weight: 730;
  margin: 0 0 8px;
  letter-spacing: -0.015em;
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.p-desc {
  font-size: 13.5px;
  color: var(--muted);
  line-height: 1.65;
  margin: 0 0 14px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  flex: 1;
}
.p-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  border-top: 1px solid var(--border);
  padding-top: 12px;
}
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.tag {
  font-size: 11.5px;
  color: var(--muted);
  background: var(--card-bg);
  border: 1px solid var(--border);
  padding: 3px 9px;
  border-radius: 999px;
}
.p-links {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--accent-deep);
}
.detail-link,
.repo-link {
  white-space: nowrap;
}
</style>
