import { createRouter, createWebHistory } from 'vue-router';
import { useSession } from '@/stores/session';

const router = createRouter({
  history: createWebHistory('/admin/'),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { public: true, title: '登录' },
    },
    {
      path: '/',
      component: () => import('@/views/AdminShell.vue'),
      children: [
        { path: '', redirect: { name: 'entries' } },
        {
          path: 'entries',
          name: 'entries',
          component: () => import('@/views/WorkspaceView.vue'),
          meta: { title: '内容管理' },
        },
        {
          path: 'tags',
          name: 'tags',
          component: () => import('@/views/TagsView.vue'),
          meta: { title: '标签管理' },
        },
        {
          path: 'media',
          name: 'media',
          component: () => import('@/views/MediaView.vue'),
          meta: { title: '媒体库' },
        },
        {
          path: 'trash',
          name: 'trash',
          component: () => import('@/views/TrashView.vue'),
          meta: { title: '回收站' },
        },
        {
          path: 'settings',
          name: 'settings',
          component: () => import('@/views/SettingsView.vue'),
          meta: { title: '站点设置' },
        },
        {
          path: 'account',
          name: 'account',
          component: () => import('@/views/AccountView.vue'),
          meta: { title: '账号安全' },
        },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/entries' },
  ],
});

router.beforeEach(async (to) => {
  document.title = `${to.meta.title ? to.meta.title + ' · ' : ''}Steph Admin`;
  const { state, fetchMe } = useSession();
  if (!state.loaded) await fetchMe();
  if (to.meta.public) {
    if (state.user && to.name === 'login') return { name: 'entries' };
    return true;
  }
  if (!state.user) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }
  return true;
});

export default router;
