<script setup>
import { nextTick, ref, watch } from 'vue';
import LoginForm from './components/LoginForm.vue';
import { useAuthStore } from './stores/auth.js';
import OrderDashboard from './views/OrderDashboard.vue';

const auth = useAuthStore();
const title = ref(null);

// After signing in, move focus to the new screen for keyboard and screen reader users.
watch(
  () => auth.user,
  async (user) => {
    if (!user) return;
    await nextTick();
    title.value.focus();
  },
);
</script>

<template>
  <header class="page-header">
    <h1 ref="title" tabindex="-1">SuDu-Assessment</h1>
    <div v-if="auth.user" class="account">
      <span>{{ auth.user.username }} ({{ auth.user.role }})</span>
      <button type="button" @click="auth.logout()">Sign out</button>
    </div>
  </header>

  <main>
    <OrderDashboard v-if="auth.user" />
    <LoginForm v-else />
  </main>
</template>
