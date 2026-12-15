import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { seed } from '../../dist/data.js';
import { ensureServices } from '../../dist/services.js';
import {
  ensureAcademic,
  assignmentStatus,
  ensureBill,
  settleBill,
  rankingRows,
} from '../../dist/academics.js';
const state = () => ensureAcademic(ensureServices(seed()));
describe('Перенос данных и материалы', () => {
  test('переименование группы сохраняет журналы, оценки, работы и вложения', () => {
    const stateData = seed();
    stateData.profile.group = 'ПМ26-4б';
    stateData.groupGrades = { 'ПМ26-4б|sql|0': 82 };
    stateData.groupAttendance = { 'ПМ26-4б|2026-12-12|sql|0': 'excused' };
    stateData.lessonScores = { 'ПМ26-4б|2026-12-12|sql|0': 8 };
    stateData.homework[0].group = 'ПМ26-4б';
    stateData.submissions.push({
      id: 'submission',
      file: { id: 'saved-file' },
    });
    const balance = stateData.balance;
    ensureAcademic(ensureServices(stateData));
    assert.equal(stateData.profile.group, 'ПМ26-4');
    assert.equal(stateData.groupGrades['ПМ26-4|sql|0'], 82);
    assert.equal(
      stateData.groupAttendance['ПМ26-4|2026-12-12|sql|0'],
      'excused',
    );
    assert.equal(stateData.lessonScores['ПМ26-4|2026-12-12|sql|0'], 8);
    assert.equal(stateData.homework[0].group, 'ПМ26-4');
    assert.equal(stateData.submissions[0].file.id, 'saved-file');
    assert.equal(stateData.balance, balance);
  });
  test('темы и связи материалов создаются один раз и переживают повторную загрузку', () => {
    const stateData = state();
    assert.equal(stateData.topics.length, 12);
    assert.ok(
      stateData.materials.every((m) =>
        stateData.topics.some(
          (t) => t.id === m.topicId && t.subject === m.subject,
        ),
      ),
    );
    stateData.topics[0].lecture.note = 'Комментарий преподавателя';
    stateData.topics[0].lecture.files = [{ id: 'proof' }];
    stateData.topics[0].lecture.online = true;
    stateData.topics[0].lecture.video = { id: 'video' };
    const restored = ensureAcademic(
      ensureServices(JSON.parse(JSON.stringify(stateData))),
    );
    assert.equal(restored.topics.length, 12);
    assert.equal(restored.topics[0].lecture.note, 'Комментарий преподавателя');
    assert.equal(restored.topics[0].lecture.video.id, 'video');
    assert.equal(restored.topics[0].lecture.files[0].id, 'proof');
  });
});
describe('Работы студентов', () => {
  test('статус и оценка относятся к конкретному заданию, включая повторную отправку', () => {
    const stateData = state(),
      a = { id: 'a', due: '2026-12-13' },
      b = { id: 'b', due: '2026-12-10' };
    assert.equal(
      assignmentStatus(stateData, a, '2026-12-12').label,
      'Не сдано',
    );
    assert.equal(
      assignmentStatus(stateData, b, '2026-12-12').label,
      'Просрочено',
    );
    stateData.submissions.unshift({
      id: 's1',
      assignmentId: 'a',
      status: 'pending',
    });
    assert.equal(
      assignmentStatus(stateData, a, '2026-12-14').label,
      'На проверке',
    );
    assert.equal(
      assignmentStatus(stateData, b, '2026-12-14').label,
      'Просрочено',
    );
    stateData.submissions[0].status = 'returned';
    assert.equal(
      assignmentStatus(stateData, a, '2026-12-14').label,
      'Просрочено',
    );
    stateData.submissions.unshift({
      id: 's2',
      assignmentId: 'a',
      status: 'approved',
      grade: 87,
    });
    assert.equal(assignmentStatus(stateData, a, '2026-12-14').label, 'Сдано');
    assert.equal(assignmentStatus(stateData, a, '2026-12-14').grade, 87);
  });
});
describe('Проживание', () => {
  test('счёт за месяц создаётся один раз; оплата не меняет FinCoin и не повторяется', () => {
    const stateData = state();
    assert.equal(ensureBill(stateData, '2026-12-12'), null);
    stateData.residence.stage = 'resident';
    stateData.residence.dormId = 'balt';
    const bill = ensureBill(stateData, '2026-12-12'),
      balance = stateData.balance;
    assert.equal(bill.due, '2026-12-10');
    assert.equal(ensureBill(stateData, '2026-12-25').id, bill.id);
    assert.equal(stateData.bills.length, 1);
    settleBill(stateData, bill.id, '2026-12-12');
    assert.equal(bill.status, 'paid');
    assert.equal(stateData.balance, balance);
    assert.throws(() => settleBill(stateData, bill.id, '2026-12-12'), /уже/);
    const january = ensureBill(stateData, '2027-01-01');
    assert.notEqual(january.id, bill.id);
    assert.equal(january.status, 'unpaid');
    assert.equal(stateData.bills.length, 2);
  });
});
describe('Рейтинг', () => {
  test('рейтинг меняет охват и считает текущего студента по его достижениям', () => {
    const stateData = state(),
      group = rankingRows(stateData, 'Группа'),
      stream = rankingRows(stateData, 'Поток'),
      all = rankingRows(stateData, 'Вуз');
    assert.ok(group.every((x) => x.group === 'ПМ26-4'));
    assert.ok(stream.length > group.length && all.length > stream.length);
    assert.equal(group.filter((x) => x.id === 'self').length, 1);
    assert.ok(all.every((x, k) => k === 0 || all[k - 1].score >= x.score));
    stateData.achievements = [];
    assert.equal(
      rankingRows(stateData, 'Вуз').find((x) => x.id === 'self').score,
      0,
    );
  });
});
describe('Магазин', () => {
  test('единый каталог сохраняет цены и остатки экономической модели', () => {
    const stateData = state();
    assert.equal(stateData.catalog.find((x) => x.id === 'partner').price, 850);
    assert.match(
      stateData.catalog.find((x) => x.id === 'partner').name,
      /Яндекс/,
    );
    stateData.catalog[0].stock = 3;
    ensureAcademic(stateData);
    assert.equal(stateData.catalog[0].stock, 3);
    assert.equal(stateData.catalog.length, 8);
  });
});
describe('Старые платежи', () => {
  test('ранее сохранённая оплата за месяц не превращается в повторную задолженность', () => {
    const stateData = state();
    stateData.residence.stage = 'resident';
    stateData.residence.dormId = 'balt';
    stateData.requests.push({
      id: 'old-payment',
      type: 'dorm-payment',
      period: '2026-12',
      date: '2026-12-09',
    });
    const bill = ensureBill(stateData, '2026-12-12');
    assert.equal(bill.status, 'paid');
    assert.equal(bill.paidAt, '2026-12-09');
    assert.equal(stateData.bills.length, 1);
  });
});

test('Повторная загрузка восстанавливает голос автора ровно один раз', () => {
  const campus = state();
  campus.initiatives = [
    { owner: 'student', votes: 2, voted: false },
    { votes: 0, voted: false },
  ];
  ensureAcademic(campus);
  ensureAcademic(campus);
  assert.deepEqual(
    campus.initiatives.map(({ votes, voted }) => [votes, voted]),
    [
      [3, true],
      [0, false],
    ],
  );
});
