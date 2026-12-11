<script setup>
import { onMounted, reactive, ref } from 'vue';
import { useAuthStore } from '../stores/auth.js';

const auth = useAuthStore();
const form = reactive({ username: '', password: '' });
const error = ref('');
const submitting = ref(false);
const usernameInput = ref(null);

onMounted(() => usernameInput.value.focus());

async function submit() {
  if (submitting.value) return;
  error.value = '';
  if (!form.username.trim() || !form.password) {
    error.value = 'Enter your username and password.';
    return;
  }

  submitting.value = true;
  try {
    await auth.login({ ...form });
  } catch (failure) {
    error.value = failure.message;
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <section class="card login" aria-labelledby="login-title">
    <h2 id="login-title">Sign in</h2>
    <p v-if="auth.message" role="status">{{ auth.message }}</p>
    <form novalidate @submit.prevent="submit">
      <div class="field">
        <label for="username">Username</label>
        <input
          id="username"
          ref="usernameInput"
          v-model="form.username"
          autocomplete="username"
          required
        />
      </div>
      <div class="field">
        <label for="password">Password</label>
        <input
          id="password"
          v-model="form.password"
          type="password"
          autocomplete="current-password"
          required
        />
      </div>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button type="submit" class="primary" :aria-disabled="submitting">
        {{ submitting ? 'Signing in…' : 'Sign in' }}
      </button>
    </form>
  </section>
</template>
