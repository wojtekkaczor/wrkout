import { expect, test, type Page } from '@playwright/test'
import { importBackup } from './fixtures'

// A Monday, four days after the last workout of the fixture.
const MONDAY = new Date('2026-09-14T10:00:00')
const day = (offset: number) => new Date(MONDAY.getTime() + offset * 86_400_000)

const bench = (page: Page) => page.getByRole('region', { name: 'Wyciskanie testowe' })
const tabs = (page: Page) => page.getByRole('navigation', { name: 'Główna nawigacja' })
/** A card, found by its heading. */
const card = (page: Page, title: string) =>
  page.locator('section').filter({ has: page.getByRole('heading', { name: title }) })

/** Imports the fixture and switches programming on, starting in the current week. */
async function enableProgramming(page: Page) {
  await importBackup(page)
  await tabs(page).getByRole('link', { name: 'Treningi' }).click()
  await page.getByRole('link', { name: 'Włącz programowanie' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Włącz programowanie' })).toBeVisible()
  await page.getByRole('radio', { name: 'Ten tydzień' }).click()
  await page.getByRole('button', { name: 'Zaczynamy' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Dziś' })).toBeVisible()
}

async function finishAsPlanned(page: Page) {
  await page.getByRole('button', { name: 'Wszystko zgodnie z planem' }).click()
  await page.getByRole('button', { name: 'Zakończ' }).click()
  await page.getByRole('radio', { name: '7', exact: true }).click()
  await page.getByRole('button', { name: 'Zapisz', exact: true }).click()
  await expect(page.getByText('Wysiłek: 7 / 10')).toBeVisible()
}

test('previews the first week before programming is switched on', async ({ page }) => {
  await page.clock.setFixedTime(MONDAY)
  await importBackup(page)
  await tabs(page).getByRole('link', { name: 'Treningi' }).click()
  await page.getByRole('link', { name: 'Włącz programowanie' }).click()

  await expect(page.getByRole('switch', { name: 'W planie: Trening A' })).toBeChecked()
  await expect(page.getByRole('radio', { name: 'poniedziałek' })).toBeChecked()
  // 65 kg × 8 with 2 in reserve; the block starts with 4 in reserve, so 5 kg lighter.
  const preview = card(page, 'Twój pierwszy tydzień')
  await expect(preview).toContainText('Pn · Trening A')
  await expect(preview).toContainText('60 kg × 8, 8, 8 · zapas 4')
  await expect(preview).toContainText('8 powt. · zapas 3')

  await page.getByRole('switch', { name: 'W planie: Trening A' }).click()
  await expect(page.getByRole('button', { name: 'Zaczynamy' })).toBeDisabled()
})

test('shows today’s session with its prescription and the reason', async ({ page }) => {
  await page.clock.setFixedTime(MONDAY)
  await enableProgramming(page)

  await expect(page.getByText('Blok 1 · tydzień 1 z 5')).toBeVisible()
  await expect(tabs(page).getByRole('link', { name: 'Plan' })).toBeVisible()
  await page.getByRole('button', { name: 'Zacznij' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Trening A' })).toBeVisible()
  await expect(bench(page)).toContainText('cel: zapas 4')
  await expect(bench(page).getByRole('button', { name: 'Seria 1: ciężar' })).toHaveText('60 kg')
  await expect(bench(page).getByRole('button', { name: 'Seria 3: powtórzenia' })).toHaveText('8')
  await bench(page).getByRole('button', { name: 'Dlaczego: Wyciskanie testowe' }).click()
  await expect(bench(page)).toContainText('Początek bloku: większy zapas, dlatego 5 kg lżej.')

  await finishAsPlanned(page)
  await expect(page.getByText(/Blok 1 · tydzień 1$/)).toBeVisible()

  await page.goto('/')
  await expect(page.getByText('Tydzień zrobiony')).toBeVisible()
  await tabs(page).getByRole('link', { name: 'Plan' }).click()
  await expect(page.getByRole('button', { name: /✓ Trening A/ })).toContainText('wykonany')
})

test('prescribes the next session from the last one', async ({ page }) => {
  await page.clock.setFixedTime(MONDAY)
  await enableProgramming(page)
  await page.getByRole('button', { name: 'Zacznij' }).click()
  await finishAsPlanned(page)

  // A week later: the same weight, one more rep, because 2.5 kg more would be too much.
  await page.clock.setFixedTime(day(7))
  await page.goto('/')
  await expect(page.getByText('Blok 1 · tydzień 2 z 5')).toBeVisible()
  await page.getByRole('button', { name: 'Zacznij' }).click()
  await expect(bench(page)).toContainText('cel: zapas 3')
  await expect(bench(page).getByRole('button', { name: 'Seria 1: ciężar' })).toHaveText('60 kg')
  await expect(bench(page).getByRole('button', { name: 'Seria 1: powtórzenia' })).toHaveText('9')
  await bench(page).getByRole('button', { name: 'Dlaczego: Wyciskanie testowe' }).click()
  await expect(bench(page)).toContainText('Zostajemy na 60 kg i dokładamy powtórzenia.')
})

test('handles an overdue session: skip, restore, move', async ({ page }) => {
  // Wednesday: Monday's session was not done.
  await page.clock.setFixedTime(day(2))
  await enableProgramming(page)

  const overdue = card(page, 'Zaległe: Trening A')
  await expect(overdue).toContainText('Plan: poniedziałek')
  await overdue.getByRole('button', { name: 'Pomiń' }).click()
  await expect(overdue).toHaveCount(0)
  await expect(page.getByText('Tydzień zrobiony')).toBeVisible()

  await tabs(page).getByRole('link', { name: 'Plan' }).click()
  await page.getByRole('button', { name: /Trening A/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Trening A' })
  await expect(sheet).toContainText('pominięty')
  await sheet.getByRole('button', { name: 'Przywróć' }).click()
  await expect(page.getByRole('button', { name: /Trening A/ })).toContainText('zaległy')

  await page.getByRole('button', { name: /Trening A/ }).click()
  await sheet.getByRole('button', { name: 'Przenieś' }).click()
  await sheet.getByRole('button', { name: /^piątek/ }).click()
  await expect(page.getByRole('button', { name: /Trening A/ })).toContainText('min')

  await tabs(page).getByRole('link', { name: 'Dziś' }).click()
  await expect(page.getByText('Dziś wolne. Najbliższy trening:')).toBeVisible()
  await expect(page.getByText('Plan: piątek')).toBeVisible()
  await page.getByRole('button', { name: 'Zrób dziś' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Trening A' })).toBeVisible()
  await expect(page.getByText(/^dziś · 0 z 4 serii$/)).toBeVisible()
})

test('logs an overdue session with the date it was planned for', async ({ page }) => {
  await page.clock.setFixedTime(day(2))
  await enableProgramming(page)

  await card(page, 'Zaległe: Trening A').getByRole('button', { name: 'Wpisz' }).click()
  await expect(page.getByText(/14 wrz.* · 0 z 4 serii/)).toBeVisible()
  await finishAsPlanned(page)
  await page.goto('/plan')
  await expect(page.getByRole('button', { name: /✓ Trening A/ })).toContainText('wykonany')
})

test('starts next week when this week’s training days have passed', async ({ page }) => {
  // Sunday: the only session of the week falls on Monday.
  await page.clock.setFixedTime(day(6))
  await importBackup(page)
  await page.goto('/plan/programowanie')
  await expect(page.getByRole('radio', { name: 'Następny tydzień' })).toBeChecked()
  await expect(card(page, 'Początek')).toContainText('poniedziałek, 21 września 2026')
  await page.getByRole('button', { name: 'Zaczynamy' }).click()

  // Until the block starts, Today works as the journal.
  await expect(card(page, 'Plan rusza wkrótce')).toContainText('21 września')
  await expect(card(page, 'Wpisz trening').getByRole('button', { name: /Trening A/ })).toBeVisible()
  await tabs(page).getByRole('link', { name: 'Plan' }).click()
  await expect(page.getByText('Blok 1 · start 21 wrz')).toBeVisible()
  await expect(page.getByText('Tydzień 1 z 5', { exact: true })).toBeVisible()

  await page.clock.setFixedTime(day(7))
  await page.goto('/')
  await expect(page.getByText('Blok 1 · tydzień 1 z 5')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Zacznij' })).toBeVisible()
})

test('goes back to the journal when programming is switched off', async ({ page }) => {
  await page.clock.setFixedTime(MONDAY)
  await enableProgramming(page)

  await tabs(page).getByRole('link', { name: 'Plan' }).click()
  await page.getByRole('link', { name: 'Ustawienia planu' }).click()
  await page.getByRole('button', { name: 'Wyłącz programowanie', exact: true }).click()
  await page.getByRole('button', { name: 'Tak, wyłącz programowanie' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Moje treningi' })).toBeVisible()
  await tabs(page).getByRole('link', { name: 'Dziś' }).click()
  await page.getByRole('button', { name: /Trening A/ }).click()
  // Filled in like last time again: 65 kg, no prescription.
  await expect(bench(page).getByRole('button', { name: 'Seria 1: ciężar' })).toHaveText('65 kg')
  await expect(page.getByRole('button', { name: 'Wszystko jak ostatnio' })).toBeVisible()
})

test('starts from a ready-made set and calibrates a new exercise', async ({ page }) => {
  await page.clock.setFixedTime(MONDAY)
  await page.goto('/plan/programowanie')
  await page.getByRole('button', { name: /Całe ciało A \/ B/ }).click()
  await expect(page.getByRole('switch', { name: 'W planie: Całe ciało A' })).toBeChecked()
  await expect(card(page, 'Twój pierwszy tydzień')).toContainText('dobierz ciężar')
  await page.getByRole('button', { name: 'Zaczynamy' }).click()
  await page.getByRole('button', { name: 'Zacznij' }).click()

  const squat = page.getByRole('region', { name: 'Przysiad ze sztangą' })
  await squat.getByRole('button', { name: 'Dlaczego: Przysiad ze sztangą' }).click()
  await expect(squat).toContainText(
    'Pierwszy raz. Dobierz ciężar na około 8 powtórzeń z zapasem 3.',
  )
  // A first set far above the range: the app suggests a heavier weight.
  await squat.getByRole('button', { name: 'Seria 1: ciężar' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByLabel('Ciężar (kg)').fill('60')
  await sheet.getByLabel('Powtórzenia', { exact: true }).fill('15')
  await sheet.getByRole('button', { name: 'Zapisz ✓' }).click()
  await expect(squat).toContainText('Na kolejne serie: 70 kg')
  await squat.getByRole('button', { name: 'Ustaw' }).click()
  await expect(squat.getByRole('button', { name: 'Seria 2: ciężar' })).toHaveText('70 kg')
  await expect(squat.getByText('Na kolejne serie')).toHaveCount(0)
})

test('repeats a fixed amount without a target RIR instead of programming it', async ({ page }) => {
  await page.clock.setFixedTime(MONDAY)
  await enableProgramming(page)

  await tabs(page).getByRole('link', { name: 'Plan' }).click()
  await page.getByRole('link', { name: /Trening A/ }).click()
  const slot = page.getByRole('region', { name: 'Wyciskanie testowe' })
  await expect(slot.getByLabel('Zapas')).toHaveValue('2')
  await slot.getByLabel('Zapas').fill('')
  await expect(slot).toContainText('praca stała')
  await page.getByRole('button', { name: 'Zapisz trening' }).click()

  await tabs(page).getByRole('link', { name: 'Dziś' }).click()
  await page.getByRole('button', { name: 'Zacznij' }).click()
  // Like last time, set by set, and no target to aim for.
  await expect(bench(page).getByRole('button', { name: 'Seria 1: ciężar' })).toHaveText('65 kg')
  await expect(bench(page).getByRole('button', { name: 'Seria 3: powtórzenia' })).toHaveText('7')
  await expect(bench(page)).not.toContainText('cel: zapas')
  await bench(page).getByRole('button', { name: 'Dlaczego: Wyciskanie testowe' }).click()
  await expect(bench(page)).toContainText('Praca stała: jak ostatnio.')
})
