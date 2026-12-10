<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{ open: boolean }>()
const visited = ref(props.open)

watch(() => props.open, open => {
  if (open) visited.value = true
}, { flush: 'sync' })
</script>

<template>
  <Transition name="disclosure" appear>
    <div v-if="visited" v-show="open" class="disclosure" :inert="!open">
      <div class="disclosure-content"><slot /></div>
    </div>
  </Transition>
</template>
