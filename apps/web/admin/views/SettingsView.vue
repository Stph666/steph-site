<template>
  <div class="h-full overflow-y-auto p-5 sm:p-8 max-w-[820px]">
    <header class="mb-6">
      <h1 class="m-0 text-[22px] font-extrabold tracking-tight">站点设置</h1>
      <p class="mt-1.5 mb-0 text-[13px] text-[#8a8498]">
        修改保存后立即写入数据库，同时自动清理公开内容缓存。
      </p>
    </header>

    <div v-if="loading" class="p-10 text-center text-[13px] text-[#a19bb0]">加载中…</div>
    <form v-else class="space-y-6" @submit.prevent="save">
      <section class="bg-white border border-[#eceaf2] rounded-2xl p-6 space-y-4">
        <h2 class="m-0 text-[15px] font-bold">基础信息</h2>
        <div class="grid md:grid-cols-2 gap-4">
          <div>
            <label class="label" for="s-name">站点名称</label>
            <input id="s-name" v-model="form.siteName" class="input" maxlength="200" />
          </div>
          <div>
            <label class="label" for="s-gh">GitHub 主页 URL</label>
            <input
              id="s-gh"
              v-model="form.githubUrl"
              class="input font-mono text-[12.5px]"
              placeholder="https://github.com/..."
            />
          </div>
        </div>
        <div>
          <label class="label" for="s-desc">站点描述（用于 SEO 与页脚说明）</label>
          <input id="s-desc" v-model="form.siteDescription" class="input" maxlength="500" />
        </div>
        <div>
          <label class="label" for="s-email">公开邮箱（可选）</label>
          <input
            id="s-email"
            v-model="form.email"
            class="input"
            type="email"
            placeholder="留空则不在前台显示邮箱入口"
          />
          <p class="text-[11.5px] text-[#9a95a6] mt-1.5 mb-0">
            隐私默认：留空时前台页脚与「关于」页完全不渲染
            <code class="font-mono">mailto:</code> 链接。
          </p>
        </div>
        <div>
          <label class="label" for="s-lead">首页主标题下方第一行文案</label>
          <input id="s-lead" v-model="form.heroLead" class="input" maxlength="500" />
        </div>
        <div>
          <label class="label" for="s-sub">首页自我介绍文案</label>
          <textarea id="s-sub" v-model="form.heroSub" class="input" rows="3" maxlength="800" />
        </div>
      </section>

      <section class="bg-white border border-[#eceaf2] rounded-2xl p-6 space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h2 class="m-0 text-[15px] font-bold">giscus 评论（可选）</h2>
            <p class="m-0 mt-1 text-[12px] text-[#8a8498]">
              默认关闭；未开启时前台不会发起任何 giscus.app 第三方请求。
            </p>
          </div>
          <button
            type="button"
            role="switch"
            :aria-checked="form.giscusEnabled === 'true'"
            class="w-11 h-6 rounded-full relative transition-colors cursor-pointer border-0 shrink-0"
            :class="form.giscusEnabled === 'true' ? 'bg-brand' : 'bg-[#d9d5e3]'"
            @click="form.giscusEnabled = form.giscusEnabled === 'true' ? 'false' : 'true'"
          >
            <span
              class="toggle-knob absolute top-[3px] w-[18px] h-[18px] rounded-full bg-white shadow transition-all"
              :class="form.giscusEnabled === 'true' ? 'left-[23px]' : 'left-[3px]'"
            />
          </button>
        </div>

        <div v-if="form.giscusEnabled === 'true'" class="grid md:grid-cols-2 gap-4 pt-2">
          <div>
            <label class="label" for="g-repo">仓库（owner/repo）</label>
            <input
              id="g-repo"
              v-model="form.giscusRepo"
              class="input font-mono text-[12.5px]"
              placeholder="owner/repo"
            />
          </div>
          <div>
            <label class="label" for="g-repoid">Repo ID</label>
            <input
              id="g-repoid"
              v-model="form.giscusRepoId"
              class="input font-mono text-[12.5px]"
            />
          </div>
          <div>
            <label class="label" for="g-cat">讨论分类名</label>
            <input
              id="g-cat"
              v-model="form.giscusCategory"
              class="input"
              placeholder="Announcements"
            />
          </div>
          <div>
            <label class="label" for="g-catid">Category ID</label>
            <input
              id="g-catid"
              v-model="form.giscusCategoryId"
              class="input font-mono text-[12.5px]"
            />
          </div>
        </div>
      </section>

      <div class="flex justify-end">
        <button type="submit" class="btn-primary px-6 py-2.5" :disabled="saving">
          {{ saving ? '保存中…' : '保存设置' }}
        </button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { apiGet, apiPut } from '~/admin/api/client';
import { useToast } from '~/admin/stores/toast';

const { show } = useToast();
const { refreshSettings } = useSiteSettings();
const loading = ref(true);
const saving = ref(false);

const form = reactive<Record<string, string>>({
  siteName: 'Steph',
  siteDescription: '',
  githubUrl: '',
  email: '',
  heroLead: '',
  heroSub: '',
  giscusEnabled: 'false',
  giscusRepo: '',
  giscusRepoId: '',
  giscusCategory: '',
  giscusCategoryId: '',
});

onMounted(async () => {
  try {
    const data = await apiGet<Record<string, string>>('/admin/settings');
    Object.keys(form).forEach((k) => {
      if (data[k] !== undefined) form[k] = data[k];
    });
  } catch (e) {
    show((e as Error).message, 'error');
  } finally {
    loading.value = false;
  }
});

async function save() {
  saving.value = true;
  try {
    const updated = await apiPut<Record<string, string>>('/admin/settings', {
      settings: { ...form },
    });
    Object.keys(form).forEach((k) => {
      if (updated[k] !== undefined) form[k] = updated[k];
    });
    await refreshSettings();
    show('站点设置已保存并刷新缓存');
  } catch (e) {
    show((e as Error).message, 'error');
  } finally {
    saving.value = false;
  }
}
</script>
