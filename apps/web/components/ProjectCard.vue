<template>
  <article class="project-card">
    <NuxtLink
      :to="`/projects/${encodeURIComponent(project.slug)}`"
      class="cover-link"
      :aria-label="project.title"
    >
      <div class="cover">
        <div class="cover-media">
          <video
            v-if="isVideoCover"
            :src="project.coverUrl || ''"
            class="cover-img"
            autoplay
            loop
            muted
            playsinline
          />
          <img
            v-else-if="project.coverUrl"
            :src="project.coverUrl"
            :alt="project.title"
            loading="lazy"
            class="cover-img"
          />
          <ProjectPreviewArt v-else class="cover-fallback" :project="project" />
        </div>

        <div class="cover-overlay" aria-hidden="true">
          <span class="cover-cta">查看详情 ↗</span>
        </div>
      </div>
    </NuxtLink>

    <div class="p-meta-row">
      <div class="p-meta-left">
        <span class="p-badge" :class="badgeClass" aria-hidden="true">
          <svg
            v-if="badgeIcon === 'vision'"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <svg
            v-else-if="badgeIcon === 'rag'"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            <path d="M8 9h8M8 12h5" />
          </svg>
          <svg
            v-else-if="badgeIcon === 'drive'"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M12 2v20M4 5l3-2 3 2M14 19l3 2 3-2" opacity=".55" />
            <rect x="8" y="6" width="8" height="12" rx="2.5" />
          </svg>
          <svg
            v-else
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="m8 7-5 5 5 5M16 7l5 5-5 5M13 4l-2 16" />
          </svg>
        </span>

        <div class="p-headings">
          <h3 class="p-title">
            <NuxtLink :to="`/projects/${encodeURIComponent(project.slug)}`">{{
              project.title
            }}</NuxtLink>
          </h3>
          <p class="p-sub">{{ subLine }}</p>
        </div>
      </div>

      <div class="p-side-links">
        <NuxtLink v-if="session.user.value" :to="`/admin?entry=${project.id}`" class="edit-link"
          >编辑</NuxtLink
        >
        <a
          v-if="project.repoUrl"
          :href="project.repoUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="repo-btn"
          aria-label="查看源码"
          title="查看源码"
          >↗</a
        >
        <NuxtLink
          :to="`/projects/${encodeURIComponent(project.slug)}`"
          class="detail-link"
          aria-label="查看项目详情"
          >→</NuxtLink
        >
      </div>
    </div>
  </article>
</template>

<script setup lang="ts">
import type { EntrySummary } from '~/composables/useSiteData';

const props = defineProps<{ project: EntrySummary }>();
const session = useSession();

const isVideoCover = computed(() => /\.(mp4|webm|mov)(\?.*)?$/i.test(props.project.coverUrl || ''));

const badgeIcon = computed<'vision' | 'rag' | 'drive' | 'code'>(() => {
  const hay =
    `${props.project.title} ${props.project.summary || ''} ${(props.project.tags || []).map((t) => t.name).join(' ')}`.toLowerCase();
  if (/钢|缺陷|视觉|检测|yolo|opencv|defect/.test(hay)) return 'vision';
  if (/rag|向量|知识库|检索|问答|agent|chroma|llm/.test(hay)) return 'rag';
  if (/carla|自动驾驶|驾驶|仿真|webots/.test(hay)) return 'drive';
  return 'code';
});

const badgeClass = computed(() => `badge-${badgeIcon.value}`);

const subLine = computed(() => {
  const tag = props.project.tags.find((t) => t.primary) || props.project.tags[0];
  if (tag) return tag.name;
  return '项目作品';
});
</script>

