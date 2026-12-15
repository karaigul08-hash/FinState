import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
function offlineBrowser(blockStorage = false) {
  const events = new Map(),
    storage = new Map();
  const app = { innerHTML: '' };
  const toast = { textContent: '', classList: { add() {}, remove() {} } };
  const modal = {
    open: false,
    innerHTML: '',
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
    },
    addEventListener() {},
  };
  const store = {
    getItem: (key) => storage.get(key) || null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };
  const context = {
    console,
    Intl,
    Date,
    Math,
    URL,
    setInterval() {
      return 0;
    },
    setTimeout() {
      return 0;
    },
    clearTimeout() {},
    location: { hash: '' },
    history: { pushState() {} },
    crypto: globalThis.crypto,
    document: {
      title: '',
      addEventListener(name, fn) {
        events.set(name, fn);
      },
      querySelector(selector) {
        return selector === '#app'
          ? app
          : selector === '#modal'
            ? modal
            : selector === '#toast'
              ? toast
              : null;
      },
    },
    window: { addEventListener() {}, scrollTo() {} },
  };
  for (const name of ['localStorage', 'sessionStorage'])
    Object.defineProperty(
      context,
      name,
      blockStorage
        ? {
            get() {
              throw new Error('Storage disabled');
            },
          }
        : { value: store },
    );
  return { context: vm.createContext(context), app, events, toast, modal };
}
async function click(browser, dataset) {
  const target = {
    dataset,
    matches() {
      return false;
    },
  };
  await browser.events.get('click')({
    target: { closest: () => target },
    preventDefault() {},
  });
}

