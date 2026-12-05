import { existsSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import type { Locator } from '@playwright/test'

const ready = existsSync('.studio/desktop/studio-baseline.json')
test.skip(!ready, 'Run npm run prepare:desktop to test the pinned Desktop renderer.')

async function layout(node: Locator) {
  return node.evaluate(element => {
    const { width, height, x, y } = element.getBoundingClientRect()
    const { fontFamily, fontSize, color, backgroundColor, display, padding } = getComputedStyle(element)
    return { width, height, x, y, fontFamily, fontSize, color, backgroundColor, display, padding }
  })
}

test('the default canvas renders the original shell and capability routes with matching layout', async ({ page, context }, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.setViewportSize({ width: 1800, height: 980 })
  await page.goto('/')
  const canvas = page.frameLocator('iframe[title="Inherited Desktop preview"]')
  const navigation = canvas.locator('button[data-studio-layer="nav.capabilities"]')
  await expect(navigation).toBeVisible()
  await expect(canvas.getByRole('button', { name: 'Open settings', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await navigation.click()
  await expect(canvas.getByText('Discover Skills', { exact: true })).toBeVisible()
  await expect(canvas.getByText('Document Review', { exact: true }).first()).toBeVisible()

  const reference = await context.newPage()
  await reference.setViewportSize({ width: 1000, height: 670 })
  await reference.goto('/__desktop/index.html#/capabilities?tab=skills')
  await expect(reference.getByText('Discover Skills', { exact: true })).toBeVisible()
  await reference.getByRole('button', { name: 'Open settings', exact: true }).click({ trial: true })
  await reference.evaluate(() => document.fonts.ready.then(() => undefined))
  const landmark = '[data-tour="sessions-sidebar"]'
  expect(await layout(canvas.locator(landmark))).toEqual(await layout(reference.locator(landmark)))
  expect(await layout(canvas.getByText('Discover Skills', { exact: true }))).toEqual(
    await layout(reference.getByText('Discover Skills', { exact: true }))
  )
  await reference.screenshot({ path: testInfo.outputPath('pinned-renderer-skills.png'), animations: 'disabled' })
  await page.bringToFront()
  await page.screenshot({ path: testInfo.outputPath('studio-authentic-skills.png'), animations: 'disabled' })
  await reference.close()

  await page.getByRole('button', { name: 'Select Plugins layer', exact: true }).click()
  await page.getByRole('button', { name: 'Open Page for Editing', exact: true }).click()
  await expect(canvas.getByText('Discover Plugins', { exact: true })).toBeVisible()
  await expect(canvas.getByText('Bot Mode — a one-chat-per-agent roster', { exact: false }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await canvas.locator('[data-tour="page-tabs"]').getByRole('button', { name: 'Connectors', exact: true }).click()
  await expect(canvas.getByText('Add your own', { exact: true })).toBeVisible()
  await canvas.locator('[data-tour="page-tabs"]').getByRole('button', { name: /^Tools/ }).click()
  await expect(canvas.getByText('Browse, work and automate', { exact: true })).toBeVisible()
  await expect(canvas.getByText('Read and edit workspace files.', { exact: true })).toBeVisible()
  await expect(canvas.getByText('Something broke in the interface')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Layers opens inherited pages for editing, and a saved navigation override keeps its action', async ({ page }, testInfo) => {
  await page.goto('/')
  const canvas = page.frameLocator('iframe[title="Inherited Desktop preview"]')
  const cron = canvas.locator('button[data-studio-layer="nav.cron"]')
  await expect(cron).toBeVisible()
  await page.getByRole('button', { name: 'Select Scheduled jobs layer', exact: true }).first().click()
  await expect(page.getByRole('button', { name: 'Edit Element', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Open Page for Editing', exact: true }).click()
  await expect(canvas.getByText('Weekly reading list', { exact: true }).first()).toBeVisible()
  await expect(canvas.getByText('Collect the weekly reading notes.', { exact: true })).toBeVisible()

  await page.getByRole('combobox', { name: 'Page', exact: true }).selectOption('/profiles')
  await expect(canvas.getByText('3 profiles', { exact: true })).toBeVisible()
  await expect(canvas.getByText(/^SOUL\.md$/i)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('studio-authentic-profiles.png'), animations: 'disabled' })
  await page.getByRole('combobox', { name: 'Page', exact: true }).selectOption('/agents')
  await expect(canvas.getByText('No live subagents', { exact: true })).toBeVisible()

  await page.getByRole('combobox', { name: 'Page', exact: true }).selectOption('/')
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await canvas.getByRole('button', { name: 'Open settings', exact: true }).click()
  await expect(canvas.locator('[data-overlay-surface]')).toBeVisible()
  await canvas.getByRole('button', { name: 'Memory & Context', exact: true }).click()
  await expect(canvas.getByText('Persistent memory', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Properties' })).toBeVisible()

  await page.getByRole('button', { name: 'Select Scheduled jobs layer', exact: true }).first().click()
  await page.getByRole('spinbutton', { name: 'Padding', exact: true }).fill('9')
  await expect(cron).toHaveCSS('padding', '9px')
  await page.getByRole('combobox', { name: 'Display', exact: true }).selectOption('icon')
  await page.getByRole('tab', { name: 'Assets' }).click()
  await page.getByRole('textbox', { name: 'Search icons' }).fill('brain')
  await page.getByRole('button', { name: 'Apply brain (Lucide)', exact: true }).click()
  await page.getByRole('spinbutton', { name: 'Icon width' }).fill('25')
  await expect(cron.locator('[data-studio-layer="nav.cron.icon"]')).toHaveCSS('width', '25px')
  await expect(cron.locator('svg')).toBeVisible()
  await expect(cron).toHaveAccessibleName('Scheduled jobs')
  await page.getByRole('button', { name: 'Save as', exact: true }).click()
  await page.getByRole('textbox', { name: 'Design name', exact: true }).fill('Authentic renderer edit')
  await page.getByRole('button', { name: 'Save copy', exact: true }).click()
  await expect(page.getByRole('status')).toHaveText('Saved revision 1 to disk.')
  await page.reload()
  await expect(cron).toHaveCSS('padding', '9px')
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await cron.click()
  await expect(canvas.getByText('Collect the weekly reading notes.', { exact: true })).toBeVisible()
})


test('the inherited composer sends to the local fixture and renders the transcript', async ({ page }, testInfo) => {
  const requests: string[] = []
  page.on('request', request => {
    const url = new URL(request.url())
    if (url.protocol.startsWith('http') && url.hostname !== '127.0.0.1') requests.push(url.hostname)
  })
  await page.goto('/')
  const canvas = page.frameLocator('iframe[title="Inherited Desktop preview"]')
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  const composer = canvas.locator('[data-slot="composer-rich-input"]').first()
  await expect(composer).toBeEditable({ timeout: 12000 })
  await composer.fill('Review the sample document.')
  await composer.press('Enter')
  await expect(canvas.getByText('This is a Studio fixture reply. The inherited Desktop renders it in the conversation.', { exact: true })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('studio-authentic-chat.png'), animations: 'disabled' })
  expect(requests).toEqual([])
})
