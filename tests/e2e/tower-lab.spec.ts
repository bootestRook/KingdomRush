import { expect, test } from '@playwright/test';

test('防御塔动作实验室可切塔、转向、拖动目标并触发特效', async ({ page }) => {
  const runtimeErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') runtimeErrors.push(message.text());
  });
  page.on('pageerror', (error) => runtimeErrors.push(error.message));

  await page.goto('/tower-lab');
  await expect(
    page.getByRole('heading', { name: '防御塔动作实验室' }),
  ).toBeVisible();
  await expect(page.locator('#tower-lab-game canvas')).toBeVisible();
  await page
    .locator('#tower-lab-game canvas')
    .screenshot({ path: 'artifacts/test-results/tower-lab-canvas.png' });
  await expect(
    page.getByRole('button', { name: '选择矮人炮塔' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: '矮人炮塔' })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByRole('button', { name: '选择燃油塔' })).toBeEnabled();

  const researchTowers = [
    ['矮人炮塔', '研究样例：矮人炮塔固定塔基 + 五方向炮台动作 + 八方向', '1 / 45', true],
    ['燃油塔', '研究样例：固定塔基 + 五方向炮台 + 45 帧原始攻击动作', '1 / 45', true],
    ['冰封塔', '研究样例：精灵观星者塔基 + 正/背面施法动作；仅播放动作，不索敌转向', '1 / 45', false],
    ['引雷塔', '研究样例：奥术法师塔基 + 五层施法动作；仅播放动作，不索敌转向', '1 / 45', false],
    ['量子塔', '研究样例：诡术魔导师塔基 + 正/背面施法动作；仅播放动作，不索敌转向', '1 / 45', false],
  ] as const;
  for (const [tower, note, frameCount, canAim] of researchTowers) {
    await page.getByRole('button', { name: `选择${tower}` }).click();
    await expect(page.getByRole('heading', { name: tower })).toBeVisible();
    await expect(page.getByText(note)).toBeVisible();
    await expect(page.getByText(frameCount)).toBeVisible({ timeout: 30_000 });
    if (canAim) {
      await page.getByLabel('防御塔角度').fill('270');
      await expect(page.getByLabel('防御塔角度')).toHaveValue('270');
    } else {
      await expect(page.getByLabel('防御塔角度')).toBeDisabled();
    }
    await page.getByRole('button', { name: '播放攻击' }).click();
  }

  await page.getByRole('button', { name: '选择燃油塔' }).click();
  await expect(
    page.getByText('研究样例：固定塔基 + 五方向炮台 + 45 帧原始攻击动作'),
  ).toBeVisible();
  await expect(page.getByText('1 / 45')).toBeVisible();
  await page.getByLabel('防御塔角度').fill('270');
  await expect(page.getByLabel('防御塔角度')).toHaveValue('270');
  await page.getByRole('button', { name: '播放攻击' }).click();
  await page.waitForTimeout(520);
  await page.locator('#tower-lab-game canvas').screenshot({
    path: 'artifacts/test-results/tower-lab-extracted-flamespitter.png',
  });

  await page.getByRole('button', { name: '选择引雷塔' }).click();
  await expect(page.getByRole('heading', { name: '引雷塔' })).toBeVisible();
  await expect(
    page.getByText('研究样例：奥术法师塔基 + 五层施法动作；仅播放动作，不索敌转向'),
  ).toBeVisible();
  await expect(page.getByText('1 / 45')).toBeVisible();
  await page.getByRole('button', { name: '播放攻击' }).click();
  await page.waitForTimeout(520);
  await page.locator('#tower-lab-game canvas').screenshot({
    path: 'artifacts/test-results/tower-lab-research-arcane.png',
  });

  await page.getByRole('button', { name: '选择矮人炮塔' }).click();
  await expect(page.getByRole('heading', { name: '矮人炮塔' })).toBeVisible();
  await expect(
    page.getByText('研究样例：矮人炮塔固定塔基 + 五方向炮台动作 + 八方向'),
  ).toBeVisible();
  await page.getByLabel('防御塔角度').fill('180');
  await expect(page.getByLabel('防御塔角度')).toHaveValue('180');
  await page.getByRole('button', { name: '选择冰封塔' }).click();
  await expect(page.getByRole('heading', { name: '冰封塔' })).toBeVisible();
  await page.getByRole('button', { name: '播放攻击' }).click();
  await page.getByRole('button', { name: '范围' }).click();
  await page.getByRole('button', { name: '触发 范围' }).click();
  const canvas = page.locator('#tower-lab-game canvas');
  await page.waitForTimeout(120);
  await canvas.screenshot({
    path: 'artifacts/test-results/tower-lab-effect-canvas.png',
  });

  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  if (!box) throw new Error('未获得实验室画布尺寸');
  await page.mouse.move(
    box.x + (690 / 960) * box.width,
    box.y + (385 / 720) * box.height,
  );
  await page.mouse.down();
  await page.mouse.move(
    box.x + (760 / 960) * box.width,
    box.y + (260 / 720) * box.height,
    { steps: 4 },
  );
  await page.mouse.up();

  await page.screenshot({ path: 'artifacts/test-results/tower-lab-ice.png' });
  expect(runtimeErrors).toEqual([]);
});
