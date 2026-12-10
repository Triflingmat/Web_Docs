<script setup lang="ts">
function leave(dialog: Element, done: () => void) {
  // The dialog has already closed and released focus. Keep it painted until the exit finishes.
  void Promise.allSettled(dialog.getAnimations().map(animation => animation.finished)).then(done)
}
</script>

<template>
  <Transition :css="false" @leave="leave"><slot /></Transition>
</template>
