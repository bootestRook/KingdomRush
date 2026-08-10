import { expect, test } from '@playwright/test';

test('1080×1920 逻辑画布在竖屏视口中正确挂载', async ({ page }) => {
  const runtimeErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') runtimeErrors.push(message.text());
  });
  page.on('pageerror', (error) => runtimeErrors.push(error.message));

  await page.goto('/');

  const canvas = page.locator('#game-root canvas');
  await expect(canvas).toBeVisible();
  const canvasBox = await canvas.boundingBox();

  expect(canvasBox).not.toBeNull();
  expect((canvasBox?.width ?? 0) / (canvasBox?.height ?? 1)).toBeCloseTo(
    9 / 16,
    2,
  );
  expect(runtimeErrors).toEqual([]);
});

test('新地图塔基坐标下，三选一、建造、迁移和拆除确认可用', async ({ page }) => {
  test.setTimeout(180_000);
  const runtimeErrors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') runtimeErrors.push(message.text());
  });
  page.on('pageerror', (error) => runtimeErrors.push(error.message));

  await page.goto('/');
  await expect(page.getByTestId('wave-status')).toContainText('01', {
    timeout: 15_000,
  });
  await expect(page.getByTestId('tower-capacity')).toContainText('0 / 2');
  await expect(page.getByTestId('weapon-bd-status')).toContainText('1级');
  await expect(page.getByTestId('weapon-bd-status')).toContainText(/\d+\/30/);
  await expect(page.getByText('1-1 埃拉西亚荒漠')).toBeVisible();
  await expect(page.locator('.battle-time')).toHaveText(/^\d{2}:\d{2}$/);
  await expect(page.getByTestId('experience-level')).toHaveText('1级');
  await expect(page.getByTestId('player-level')).toHaveCount(0);
  await expect(page.locator('.bd-slot')).toHaveCount(4);
  await expect(page.getByText('本局BD')).toHaveCount(0);
  await expect(page.getByTestId('battle-phase')).toHaveCount(0);
  await page.waitForTimeout(4_500);
  await page.getByRole('button', { name: '开启1.5倍速' }).click();
  const activeSpeedButton = page.getByRole('button', { name: '关闭1.5倍速' });
  await expect(activeSpeedButton).toHaveClass(/active/);
  await expect(activeSpeedButton).toBeVisible();
  await page.screenshot({
    path: 'artifacts/test-results/portrait-speed-active.png',
  });
  const weaponBdStatus = page.getByTestId('weapon-bd-status');
  const weaponBdBox = await weaponBdStatus.boundingBox();
  expect(weaponBdBox).not.toBeNull();
  if (!weaponBdBox) throw new Error('未获得枪械 BD 展示区域尺寸');
  await page.mouse.move(
    weaponBdBox.x + weaponBdBox.width / 2,
    weaponBdBox.y + weaponBdBox.height / 2,
  );
  await page.mouse.down();
  const weaponRangeDisplay = page.getByTestId('weapon-range-display');
  await expect(weaponRangeDisplay).toBeVisible();
  await expect(weaponRangeDisplay).toContainText('1500');
  await page.screenshot({
    path: 'artifacts/test-results/portrait-weapon-range.png',
  });
  await page.mouse.up();
  await expect(weaponRangeDisplay).toHaveCount(0);
  await page.getByRole('button', { name: '关闭1.5倍速' }).click();
  await page.waitForTimeout(8_000);
  await page.getByRole('button', { name: '查看战斗统计' }).click();
  await expect(page.getByRole('dialog', { name: '战斗统计' })).toContainText(
    '枪械总伤害',
  );
  await expect(page.locator('.damage-stat-percentage')).toHaveCount(1);
  await expect(page.locator('.damage-stat-percentage')).toContainText('%');
  await page.screenshot({ path: 'artifacts/test-results/portrait-stats.png' });
  await page.getByRole('button', { name: '关闭战斗统计' }).click();
  await page.screenshot({
    path: 'artifacts/test-results/portrait-spawn-spacing.png',
  });
  await page.getByRole('button', { name: '暂停游戏' }).click();
  const pauseDialog = page.getByRole('dialog', { name: '战斗暂停' });
  await expect(pauseDialog).toBeVisible();
  await page.screenshot({ path: 'artifacts/test-results/portrait-pause.png' });
  await pauseDialog.getByRole('button', { name: '继续战斗' }).click();
  await page.getByRole('button', { name: '开启1.5倍速' }).click();

  const canvas = page.locator('#game-root canvas');
  const canvasBox = await canvas.boundingBox();
  expect(canvasBox).not.toBeNull();
  if (!canvasBox) throw new Error('未获得战场画布尺寸');

  await page.mouse.click(
    canvasBox.x + (429 / 1080) * canvasBox.width,
    canvasBox.y + (581 / 1920) * canvasBox.height,
  );
  await expect(page.getByLabel('塔基建造')).toContainText('升级后选择');
  await expect(page.getByRole('dialog', { name: '选择强化' })).toBeVisible({
    timeout: 120_000,
  });
  await expect(page.locator('.skill-banner')).toHaveText('选择新能力');
  await expect(
    page.locator('.upgrade-card-head').filter({ hasText: '枪械技能' }).first(),
  ).toBeVisible();
  await expect(
    page
      .locator('.upgrade-card-head')
      .filter({ hasText: '获得新建筑' })
      .first(),
  ).toBeVisible();
  await expect(page.getByTestId('upgrade-tower-capacity')).toContainText(
    '0 / 3',
  );
  await expect(page.getByRole('button', { name: '继续战斗' })).toBeVisible();
  await expect(page.getByTestId('battle-phase')).toHaveCount(0);
  await page.screenshot({
    path: 'artifacts/test-results/portrait-upgrade.png',
  });
  const unlockChoice = page
    .locator('.affix-choice')
    .filter({ hasText: '解锁·' })
    .first();
  await expect(unlockChoice).toBeVisible();
  await unlockChoice.click();
  await expect(page.getByRole('button', { name: '暂停游戏' })).toBeVisible();
  await expect(page.locator('.bd-slot')).toHaveCount(4);
  await expect(page.locator('.bd-slot img')).toHaveCount(1);
  await expect(page.locator('.bd-level-badge')).toHaveCount(1);

  await page.mouse.click(
    canvasBox.x + (429 / 1080) * canvasBox.width,
    canvasBox.y + (581 / 1920) * canvasBox.height,
  );
  const buildPanel = page.getByLabel('塔基建造');
  const unlockedTowerOption = buildPanel.locator('.tower-option.unlocked');
  await expect(buildPanel.locator('.tower-option')).toHaveCount(4);
  await expect(unlockedTowerOption).toHaveCount(1);
  await expect(unlockedTowerOption).toHaveAttribute('data-slot-index', '1');
  await page.screenshot({
    path: 'artifacts/test-results/portrait-build-wheel.png',
  });
  await unlockedTowerOption.click();
  const towerActionPanel = page.getByLabel('防御塔操作');
  await expect(towerActionPanel).toBeVisible();
  const towerActionButtons = towerActionPanel.locator('.tower-action-option');
  await expect(towerActionButtons).toHaveCount(2);
  await expect(
    towerActionPanel.locator('.tower-upgrade-button img'),
  ).toHaveAttribute('src', '/assets/ui/tower-actions/upgrade.png');
  await expect(
    towerActionPanel.locator('.tower-sell-button img'),
  ).toHaveAttribute('src', '/assets/ui/tower-actions/demolish.png');
  await expect(
    towerActionPanel.getByRole('button', { name: '升级（预留）' }),
  ).toBeDisabled();
  const upgradeBox = await towerActionPanel
    .getByRole('button', { name: '升级（预留）' })
    .boundingBox();
  const sellBox = await towerActionPanel
    .getByRole('button', { name: '拆除' })
    .boundingBox();
  expect(upgradeBox).not.toBeNull();
  expect(sellBox).not.toBeNull();
  if (!upgradeBox || !sellBox) throw new Error('未获得防御塔操作按钮位置');
  expect(upgradeBox.x).toBeLessThan(sellBox.x);
  await expect(page.getByTestId('tower-capacity')).toContainText('1 / 3');
  await page.screenshot({
    path: 'artifacts/test-results/portrait-tower-built.png',
  });
  await page.waitForTimeout(5_000);
  await page.screenshot({
    path: 'artifacts/test-results/portrait-tower-attack.png',
  });

  await page.mouse.click(
    canvasBox.x + (422 / 1080) * canvasBox.width,
    canvasBox.y + (870 / 1920) * canvasBox.height,
  );
  await expect(page.getByLabel('塔基建造')).toBeVisible();
  await expect(page.getByLabel('防御塔操作')).toHaveCount(0);
  const buildWheel = page.locator('.build-wheel-ui');
  await page.mouse.click(
    canvasBox.x + (685 / 1080) * canvasBox.width,
    canvasBox.y + (934 / 1920) * canvasBox.height,
  );
  await expect
    .poll(async () =>
      buildWheel.evaluate((element) =>
        Number.parseFloat(
          element.ownerDocument.defaultView?.getComputedStyle(element).left ??
            '0',
        ),
      ),
    )
    .toBeGreaterThan(300);
  await page.screenshot({
    path: 'artifacts/test-results/portrait-empty-spot-hit.png',
  });
  await page.mouse.click(
    canvasBox.x + (100 / 1080) * canvasBox.width,
    canvasBox.y + (650 / 1920) * canvasBox.height,
  );
  await expect(page.getByLabel('防御塔操作')).toHaveCount(0);
  await page.screenshot({
    path: 'artifacts/test-results/portrait-selection-dismissed.png',
  });

  await page.mouse.click(
    canvasBox.x + (429 / 1080) * canvasBox.width,
    canvasBox.y + (581 / 1920) * canvasBox.height,
  );
  await expect(page.getByLabel('防御塔操作')).toBeVisible();
  await expect(page.getByRole('button', { name: '暂停游戏' })).toBeVisible();

  await page.mouse.move(
    canvasBox.x + (429 / 1080) * canvasBox.width,
    canvasBox.y + (581 / 1920) * canvasBox.height,
  );
  await page.mouse.down();
  await page.waitForTimeout(180);
  await page.mouse.up();
  await expect(page.getByRole('button', { name: '暂停游戏' })).toBeVisible();
  await expect(page.getByLabel('防御塔操作')).toBeVisible();

  await page.mouse.move(
    canvasBox.x + (429 / 1080) * canvasBox.width,
    canvasBox.y + (581 / 1920) * canvasBox.height,
  );
  await page.mouse.down();
  await page.mouse.move(
    canvasBox.x + (469 / 1080) * canvasBox.width,
    canvasBox.y + (581 / 1920) * canvasBox.height,
    { steps: 2 },
  );
  await expect(page.getByRole('button', { name: '继续战斗' })).toBeVisible({
    timeout: 1_000,
  });
  const dragPausedTime = await page.locator('.battle-time').textContent();
  await page.waitForTimeout(500);
  await expect(page.locator('.battle-time')).toHaveText(dragPausedTime ?? '');
  await page.mouse.up();
  await expect(page.getByLabel('塔基建造')).toHaveCount(0);

  await page.mouse.move(
    canvasBox.x + (429 / 1080) * canvasBox.width,
    canvasBox.y + (581 / 1920) * canvasBox.height,
  );
  await page.mouse.down();
  await page.waitForTimeout(500);
  await expect(page.getByRole('button', { name: '继续战斗' })).toBeVisible();
  await expect(page.getByLabel('防御塔操作')).toHaveCount(0);
  await page.mouse.move(
    canvasBox.x + (422 / 1080) * canvasBox.width,
    canvasBox.y + (870 / 1920) * canvasBox.height,
    { steps: 5 },
  );
  await page.screenshot({
    path: 'artifacts/test-results/portrait-tower-dragging.png',
  });
  await page.mouse.up();
  await expect(page.getByLabel('防御塔操作')).toBeVisible();
  await expect(page.getByRole('button', { name: '暂停游戏' })).toBeVisible();
  await page.screenshot({
    path: 'artifacts/test-results/portrait-tower-dragged.png',
  });

  await page.mouse.move(
    canvasBox.x + (422 / 1080) * canvasBox.width,
    canvasBox.y + (870 / 1920) * canvasBox.height,
  );
  await page.mouse.down();
  await page.waitForTimeout(500);
  await expect(page.getByRole('button', { name: '暂停游戏' })).toBeVisible();
  await page.mouse.up();
  await page.screenshot({
    path: 'artifacts/test-results/portrait-tower-drag-cooldown.png',
  });
  await page.getByRole('button', { name: '拆除' }).click();
  const sellDialog = page.getByRole('dialog', { name: '确认拆除防御塔' });
  await expect(sellDialog).toBeVisible();
  await page.screenshot({
    path: 'artifacts/test-results/portrait-tower-sell-confirm.png',
  });
  await sellDialog.getByRole('button', { name: '确认拆除' }).click();
  await expect(page.getByLabel('防御塔操作')).toHaveCount(0);
  await page.screenshot({
    path: 'artifacts/test-results/portrait-battle.png',
  });
  expect(runtimeErrors).toEqual([]);
});

test('四个竖屏视口均保持战场比例和 HUD 可读', async ({ page }) => {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 540, height: 960 },
    { width: 768, height: 1024 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const canvas = page.locator('#game-root canvas');
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect((box?.width ?? 0) / (box?.height ?? 1)).toBeCloseTo(9 / 16, 2);
    await expect(page.getByTestId('wall-status')).toContainText('1000');
  }
});
