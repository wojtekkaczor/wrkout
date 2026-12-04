import { expect, test, type Page } from '@playwright/test'
import { importBackup } from './fixtures'

// A Monday.
const MONDAY = new Date('2026-09-14T10:00:00')

const next = (page: Page) => page.getByRole('button', { name: 'Dalej' })
const tabs = (page: Page) => page.getByRole('navigation', { name: 'Główna nawigacja' })

/** Opens the app as a new user and starts the interview. */
async function openInterview(page: Page) {
  await page.clock.setFixedTime(MONDAY)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Zbudujmy Twój plan' })).toBeVisible()
  await page.getByRole('link', { name: 'Zaczynamy' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Na czym Ci zależy?' })).toBeVisible()
}

test('leads a new user from the first screen to the first session of a plan', async ({ page }) => {
  await openInterview(page)
  // Logging takes the whole screen: no tab bar during the interview.
  await expect(tabs(page)).toHaveCount(0)
  await expect(page.getByRole('progressbar', { name: 'Postęp wywiadu' })).toHaveAttribute(
    'aria-valuenow',
    '1',
  )

  // Every question has a sensible answer chosen already.
  for (const question of [
    'Jak długo trenujesz na siłowni?',
    'W które dni chcesz trenować siłowo?',
    'Ile czasu masz na trening?',
    'Gdzie trenujesz?',
    'Które partie są dla Ciebie najważniejsze?',
    'Ile razy w tygodniu biegasz?',
  ]) {
    await next(page).click()
    await expect(page.getByRole('heading', { level: 1, name: question })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Pokaż mój plan' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Góra / Dół' })).toBeVisible()
  await expect(page.getByText('4 treningi w tygodniu', { exact: true })).toBeVisible()
  await expect(page.getByText('Każda partia pracuje dwa razy w tygodniu.')).toBeVisible()
  const upperA = page.getByRole('region', { name: 'Góra A' })
  await expect(upperA).toContainText('poniedziałek')
  await expect(upperA.getByRole('listitem').first()).toHaveText(
    /Wyciskanie sztangi na ławce poziomej\s*3 × 6–10/,
  )
  await expect(page.getByRole('region', { name: 'Dół B' })).toContainText('Hip thrust ze sztangą')

  await page.getByRole('button', { name: 'Zaczynam ten plan' }).click()
  await expect(page.getByText('Blok 1 · tydzień 1 z 5')).toBeVisible()
  const today = page.getByRole('region', { name: 'Góra A' })
  await expect(today).toContainText('Dzisiejszy trening')
  await today.getByRole('button', { name: 'Zacznij' }).click()

  // No history yet, so the first session asks for the weight.
  const bench = page.getByRole('region', { name: 'Wyciskanie sztangi na ławce poziomej' })
  await expect(bench.getByRole('button', { name: 'Seria 1: ciężar' })).toHaveText('— kg')
  await expect(bench.getByRole('button', { name: 'Seria 1: powtórzenia' })).toHaveText('8')
  await bench.getByRole('button', { name: /^Dlaczego/ }).click()
  await expect(bench).toContainText('Pierwszy raz. Dobierz ciężar na około 8 powtórzeń z zapasem 3.')
})

test('builds the plan from the answers', async ({ page }) => {
  await openInterview(page)
  await page.getByRole('radio', { name: /^Siła/ }).click()
  await next(page).click()
  await page.getByRole('radio', { name: /^Początkujący/ }).click()
  await next(page).click()

  // Three days instead of four.
  await page.getByRole('checkbox', { name: 'piątek' }).click()
  await expect(page.getByText('podział Góra / Dół / Całe ciało')).toBeVisible()
  await next(page).click()
  await page.getByRole('radio', { name: '45 min' }).click()
  await next(page).click()

  await page.getByRole('radio', { name: /^W domu/ }).click()
  await expect(page.getByRole('checkbox', { name: 'Hantle i ławka' })).toBeChecked()
  await next(page).click()
  await page.getByRole('checkbox', { name: 'Barki' }).click()
  await next(page).click()
  await page.getByRole('radio', { name: '3 razy' }).click()
  await page.getByRole('button', { name: 'Pokaż mój plan' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Góra / Dół / Całe ciało' })).toBeVisible()
  await expect(page.getByText('Cel „siła”, staż początkujący')).toBeVisible()
  await expect(page.getByText('Więcej pracy dostają: barki.')).toBeVisible()
  await expect(page.getByText('nogi dostają około 15% mniej serii')).toBeVisible()
  await expect(page.getByText('Treningi mieszczą się w 45 min')).toBeVisible()
  await expect(page.getByText('Bez drążka praca na plecy jest ograniczona.')).toBeVisible()
  const upper = page.getByRole('region', { name: 'Góra' })
  await expect(upper).toContainText('Wyciskanie hantli na ławce poziomej')
  await expect(upper).not.toContainText('sztang')

  // The answers can still be changed.
  await page.getByRole('button', { name: '‹ Zmień odpowiedzi' }).click()
  await expect(page.getByRole('radio', { name: '3 razy' })).toBeChecked()
})

test('asks for at least two training days', async ({ page }) => {
  await openInterview(page)
  await next(page).click()
  await next(page).click()
  for (const day of ['wtorek', 'czwartek', 'piątek']) {
    await page.getByRole('checkbox', { name: day }).click()
  }
  await expect(page.getByRole('status')).toHaveText('Wybierz co najmniej dwa dni.')
  await expect(next(page)).toBeDisabled()
  await page.getByRole('checkbox', { name: 'sobota' }).click()
  await expect(next(page)).toBeEnabled()
})

test('lets the plan be edited by hand and rebuilt from the interview', async ({ page }) => {
  await openInterview(page)
  for (let step = 0; step < 6; step += 1) {
    await next(page).click()
  }
  await page.getByRole('button', { name: 'Pokaż mój plan' }).click()
  await page.getByRole('button', { name: 'Zaczynam ten plan' }).click()

  // The sessions of the plan are ordinary workouts in "Moje treningi".
  await tabs(page).getByRole('link', { name: 'Plan' }).click()
  await page.getByRole('link', { name: /Góra A/ }).click()
  const bench = page.getByRole('region', { name: 'Wyciskanie sztangi na ławce poziomej' })
  await bench.getByLabel('Serie').fill('5')
  await page.getByRole('button', { name: 'Zapisz trening' }).click()
  await expect(page.getByRole('link', { name: /Góra A/ })).toContainText('6 ćwiczeń · 18 serii')

  // A new plan replaces the sessions the app built, not adds to them.
  await page.getByRole('link', { name: /Ułóż plan od nowa/ }).click()
  await next(page).click()
  await next(page).click()
  await page.getByRole('checkbox', { name: 'piątek' }).click()
  for (let step = 0; step < 4; step += 1) {
    await next(page).click()
  }
  await page.getByRole('button', { name: 'Pokaż mój plan' }).click()
  await page.getByRole('button', { name: 'Zaczynam ten plan' }).click()
  await tabs(page).getByRole('link', { name: 'Plan' }).click()
  await expect(page.getByRole('link', { name: /^Góra/ })).toHaveCount(1)
  await expect(page.getByRole('link', { name: /Góra A/ })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Całe ciało/ })).toBeVisible()
})

test('offers programming to a user who brings their own workouts', async ({ page }) => {
  await page.clock.setFixedTime(MONDAY)
  await importBackup(page)
  await tabs(page).getByRole('link', { name: 'Dziś' }).click()

  // No invitation to build a plan: the journal comes first.
  await expect(page.getByRole('heading', { name: 'Zbudujmy Twój plan' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Trening A/ })).toBeVisible()
  await page.getByRole('link', { name: /Niech aplikacja rozpisuje ciężary/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Włącz programowanie' })).toBeVisible()
})
