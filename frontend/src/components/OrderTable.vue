<script setup>
import { nextTick, ref } from 'vue';
import { ACTION_LABELS, SORT_OPTIONS } from '../constants/orderStatus.js';

const props = defineProps({
  orders: { type: Array, required: true },
  pendingIds: { type: Set, default: () => new Set() },
  changeStatus: { type: Function, required: true },
  canEdit: { type: Boolean, default: false },
  sort: { type: String, default: 'due' },
});
const root = ref(null);

async function onAction(order, status) {
  if (props.pendingIds.has(order.id)) return;
  if (status === 'Completed' && !window.confirm(`Complete ${order.code}? This cannot be undone.`)) {
    return;
  }
  await props.changeStatus(order, status);
  await nextTick();

  // The clicked button no longer exists, so keep keyboard users on the same row.
  const row = root.value?.querySelector(`[data-order="${order.id}"]`);
  (row?.querySelector('button') ?? row ?? root.value)?.focus();
}

const formatDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' });
</script>

<template>
  <div ref="root" tabindex="-1">
    <!-- Explicit roles keep table semantics when CSS stacks rows on small screens. -->
    <table role="table">
      <caption class="sr-only">
        Production orders, sorted by
        {{
          SORT_OPTIONS[sort].toLowerCase()
        }}
      </caption>
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col">Order ID</th>
          <th role="columnheader" scope="col">Product name</th>
          <th role="columnheader" scope="col">Quantity</th>
          <th role="columnheader" scope="col">Status</th>
          <th role="columnheader" scope="col">Due date</th>
          <th role="columnheader" scope="col">Priority</th>
          <th v-if="canEdit" role="columnheader" scope="col">Actions</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        <tr v-for="order in orders" :key="order.id" role="row" tabindex="-1" :data-order="order.id">
          <td role="cell" data-label="Order ID">{{ order.code }}</td>
          <td role="cell" data-label="Product name" class="product">{{ order.productName }}</td>
          <td role="cell" data-label="Quantity">{{ order.quantity.toLocaleString() }}</td>
          <td role="cell" data-label="Status">
            <span class="badge" :data-status="order.status">{{ order.status }}</span>
          </td>
          <td role="cell" data-label="Due date">
            {{ formatDate(order.dueDate) }}
            <strong v-if="order.overdue" class="overdue">Overdue</strong>
          </td>
          <td role="cell" data-label="Priority">
            <span v-if="order.priorityLevel" class="badge" :data-level="order.priorityLevel">
              {{ order.priorityLevel }} · {{ order.priority }}
            </span>
            <span v-else aria-label="No priority">—</span>
          </td>
          <td v-if="canEdit" role="cell" data-label="Actions">
            <div class="actions">
              <button
                v-for="status in order.allowedTransitions"
                :key="status"
                type="button"
                :aria-label="`${ACTION_LABELS[status]} ${order.code}`"
                :aria-disabled="pendingIds.has(order.id)"
                @click="onAction(order, status)"
              >
                {{ ACTION_LABELS[status] }}
              </button>
              <span v-if="order.allowedTransitions.length === 0">None</span>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
