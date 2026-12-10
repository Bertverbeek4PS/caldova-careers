import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Derive the expected posting count from the job content collection so this
// assertion stays correct as roles are added or removed.
const jobsDir = fileURLToPath(new URL('../src/content/jobs', import.meta.url));
const expectedRoleCount = readdirSync(jobsDir).filter((f) => f.endsWith('.md')).length;

test.describe('Open roles listing', () => {
    test('shows the roles grid with all postings', async ({ page }) => {
        await page.goto('/');
        await expect(page.getByRole('heading', { name: 'Open roles' })).toBeVisible();

        const grid = page.getByTestId('roles-grid');
        await expect(grid).toBeVisible();
        await expect(page.getByTestId('role-card')).toHaveCount(expectedRoleCount);
    });

    test('links through to a role detail page', async ({ page }) => {
        await page.goto('/');
        const firstCard = page.getByTestId('role-card').first();
        const title = await firstCard.getByTestId('role-title').textContent();
        await firstCard.click();
        await expect(page.getByTestId('role-detail-title')).toHaveText(title!.trim());
        await expect(page.getByTestId('apply-form')).toBeVisible();
    });

    test('filters by department or location and resets the list', async ({ page }) => {
        await page.goto('/');
        const cards = page.getByTestId('role-card');
        const visibleCards = page.locator('[data-testid="role-card"]:visible');
        const department = page.getByRole('combobox', { name: 'Department' });
        const location = page.getByRole('combobox', { name: 'Location' });
        const allJobs = await cards.evaluateAll((elements) => elements.map((card) => ({
            id: card.getAttribute('data-job-id'),
            department: card.getAttribute('data-department'),
            location: card.querySelector('[data-testid="role-location"]')?.textContent?.trim(),
        })));
        const visibleIds = async () => visibleCards.evaluateAll((elements) =>
            elements.map((card) => card.getAttribute('data-job-id')),
        );
        const idsMatching = (predicate: (job: typeof allJobs[number]) => boolean) =>
            allJobs.filter(predicate).map((job) => job.id);

        expect(await department.locator('option').allTextContents()).toEqual([
            'All departments',
            ...[...new Set(allJobs.map((job) => job.department!))].sort((a, b) => a.localeCompare(b)),
        ]);
        expect(await location.locator('option').allTextContents()).toEqual([
            'All locations',
            ...[...new Set(allJobs.map((job) => job.location!))].sort((a, b) => a.localeCompare(b)),
        ]);

        await test.step('filter by department', async () => {
            await department.selectOption('Technology');
            await expect(visibleCards).toHaveCount(idsMatching((job) => job.department === 'Technology').length);
            expect(await visibleIds()).toEqual(idsMatching((job) => job.department === 'Technology'));
        });

        await test.step('combine selections using OR', async () => {
            await location.selectOption('Woodinville, WA, USA');
            const expected = idsMatching((job) =>
                job.department === 'Technology' || job.location === 'Woodinville, WA, USA',
            );
            await expect(visibleCards).toHaveCount(expected.length);
            expect(await visibleIds()).toEqual(expected);
        });

        await test.step('filter by location alone', async () => {
            await department.selectOption('');
            const expected = idsMatching((job) => job.location === 'Woodinville, WA, USA');
            await expect(visibleCards).toHaveCount(expected.length);
            expect(await visibleIds()).toEqual(expected);
        });

        await test.step('reset both filters', async () => {
            await department.selectOption('Technology');
            await page.getByTestId('filter-reset').click();
            await expect(department).toHaveValue('');
            await expect(location).toHaveValue('');
            await expect(visibleCards).toHaveCount(expectedRoleCount);
            expect(await visibleIds()).toEqual(allJobs.map((job) => job.id));
        });
    });

    test('shows an empty state for an unavailable filter value and can reset', async ({ page }) => {
        await page.goto('/');
        const department = page.getByRole('combobox', { name: 'Department' });
        // Available options all match a posting, so simulate a stale option.
        await department.evaluate((select: HTMLSelectElement) => {
            select.add(new Option('Unavailable department', 'Unavailable department'));
        });
        await department.selectOption('Unavailable department');
        await expect(page.getByTestId('roles-grid')).toBeHidden();
        await expect(page.getByTestId('empty-state')).toBeVisible();
        await expect(page.getByTestId('empty-state-text')).toHaveText(
            'No roles match your filters. Try another selection or reset the filters.',
        );
        await page.getByTestId('filter-reset').click();
        await expect(page.getByTestId('empty-state')).toBeHidden();
        await expect(page.locator('[data-testid="role-card"]:visible')).toHaveCount(expectedRoleCount);
    });

    for (const { title, location } of [
        { title: 'Senior Frontend Engineer', location: 'Remote (US & Canada)' },
        { title: 'Financial Analyst', location: 'Woodinville, WA, USA' },
    ]) {
        test(`shows ${title} location on its card and details`, async ({ page }) => {
            await page.goto('/');
            const card = page.getByTestId('role-card').filter({
                has: page.getByRole('heading', { name: title, exact: true }),
            });

            await expect(card).toBeVisible();
            await expect(card.getByTestId('role-location')).toHaveText(location);
            await card.click();
            await expect(page.getByText(location, { exact: true })).toBeVisible();
        });
    }

    test('has no automatically detectable accessibility violations', async ({ page }) => {
        await page.goto('/');
        const results = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa'])
            .analyze();
        expect(results.violations).toEqual([]);
    });
});
