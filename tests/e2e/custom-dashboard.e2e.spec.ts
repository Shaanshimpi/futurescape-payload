import { test, expect } from '@playwright/test'

/**
 * Phase 1: Auth + Dashboard shell.
 * Requires seeded DB (e.g. run `pnpm run test:int -- tests/int/phase0-foundation.int.spec.ts` first)
 * so artist@futurescape.local / password exists.
 */
test.describe('Custom Dashboard (Phase 1)', () => {
  test('login with seeded artist redirects to Artist Dashboard', async ({ page }) => {
    await page.goto('http://localhost:3000/auth')
    await page.getByPlaceholder('Email').fill('artist@futurescape.local')
    await page.getByPlaceholder('Password').fill('password')
    await page.getByRole('button', { name: /Initialize/i }).click()
    await expect(page).toHaveURL(/\/dashboard\/artist/)
    await expect(page.getByRole('heading', { name: /Artist Dashboard/i })).toBeVisible()
  })

  test('logout redirects and dashboard is inaccessible without re-login', async ({ page }) => {
    await page.goto('http://localhost:3000/auth')
    await page.getByPlaceholder('Email').fill('artist@futurescape.local')
    await page.getByPlaceholder('Password').fill('password')
    await page.getByRole('button', { name: /Initialize/i }).click()
    await expect(page).toHaveURL(/\/dashboard\/artist/)

    await page.getByRole('button', { name: /Logout/i }).click()
    await expect(page).toHaveURL(/\/(\?.*)?$/)

    await page.goto('http://localhost:3000/dashboard')
    await expect(page).toHaveURL(/\/auth/)
  })
})
