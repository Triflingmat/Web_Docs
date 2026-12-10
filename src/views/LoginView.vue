<script setup lang="ts">
import { Layers3 } from '@lucide/vue'
import { useRoute, useRouter } from 'vue-router'
import LoginForm from '../components/LoginForm.vue'
import { loginDestination } from '../router'

const route = useRoute()
const router = useRouter()
function authenticated() {
  void router.replace(loginDestination(route.query.redirect))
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
      <LoginForm class="login-form" @authenticated="authenticated">
        <div class="login-heading"><h1>登录知识库</h1><p>登录后即可阅读和管理文档。</p></div>
      </LoginForm>
    </div>
  </main>
</template>
