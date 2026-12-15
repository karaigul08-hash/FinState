import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { seed } from '../../dist/data.js';
import {
  ensureServices,
  applyForDorm,
  tickServices,
  laundryAction,
  availableSeats,
  bookSpace,
  DORMS,
  GROUPS,
} from '../../dist/services.js';
const now = 1800000000000;
function resident() {
  const stateData = ensureServices(seed(), now);
  applyForDorm(stateData, DORMS[0].id, now);
  tickServices(stateData, now + 60000);
  return stateData;
}
describe('Заселение', () => {
  test('заселение: принятое заявление, очередь, автоматическое назначение и отсутствие повторов', () => {
    const stateData = ensureServices(seed(), now),
      balance = stateData.balance;
    assert.equal(stateData.residence.stage, 'visitor');
    applyForDorm(stateData, 'ker', now);
    assert.equal(stateData.residence.stage, 'queued');
    assert.equal(stateData.residence.position, 1);
    assert.throws(() => applyForDorm(stateData, 'ker', now));
    assert.equal(tickServices(stateData, now + 59999), false);
    tickServices(stateData, now + 60000);
    assert.equal(stateData.residence.stage, 'resident');
    assert.equal(stateData.residence.dormId, 'ker');
    assert.equal(stateData.residence.room, '314');
    const count = stateData.notifications.length;
    tickServices(stateData, now + 60001);
    assert.equal(stateData.notifications.length, count);
    assert.equal(stateData.balance, balance);
  });
});
describe('Прачечная', () => {
  test('прачечная: 5 стиральных, 2 сушильных, цены и 10 минут брони', () => {
    const stateData = resident();
    assert.equal(
      stateData.laundry.machines.filter(
        (m) => m.kind === 'wash' && m.price === 200,
      ).length,
      5,
    );
    assert.equal(
      stateData.laundry.machines.filter(
        (m) => m.kind === 'dry' && m.price === 100,
      ).length,
      2,
    );
    laundryAction(stateData, 'reserve', 'machine-0', now + 60000);
    assert.equal(stateData.laundry.machines[0].until, now + 660000);
    tickServices(stateData, now + 659999);
    assert.equal(stateData.laundry.machines[0].owner, 'student');
    tickServices(stateData, now + 660000);
    assert.equal(stateData.laundry.machines[0].owner, null);
    assert.throws(
      () => laundryAction(stateData, 'start', 'machine-0', now + 660001),
      /истекла/,
    );
  });
  test('очередь выдаёт освободившуюся машину на 10 минут и одно адресное уведомление', () => {
    const stateData = resident();
    for (const m of stateData.laundry.machines) {
      m.owner = 'other';
      m.phase = 'running';
      m.until = now + 1200000;
    }
    stateData.laundry.machines[2].until = now + 120000;
    laundryAction(stateData, 'queue', 'wash', now + 60000);
    assert.throws(
      () => laundryAction(stateData, 'queue', 'wash', now + 60000),
      /уже/,
    );
    tickServices(stateData, now + 120000);
    const m = stateData.laundry.machines[2];
    assert.equal(m.owner, 'student');
    assert.equal(m.until, now + 720000);
    assert.equal(stateData.laundry.queue.length, 0);
    assert.equal(stateData.notifications[0].action, 'laundry');
    const n = stateData.notifications.length;
    tickServices(stateData, now + 120001);
    assert.equal(stateData.notifications.length, n);
  });
  test('цикл запускается только по собственной действующей брони', () => {
    const stateData = resident();
    assert.throws(() =>
      laundryAction(stateData, 'start', 'machine-1', now + 60000),
    );
    laundryAction(stateData, 'reserve', 'machine-0', now + 60000);
    laundryAction(stateData, 'start', 'machine-0', now + 60001);
    assert.equal(stateData.laundry.machines[0].phase, 'running');
    assert.throws(() =>
      laundryAction(stateData, 'start', 'machine-0', now + 60002),
    );
    laundryAction(stateData, 'release', 'machine-0', now + 60003);
    assert.equal(stateData.laundry.machines[0].owner, null);
  });
  test('состояния и сроки сохраняются после перезагрузки, прежние данные не сбрасываются', () => {
    const stateData = resident();
    stateData.messages.push({ text: 'Сохранить' });
    laundryAction(stateData, 'reserve', 'machine-0', now + 60000);
    const restored = ensureServices(
      JSON.parse(JSON.stringify(stateData)),
      now + 90000,
    );
    assert.equal(restored.laundry.machines[0].until, now + 660000);
    assert.equal(restored.messages.at(-1).text, 'Сохранить');
    assert.equal(restored.balance, stateData.balance);
    assert.deepEqual(GROUPS, ['ПМ26-4', 'ПМ26-5', 'ПМ26-6']);
  });
});
describe('Бронирование', () => {
  test('бронирование мест учитывает факультет, вместимость, пересечение и отмену', () => {
    const stateData = seed();
    const data = {
      spaceId: 'it-library',
      faculty: 'it',
      date: '2026-12-15',
      slot: '09:00–10:00',
      seats: 20,
    };
    stateData.bookings.push(bookSpace(stateData, data, '2026-12-12'));
    assert.equal(
      availableSeats(stateData, data.spaceId, data.date, data.slot),
      4,
    );
    assert.throws(
      () => bookSpace(stateData, { ...data, seats: 5 }, '2026-12-12'),
      /недостаточно/,
    );
    assert.throws(() =>
      bookSpace(stateData, { ...data, seats: 1.5 }, '2026-12-12'),
    );
    assert.throws(() =>
      bookSpace(
        stateData,
        { ...data, faculty: 'finance', seats: 1 },
        '2026-12-12',
      ),
    );
    assert.throws(() =>
      bookSpace(stateData, { ...data, date: '2026-12-11' }, '2026-12-12'),
    );
    assert.equal(
      availableSeats(stateData, data.spaceId, data.date, '09:30–10:30'),
      4,
    );
    assert.equal(
      availableSeats(stateData, data.spaceId, data.date, '10:00–11:00'),
      24,
    );
    stateData.bookings[0].cancelled = true;
    assert.equal(
      availableSeats(stateData, data.spaceId, data.date, data.slot),
      24,
    );
  });
});
