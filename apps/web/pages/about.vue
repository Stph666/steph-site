<template>
  <div>
    <div v-if="customPage && customPage.slug" class="custom-about">
      <ArticleView type-segment="page" />
    </div>

    <section v-else class="about-shell">
      <header class="about-head">
        <span class="eyebrow">ABOUT</span>
        <h1>关于我</h1>
        <p class="lead">{{ settings.heroLead }}</p>
      </header>

      <div class="prose about-body">
        <p>
          我是
          Steph，一名计算机科学与技术专业的在读学生，目前在长沙。平时主要做后端与全栈开发，也折腾 AI
          视觉、RAG 知识库和自动驾驶仿真相关的小项目。
        </p>
        <p>
          这个站点是我的自留地：把做过的东西背后的技术细节讲清楚，把踩过的坑写下来，也给技术之外的阅读和日常留一点位置。博客追求写真实做过、验证过的事，不堆概念。
        </p>
        <h2>关注与折腾的方向</h2>
        <ul>
          <li>全栈开发：Java / Spring Boot、Vue / Nuxt、数据库与缓存</li>
          <li>AI 工程化：目标检测、RAG 检索增强、本地知识库应用</li>
          <li>设计与动效：界面排版、Web 交互动效与创意工具</li>
        </ul>
      </div>

      <div class="about-links">
        <a
          v-if="settings.githubUrl"
          :href="settings.githubUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="btn-primary"
          ><span class="btn-inner">GitHub ↗</span></a
        >
        <a
          v-if="settings.email && settings.email.trim()"
          :href="`mailto:${settings.email.trim()}`"
          class="btn-secondary"
          ><span class="btn-inner">发邮件联系我</span></a
        >
        <NuxtLink to="/projects" class="btn-secondary"
          ><span class="btn-inner">看看项目</span></NuxtLink
        >
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
const { settings } = useSiteSettings();

const { data: customPage } = await useAsyncData<EntryDetail | null>('about-page', async () => {
  try {
    const page = await fetchPublic<EntryDetail>('/entries/page/about');
    return page && page.slug ? page : null;
  } catch {
    return null;
  }
});

useSiteSeo({
  title: customPage.value?.title || '关于',
  path: '/about',
  description: customPage.value?.summary || settings.value.siteDescription,
});
</script>

<style scoped>
.about-shell {
  max-width: 860px;
  margin: 0 auto;
  padding: 152px 24px 40px;
}
.about-head h1 {
  font-family: 'Inter Tight Variable', 'Inter Variable', 'PingFang SC', sans-serif;
  font-size: clamp(36px, 5vw, 52px);
  font-weight: 800;
  letter-spacing: -0.04em;
  margin: 0 0 14px;
}
.about-head .lead {
  font-size: 19px;
  font-weight: 700;
  color: var(--ink);
  margin: 0 0 8px;
}
.about-body {
  margin-top: 20px;
}
.about-links {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 34px;
}
.custom-about :deep(.back-link) {
  display: none;
}
</style>
