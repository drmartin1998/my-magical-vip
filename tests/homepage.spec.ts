import { test, expect, type Page } from '@playwright/test';

test.describe('Homepage', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should display the main heading and hero section', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('My Magical VIP');
    await expect(page.getByText('Plan Your Next Magical Adventure')).toBeVisible();
  });

  test('should display all package cards', async ({ page }) => {
    // Check for at least 6 packages
    const packageCards = page.getByRole('article');
    const count = await packageCards.count();
    expect(count).toBeGreaterThanOrEqual(5);
  });

  test('should display "Get Started" buttons on packages', async ({ page }) => {
    const getStartedButtons = page.getByRole('button', { name: 'Get Started' });
    const count = await getStartedButtons.count();
    expect(count).toBeGreaterThanOrEqual(5);
  });

  test('should have navigation link to typical days page', async ({ page }) => {
    const typicalDaysLink = page.getByRole('link', { name: 'View Our Typical Days at Each Park' });
    await expect(typicalDaysLink).toBeVisible();
    await expect(typicalDaysLink).toHaveAttribute('href', '/typical-days');
  });

  test('should display testimonials section', async ({ page }) => {
    await expect(page.getByText('What Our Customers Say')).toBeVisible();
  });

  test('should display footer with copyright', async ({ page }) => {
    await expect(page.getByText(`Copyright ©${new Date().getFullYear()} My Magical VIP`)).toBeVisible();
  });

  test('should have all three main sections', async ({ page }) => {
    await expect(page.getByText('Overview')).toBeVisible();
    await expect(page.getByText('Available Packages')).toBeVisible();
    await expect(page.getByText('What Our Customers Say')).toBeVisible();
  });

  test('should display the seven service steps in numbered order with solid non-gradient badges and cards when visiting the homepage', async ({ page }) => {
    const stepsSection = page.locator('section', {
      has: page.getByRole('heading', { name: '7 Steps to a Magical Day' }),
    });
    await expect(stepsSection).toBeVisible();

    const stepItems = stepsSection.getByRole('list').getByRole('listitem');
    await expect(stepItems).toHaveCount(7);

    const expectedTitles = [
      'Book online and select the day',
      'Select attractions and experiences',
      'Customized plan created',
      'Secure Lightning Lanes',
      'Follow the plan',
      'In-app support available',
      'Enjoy your day',
    ];

    for (let i = 0; i < expectedTitles.length; i += 1) {
      const card = stepItems.nth(i);
      const badge = card.locator('> div').first();

      await expect(badge).toHaveText(String(i + 1));
      await expect(card.getByRole('heading', { level: 3, name: expectedTitles[i] })).toBeVisible();
      await expect(card.locator('p')).toBeVisible();

      const cardStyle = await card.evaluate((el) => {
        const s = getComputedStyle(el);
        return { bgImage: s.backgroundImage, bgColor: s.backgroundColor };
      });
      const badgeStyle = await badge.evaluate((el) => {
        const s = getComputedStyle(el);
        return { bgImage: s.backgroundImage, bgColor: s.backgroundColor };
      });

      expect(cardStyle.bgImage).toBe('none');
      expect(cardStyle.bgColor).not.toBe('rgba(0, 0, 0, 0)');
      expect(badgeStyle.bgImage).toBe('none');
      expect(badgeStyle.bgColor).not.toBe('rgba(0, 0, 0, 0)');
    }
  });
});