<style scoped>
.project-card {
  position: relative;
  background: var(--jitter-card-bg, #f2f1f3);
  border: 0;
  border-radius: 32px;
  padding: 26px 26px 24px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transition:
    transform 0.65s var(--ease-overshoot),
    background-color 0.35s var(--ease-out);
}
@media (min-width: 1441px) {
  .project-card {
    border-radius: 38px;
    padding: 32px 32px 28px;
  }
}
@media (hover: hover) {
  .project-card:hover {
    transform: translateY(-6px);
    background: var(--jitter-card-bg-hover, #eeedf1);
  }
}

.cover-link {
  display: block;
}
.cover {
  position: relative;
  aspect-ratio: 16 / 10.2;
  border-radius: 22px;
  background: #eceaf2;
  overflow: hidden;
  margin-bottom: 22px;
  isolation: isolate;
}
.cover-media {
  width: 100%;
  height: 100%;
  border-radius: inherit;
  overflow: hidden;
}
.cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.65s cubic-bezier(0.25, 0.46, 0.45, 0.94);
}
.cover-fallback {
  transition: transform 0.65s cubic-bezier(0.25, 0.46, 0.45, 0.94);
}
.project-card:hover .cover-img,
.project-card:focus-within .cover-img {
  transform: scale(1.08);
}
.project-card:hover .cover-fallback,
.project-card:focus-within .cover-fallback {
  transform: scale(1.02);
}

.cover-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(22, 16, 38, 0.28);
  backdrop-filter: blur(2px);
  -webkit-backdrop-filter: blur(2px);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.3s var(--ease-out);
  z-index: 3;
}
.cover-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 52px;
  padding: 8px 32px;
  border-radius: 999px;
  background: #b593ff;
  color: #19171c;
  font-family: 'Inter Tight Variable', Inter, 'PingFang SC', sans-serif;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.02em;
  box-shadow: 0 18px 34px rgba(15, 10, 28, 0.22);
  opacity: 0;
  transform: scale(0.65) translateY(12px);
  transition:
    transform 0.55s var(--ease-overshoot),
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
  transition-delay: 0.04s, 0.04s;
}

.p-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.p-meta-left {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}
.p-badge {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  box-shadow: 0 8px 16px -6px rgba(25, 23, 28, 0.22);
  transition: transform 0.55s var(--ease-overshoot);
}
.badge-vision {
  background: #19171c;
  color: #50b8ff;
}
.badge-rag {
  background: #19171c;
  color: #b593ff;
}
.badge-drive {
  background: #19171c;
  color: #5ff2b3;
}
.badge-code {
  background: #19171c;
  color: #ffd166;
}
.project-card:hover .p-badge {
  transform: scale(1.1) rotate(-6deg);
}

.p-headings {
  min-width: 0;
}
.p-title {
  font-family: 'Inter Tight Variable', Inter, 'PingFang SC', sans-serif;
  font-size: 20px;
  font-weight: 750;
  margin: 0 0 5px;
  letter-spacing: -0.022em;
  line-height: 1.28;
  text-wrap: pretty;
  color: var(--ink);
}
.p-title a {
  transition: color 0.25s var(--ease-out);
}
.p-title a:hover {
  color: var(--accent-deep);
}
.p-sub {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
  color: var(--muted);
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.p-side-links {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.edit-link {
  font-size: 12px;
  font-weight: 600;
  color: var(--muted);
  padding: 4px 8px;
  border-radius: 8px;
}
.edit-link:hover {
  background: var(--accent-soft);
  color: var(--accent-deep);
}
.detail-link,
.repo-btn {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 17px;
  background: var(--card-bg);
  color: var(--ink);
  border: 1px solid var(--border);
  transition:
    transform 0.55s var(--ease-overshoot),
    background-color 0.25s ease,
    border-color 0.25s ease,
    color 0.25s ease;
}
.detail-link:hover,
.repo-btn:hover {
  background: #b593ff;
  border-color: #b593ff;
  color: #19171c;
  transform: scale(1.1);
}
.project-card:hover .detail-link {
  transform: translateX(3px) scale(1.08);
}

@media (max-width: 640px) {
  .project-card {
    border-radius: 26px;
    padding: 18px 18px 18px;
  }
  .cover {
    border-radius: 16px;
    margin-bottom: 16px;
    aspect-ratio: 16 / 11;
  }
  .p-badge {
    width: 40px;
    height: 40px;
  }
  .p-title {
    font-size: 17px;
  }
  .p-sub {
    font-size: 12.5px;
  }
  .repo-btn {
    display: none;
  }
}
</style>
