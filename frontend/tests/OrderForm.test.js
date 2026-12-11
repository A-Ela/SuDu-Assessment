import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ordersApi } from '../src/api/ordersApi.js';
import OrderForm from '../src/components/OrderForm.vue';
import { useOrdersStore } from '../src/stores/orders.js';

vi.mock('../src/api/ordersApi.js', () => ({
  ordersApi: { list: vi.fn(), create: vi.fn(), updateStatus: vi.fn() },
}));

describe('OrderForm', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
  });

  it('marks invalid fields and sends nothing', async () => {
    const wrapper = mount(OrderForm);

    await wrapper.get('form').trigger('submit');

    expect(wrapper.findAll('[aria-invalid="true"]')).toHaveLength(3);
    expect(ordersApi.create).not.toHaveBeenCalled();
  });

  it('sends a trimmed order with a numeric quantity, then clears', async () => {
    ordersApi.create.mockResolvedValue({
      data: { id: 1, code: 'PO-000001', status: 'Pending', dueDate: '2027-03-20' },
    });
    useOrdersStore().plantToday = '2027-03-10';
    const wrapper = mount(OrderForm);

    await wrapper.get('#productName').setValue('  Gear  ');
    await wrapper.get('#quantity').setValue('5');
    await wrapper.get('#dueDate').setValue('2027-03-20');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(ordersApi.create).toHaveBeenCalledWith({
      productName: 'Gear',
      quantity: 5,
      dueDate: '2027-03-20',
    });
    expect(wrapper.get('#productName').element.value).toBe('');
  });
});
