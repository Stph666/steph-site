<template>
  <div>
    <HeroJitter :lead="settings.heroLead" :sub="settings.heroSub" />

    <section id="home-featured" class="section page-shell" aria-labelledby="featured-heading">
      <div class="sec-head">
        <h2 id="featured-heading"><small>SELECTED WORK</small>精选项目</h2>
        <NuxtLink to="/projects" class="more">查看全部项目 <span class="more-arrow">→</span></NuxtLink>
      </div>
      <div v-if="projects.length" class="proj-grid">
        <ProjectCard v-for="p in projects" :key="p.id" :project="p" />
      </div>
      <div v-else class="empty-state">项目还在整理中，稍后再来看看。</div>
    </section>

    <section id="home-latest" class="section posts page-shell" aria-labelledby="latest-heading">
      <div class="sec-head">
        <h2 id="latest-heading"><small>LATEST WRITING</small>最新文章</h2>
        <NuxtLink to="/blog" class="more">进入技术博客 <span class="more-arrow">→</span></NuxtLink>
      </div>
      <div v-if="posts.length" class="posts-list">
        <PostRow v-for="post in posts" :key="post.id" :post="post" />
      </div>
      <div v-else class="empty-state">第一篇文章正在酝酿中。</div>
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

const projects = computed(() => (home.value?.featuredProjects || []).slice(0, 2));
const posts = computed(() => (home.value?.latestPosts || []).slice(0, 6));

useSiteSeo({
  title: 'Steph',
  path: '/',
  description: settings.value.siteDescription || '做代码，也记录具体的生活。',
});
</script>

<style scoped>
.section {
  padding-top: 22px;
  padding-bottom: 16px;
}
.sec-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 20px;
  gap: 12px;
}
.sec-head h2 {
  margin: 0;
  font-family: 'Inter Tight Variable', 'Inter Variable', 'PingFang SC', sans-serif;
  font-size: 23px;
  font-weight: 760;
  letter-spacing: -0.025em;
}
.sec-head h2 small {
  display: block;
  font-size: 11px;
  color: var(--soft);
  letter-spacing: 0.12em;
  margin-bottom: 6px;
  font-weight: 700;
}
.more {
  font-size: 13px;
  color: var(--accent-deep);
  font-weight: 650;
  padding-bottom: 2px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  transition: transform 0.45s var(--ease-spring), color 0.2s var(--ease-out);
}
.more:hover {
  transform: translateX(2px);
}
.more-arrow {
  display: inline-block;
  transition: transform 0.45s var(--ease-spring);
}
.more:hover .more-arrow {
  transform: translateX(5px);
}
.proj-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 22px;
}
.posts {
  margin-top: 12px;
}
.posts-list {
  border-top: 1px solid var(--border);
}
@media (max-width: 760px) {
  .proj-grid {
    grid-template-columns: 1fr;
  }
}
</style>
