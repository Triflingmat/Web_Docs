<script setup lang="ts">
import { ref } from 'vue'
import { Button } from 'ant-design-vue'

withDefaults(defineProps<{ type?: 'button' | 'submit' | 'reset' }>(), { type: 'button' })

const button = ref<{ focus: () => void }>()
defineExpose({ focus: () => button.value?.focus() })
</script>

<template>
  <Button ref="button" type="text" :html-type="type"><slot /></Button>
</template>
