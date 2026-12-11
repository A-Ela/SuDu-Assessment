<script setup>
import { computed, nextTick, reactive, ref } from 'vue';
import { useOrdersStore } from '../stores/orders.js';
import { localToday, validateOrder } from '../validation/orderRules.js';

const store = useOrdersStore();
// The plant's date comes from the server; the browser's date is only a fallback.
const today = computed(() => store.plantToday || localToday());
const fields = computed(() => [
  { name: 'productName', label: 'Product name', attrs: { type: 'text', autocomplete: 'off' } },
  { name: 'quantity', label: 'Quantity', attrs: { type: 'number', min: 1, step: 1 } },
  { name: 'dueDate', label: 'Due date', attrs: { type: 'date', min: today.value } },
]);
const blank = () => ({ productName: '', quantity: '', dueDate: '' });
const form = reactive(blank());
const errors = ref({});
const formError = ref('');
const submitting = ref(false);
const formElement = ref(null);

function update(name, event) {
  const { value, valueAsNumber } = event.target;
  form[name] = name === 'quantity' && value !== '' ? valueAsNumber : value;
}

async function focusFirstError() {
  await nextTick();
  formElement.value.querySelector('[aria-invalid="true"]')?.focus();
}

async function submit() {
  if (submitting.value) return;
  formError.value = '';
  errors.value = validateOrder(form, today.value);
  if (Object.keys(errors.value).length > 0) return focusFirstError();

  submitting.value = true;
  try {
    await store.create({ ...form, productName: form.productName.trim() });
    Object.assign(form, blank());
    formElement.value.querySelector('input').focus();
  } catch (error) {
    errors.value = error.fields ?? {};
    formError.value = error.message;
    await focusFirstError();
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <section class="card" aria-labelledby="new-order-title">
    <h2 id="new-order-title">New order</h2>
    <form ref="formElement" class="order-form" novalidate @submit.prevent="submit">
      <div v-for="field in fields" :key="field.name" class="field">
        <label :for="field.name">{{ field.label }}</label>
        <input
          :id="field.name"
          v-bind="field.attrs"
          required
          :value="form[field.name]"
          :aria-invalid="errors[field.name] ? 'true' : undefined"
          :aria-describedby="errors[field.name] ? `${field.name}-error` : undefined"
          @input="update(field.name, $event)"
        />
        <p v-if="errors[field.name]" :id="`${field.name}-error`" class="error">
          {{ errors[field.name] }}
        </p>
      </div>
      <button type="submit" class="primary" :aria-disabled="submitting">
        {{ submitting ? 'Creating…' : 'Create order' }}
      </button>
    </form>
    <p v-if="formError" class="error" role="alert">{{ formError }}</p>
  </section>
</template>
