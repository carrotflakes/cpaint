import { test, expect, Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.click('button:has-text("400 x 400 px")');
  await expect(page.locator('canvas').first()).toBeVisible();
});

async function canvasCenter(page: Page) {
  const box = (await page.locator('canvas').first().boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function drawLine(page: Page) {
  const { x, y } = await canvasCenter(page);
  await page.mouse.move(x - 50, y);
  await page.mouse.down();
  await page.mouse.move(x + 50, y, { steps: 10 });
  await page.mouse.up();
}

const undo = (page: Page) => page.locator('[title="Undo"]');
const redo = (page: Page) => page.locator('[title="Redo"]');

test('shortcuts do not fire while editing the file name', async ({ page }) => {
  await drawLine(page);
  await expect(undo(page)).toHaveAttribute('data-enabled', 'true');

  await page.click('[title="Click to edit name"]');
  const input = page.locator('input').first();
  await input.fill('');
  await input.pressSequentially('fe');
  await expect(input).toHaveValue('fe');
  await input.press('Control+z');

  await expect(page.locator('[title="Brush"]')).toHaveAttribute('data-selected', 'true');
  await expect(page.locator('[title="Eraser"]')).toHaveAttribute('data-selected', 'false');
  await expect(undo(page)).toHaveAttribute('data-enabled', 'true');
  await expect(redo(page)).toHaveAttribute('data-enabled', 'false');

  // The shortcuts work again once the field is closed
  await input.press('Escape');
  await expect(input).toBeHidden();
  await page.keyboard.press('f');
  await expect(page.locator('[title="Fill"]')).toHaveAttribute('data-selected', 'true');
});

for (const mod of ['Control', 'Meta']) {
  test(`${mod} works for undo, redo and save`, async ({ page }) => {
    await drawLine(page);
    await page.keyboard.press(`${mod}+z`);
    await expect(undo(page)).toHaveAttribute('data-enabled', 'false');
    await page.keyboard.press(`${mod}+Shift+z`);
    await expect(undo(page)).toHaveAttribute('data-enabled', 'true');
    await expect(redo(page)).toHaveAttribute('data-enabled', 'false');

    await expect(page.locator('[title="Save (unsaved changes)"]')).toBeVisible();
    await page.keyboard.press(`${mod}+s`);
    await expect(page.locator('[title="Save"]')).toBeVisible();
  });
}

// Indexes follow the order in BrushSelector
for (const [name, index] of [['hard', 1], ['particle1', 2], ['particle3', 4]] as const) {
  test(`cursor circle matches the ${name} brush`, async ({ page }) => {
    await page.click('[title="Brush"]');
    await page.click('[title="Brush type"]');
    await page.locator('button:has(canvas)').nth(index).click();
    await page.click('[title="Brush"]');

    await drawLine(page);
    const { x, y } = await canvasCenter(page);
    await page.mouse.move(x, y);
    const r = Number(await page.getByTestId('cursor-indicator').getAttribute('r'));

    // Count the painted (dark) pixels across the middle of the line
    const thickness = await page.locator('canvas').first().evaluate((el) => {
      const canvas = el as HTMLCanvasElement;
      const { data } = canvas.getContext('2d')!.getImageData(canvas.width / 2, 0, 1, canvas.height);
      let n = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 0 && data[i] < 128) n++;
      return n;
    });
    expect(Math.abs(thickness - r * 2)).toBeLessThanOrEqual(2);
  });
}

test('cursor circle is shown for a pen, following its pressure', async ({ page }) => {
  const { x, y } = await canvasCenter(page);
  const move = (pressure: number) =>
    page.locator('canvas').first().dispatchEvent('pointermove', {
      pointerType: 'pen', pointerId: 5, clientX: x, clientY: y, pressure, bubbles: true,
    });
  const circle = page.getByTestId('cursor-indicator');
  await move(0);
  await expect(circle).toHaveAttribute('r', '5');
  await move(1);
  await expect(circle).toHaveAttribute('r', '10');
});

test('Enter that confirms IME conversion does not close the file name field', async ({ page }) => {
  await page.click('[title="Click to edit name"]');
  const input = page.locator('input').first();
  await input.fill('お絵描き');

  await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true });
  await input.dispatchEvent('keydown', { key: 'Enter', keyCode: 229, bubbles: true });
  await expect(input).toBeVisible();
  await expect(page.locator('[title="Click to edit name"]')).not.toContainText('お絵描き');

  await input.press('Enter');
  await expect(input).toBeHidden();
  await expect(page.locator('[title="Click to edit name"]')).toContainText('お絵描き');
});
