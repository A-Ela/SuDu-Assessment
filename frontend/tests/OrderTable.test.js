import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import OrderTable from '../src/components/OrderTable.vue';

const order = {
  id: 7,
  code: 'PO-000007',
  productName: 'Gear Assembly',
  quantity: 75,
  status: 'Pending',
  dueDate: '2027-03-20',
  priority: 49,
  priorityLevel: 'Medium',
  overdue: false,
  allowedTransitions: ['In Progress'],
};

describe('OrderTable', () => {
  it('renders an order and asks for the next status', async () => {
    const changeStatus = vi.fn();
    const wrapper = mount(OrderTable, { props: { orders: [order], changeStatus, canEdit: true } });

    expect(wrapper.text()).toContain('PO-000007');
    expect(wrapper.text()).toContain('Gear Assembly');

    await wrapper.get('button[aria-label="Start PO-000007"]').trigger('click');
    expect(changeStatus).toHaveBeenCalledWith(order, 'In Progress');
  });

  it('offers no actions to a read-only user', () => {
    const wrapper = mount(OrderTable, { props: { orders: [order], changeStatus: vi.fn() } });

    expect(wrapper.findAll('button')).toHaveLength(0);
    expect(wrapper.text()).not.toContain('Actions');
  });

  it('shows priority as a label and a number, and a dash when there is none', () => {
    const done = {
      ...order,
      id: 8,
      code: 'PO-000008',
      status: 'Completed',
      priority: null,
      priorityLevel: null,
    };
    const wrapper = mount(OrderTable, {
      props: { orders: [order, done], changeStatus: vi.fn(), sort: 'priority' },
    });

    const cells = wrapper.findAll('td[data-label="Priority"]');
    expect(cells[0].text()).toBe('Medium · 49');
    expect(cells[1].text()).toBe('—');
    expect(wrapper.get('caption').text()).toContain('priority');
  });
});
