import { createPinia } from 'pinia';
import { createApp } from 'vue';
import { configureHttp } from './api/http.js';
import App from './App.vue';
import { useAuthStore } from './stores/auth.js';
import './styles.css';

const app = createApp(App);
app.use(createPinia());

const auth = useAuthStore();
configureHttp({ getToken: () => auth.token, onUnauthorized: auth.expire });

app.mount('#app');
