<template>
  <main class="grid min-h-svh place-items-center px-4 py-10">
    <form class="panel w-full max-w-sm space-y-4 p-6" @submit.prevent="submit">
      <div class="mb-2 text-center">
        <img :src="logo" alt="" class="mx-auto size-12">
        <h1 class="mt-3 text-xl font-semibold tracking-tight">{{ setup ? "Create admin account" : "Sign in to WAPI" }}</h1>
        <p v-if="setup" class="mt-1 text-sm text-muted">First run. This account manages the panel and API keys.</p>
      </div>
      <label class="block">
        <span class="label">Username</span>
        <input v-model="username" class="field mt-1" autocomplete="username" placeholder="admin" required :minlength="setup ? 3 : 1" maxlength="64" autofocus>
      </label>
      <label class="block">
        <span class="label">Password</span>
        <PasswordInput v-model="password" :autocomplete="setup ? 'new-password' : 'current-password'" :placeholder="setup ? 'Min. 8 characters' : 'Your password'" required :minlength="setup ? 8 : 1" maxlength="256" />
        <span v-if="setup" class="hint">At least 8 characters.</span>
      </label>
      <label v-if="setup" class="block">
        <span class="label">Confirm password</span>
        <PasswordInput v-model="confirmPassword" autocomplete="new-password" placeholder="Repeat password" required />
      </label>
      <p v-if="error" class="text-sm text-danger-text" role="alert">{{ error }}</p>
      <button class="btn btn-primary w-full justify-center" type="submit" :disabled="busy">{{ setup ? "Create account" : "Sign in" }}</button>
    </form>
  </main>
</template>

<script setup lang="ts">
import axios from "axios";
import { ref } from "vue";
import logo from "../assets/logo.svg";
import PasswordInput from "./PasswordInput.vue";

const props = defineProps<{ setup: boolean }>();
const username = ref("");
const password = ref("");
const confirmPassword = ref("");
const error = ref("");
const busy = ref(false);

const submit = async () => {
  error.value = "";
  if (props.setup && password.value !== confirmPassword.value) {
    error.value = "Passwords don't match";
    return;
  }
  busy.value = true;
  try {
    await axios.post(props.setup ? "/auth/setup" : "/auth/login", { username: username.value, password: password.value });
    location.href = "/";
  } catch (e: any) {
    const data = e.response?.data;
    error.value = (e.response?.status === 401 && "Wrong username or password") || data?.message || (typeof data === "string" && data.length < 200 ? data : "") || "Something went wrong, try again";
  } finally {
    busy.value = false;
  }
};
</script>
