<template>
  <div>
    <HeroJitter />

    <section id="home-featured" class="section featured-section" aria-labelledby="featured-heading">
      <div class="page-shell section-head">
        <span class="sec-tag tag-pill" data-rv-skip-tag>Selected work</span>
        <h2 id="featured-heading" class="sec-main-title">精选项目</h2>
        <p class="sec-subtitle">
          从视觉检测、知识库智能体到自动驾驶仿真，把做过的系统完整拆开讲清楚。
        </p>
      </div>

      <div class="page-shell showcase-wrap">
        <div v-if="projects.length" class="proj-grid" :class="'count-' + projects.length">
          <ProjectCard v-for="p in projects" :key="p.id" :project="p" />
        </div>
        <div v-else class="empty-state">项目还在整理中，稍后再来看看。</div>
        <div v-if="projects.length" class="section-more-row">
          <NuxtLink to="/projects" class="sec-more-pill">
            <span class="sublink">查看全部项目</span>
          </NuxtLink>
        </div>
      </div>
    </section>

    <section id="home-latest" class="section latest-section" aria-labelledby="latest-heading">
      <div class="page-shell section-head">
        <span class="sec-tag tag-pill">Latest writing</span>
        <h2 id="latest-heading" class="sec-main-title">最新文章</h2>
        <p class="sec-subtitle">工程实践里的具体问题、设计取舍与踩坑记录。</p>
      </div>

      <div class="posts-container">
        <div v-if="posts.length" class="posts-list">
          <PostRow v-for="post in posts" :key="post.id" :post="post" />
        </div>
        <div v-else class="empty-state">第一篇文章正在酝酿中。</div>
        <div v-if="posts.length" class="section-more-row">
          <NuxtLink to="/blog" class="sec-more-pill">
            <span class="sublink">进入技术博客</span>
          </NuxtLink>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
const { settings } = useSiteSettings();
const { data: home } = await useAsyncData('home-payload', async () => {
  try {
    return await fetchPublic<HomePayload>('/home');
  } catch {
    return { featuredProjects: [], latestPosts: [] } satisfies HomePayload;
  }
});

const projects = computed(() => (home.value?.featuredProjects || []).slice(0, 4));
const posts = computed(() => (home.value?.latestPosts || []).slice(0, 6));

useSiteSeo({
  title: 'Steph',
  path: '/',
  description: settings.value.siteDescription || '做代码，也记录具体的生活。',
});
</script>

<style scoped>
.section {
  position: relative;
}
.featured-section {
  padding: 96px 0 56px;
}
.latest-section {
  padding: 96px 0 80px;
}
@media (min-width: 1025px) {
  .featured-section {
    padding: 128px 0 72px;
  }
  .latest-section {
    padding: 128px 0 96px;
  }
}

/* Jitter section-centered-header rhythm: grey pill + big display heading + calm subtitle */
.section-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  margin-bottom: 52px;
  gap: 0;
}
@media (min-width: 1025px) {
  .section-head {
    margin-bottom: 68px;
  }
}
.sec-tag {
  background: var(--surface-strong);
  color: var(--ink);
  font-size: 14px;
  font-weight: 600;
  padding: 7px 18px;
  border-radius: 40px;
  letter-spacing: -0.01em;
  margin-bottom: 24px;
}
.sec-main-title {
  margin: 0 0 18px;
  font-family: 'Inter Tight Variable', 'Inter Variable', 'PingFang SC', sans-serif;
  font-size: clamp(36px, 5vw, 48px);
  font-weight: 800;
  line-height: 0.98;
  letter-spacing: -0.035em;
  color: var(--ink);
}
@media (min-width: 1025px) {
  .sec-main-title {
    font-size: 60px;
  }
}
@media (min-width: 1441px) {
  .sec-main-title {
    font-size: 72px;
  }
}
.sec-subtitle {
  margin: 0 0 26px;
  font-size: 16px;
  line-height: 1.6;
  color: var(--muted);
  max-width: 560px;
}
.sec-more-pill {
  display: inline-flex;
  align-items: center;
  padding: 9px 20px;
  border-radius: 999px;
  background: var(--surface-strong);
  color: var(--ink);
  font-size: 14px;
  font-weight: 600;
  transition:
    transform 0.6s var(--ease-overshoot),
    background-color 0.25s ease;
}
.sec-more-pill:hover {
  transform: scale(1.05);
  background: var(--accent-soft);
}
.sublink {
  display: inline-flex;
  align-items: center;
  font-size: 14px;
  font-weight: 600;
}
.sublink::after {
  content: '→';
  margin-left: 6px;
  transition: transform 0.3s cubic-bezier(0.25, 0.46, 0.45, 0.94);
}
.sec-more-pill:hover .sublink::after {
  transform: translateX(4px);
}

.section-more-row {
  display: flex;
  justify-content: center;
  margin-top: 40px;
}
@media (min-width: 1025px) {
  .section-more-row {
    margin-top: 52px;
  }
}
.proj-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 28px;
}
@media (min-width: 1025px) {
  .proj-grid.count-3 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (min-width: 1441px) {
  .proj-grid {
    gap: 36px;
  }
}
.posts-container {
  width: calc(100% - 40px);
  max-width: 960px;
  margin: 0 auto;
}
.posts-list {
  border-top: 1px solid var(--border);
}
@media (max-width: 860px) {
  .proj-grid,
  .proj-grid.count-3 {
    grid-template-columns: 1fr;
    gap: 22px;
  }
  .posts-container {
    width: calc(100% - 32px);
  }
}
</style>
