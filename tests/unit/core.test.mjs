import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seed } from '../../dist/data.js';
import {
  level,
  award,
  approveAchievement,
  purchase,
  rating,
  nextLesson,
  matchScore,
  semesterOf,
  escapeHTML,
} from '../../dist/core.js';

test('границы уровней определяются накопленным XP', () => {
  for (const [xp, name, k] of [
    [0, 'Новичок', 1],
    [74, 'Новичок', 1],
    [75, 'Участник', 1.05],
    [199, 'Участник', 1.05],
    [200, 'Активист', 1.08],
    [399, 'Активист', 1.08],
    [400, 'Лидер', 1.12],
    [699, 'Лидер', 1.12],
    [700, 'Амбассадор', 1.15],
  ]) {
    assert.equal(level(xp).name, name);
    assert.equal(level(xp).k, k);
  }
});
test('полная последовательность начислений и покупок из документа FinCoin', () => {
  const s = seed();
  s.balance = 0;
  s.xp = 0;
  s.transactions = [];
  s.achievements = [];
  let n = 0;
  function credit(type, expectedBalance, expectedXP) {
    let id = 'test-' + n++;
    s.achievements.push({ id, type, status: 'pending', title: type });
    approveAchievement(s, id);
    assert.equal(s.balance, expectedBalance);
    assert.equal(s.xp, expectedXP);
  }
  function spend(itemId, expectedBalance, expectedXP) {
    purchase(
      s,
      s.catalog.find((x) => x.id === itemId),
      { semester: 'test', year: 1 },
    );
    assert.equal(s.balance, expectedBalance);
    assert.equal(s.xp, expectedXP);
  }
  credit('task', 20, 20);
  credit('community', 45, 45);
  credit('material', 85, 85);
  spend('module', 25, 85);
  credit('mentor', 72, 130);
  credit('research', 177, 210);
  spend('ticket', 57, 210);
  credit('solution', 489, 310);
  spend('distance', 109, 310);
  credit('mvp', 757, 460);
  const bonus = award(600, 0, 1, 1, 0) - award(600, 0);
  assert.equal(bonus, 240);
  s.balance += bonus;
  spend('partner', 147, 460);
  spend('books', 57, 460);
});
test('округление отдельно для каждой части, без ошибки float у ×1,15', () => {
  assert.equal(award(100, 700), 115);
  assert.equal(award(45, 75), 47);
  assert.equal(award(450, 700, 1, 1, 1), 742);
  assert.equal(award(600, 400, 0, 1, 1), 672);
});
test('повторное подтверждение не даёт второй награды', () => {
  const s = seed();
  s.achievements.push({
    id: 'once',
    type: 'mvp',
    status: 'pending',
    title: 'MVP',
  });
  approveAchievement(s, 'once');
  let snapshot = JSON.stringify(s);
  assert.throws(() => approveAchievement(s, 'once'));
  assert.equal(JSON.stringify(s), snapshot);
});
test('режим «Только в портфолио» не меняет FC и XP, но учитывает рейтинг', () => {
  const s = seed(),
    initial = [s.balance, s.xp, s.transactions.length];
  s.achievements = [
    {
      id: 'p',
      type: 'research',
      status: 'pending',
      category: 1,
      points: 45,
      portfolioOnly: true,
      date: new Date().toISOString().slice(0, 10),
    },
  ];
  assert.deepEqual(approveAchievement(s, 'p'), { fc: 0, xp: 0 });
  assert.deepEqual([s.balance, s.xp, s.transactions.length], initial);
  assert.equal(rating(s.achievements), 13.5);
});
test('недостаточный баланс оставляет все данные без изменений', () => {
  const s = seed();
  s.balance = 59;
  let snapshot = JSON.stringify(s);
  assert.throws(
    () => purchase(s, s.catalog[0], { semester: '1', year: 1 }),
    /Недостаточно/,
  );
  assert.equal(JSON.stringify(s), snapshot);
});
test('каждый товар покупается один раз, включая другой семестр и год', () => {
  for (const id of seed().catalog.map((item) => item.id)) {
    const state = seed();
    state.balance = 10000;
    const item = state.catalog.find((item) => item.id === id),
      xp = state.xp;
    purchase(state, item, { semester: '1', year: 1 });
    const snapshot = JSON.stringify(state);
    for (const period of [
      { semester: '1', year: 1 },
      { semester: '2', year: 1 },
      { semester: '3', year: 2 },
    ]) {
      assert.throws(() => purchase(state, item, period), /уже приобретён/);
      assert.equal(JSON.stringify(state), snapshot);
    }
    assert.equal(state.xp, xp);
  }
});
test('отсутствие остатка блокирует первую покупку без изменения данных', () => {
  const state = seed();
  state.balance = 10000;
  state.catalog[0].stock = 0;
  const snapshot = JSON.stringify(state);
  assert.throws(
    () => purchase(state, state.catalog[0], { semester: '1', year: 1 }),
    /закончились/,
  );
  assert.equal(JSON.stringify(state), snapshot);
});
test('рейтинг из экономической модели равен 56,25', () => {
  const items = [];
  [[30, 30], [30, 45], [30, 45], [30], []].forEach((xs, category) =>
    xs.forEach((points) =>
      items.push({
        category,
        points,
        status: 'approved',
        date: new Date().toISOString().slice(0, 10),
      }),
    ),
  );
  assert.equal(rating(items), 56.25);
});
test('в рейтинге только три лучших подтверждённых результата, максимум 100 в категории', () => {
  const items = [10, 20, 30, 40].map((points) => ({
    category: 0,
    points,
    status: 'approved',
    date: new Date().toISOString().slice(0, 10),
  }));
  items.push({ category: 1, points: 100, status: 'pending' });
  assert.equal(rating(items), 27);
  items.push({
    category: 0,
    points: 60,
    status: 'approved',
    date: new Date().toISOString().slice(0, 10),
  });
  assert.equal(rating(items), 30);
});
test('ДЗ находит следующую пару именно своей дисциплины через границу месяца', () => {
  const ls = [
    { subject: 'math', date: '2026-12-01', time: '09:00' },
    { subject: 'python', date: '2026-12-03', time: '13:00' },
    { subject: 'python', date: '2026-11-30', time: '09:00' },
    { subject: 'python', date: '2026-12-01', time: '10:40' },
  ];
  assert.equal(nextLesson(ls, 'python', '2026-11-30').date, '2026-12-01');
  assert.equal(nextLesson(ls, 'python', '2026-12-03'), null);
});
test('баланс и рейтинг не влияют на подбор, время и заполненность — влияют', () => {
  const s = seed(),
    p = s.projects[0],
    score = matchScore(s.profile, p);
  assert.equal(matchScore({ ...s.profile, balance: 0, rating: 0 }, p), score);
  assert.equal(
    matchScore({ ...s.profile, balance: 9999, rating: 100 }, p),
    score,
  );
  assert.equal(matchScore({ ...s.profile, hours: 2 }, p), null);
  assert.equal(matchScore(s.profile, { ...p, joined: p.capacity }), null);
});
test('пользовательский текст экранируется при выводе в HTML', () => {
  assert.equal(
    escapeHTML('<img src=x onerror="alert(1)">'),
    '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;',
  );
});
test('стартовый кошелёк согласован с историей операций', () => {
  let s = seed();
  assert.equal(
    s.transactions.reduce((a, t) => a + t.amount, 0),
    s.balance,
  );
  assert.equal(
    s.transactions.reduce((a, t) => a + t.xp, 0),
    s.xp,
  );
});

