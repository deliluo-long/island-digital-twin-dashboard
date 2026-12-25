<script setup>
defineProps({
  title: { type: String, required: true },
  kicker: { type: String, default: '' },
  code: { type: String, default: '' },
  tone: { type: String, default: 'cyan' }
})
</script>

<template>
  <section class="glass-panel" :class="`tone-${tone}`">
    <span class="panel-corner corner-tl" aria-hidden="true"></span>
    <span class="panel-corner corner-br" aria-hidden="true"></span>
    <header class="panel-head">
      <div class="panel-heading">
        <p v-if="kicker" class="panel-kicker">{{ kicker }}</p>
        <h2 class="panel-title">{{ title }}</h2>
      </div>
      <div class="panel-head-right">
        <slot name="actions"></slot>
        <span v-if="code" class="panel-code">{{ code }}</span>
      </div>
    </header>
    <div class="panel-body">
      <slot></slot>
    </div>
  </section>
</template>
