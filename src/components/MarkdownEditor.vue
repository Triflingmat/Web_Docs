<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { defaultHighlightStyle, HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { Compartment, EditorState } from '@codemirror/state'
import { EditorView, drawSelection, highlightActiveLine, keymap, lineNumbers, placeholder } from '@codemirror/view'
import { markdownKeymap, markdownLanguage } from '@codemirror/lang-markdown'

const props = defineProps<{ modelValue: string; disabled: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: string]; composing: [active: boolean] }>()
const host = ref<HTMLElement>()
const editable = new Compartment()
const monochromeHighlight = HighlightStyle.define(defaultHighlightStyle.specs.map(spec =>
  spec.color ? { ...spec, color: 'var(--accent-ink)' } : spec,
))
let view: EditorView | undefined
let syncing = false
const editingMode = (disabled: boolean) => [EditorState.readOnly.of(disabled), EditorView.editable.of(!disabled)]

onMounted(() => {
  if (!host.value) return
  view = new EditorView({
    parent: host.value,
    state: EditorState.create({
      doc: props.modelValue,
      extensions: [
        lineNumbers(), highlightActiveLine(), drawSelection(), history(),
        keymap.of([...markdownKeymap, ...defaultKeymap, ...historyKeymap]),
        syntaxHighlighting(monochromeHighlight), markdownLanguage, EditorView.lineWrapping,
        placeholder('从一个标题或一段笔记开始…'),
        EditorView.contentAttributes.of({ 'aria-label': 'Markdown 正文' }),
        editable.of(editingMode(props.disabled)),
        EditorView.domEventHandlers({
          compositionstart: () => { emit('composing', true) },
          compositionend: () => { emit('composing', false) },
        }),
        EditorView.updateListener.of(update => {
          if (update.docChanged && !syncing) emit('update:modelValue', update.state.doc.toString())
        }),
      ],
    }),
  })
})
watch(() => props.modelValue, value => {
  if (view && value !== view.state.doc.toString()) {
    syncing = true
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } })
    syncing = false
  }
})
watch(() => props.disabled, value => view?.dispatch({ effects: editable.reconfigure(editingMode(value)) }))
onBeforeUnmount(() => view?.destroy())
</script>

<template><div ref="host" class="editor-host"></div></template>