test('рейтинг исключает прошлые семестры; январь относится к осеннему семестру', () => {
  const a = [
    { category: 0, status: 'approved', points: 60, date: '2026-09-10' },
    { category: 0, status: 'approved', points: 60, date: '2026-03-10' },
  ];
  assert.equal(rating(a, new Date('2026-12-11T12:00:00')), 18);
  assert.equal(semesterOf('2027-01-20T12:00:00'), '2026-fall');
  assert.equal(semesterOf('2027-02-20T12:00:00'), '2027-spring');
});

test('расписание содержит дни с 0, 1, 2, 3 и 4 парами без пересечения времени', async () => {
  const { demoLessons } = await import('../../dist/core.js');
  const ls = demoLessons('2026-12-07'),
    counts = [];
  for (let k = 7; k <= 13; k++) {
    const day = `2026-12-${String(k).padStart(2, '0')}`,
      items = ls.filter((l) => l.date === day);
    counts.push(items.length);
    for (let n = 1; n < items.length; n++)
      assert.ok(items[n].time > items[n - 1].end);
  }
  assert.deepEqual([...new Set(counts)].sort(), [0, 1, 2, 3, 4]);
});
test('смена направления обновляет цели и меняет рекомендации, не подтверждённые баллы', async () => {
  const { applyStrategy, recommendedCourses } =
    await import('../../dist/core.js');
  const s = seed(),
    initial = [...s.profile.skills];
  applyStrategy(s.profile, 'analyst');
  const a = recommendedCourses(s.profile, s.courses)[0].id;
  applyStrategy(s.profile, 'ml');
  const b = recommendedCourses(s.profile, s.courses)[0].id;
  assert.notEqual(a, b);
  assert.deepEqual(s.profile.skills, initial);
  assert.equal(s.profile.target[3], 90);
});
test('подтверждение навыка один раз на результат, с источником и ограничением 100', async () => {
  const { confirmSkill } = await import('../../dist/core.js');
  const s = seed();
  s.profile.skills[0] = 99;
  confirmSkill(s, 0, 8, 'Итог курса', 'work1');
  confirmSkill(s, 0, 8, 'Итог курса', 'work1');
  assert.equal(s.profile.skills[0], 100);
  assert.equal(s.profile.skillHistory.length, 1);
  assert.equal(s.profile.skillHistory[0].amount, 1);
  confirmSkill(s, NaN, 2, 'Нет навыка', 'work2');
  assert.equal(s.profile.skillHistory.length, 1);
});
test('обновление демоданных сохраняет кошелёк, переписки, достижения и баллы', async () => {
  const { migrateState } = await import('../../dist/core.js');
  const s = seed();
  delete s.uiRevision;
  delete s.profile.extraSkills;
  s.balance = 777;
  s.messages.push({ id: 'mine', text: 'Важно' });
  const old = JSON.stringify([
    s.balance,
    s.messages,
    s.achievements,
    s.profile.skills,
  ]);
  migrateState(s, '2026-12-07');
  assert.equal(
    JSON.stringify([s.balance, s.messages, s.achievements, s.profile.skills]),
    old,
  );
  assert.deepEqual(s.profile.extraSkills, []);
  const refs = s.lessons;
  migrateState(s);
  assert.equal(s.lessons, refs);
});
test('уведомления открывают связанную работу и учитывают кабинет', async () => {
  const { notificationTarget } = await import('../../dist/core.js');
  const s = seed();
  s.submissions.push({ id: 's-test', title: 'Проект SQL' });
  assert.deepEqual(
    notificationTarget(
      { page: 'reviews', text: 'Новая работа: Проект SQL' },
      s,
    ),
    {
      page: 'reviews',
      action: 'review-submission',
      ref: 's-test',
      role: 'teacher',
    },
  );
  const n = notificationTarget(s.notifications[1], s);
  assert.equal(n.action, 'read-material');
  assert.equal(n.ref, 'mat1');
  assert.equal(n.role, 'student');
});
test('готовность к проекту зависит от подтверждённых навыков, а не самооценки', () => {
  const s = seed(),
    p = s.projects[1],
    low = matchScore({ ...s.profile, skills: [10, 10, 10, 10, 10, 10] }, p),
    high = matchScore({ ...s.profile, skills: [90, 90, 90, 90, 90, 90] }, p);
  assert.ok(high > low);
  assert.equal(
    matchScore(
      { ...s.profile, extraSkills: [{ name: 'ML', level: 'Продвинутый' }] },
      p,
    ),
    matchScore(s.profile, p),
  );
});
