<script setup lang="ts">
import { ref, useId } from 'vue'
import { ArrowRight, Eye, EyeOff } from '@lucide/vue'
import { errorMessage } from '../api/http'
import { useFeedback } from '../stores/feedback'
import { useSession } from '../stores/session'

const emit = defineEmits<{ authenticated: [] }>()
const session = useSession()
const feedback = useFeedback()
const passwordId = useId()
const username = ref('')
const password = ref('')
const visible = ref(false)
const busy = ref(false)
const error = ref('')

async function submit() {
  if (busy.value) return
  error.value = ''
  busy.value = true
  try {
    await session.signIn({ username: username.value.trim(), password: password.value })
    password.value = ''
    feedback.success('登录成功')
    emit('authenticated')
  } catch (cause) {
    error.value = errorMessage(cause, '登录失败，请重试。')
  } finally { busy.value = false }
}
</script>

<template>
  <form class="stack" @submit.prevent="submit">
    <slot />
    <label class="field">账号<input v-model="username" data-autofocus autocomplete="username" required placeholder="输入账号" @input="error = ''"></label>
    <div class="field"><label :for="passwordId">密码</label><span class="password-field"><input :id="passwordId" v-model="password" :type="visible ? 'text' : 'password'" autocomplete="current-password" required placeholder="输入密码" @input="error = ''"><button type="button" class="icon-button" :aria-label="visible ? '隐藏密码' : '显示密码'" @click="visible = !visible"><EyeOff v-if="visible" :size="17" /><Eye v-else :size="17" /></button></span></div>
    <p v-if="error" role="alert" class="error">{{ error }}</p>
    <button class="button primary login-submit" type="submit" :disabled="busy">{{ busy ? '正在登录…' : '登录' }} <ArrowRight :size="17" /></button>
  </form>
</template>
