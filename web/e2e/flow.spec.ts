import { expect } from '@playwright/test';
import { seedRoom } from './seed';
import { test } from './test';

const SHOTS = 'screenshots';

test.use({ viewport: { width: 390, height: 844 } });

test('방 만들기부터 되찾기까지', async ({ page, browser }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '양떼 방 만들기' }).click();
  await page.getByLabel('방 이름').fill('새해 방');
  await page.screenshot({ path: `${SHOTS}/create-room.png` });
  await page.getByRole('button', { name: '만들기', exact: true }).dblclick();
  await expect(page.getByRole('heading', { name: '새해 방' })).toBeVisible();
  await expect(page.getByText('아직 아무도 없어요')).toBeVisible();
  const roomUrl = page.url();
  expect(roomUrl).toMatch(/\/r\/[A-Za-z0-9]{12}$/);

  await page.getByRole('button', { name: '나도 양 넣기' }).click();
  await page.getByRole('button', { name: '이미 양이 있어요' }).click();
  await page.screenshot({ path: `${SHOTS}/join.png` });
  await page.getByLabel('닉네임').fill('선장');
  await page.getByLabel('매일 할 목표').fill('운동');
  await page.getByRole('button', { name: '양 넣기', exact: true }).dblclick();
  await expect(page.getByText(/나만 보는 링크예요/)).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/recovery-link.png` });

  // 복사하지 않고는 Esc를 여러 번 눌러도 그냥 닫히지 않는다
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
  await expect(page.getByText(/아직 복사하지 않았어요/)).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/recovery-link-ask.png` });
  await page.getByRole('button', { name: '되찾기 링크 복사' }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link.startsWith(`${roomUrl}#key=`)).toBe(true);
  await page.getByRole('button', { name: '들판으로 가기' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // 버튼이 비활성화되기 전에 연달아 누른다
  let checkins = 0;
  page.on('request', (request) => {
    if (request.url().endsWith('/checkin')) checkins++;
  });
  await page
    .getByRole('button', { name: '오늘 했어요' })
    .evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
  await expect(page.getByRole('button', { name: '오늘은 끝!' })).toBeDisabled();
  expect(checkins).toBe(1);
  await page.screenshot({ path: `${SHOTS}/checked-in.png` });
  await page.reload();
  await expect(page.getByRole('button', { name: '오늘은 끝!' })).toBeDisabled();

  // 쿠키가 없는 다른 브라우저
  const other = await browser.newContext();
  const phone = await other.newPage();
  await phone.goto(roomUrl);
  await expect(
    phone.getByRole('button', { name: '나도 양 넣기' }),
  ).toBeVisible();
  // 이미 방을 보고 있는 탭에 되찾기 링크를 넣는다
  await phone.goto(link);
  await expect(phone.getByRole('button', { name: '오늘은 끝!' })).toBeVisible();
  expect(phone.url()).toBe(roomUrl);
  await other.close();
});

test('다른 양이 있으면 바꿀지 물어본다', async ({ page }) => {
  const { code, token } = await seedRoom(3);
  await page.goto(`/r/${code}`);
  await page.getByRole('button', { name: '나도 양 넣기' }).click();
  await page.getByLabel('닉네임').fill('선장');
  await page.getByLabel('매일 할 목표').fill('운동');
  await page.getByRole('button', { name: '양 넣기', exact: true }).click();
  await page.getByRole('button', { name: '되찾기 링크 복사' }).click();
  await page.getByRole('button', { name: '들판으로 가기' }).click();
  const mine = page.locator('.flock li', {
    has: page.getByText('나', { exact: true }),
  });
  await expect(mine).toContainText('운동');

  await page.goto(`/r/${code}#key=${token}`);
  await expect(page.getByText('지금 양 대신 바꿀까요?')).toBeVisible();
  expect(page.url()).not.toContain('#');
  await page.screenshot({ path: `${SHOTS}/replace.png` });
  await page.getByRole('button', { name: '그대로 둘게요' }).click();
  await expect(mine).toContainText('운동');

  await page.goto(`/r/${code}#key=${token}`);
  await page.getByRole('button', { name: '바꿀게요' }).click();
  await expect(mine).toContainText('책 10쪽');
});

test('5명이 찬 방은 구경만 한다. 자리는 새로고침해도 같다', async ({
  page,
}) => {
  const { code } = await seedRoom(5);
  const places = () =>
    page
      .locator('.flock li')
      .evaluateAll((items) =>
        items.map((item) => [
          item.textContent,
          item.querySelector('img')!.style.cssText,
        ]),
      );
  await page.goto(`/r/${code}`);
  await expect(page.getByText(/구경만 할 수 있어요/)).toBeVisible();
  const before = await places();
  expect(before).toHaveLength(5);
  for (let i = 0; i < 3; i++) {
    await page.reload();
    await expect(page.locator('.flock li')).toHaveCount(5);
    expect(await places()).toEqual(before);
  }
  await page.screenshot({ path: `${SHOTS}/full.png` });
});

test('없는 방', async ({ page }) => {
  await page.goto('/r/nope');
  await expect(page.getByText('없는 방이에요')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/no-room.png` });
});
