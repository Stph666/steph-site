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
        <div class="cover-overlay" aria-hidden="true">
          <span class="cover-cta">查看详情 ↗</span>
        </div>
      </div>
    </NuxtLink>

    <div class="p-meta">{{ metaLine }}</div>
    <h3 class="p-title">
      <NuxtLink :to="`/projects/${encodeURIComponent(project.slug)}`">{{ project.title }}</NuxtLink>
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
    border-color 0.3s var(--ease-out),
    box-shadow 0.45s var(--ease-out),
    transform 0.6s var(--ease-spring);
}
@media (hover: hover) {
  .project-card:hover {
    border-color: rgba(181, 147, 255, 0.6);
    box-shadow: var(--shadow-card-hover);
    transform: translateY(-6px);
  }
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
  transition: transform 0.65s var(--ease-out);
}
.cover-fallback {
  height: 100%;
  width: 100%;
  background: linear-gradient(135deg, var(--accent-soft), var(--surface-strong));
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 16px 18px;
  transition: transform 0.65s var(--ease-out);
}
.project-card:hover .cover-img,
.project-card:focus-within .cover-img,
.project-card:hover .cover-fallback,
.project-card:focus-within .cover-fallback {
  transform: scale(1.08);
}
.cover-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(22, 15, 38, 0.38);
  backdrop-filter: blur(2px);
  -webkit-backdrop-filter: blur(2px);
  opacity: 0;
  pointer-events: none;
  transition:
    opacity 0.3s var(--ease-out),
    backdrop-filter 0.3s var(--ease-out);
}
.cover-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 10px 20px;
  border-radius: 999px;
  background: var(--accent);
  color: #19171c;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: -0.01em;
  box-shadow: 0 12px 28px rgba(15, 10, 28, 0.28);
  opacity: 0;
  transform: scale(0.65) translateY(12px);
  transition:
    transform 0.55s var(--ease-spring),
    opacity 0.22s var(--ease-out);
}
.project-card:hover .cover-overlay,
.project-card:focus-within .cover-overlay {
  opacity: 1;
}
.project-card:hover .cover-cta,
.project-card:focus-within .cover-cta {
  opacity: 1;
  transform: scale(1) translateY(0);
  transition-delay: 0.05s, 0.05s;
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
.p-title a {
  transition: color 0.25s var(--ease-out);
}
.p-title a:hover {
  color: var(--accent-deep);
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
  transition:
    transform 0.45s var(--ease-overshoot),
    background-color 0.2s var(--ease-out),
    color 0.2s var(--ease-out),
    border-color 0.2s var(--ease-out);
}
.tag:hover {
  transform: scale(1.08);
  background: var(--accent-soft);
  color: var(--accent-deep);
  border-color: rgba(181, 147, 255, 0.5);
}
.tag:active {
  transform: scale(0.94);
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
  display: inline-flex;
  align-items: center;
  background-image: linear-gradient(currentColor, currentColor);
  background-repeat: no-repeat;
  background-position: left bottom;
  background-size: 0% 1.5px;
  transition:
    transform 0.4s var(--ease-spring),
    background-size 0.3s var(--ease-out);
}
.detail-link:hover,
.repo-link:hover {
  transform: translateX(2px);
  background-size: 100% 1.5px;
}
</style>
