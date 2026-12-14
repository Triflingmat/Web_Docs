<script setup lang="ts">
import { Input } from 'ant-design-vue'
import { computed, onMounted, onScopeDispose, ref } from 'vue'
import { api } from '../api'
import { ApiError, errorMessage } from '../api/http'
import { useFeedback } from '../stores/feedback'
import { useSession } from '../stores/session'
import AccountAvatar from '../components/AccountAvatar.vue'
import UiButton from '../components/UiButton.vue'
import Heatmap from '../components/antv_g2/Heatmap.vue'
import WordCloud from '../components/antv_g2/WordCloud.vue'
import { useResource } from '../composables/useResource'
import { flattenTree } from '../lib/library'

const session = useSession()
const feedback = useFeedback()
const { value: catalog, loading: loadingCatalog, error: catalogError, load: loadCatalog } =
  useResource(signal => api.tree('manage', signal))
const { value: writingActivity, loading: loadingActivity, error: activityError, load: loadActivity } =
  useResource(api.writingActivity)
const words = computed(() => {
  const { directories, documents } = flattenTree(catalog.value?.items ?? [])
  const counts = new Map<string, number>()
  for (const text of [...directories.map(item => item.name), ...documents.map(item => item.title)]) {
    counts.set(text, (counts.get(text) ?? 0) + 1)
  }
  return Array.from(counts, ([text, value]) => ({ text, value })).sort((a, b) => b.value - a.value)
})

onMounted(() => {
  void loadCatalog()
  void loadActivity()
})

const sections = [
  { id: 'profile', label: '基本资料' },
  { id: 'avatar', label: '头像' },
  { id: 'password', label: '修改密码' },
] as const
const section = ref<typeof sections[number]['id']>('profile')
const displayName = ref(session.user?.displayName ?? '')
const username = ref(session.user?.username ?? '')
const verifyingPassword = ref('')
const currentPassword = ref('')
const newPassword = ref('')
const confirmedPassword = ref('')
const file = ref<File>()
const fileInput = ref<HTMLInputElement>()
const previewUrl = ref('')
const busy = ref(false)
const error = ref('')
const changingAccount = computed(() => username.value.trim() !== session.user?.username)

function selectSection(value: typeof section.value) {
  if (value === section.value) return
  section.value = value
  error.value = ''
  verifyingPassword.value = ''
  currentPassword.value = ''
  newPassword.value = ''
  confirmedPassword.value = ''
  clearFile()
}

function deactivatePanel(panel: Element) {
  panel.setAttribute('inert', '')
}

function clearFile() {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = ''
  file.value = undefined
}
onScopeDispose(clearFile)

function chooseAvatar(event: Event) {
  const input = event.target as HTMLInputElement
  clearFile()
  error.value = ''
  const selected = input.files?.[0]
  if (!selected) return
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type) || !selected.size || selected.size > 512 * 1024) {
    error.value = '请选择非空的 JPG、PNG 或 WebP 图片，大小不超过 512 KiB。'
    input.value = ''
    return
  }
  file.value = selected
  previewUrl.value = URL.createObjectURL(selected)
}

async function save() {
  if (busy.value) return
  error.value = ''
  const original = session.user
  const name = displayName.value.trim()
  const account = username.value.trim()
  if (section.value === 'profile' && (!name || !account || (changingAccount.value && !verifyingPassword.value))) {
    error.value = '请填写用户名和账号，修改账号时还需输入当前密码。'
    return
  }
  if (section.value === 'profile' && (Array.from(name).length > 80 || Array.from(account).length > 255 || /\p{Cc}/u.test(name + account))) {
    error.value = '用户名最多 80 个字符，账号最多 255 个字符，两者均不能包含控制字符。'
    return
  }
  if (section.value === 'password' && (!currentPassword.value || !newPassword.value.trim() || newPassword.value !== confirmedPassword.value)) {
    error.value = '请输入当前密码，并确保两次输入的新密码一致。'
    return
  }
  if (section.value === 'password' && new TextEncoder().encode(newPassword.value).length > 72) {
    error.value = '新密码不能超过 72 个 UTF-8 字节。'
    return
  }
  busy.value = true
  try {
    if (section.value === 'profile') {
      const updated = await api.updateProfile({
        displayName: name, username: account, ...(changingAccount.value ? { currentPassword: verifyingPassword.value } : {}),
      })
      if (session.user !== original) return
      session.updateUser(updated)
      displayName.value = updated.displayName ?? ''
      username.value = updated.username
      feedback.success('个人资料已更新')
    } else if (section.value === 'avatar' && file.value) {
      const updated = await api.uploadAvatar(file.value)
      if (session.user !== original) return
      session.updateUser(updated)
      if (fileInput.value) fileInput.value.value = ''
      clearFile()
      feedback.success('头像已更新')
    } else if (section.value === 'password') {
      await api.updatePassword({ currentPassword: currentPassword.value, newPassword: newPassword.value })
      if (session.user !== original) return
      newPassword.value = ''
      confirmedPassword.value = ''
      feedback.success('密码已更新')
    } else return
  } catch (cause) {
    error.value = cause instanceof ApiError && [404, 405, 501].includes(cause.status)
      ? '当前服务尚未接入此个人管理接口。'
      : errorMessage(cause, '保存失败，请重试。')
  } finally {
    busy.value = false
    verifyingPassword.value = ''
    currentPassword.value = ''
  }
}
</script>

