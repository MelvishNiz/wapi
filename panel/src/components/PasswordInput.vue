<template>
  <div class="relative mt-1">
    <input v-model="model" v-bind="$attrs" :type="shown ? 'text' : 'password'" class="field pr-10">
    <button type="button" class="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-lg text-muted hover:text-ink" aria-label="Show password" :aria-pressed="shown" :title="shown ? 'Hide password' : 'Show password'" @click="shown = !shown">
      <i :class="shown ? 'icon-[material-symbols--visibility-off-outline-rounded]' : 'icon-[material-symbols--visibility-outline-rounded]'" class="text-lg" aria-hidden="true"></i>
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";

// Attrs (autocomplete, minlength, required...) go to the input, not the wrapper
defineOptions({ inheritAttrs: false });
const model = defineModel<string>({ required: true });
const shown = ref(false);
</script>
