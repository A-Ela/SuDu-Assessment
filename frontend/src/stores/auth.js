import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { authApi } from '../api/authApi.js';
import { useOrdersStore } from './orders.js';

const STORAGE_KEY = 'sudu-assessment.session';
const LEGACY_STORAGE_KEY = 'production-orders.session';

// sessionStorage ends with the tab. It can be unavailable, so every access is guarded.
function readSession() {
  try {
    const storedSession = sessionStorage.getItem(STORAGE_KEY);
    if (storedSession !== null) return JSON.parse(storedSession);

    const legacySession = sessionStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacySession === null) return null;

    const session = JSON.parse(legacySession);
    sessionStorage.setItem(STORAGE_KEY, legacySession);
    sessionStorage.removeItem(LEGACY_STORAGE_KEY);
    return session;
  } catch {
    return null;
  }
}

function writeSession(session) {
  try {
    if (session) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // The session then lasts only as long as the page.
  }
}

export const useAuthStore = defineStore('auth', () => {
  const session = ref(readSession());
  const message = ref('');
  const user = computed(() => session.value?.user ?? null);
  const token = computed(() => session.value?.token ?? null);
  // Controls what is shown. The server enforces the actual permission.
  const canEdit = computed(() => user.value?.role === 'manager');

  async function login(credentials) {
    const { data } = await authApi.login(credentials);
    session.value = data;
    message.value = '';
    writeSession(data);
  }

  function logout(reason = '') {
    session.value = null;
    message.value = reason;
    writeSession(null);
    useOrdersStore().reset();
  }

  /** Ignores late responses that were sent with a previous session's token. */
  function expire(rejectedToken) {
    if (rejectedToken === token.value) logout('Your session ended. Sign in again.');
  }

  return { user, token, canEdit, message, login, logout, expire };
});
