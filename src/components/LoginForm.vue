<script setup lang="ts">
import { onScopeDispose, ref, useId } from 'vue'
import { ArrowRight, Eye, EyeOff } from '@lucide/vue'
import { errorMessage } from '../api/http'
import { useFeedback } from '../stores/feedback'
import { useSession } from '../stores/session'
import { Input } from 'ant-design-vue'
import UiButton from './UiButton.vue'

const emit = defineEmits<{ authenticated: [] }>()
const session = useSession()
const feedback = useFeedback()
const passwordId = useId()
const form = ref<HTMLFormElement>()
const username = ref('')
const password = ref('')
const visible = ref(false)
const busy = ref(false)
let errorNotice: number | undefined

function clearLoginError() {
  if (errorNotice !== undefined) feedback.dismiss(errorNotice)
  errorNotice = undefined
}
onScopeDispose(clearLoginError)

async function submit() {
  if (busy.value) return
  clearLoginError()
  busy.value = true
  try {
    await session.signIn({ username: username.value.trim(), password: password.value })
    password.value = ''
    feedback.success('登录成功')
    emit('authenticated')
  } catch (cause) {
    if (form.value?.isConnected) {
      const dialog = form.value.closest<HTMLElement>('dialog[open]')
      errorNotice = feedback.error(errorMessage(cause, '登录失败，请重试。'), dialog ?? undefined)
    }
  } finally { busy.value = false }
}
</script>

<template>
  <form ref="form" class="stack" @submit.prevent="submit">
    <slot />
    <label class="field">账号<Input v-model:value="username" data-autofocus autocomplete="username" required placeholder="输入账号" @input="clearLoginError" /></label>
    <div class="field"><label :for="passwordId">密码</label><span class="password-field"><Input :id="passwordId" v-model:value="password" :type="visible ? 'text' : 'password'" autocomplete="current-password" required placeholder="输入密码" @input="clearLoginError" /><UiButton type="button" class="icon-button" :aria-label="visible ? '隐藏密码' : '显示密码'" @click="visible = !visible"><EyeOff v-if="visible" :size="17" /><Eye v-else :size="17" /></UiButton></span></div>
    <UiButton class="button primary login-submit" type="submit" :disabled="busy">{{ busy ? '正在登录…' : '登录' }} <ArrowRight :size="17" /></UiButton>
  </form>
</template>
