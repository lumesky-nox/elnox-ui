import { existsSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

test.describe.configure({ timeout: 60_000 })
test.skip(!existsSync('.studio/desktop/studio-baseline.json'), 'Prepare the pinned Desktop renderer first.')

async function clickControl(page: Page, control: Locator) {
  // Wait for the real hit target to settle, then click browser coordinates.
  await control.click({ trial: true, timeout: 10_000 })
  const box = await control.boundingBox()
  if (!box) throw new Error('The inherited control has no mouse target.')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
}

test('Preview operates the inherited Desktop from Chat using only canvas controls', async ({ page }) => {
  await page.goto('/')
  const desktop = page.frameLocator('iframe[title="Inherited Desktop preview"]')
  await clickControl(page, page.getByRole('button', { name: 'Preview', exact: true }))

  const composer = desktop.locator('[data-slot="composer-rich-input"]').first()
  await expect(composer).toBeEditable({ timeout: 15_000 })
  await expect(desktop.locator('#studio-editor-tools')).toHaveCount(0)
  expect(await page.locator('iframe').evaluate(frame => frame.getBoundingClientRect().width)).toBeLessThan(1000)
  const documentId = await desktop.locator('html').evaluate(() => performance.timeOrigin)
  const overlay = desktop.locator('[data-overlay-surface]')

  await clickControl(page, desktop.getByRole('button', { name: 'Manage profiles…', exact: true }))
  await expect(overlay.getByRole('heading', { name: 'Profiles', exact: true })).toBeVisible()
  await expect(overlay.getByText('4 profiles', { exact: true })).toBeVisible()
  await clickControl(page, overlay.getByRole('button', { name: 'Close profiles', exact: true }))
  await expect(overlay).toHaveCount(0)
  await expect(composer).toBeVisible()

  await clickControl(page, desktop.getByRole('button', { name: 'Open settings', exact: true }))
  await expect(overlay).toBeVisible()
  await clickControl(page, overlay.getByRole('button', { name: 'Memory & Context', exact: true }))
  await expect(overlay.getByText('Persistent memory', { exact: true }).first()).toBeVisible()
  await clickControl(page, overlay.getByRole('button', { name: 'Close settings', exact: true }))
  await expect(overlay).toHaveCount(0)

  await clickControl(page, desktop.getByRole('button', { name: 'Capabilities', exact: true }))
  const tabs = desktop.locator('[data-tour="page-tabs"]')
  await expect(desktop.getByRole('heading', { name: 'Discover Skills', exact: true })).toBeVisible()
  const scope = desktop.getByRole('combobox').filter({ hasText: /fenko/i })
  await clickControl(page, scope)
  const research = desktop.getByRole('option', { name: 'scout', exact: true })
  await expect(research).toBeVisible()
  await clickControl(page, research)
  const scopedResearch = desktop.getByRole('combobox').filter({ hasText: 'scout' })
  await expect(scopedResearch).toBeVisible()
  await clickControl(page, tabs.getByRole('button', { name: 'Plugins', exact: true }))
  await expect(desktop.getByRole('heading', { name: 'Discover Plugins', exact: true })).toBeVisible()

  await clickControl(page, tabs.getByRole('button', { name: /^Skills/ }))
  await expect(desktop.getByRole('heading', { name: 'Discover Skills', exact: true })).toBeVisible()
  await expect(scopedResearch).toBeVisible()
  await clickControl(page, desktop.locator('[data-entry-id] [aria-haspopup="dialog"]').first())
  const detail = desktop.getByRole('dialog')
  await expect(detail).toBeVisible()
  await clickControl(page, detail.getByRole('button', { name: 'Close', exact: true }))
  await expect(detail).toHaveCount(0)

  await clickControl(page, desktop.locator('button[data-studio-layer="nav.new-session"]'))
  await expect(composer).toBeEditable()
  await clickControl(page, desktop.getByRole('button', { name: 'Layout editor', exact: true }))
  await expect(desktop.getByRole('heading', { name: 'Layouts', exact: true })).toBeVisible()
  await clickControl(page, desktop.getByRole('button', { name: 'Focus', exact: true }))
  await clickControl(page, desktop.getByRole('button', { name: 'Done', exact: true }))
  await expect(page.getByText('Desktop layout · focus', { exact: true })).toBeVisible()
  await expect(desktop.getByRole('heading', { name: 'Layouts', exact: true })).toHaveCount(0)

  await clickControl(page, composer)
  await page.keyboard.type('Check the click path.')
  await clickControl(page, desktop.getByRole('button', { name: 'Send', exact: true }))
  const reply = desktop.getByText('This is a Studio fixture reply. The inherited Desktop renders it in the conversation.', { exact: true })
  await expect(reply).toBeVisible()
  await clickControl(page, desktop.getByRole('button', { name: 'Open settings', exact: true }))
  await expect(overlay).toBeVisible()
  await clickControl(page, overlay.getByRole('button', { name: 'Close settings', exact: true }))
  await expect(reply).toBeVisible()
  expect(await desktop.locator('html').evaluate(() => performance.timeOrigin)).toBe(documentId)
  expect(await page.locator('.canvas-frame').evaluate(frame => [frame.scrollLeft, frame.scrollTop])).toEqual([0, 0])
  await expect(desktop.locator('#studio-editor-tools')).toHaveCount(0)
})


test('Edit selects a canvas control and Preview gives it back to Desktop', async ({ page }) => {
  await page.goto('/')
  const desktop = page.frameLocator('iframe[title="Inherited Desktop preview"]')
  const settings = desktop.getByRole('button', { name: 'Open settings', exact: true })
  await expect(desktop.locator('#studio-editor-tools')).toBeAttached()
  await clickControl(page, settings)
  await expect(page.getByRole('navigation', { name: 'Selection breadcrumbs' }).getByRole('button', { name: 'Icon', exact: true })).toHaveAttribute('aria-current', 'true')
  await expect(desktop.locator('[data-overlay-surface]')).toHaveCount(0)
  await clickControl(page, page.getByRole('button', { name: 'Preview', exact: true }))
  await expect(desktop.locator('#studio-editor-tools')).toHaveCount(0)
  await clickControl(page, settings)
  await expect(desktop.getByRole('button', { name: 'Close settings', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(desktop.locator('[data-overlay-surface]')).toHaveCount(0)
})
