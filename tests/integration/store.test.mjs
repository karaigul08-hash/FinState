import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seed } from '../../dist/data.js';
import { ensureServices } from '../../dist/services.js';
import { ensureAcademic, buyCourse } from '../../dist/academics.js';
const campus = () => ensureAcademic(ensureServices(seed()));
const period = { semester: '2026-fall', year: 1 };
test('Каждая учебная покупка открывает материал, повтор не меняет кошелёк', () => {
  for (const id of [
    'module',
    'practicum',
    'distance',
    'advanced',
    'partner',
    'extended',
  ]) {
    const state = campus();
    state.balance = 2000;
    const item = state.catalog.find((x) => x.id === id);
    const order = buyCourse(state, item, period);
    assert.equal(state.balance, 2000 - item.price);
    const course = state.courses.find((x) => x.id === order.courseId);
    assert.equal(course.units.length, 4);
    assert.ok(
      course.units.every((unit) => unit.length === 3 && unit.every(Boolean)),
    );
    const snapshot = JSON.stringify(state);
    assert.throws(() => buyCourse(state, item, period), /приобретён/);
    assert.equal(JSON.stringify(state), snapshot);
  }
});
test('Недостаточный баланс оставляет покупки, остатки и доступ неизменными', () => {
  const state = campus();
  state.balance = 0;
  const snapshot = JSON.stringify(state);
  assert.throws(
    () => buyCourse(state, state.catalog[0], period),
    /Недостаточно/,
  );
  assert.equal(JSON.stringify(state), snapshot);
});
test('Старые и повторные заказы восстанавливают один доступ без нового списания', () => {
  const state = campus();
  state.purchases = [
    { id: 'old-1', itemId: 'module' },
    { id: 'old-2', itemId: 'module' },
  ];
  const balance = state.balance;
  ensureAcademic(state);
  ensureAcademic(state);
  assert.equal(
    state.enrollments.filter((x) => x.courseId === 'shop-module').length,
    1,
  );
  assert.ok(state.purchases.every((order) => order.courseId === 'shop-module'));
  assert.equal(state.balance, balance);
});
