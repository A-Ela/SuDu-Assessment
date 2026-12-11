<script setup>
import { onMounted } from 'vue';
import OrderForm from '../components/OrderForm.vue';
import OrderTable from '../components/OrderTable.vue';
import { SORT_OPTIONS, STATUSES } from '../constants/orderStatus.js';
import { useAuthStore } from '../stores/auth.js';
import { useOrdersStore } from '../stores/orders.js';

const auth = useAuthStore();
const store = useOrdersStore();

onMounted(() => store.load());

function loadMore() {
  if (!store.loading) store.load({ append: true });
}
</script>

<template>
  <OrderForm v-if="auth.canEdit" />

  <section class="card" aria-labelledby="orders-title" :aria-busy="store.loading">
    <div class="toolbar">
      <h2 id="orders-title">Orders</h2>
      <label for="status-filter">Status</label>
      <select
        id="status-filter"
        :value="store.statusFilter"
        @change="store.setFilter($event.target.value)"
      >
        <option value="">All</option>
        <option v-for="status in STATUSES" :key="status">{{ status }}</option>
      </select>
      <label for="sort-order">Sort by</label>
      <select id="sort-order" :value="store.sort" @change="store.setSort($event.target.value)">
        <option v-for="(label, value) in SORT_OPTIONS" :key="value" :value="value">
          {{ label }}
        </option>
      </select>
      <button type="button" @click="store.load()">Refresh</button>
    </div>
    <p class="hint">
      Priority is a rule, not a trained model: 70% how soon the order is due, 30% how large it is.
      Completed orders have none.
    </p>

    <!-- Always present so screen readers announce changes. -->
    <p role="status" class="notice" :data-type="store.notice.type">{{ store.notice.text }}</p>

    <div v-if="store.loadError" role="alert" class="error">
      {{ store.loadError }}
      <button type="button" @click="store.load()">Try again</button>
    </div>

    <OrderTable
      v-if="store.orders.length"
      :orders="store.orders"
      :pending-ids="store.pendingIds"
      :change-status="store.changeStatus"
      :can-edit="auth.canEdit"
      :sort="store.sort"
    />
    <p v-else-if="store.loading">Loading orders…</p>
    <p v-else-if="!store.loadError">No orders to show.</p>

    <button v-if="store.nextCursor" type="button" :aria-disabled="store.loading" @click="loadMore">
      Load more
    </button>
  </section>
</template>
