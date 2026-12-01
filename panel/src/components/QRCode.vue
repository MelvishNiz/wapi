<template>
  <div class="mx-auto aspect-square w-full max-w-72 rounded-lg border border-line bg-white p-3">
    <img v-if="qrcodeDataUrl" class="size-full [image-rendering:pixelated]" :src="qrcodeDataUrl" alt="WhatsApp link QR code">
    <div v-else class="grid size-full animate-pulse grid-cols-6 gap-1.5 p-4" aria-label="Loading QR code" role="img">
      <span v-for="n in 36" :key="n" class="rounded-sm" :class="n % 3 === 0 || n % 7 === 0 ? 'bg-line-strong' : 'bg-sunken'"></span>
    </div>
  </div>
</template>

<script setup lang="ts">
import QRCode from "qrcode";
import { ref, watch } from "vue";

const props = defineProps({ data: { type: String, default: "" } });
const qrcodeDataUrl = ref("");

watch(
  () => props.data,
  (value) => {
    if (!value) {
      qrcodeDataUrl.value = "";
      return;
    }
    QRCode.toDataURL(value, { margin: 1, width: 320, color: { dark: "#09090b", light: "#ffffff" } }, (_, url) => {
      qrcodeDataUrl.value = url || "";
    });
  },
  { immediate: true },
);
</script>