test('готовый классический скрипт запускается без import, HTTP и сборщика', async () => {
  const bundle = await readFile(path.join(root, 'dist/finstate.js'), 'utf8');
  assert.doesNotMatch(bundle, /^\s*(?:import|export)\s/m);
  const b = offlineBrowser();
  vm.runInContext(bundle, b.context);
  assert.match(b.app.innerHTML, /Добро пожаловать, Алина/);
  await click(b, { action: 'role', id: 'teacher' });
  assert.match(b.app.innerHTML, /Добрый день, Алексей/);
  assert.equal(b.toast.textContent, 'Открыт кабинет преподавателя');
  await click(b, { go: 'groups' });
  assert.match(b.app.innerHTML, /ПМ26-4/);
  await click(b, { action: 'choose-group', id: 'ПМ26-5' });
  await click(b, { action: 'group-view', id: 'attendance' });
  assert.match(b.app.innerHTML, /Отсутствует по уважительной причине/);
  assert.match(b.app.innerHTML, /Иванова Анна/);
});
test('запрет browser storage не мешает старту и переключению кабинетов', async () => {
  const b = offlineBrowser(true);
  vm.runInContext(
    await readFile(path.join(root, 'dist/finstate.js'), 'utf8'),
    b.context,
  );
  assert.match(b.app.innerHTML, /Мой FinCoin/);
  await click(b, { action: 'role', id: 'teacher' });
  assert.match(b.app.innerHTML, /Кабинет преподавателя/);
});
test('HTML для локального запуска использует только существующие относительные ресурсы', async () => {
  const html = await readFile(path.join(root, 'dist/index.html'), 'utf8');
  assert.doesNotMatch(html, /type=["']module["']/);
  for (const [, url] of html.matchAll(/(?:src|href)=["']([^"']+)["']/g)) {
    if (url.startsWith('#')) continue;
    assert.ok(!url.startsWith('/') && !url.includes('://'), url);
    await access(path.join(root, 'dist', url));
  }
  const entry = await readFile(path.join(root, 'index.html'), 'utf8');
  assert.match(entry, /\.\/dist\/index\.html/);
  const bat = await readFile(path.join(root, 'Start-FinState.bat'), 'utf8');
  assert.match(bat, /%~dp0dist\\index\.html/);
  assert.doesNotMatch(bat, /node|npm|\/Users\//);
});

test('обновлённые разделы обеих ролей открываются в офлайн-сборке', async () => {
  const b = offlineBrowser();
  vm.runInContext(
    await readFile(path.join(root, 'dist/finstate.js'), 'utf8'),
    b.context,
  );
  for (const page of [
    'profile',
    'assistant',
    'schedule',
    'messenger',
    'learning',
    'career',
    'office',
    'shop',
    'dorm',
    'campus',
    'initiatives',
    'ethics',
    'support',
  ]) {
    await click(b, { go: page });
    assert.match(b.app.innerHTML, /<main/);
    assert.doesNotMatch(
      b.app.innerHTML,
      /Внешняя языковая модель не подключена|В реальные службы университета|Учебный прототип/,
    );
  }
  await click(b, { action: 'role', id: 'teacher' });
  for (const page of [
    'profile',
    'assistant',
    'schedule',
    'messenger',
    'groups',
    'disciplines',
    'reviews',
    'initiatives',
    'ethics',
    'support',
  ]) {
    await click(b, { go: page });
    assert.match(b.app.innerHTML, /<main/);
  }
  await click(b, { go: 'ethics' });
  assert.equal(
    (b.app.innerHTML.match(/class="card value-card"/g) || []).length,
    10,
  );
  assert.doesNotMatch(
    b.app.innerHTML,
    /data-action="calculator"|Три уровня проверки/,
  );
});
test('ведомости и журналы разных групп сохраняются раздельно', async () => {
  const b = offlineBrowser();
  vm.runInContext(
    await readFile(path.join(root, 'dist/finstate.js'), 'utf8'),
    b.context,
  );
  await click(b, { action: 'role', id: 'teacher' });
  await click(b, { action: 'choose-group', id: 'ПМ26-5' });
  await click(b, { action: 'group-view', id: 'grades' });
  b.events.get('change')({
    target: {
      matches() {
        return false;
      },
      closest() {
        return null;
      },
      dataset: { groupGrade: '0' },
      value: '82',
    },
  });
  await click(b, { action: 'choose-group', id: 'ПМ26-6' });
  await click(b, { action: 'group-view', id: 'grades' });
  assert.doesNotMatch(b.app.innerHTML, /value="82"/);
  await click(b, { action: 'choose-group', id: 'ПМ26-5' });
  await click(b, { action: 'group-view', id: 'grades' });
  assert.match(b.app.innerHTML, /value="82"/);
  await click(b, { action: 'group-view', id: 'attendance' });
  b.events.get('change')({
    target: {
      matches() {
        return false;
      },
      closest() {
        return null;
      },
      dataset: { groupAttendance: '0' },
      value: 'excused',
    },
  });
  await click(b, { action: 'group-view', id: 'attendance' });
  assert.match(b.app.innerHTML, /value="excused" selected/);
});

test('дисциплина открывается страницей курса; неделя и месяц сохраняют свой вид', async () => {
  const b = offlineBrowser();
  vm.runInContext(
    await readFile(path.join(root, 'dist/finstate.js'), 'utf8'),
    b.context,
  );
  await click(b, { action: 'subject', id: 'python' });
  assert.match(b.app.innerHTML, /Содержание курса/);
  assert.match(b.app.innerHTML, /РПД, регламент/);
  assert.equal(b.modal.open, false);
  await click(b, { action: 'course-unit', id: 'python-topic-3|lecture' });
  assert.match(b.app.innerHTML, /Pandas/);
  await click(b, { go: 'schedule' });
  await click(b, { action: 'calendar', id: 'week' });
  assert.match(b.app.innerHTML, /week-note/);
  await click(b, { action: 'calendar', id: 'month' });
  await click(b, { action: 'day', id: '2026-12-12' });
  assert.match(b.app.innerHTML, /month-grid/);
  assert.equal(b.modal.open, true);
  assert.match(b.modal.innerHTML, /Вернуться к месяцу/);
});
test('каталог не делит Яндекс на отдельный блок и нет внешних ссылок на вуз', async () => {
  const b = offlineBrowser();
  vm.runInContext(
    await readFile(path.join(root, 'dist/finstate.js'), 'utf8'),
    b.context,
  );
  await click(b, { go: 'shop' });
  assert.match(b.app.innerHTML, /Яндекс Практикум/);
  assert.doesNotMatch(b.app.innerHTML, /Внешние программы|Бесплатно/);
  for (const page of ['dorm', 'learning', 'support']) {
    await click(b, { go: page });
    assert.doesNotMatch(b.app.innerHTML, /href="https:\/\/[^" ]*fa\.ru/);
  }
});

test('навык сохраняется без описания, ссылки и вложения и переживает повторный запуск', async () => {
  const bundle = await readFile(path.join(root, 'dist/finstate.js'), 'utf8'),
    b = offlineBrowser();
  b.context.FormData = class {
    constructor(form) {
      this.values = form.values;
    }
    get(name) {
      return this.values[name] ?? null;
    }
    has(name) {
      return name in this.values;
    }
  };
  vm.runInContext(bundle, b.context);
  const form = {
    id: 'skill-form',
    dataset: { id: '' },
    values: { name: '  Git и ветки  ', level: 'Средний' },
    querySelector() {
      return null;
    },
  };
  await b.events.get('submit')({ preventDefault() {}, target: form });
  const saved = JSON.parse(
    b.context.localStorage.getItem('finstate-campus-v1'),
  ).profile.extraSkills.find((x) => x.name === 'Git и ветки');
  assert.ok(saved);
  assert.equal(saved.description, '');
  assert.equal(saved.proof, '');
  assert.equal(saved.file ?? null, null);
  assert.equal(saved.status, 'declared');
  vm.runInContext(bundle, b.context);
  await click(b, { go: 'profile' });
  await click(b, { action: 'tab', key: 'profile', id: 'Навыки' });
  assert.match(b.app.innerHTML, /Git и ветки/);
});

test('офлайн-шрифты Open Sans и Golos содержат данные и сопровождаются лицензиями', async () => {
  for (const name of ['OpenSans', 'GolosText']) {
    const font = await readFile(
      path.join(root, `dist/assets/fonts/${name}.ttf`),
    );
    assert.equal(font.readUInt32BE(0), 0x00010000);
    assert.ok(font.length > 100000);
    assert.match(
      await readFile(
        path.join(root, `dist/assets/fonts/${name}-OFL.txt`),
        'utf8',
      ),
      /SIL OPEN FONT LICENSE/,
    );
  }
});
