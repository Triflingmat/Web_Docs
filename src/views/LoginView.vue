<script setup lang="ts">
import { ref } from 'vue'
import { ArrowRight, Eye, EyeOff, Layers3 } from '@lucide/vue'
import { useRoute, useRouter } from 'vue-router'
import { demoAccount, useSession } from '../stores/preferences'
import { loginDestination } from '../router'

const username = ref('')
const password = ref('')
const visible = ref(false)
const error = ref('')
const route = useRoute()
const router = useRouter()
const session = useSession()

function submit() {
  if (!session.signIn(username.value.trim(), password.value)) {
    error.value = '账号或密码不匹配，请检查后重试。'
    return
  }
  void router.replace(loginDestination(route.query.redirect))
}
function fillDemo() {
  username.value = demoAccount.username
  password.value = demoAccount.password
  error.value = ''
}
</script>

<template>
  <main class="login-layout">
    <section class="login-art" aria-label="个人知识库">
      <div class="brand login-brand"><span class="brand-mark"><Layers3 :size="21" /></span><span>知序<span class="brand-subtitle">个人知识库</span></span></div>
      <div class="login-art-center">
        <div class="art-grid login-grid" aria-hidden="true"><i class="art-square"></i><i class="art-orbit"></i><i class="art-lines"></i><i class="art-dot"></i></div>
        <strong class="login-art-title">知序<span>.</span></strong>
        <p>用目录整理笔记，用搜索找到答案。</p>
      </div>
      <div class="login-art-foot"><span>Z H I X U</span><span>个人知识库</span></div>
    </section>
    <div class="login-form-area">
      <form class="login-form stack" @submit.prevent="submit">
        <div class="login-heading"><h1>登录知识库</h1><p>登录后即可阅读和管理文档。</p></div>
        <label class="field">账号<input v-model="username" autocomplete="username" required placeholder="输入账号" @input="error = ''"></label>
        <label class="field">密码<span class="password-field"><input v-model="password" :type="visible ? 'text' : 'password'" autocomplete="current-password" required placeholder="输入密码" @input="error = ''"><button type="button" class="icon-button" :aria-label="visible ? '隐藏密码' : '显示密码'" @click="visible = !visible"><EyeOff v-if="visible" :size="17" /><Eye v-else :size="17" /></button></span></label>
        <p v-if="error" role="alert" class="error">{{ error }}</p>
        <button class="button primary login-submit" type="submit">登录 <ArrowRight :size="17" /></button>
        <div class="demo-panel">
          <div><strong>本地演示</strong><p>使用演示账号体验阅读、写作和发布。</p></div>
          <button type="button" class="text-button" @click="fillDemo">填入演示账号 <ArrowRight :size="14" /></button>
        </div>
      </form>
    </div>
  </main>
</template>
