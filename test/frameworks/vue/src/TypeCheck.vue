<script setup lang="ts">
import { ArrowRight, Hamlet, Tag } from '@meteor-icons/vue'
import AlarmClock from '@meteor-icons/vue/icons/alarm-clock'
</script>

<template>
  <main>
    <AlarmClock :size="32" :stroke-width="1.25" minimal class="hero" aria-label="alarm" />
    <ArrowRight color="tomato" data-testid="arrow" />
    <Tag size="20" />
    <Hamlet />
  </main>
</template>