<template>
<div style="height: 100%;display: flex;flex-direction: column;">
  <div>
    <div class="page profile-page">
    <header class="page-heading"><h1>个人管理</h1></header>
    <div class="profile-content">
      <form class="profile-form stack" @submit.prevent="save">
      <div class="section-nav profile-sections" role="group" aria-label="个人管理选项">
        <UiButton v-for="item in sections" :key="item.id" :class="{ 'section-active': section === item.id }"
          :aria-pressed="section === item.id" :disabled="busy" @click="selectSection(item.id)">{{ item.label }}</UiButton>
      </div>

      <Transition name="profile-panel" mode="out-in" @before-leave="deactivatePanel">
        <div :key="section" class="profile-panel stack">
          <template v-if="section === 'profile'">
            <label class="field">用户名<Input v-model:value="displayName" placeholder="在头像菜单中显示" required :disabled="busy" /></label>
            <label class="field">账号<Input v-model:value="username" autocomplete="username" required :disabled="busy" /></label>
            <label v-if="changingAccount" class="field">当前密码<Input v-model:value="verifyingPassword" type="password" autocomplete="current-password" required :disabled="busy" /></label>
          </template>
          <template v-else-if="section === 'avatar'">
            <div class="profile-avatar-row">
              <AccountAvatar :src="previewUrl || session.avatarUrl" :name="session.user?.displayName ?? undefined" />
              <label class="field">头像文件<input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp" required :disabled="busy"
                aria-describedby="avatar-help" @change="chooseAvatar" />
                <small id="avatar-help">支持 JPG、PNG、WebP，最大 512 KiB。</small>
              </label>
            </div>
          </template>
          <template v-else>
            <label class="field">当前密码<Input v-model:value="currentPassword" type="password" autocomplete="current-password" required :disabled="busy" /></label>
            <label class="field">新密码<Input v-model:value="newPassword" type="password" autocomplete="new-password" required :disabled="busy" /></label>
            <label class="field">确认新密码<Input v-model:value="confirmedPassword" type="password" autocomplete="new-password" required :disabled="busy" /></label>
          </template>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <div class="action-row">
            <UiButton class="button primary" type="submit" :disabled="busy || (section === 'avatar' && !file)">
              {{ busy ? '正在保存…' : section === 'avatar' ? '上传头像' : '保存修改' }}
            </UiButton>
          </div>
        </div>
      </Transition>
      </form>
      <div class="profile-word-cloud">
        <p v-if="loadingCatalog" role="status">正在加载目录和菜单…</p>
        <template v-else-if="catalogError">
          <p class="error" role="alert">{{ errorMessage(catalogError, '无法加载目录和菜单。') }}</p>
          <UiButton class="button" type="button" @click="loadCatalog">重新加载词云</UiButton>
        </template>
        <WordCloud v-else-if="words.length" class="profile-chart" :words="words" />
        <p v-else class="muted">暂无目录和菜单</p>
      </div>
    </div>
    </div>
  </div>
  <section class="profile-activity" aria-label="文档贡献活动">
    <div v-if="writingActivity" class="profile-activity-summary">
      <p>过去一年贡献了<strong>{{ writingActivity.totalDocuments }}</strong>次</p>
      <p class="profile-activity-details">
        累计贡献天数：<strong>{{ writingActivity.writingDays }}</strong>&emsp;连续贡献：<strong>{{ writingActivity.consecutiveDays }}</strong>
      </p>
    </div>
    <p v-else-if="loadingActivity" role="status">正在加载贡献统计…</p>
    <template v-else-if="activityError">
      <p class="error" role="alert">{{ errorMessage(activityError, '无法加载贡献统计。') }}</p>
      <UiButton class="button" type="button" @click="loadActivity">重新加载贡献统计</UiButton>
    </template>
    <Heatmap v-if="writingActivity" class="profile-chart" :activity="writingActivity" />
  </section>
</div>

</template>

<style scoped>
:global(html:has(.profile-content)) {
  scrollbar-gutter: stable;
}

.profile-content {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 28px clamp(24px, 16vw, 200px);
}

.profile-form {
  flex: 1 1 260px;
  min-width: 0;
  /* Reserve space for the three fields and submit button in the password form. */
  grid-template-rows: auto minmax(19.25rem, auto);
}

.profile-panel {
  min-width: 0;
  align-self: start;
}

.profile-panel-enter-active {
  transition: opacity var(--motion), transform var(--motion);
}

.profile-panel-leave-active {
  transition: opacity 120ms var(--motion-ease), transform 120ms var(--motion-ease);
}

.profile-panel-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.profile-panel-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.profile-chart[data-rendered="false"] {
  opacity: 0;
}

.profile-chart[data-rendered="true"] {
  animation: profile-chart-enter var(--enter-motion) both;
}

@keyframes profile-chart-enter {
  from { opacity: 0; }
  to { opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .profile-panel-enter-active, .profile-panel-leave-active {
    transition: none;
  }

  .profile-panel-enter-from, .profile-panel-leave-to {
    opacity: 1;
    transform: none;
  }

  .profile-chart[data-rendered="true"] {
    animation: none;
  }
}

.profile-word-cloud {
  flex: 3 1 450px;
  min-width: 0;
  max-width: 640px;
  aspect-ratio: 16 / 9;
  contain: size;
  overflow: clip;
}

.profile-activity {
  padding-inline-start: clamp(var(--gutter), calc(100% - 900px), 130px);
  padding-inline-end: var(--gutter);
}

.profile-activity-summary {
  height: 100px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 4px;
  padding-block-end: 12px;
}

.profile-activity-summary p {
  margin: 0;
}

.profile-activity-details {
  color: var(--muted);
  font-size: small;
}
</style>
