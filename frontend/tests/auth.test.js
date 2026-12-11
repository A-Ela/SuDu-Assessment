import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi } from '../src/api/authApi.js';
import { ApiError } from '../src/api/http.js';
import LoginForm from '../src/components/LoginForm.vue';
import { useAuthStore } from '../src/stores/auth.js';
import { useOrdersStore } from '../src/stores/orders.js';

vi.mock('../src/api/authApi.js', () => ({ authApi: { login: vi.fn() } }));

const session = { token: 'abc', user: { id: 1, username: 'manager', role: 'manager' } };

describe('authentication', () => {
  beforeEach(() => {
    sessionStorage.clear();
    setActivePinia(createPinia());
    vi.resetAllMocks();
  });

  it('shows why sign-in failed', async () => {
    authApi.login.mockRejectedValue(new ApiError('Wrong username or password.', { status: 401 }));
    const wrapper = mount(LoginForm);

    await wrapper.get('#username').setValue('manager');
    await wrapper.get('#password').setValue('nope');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(wrapper.get('[role="alert"]').text()).toBe('Wrong username or password.');
  });

  it('migrates a stored session to the renamed project key', () => {
    sessionStorage.setItem('production-orders.session', JSON.stringify(session));

    const auth = useAuthStore();

    expect(auth.user).toEqual(session.user);
    expect(sessionStorage.getItem('sudu-assessment.session')).toBe(JSON.stringify(session));
    expect(sessionStorage.getItem('production-orders.session')).toBeNull();
  });

  it('clears order data when the session expires', async () => {
    authApi.login.mockResolvedValue({ data: session });
    const auth = useAuthStore();
    await auth.login({ username: 'manager', password: 'x' });
    useOrdersStore().orders = [{ id: 1 }];

    auth.expire('a-token-from-an-earlier-session');
    expect(auth.user).not.toBeNull();

    auth.expire('abc');
    expect(auth.user).toBeNull();
    expect(useOrdersStore().orders).toEqual([]);
  });
});
