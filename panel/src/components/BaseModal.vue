<template>
  <TransitionRoot :show="open" appear as="template">
    <Dialog class="relative z-50" @close="emit('close')">
      <TransitionChild as="template" enter="transition duration-150 ease-out motion-reduce:transition-none" enter-from="opacity-0" leave="transition duration-100 ease-in motion-reduce:transition-none" leave-to="opacity-0">
        <div class="fixed inset-0 bg-black/60" aria-hidden="true"></div>
      </TransitionChild>
      <!-- Header stays put; only the body scrolls. Body has no padding itself so sticky footers sit flush at the bottom. -->
      <div class="fixed inset-0">
        <div class="grid h-full place-items-center p-4">
          <TransitionChild
            as="template"
            enter="transition duration-200 ease-out motion-reduce:transition-none"
            enter-from="opacity-0 scale-95"
            leave="transition duration-100 ease-in motion-reduce:transition-none"
            leave-to="opacity-0 scale-95"
          >
            <DialogPanel class="dialog relative flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden" :class="wide ? 'max-w-5xl' : 'max-w-md'">
              <div class="shrink-0 border-b border-line px-5 pt-5 pb-4">
                <slot name="header">
                  <DialogTitle class="pr-10 text-lg font-semibold tracking-tight">{{ title }}</DialogTitle>
                  <DialogDescription v-if="description" class="mt-1 pr-10 text-sm text-muted">{{ description }}</DialogDescription>
                </slot>
              </div>
              <div class="min-h-0 overflow-y-auto overscroll-contain">
                <div class="px-5 pb-5">
                  <slot />
                </div>
              </div>
              <!-- After the slot so initial focus stays on the content (ConfirmDialog focuses Cancel) -->
              <button type="button" class="btn btn-sm btn-icon absolute top-4 right-4 border-transparent bg-transparent text-muted" aria-label="Close" title="Close" @click="emit('close')">
                <i class="icon-[material-symbols--close-rounded]" aria-hidden="true"></i>
              </button>
            </DialogPanel>
          </TransitionChild>
        </div>
      </div>
    </Dialog>
  </TransitionRoot>
</template>

<script setup lang="ts">
import { Dialog, DialogDescription, DialogPanel, DialogTitle, TransitionChild, TransitionRoot } from "@headlessui/vue";

withDefaults(defineProps<{ open?: boolean; title: string; description?: string; wide?: boolean }>(), { open: true });
const emit = defineEmits<{ close: [] }>();
</script>
