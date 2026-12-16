import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openCampus, save } from '../helpers/browser.mjs';

test('Траектория открывает каталог, после выхода можно продолжить со второго модуля', async (t) => {
  const page = await openCampus(t);
  await page.locator('[data-action=trajectory]').first().click();
  await page.getByText('Выбрать курс', { exact: true }).click();
  assert.equal(await page.locator('dialog').isVisible(), false);
  await page.locator('[data-action=enroll][data-id=c1]').click();
  await page.locator('[name=consent]').check();
  await save(page);
  await page.getByText('Продолжить', { exact: true }).click();
  await page
    .locator('[name=reflection]')
    .fill('Объединил таблицы и проверил строки');
  await save(page);
  await page.getByText('Завершить курс', { exact: true }).click();
  await save(page);
  await page.getByText('Участие завершено', { exact: true }).waitFor();
  await page.getByText('Возобновить', { exact: true }).first().click();
  await page.getByText('Продолжить', { exact: true }).click();
  await page.getByText('2 / 4 модуля', { exact: true }).waitFor();
});
test('Автор публикует инициативу и сохраняет один голос после перезагрузки', async (t) => {
  const page = await openCampus(t, 'initiatives');
  await page.locator('[data-action=new-initiative]').click();
  await page.locator('[name=title]').fill('Клуб робототехники');
  await page
    .locator('dialog textarea[name=description]')
    .fill('Собирать роботов в лаборатории');
  await page.locator('[name=source]').fill('Опрос группы');
  await save(page);
  await page.reload();
  const idea = page
    .locator('article')
    .filter({ hasText: 'Клуб робототехники' });
  assert.match(await idea.innerText(), /Голосов: 1\s+Вы поддержали/);
  assert.equal(await idea.locator('[data-action=vote]').count(), 0);
});
test('Студент добавляет навык без вложений и видит его при повторном входе', async (t) => {
  const page = await openCampus(t, 'profile');
  const skills = page.getByRole('tab', { name: 'Навыки', exact: true });
  await skills.click();
  await page.getByText('Добавить навык', { exact: true }).click();
  await page.locator('[name=name]').fill('TypeScript');
  await save(page);
  await page.reload();
  await skills.click();
  await page.getByRole('heading', { name: 'TypeScript' }).waitFor();
});
test('Задание из недельного расписания сохраняет текст и выбранную дату', async (t) => {
  const page = await openCampus(t, 'schedule');
  await page.getByText('Неделя', { exact: true }).click();
  const note = page.locator('.week-note').first();
  await note.click();
  await page.locator('[name=text]').fill('Решить задачу 12');
  const due = '2030-04-15';
  await page.locator('[name=due]').fill(due);
  await save(page);
  await note.click();
  assert.equal(
    await page.locator('[name=text]').inputValue(),
    'Решить задачу 12',
  );
  assert.equal(await page.locator('[name=due]').inputValue(), due);
});

test('Покупка модуля списывает FC один раз и открывает материал после перезагрузки', async (t) => {
  const page = await openCampus(t, 'shop');
  await page.locator('[data-action=buy][data-id=module]').click();
  await page.locator('[name=confirm]').check();
  await save(page);
  await page
    .getByRole('heading', { name: 'Мои покупки', exact: true })
    .waitFor();
  await page.locator('[data-action=purchase-details]').first().click();
  await page
    .getByRole('heading', { name: 'Анализ таблицы', exact: true })
    .waitFor();
  await page
    .locator('dialog')
    .screenshot({ path: '/tmp/finstate-purchase.png' });
  await page
    .locator('[name=reflection]')
    .fill('Проверил типы и удалил дубликаты');
  await save(page);
  await page.goto(new URL('../../dist/index.html#shop', import.meta.url).href);
  await page.reload();
  const item = page
    .locator('.section-card')
    .filter({ hasText: 'Анализ таблиц и подготовка презентаций' });
  assert.equal(
    await item.getByRole('button', { name: 'Купить', exact: true }).count(),
    0,
  );
  await item.getByRole('button', { name: 'Открыть курс', exact: true }).click();
  await page
    .getByRole('heading', { name: 'Сводные показатели', exact: true })
    .waitFor();
});

test('Книги покупаются один раз, каталог не показывает остатки и старые лимиты', async (t) => {
  const page = await openCampus(t, 'shop');
  assert.doesNotMatch(
    await page.locator('#content').innerText(),
    /Осталось|за семестр|В пределах наличия/,
  );
  await page.locator('[data-action=buy][data-id=books]').click();
  await page.locator('[name=confirm]').check();
  await save(page);
  await page.getByRole('tab', { name: 'Каталог', exact: true }).click();
  const book = page
    .locator('.section-card')
    .filter({ hasText: 'Электронные и аудиокниги' });
  assert.equal(await book.locator('[data-action=buy]').count(), 0);
  await book
    .getByRole('button', { name: 'Открыть покупку', exact: true })
    .click();
  await page
    .getByRole('heading', { name: 'Полученный бонус', exact: true })
    .waitFor();
  await page.reload();
  assert.equal(
    await page.locator('[data-action=buy][data-id=books]').count(),
    0,
  );
});
