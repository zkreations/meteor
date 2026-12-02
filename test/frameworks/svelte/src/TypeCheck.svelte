<script lang="ts">
  import { AlarmClock, ArrowRight, Hamlet, Tag } from '@meteor-icons/svelte'
  import AlarmClockSubpath from '@meteor-icons/svelte/icons/alarm-clock'
</script>

<main>
  <AlarmClock size={32} strokeWidth={1.25} color="tomato" class="hero" aria-label="alarm" />
  <ArrowRight minimal class="mini" />
  <Tag size="20" />
  <Hamlet />
  <AlarmClockSubpath minimal data-testid="subpath" />
</main>
