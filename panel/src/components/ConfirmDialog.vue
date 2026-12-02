<template>
  <Modal :open="confirmState.open" :title="confirmState.options.title" :description="confirmState.options.message" @close="settleConfirm(false)">
    <div class="mt-5 flex justify-end gap-2">
      <!-- Cancel first: Headless UI focuses it, so a stray Enter never destroys anything -->
      <button class="btn" type="button" @click="settleConfirm(false)">Cancel</button>
      <button class="btn" :class="confirmState.options.danger ? 'btn-destructive' : 'btn-primary'" type="button" @click="settleConfirm(true)">
        {{ confirmState.options.confirmLabel || "Confirm" }}
      </button>
    </div>
  </Modal>
</template>

<script setup lang="ts">
import { confirmState, settleConfirm } from "../confirm";
import Modal from "./BaseModal.vue";
</script>
