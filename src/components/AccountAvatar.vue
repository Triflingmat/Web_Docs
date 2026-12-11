<script setup lang="ts">
import { UserRound } from '@lucide/vue'
import { computed, ref } from 'vue'

const props = defineProps<{ src?: string; name?: string }>()
const failed = ref('')
const initial = computed(() => Array.from(props.name?.trim() ?? '')[0]?.toUpperCase())
</script>

<template>
  <span class="account-avatar" aria-hidden="true">
    <img v-if="src && src !== failed" :key="src" :src="src" alt="" @error="failed = src" />
    <span v-else-if="initial">{{ initial }}</span>
    <UserRound v-else :size="17" />
  </span>
</template>
