<template>
  <footer class="site-footer">
    <div class="footer-inner">
      <span class="copyright-line">
        © {{ year }} {{ settings.siteName || 'Steph' }} · 慢慢写，慢慢记
        <NuxtLink
          v-if="!session.user.value"
          to="/login"
          class="admin-dot-link"
          title="管理"
          aria-label="管理"
        >
          <span class="admin-dot" />
        </NuxtLink>
      </span>
      <nav class="footer-links" aria-label="页脚链接">
        <a
          v-if="settings.githubUrl"
          :href="settings.githubUrl"
          target="_blank"
          rel="noopener noreferrer"
          >GitHub ↗</a
        >
        <a v-if="settings.email && settings.email.trim()" :href="`mailto:${settings.email.trim()}`"
          >邮箱</a
        >
        <NuxtLink to="/about">关于</NuxtLink>
        <a href="/rss.xml" target="_blank" rel="noopener">RSS</a>
      </nav>
    </div>
  </footer>
</template>

<script setup lang="ts">
const { settings } = useSiteSettings();
const session = useSession();
const year = new Date().getFullYear();
</script>

<style scoped>
.site-footer {
  max-width: 1280px;
  margin: 48px auto 0;
  padding: 28px 24px 36px;
  border-top: 1px solid var(--border);
}
.footer-inner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12.5px;
  color: var(--soft);
}
.admin-dot-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  margin-left: 4px;
  vertical-align: middle;
}
.admin-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--soft);
  opacity: 0.65;
  transition:
    transform 0.5s var(--ease-overshoot),
    opacity 0.2s var(--ease-out),
    background-color 0.2s var(--ease-out);
}
.admin-dot-link:hover .admin-dot {
  opacity: 1;
  transform: scale(1.55);
  background: var(--accent);
}
.footer-links {
  display: flex;
  gap: 20px;
}
.footer-links a {
  color: var(--muted);
  display: inline-block;
  transition:
    transform 0.5s var(--ease-overshoot),
    color 0.2s var(--ease-out);
}
.footer-links a:hover {
  color: var(--accent-deep);
  transform: translateY(-2px) scale(1.05);
}
.footer-links a:active {
  transform: scale(0.94);
  transition-duration: 0.1s;
}
</style>
