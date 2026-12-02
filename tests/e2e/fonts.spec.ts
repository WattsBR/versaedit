// 0.5.0-beta.4, Lote 4: fontes em três camadas. O Google Fonts e os arquivos das
// fontes próprias são simulados (page.route), sem acesso à internet: a fonte de
// teste é um arquivo .ttf do próprio Playwright.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { mount, selectText } from './helpers'

const require = createRequire(import.meta.url)
const FONT_FILE = readFileSync(
  join(
    dirname(require.resolve('playwright-core/package.json')),
    'lib/vite/traceViewer/codicon.DCmgc-ay.ttf',
  ),
)

const menuOptions = (page: Page) =>
  page.locator('#host .ve-font-option').evaluateAll((els) => els.map((el) => el.textContent))
const groupTitles = (page: Page) =>
  page.locator('#host .ve-font-group-title').evaluateAll((els) => els.map((el) => el.textContent))
const fontButton = (page: Page) => page.locator('#host .ve-font-button')
// Abre ou fecha o menu pelo botão (o clique alterna), conferindo o estado
async function openMenu(page: Page) {
  if ((await fontButton(page).getAttribute('aria-expanded')) !== 'true')
    await fontButton(page).click()
  await expect(fontButton(page)).toHaveAttribute('aria-expanded', 'true')
}
async function closeMenu(page: Page) {
  if ((await fontButton(page).getAttribute('aria-expanded')) === 'true')
    await fontButton(page).click()
  await expect(fontButton(page)).toHaveAttribute('aria-expanded', 'false')
}

// Google Fonts simulado: devolve um CSS com @font-face para cada família pedida
async function fakeGoogle(page: Page, requests: string[] = []) {
  await page.route('https://fonts.googleapis.com/**', (route) => {
    const url = route.request().url()
    requests.push(url)
    const families = [...url.matchAll(/family=([^:&]+)/g)].map((m) => m[1].replace(/\+/g, ' '))
    const css = families
      .map((f) => `@font-face{font-family:'${f}';src:url(/fontes-teste/${f}.ttf);}`)
      .join('\n')
    return route.fulfill({ status: 200, contentType: 'text/css', body: css })
  })
  await page.route('**/fontes-teste/**', (route) =>
    route.fulfill({ status: 200, contentType: 'font/ttf', body: FONT_FILE }),
  )
}

test.describe('fontes (beta.4)', () => {
  test('menu padrão: só fontes do sistema, sob o título "System", sem Google', async ({ page }) => {
    const requests: string[] = []
    page.on('request', (r) => {
      if (r.url().includes('fonts.g')) requests.push(r.url())
    })
    await mount(page, { initialContent: '<p>texto</p>' })
    await openMenu(page)
    expect(await groupTitles(page)).toEqual(['System'])
    expect(await menuOptions(page)).toEqual([
      'System default',
      'Arial',
      'Courier New',
      'Georgia',
      'Tahoma',
      'Times New Roman',
      'Trebuchet MS',
      'Verdana',
    ])
    expect(requests).toEqual([])
  })

  test('pacote do Google: 33 fontes em 6 grupos, nome escrito na própria fonte', async ({
    page,
  }) => {
    const requests: string[] = []
    await fakeGoogle(page, requests)
    await mount(page, { initialContent: '<p>texto</p>', fontPack: 'google', locale: 'pt-BR' })
    await openMenu(page)
    expect(await groupTitles(page)).toEqual([
      'Sistema',
      'Sem serifa',
      'Com serifa',
      'Títulos',
      'Manuscritas',
      'Código',
    ])
    expect(await menuOptions(page)).toHaveLength(33)
    expect((await menuOptions(page))[0]).toBe('Padrão do sistema')
    const lora = page.locator('#host .ve-font-option', { hasText: 'Lora' })
    expect(await lora.evaluate((el) => (el as HTMLElement).style.fontFamily)).toContain('Lora')
    // Um pedido só ao Google, com o pacote inteiro
    expect(requests).toHaveLength(1)
    expect(requests[0].match(/family=/g)).toHaveLength(25)
  })

  test('escolher uma fonte do pacote aplica e a fonte carrega', async ({ page }) => {
    await fakeGoogle(page)
    const { html } = await mount(page, {
      initialContent: '<p>um texto aqui</p>',
      fontPack: 'google',
    })
    await selectText(page, 'texto')
    await openMenu(page)
    await page.locator('#host .ve-font-option', { hasText: 'Lora' }).click()
    expect(await html()).toMatch(/font-family:\s*Lora, Georgia, serif/)
    await expect
      .poll(() =>
        page.evaluate(async () => {
          await document.fonts.load('16px Lora')
          return document.fonts.check('16px Lora')
        }),
      )
      .toBe(true)
    await expect(page.locator('#host .ve-font-button')).toHaveText(/Lora/)
  })

  test('Google fora do ar: o pacote sai do menu', async ({ page }) => {
    await page.route('https://fonts.googleapis.com/**', (route) => route.abort())
    await mount(page, { initialContent: '<p>texto</p>', fontPack: 'google' })
    await openMenu(page)
    await expect(page.locator('#host .ve-font-option')).toHaveCount(8)
    expect(await groupTitles(page)).toEqual(['System'])
  })

  test('fonte própria: carrega no editor, entra no menu e aplica', async ({ page }) => {
    await page.route('**/fontes/**', (route) =>
      route.fulfill({ status: 200, contentType: 'font/ttf', body: FONT_FILE }),
    )
    const { html } = await mount(page, {
      initialContent: '<p>um texto aqui</p>',
      customFonts: [{ family: 'Marca Sans', sources: [{ url: '/fontes/marca.ttf' }] }],
    })
    await openMenu(page)
    expect(await groupTitles(page)).toEqual(['System', 'Custom fonts'])
    expect((await menuOptions(page)).at(-1)).toBe('Marca Sans')
    await closeMenu(page)
    await selectText(page, 'texto')
    await openMenu(page)
    await page.locator('#host .ve-font-option', { hasText: 'Marca Sans' }).click()
    expect(await html()).toMatch(/font-family:\s*(&quot;)?Marca Sans(&quot;)?, sans-serif/)
    expect(await page.evaluate(() => document.fonts.check('16px "Marca Sans"'))).toBe(true)
  })

  test('fonte própria com arquivo inexistente sai do menu; a boa fica', async ({ page }) => {
    await page.route('**/fontes/**', (route) => route.fulfill({ status: 404, body: '' }))
    await page.route('**/fontes-ok/**', (route) =>
      route.fulfill({ status: 200, contentType: 'font/ttf', body: FONT_FILE }),
    )
    await mount(page, {
      initialContent: '<p>texto</p>',
      customFonts: [
        { family: 'Quebrada', sources: [{ url: '/fontes/quebrada.woff2' }] },
        { family: 'Boa', sources: [{ url: '/fontes-ok/boa.ttf' }] },
      ],
    })
    await expect
      .poll(async () => {
        await openMenu(page)
        const options = await menuOptions(page)
        await closeMenu(page)
        return options.filter((o) => o === 'Quebrada' || o === 'Boa')
      })
      .toEqual(['Boa'])
    // Espera mais um pouco: a boa continua no menu
    await page.waitForTimeout(500)
    await openMenu(page)
    expect(await menuOptions(page)).toContain('Boa')
  })

  test('o @font-face das fontes próprias sai da página quando o editor é desmontado', async ({
    page,
  }) => {
    await page.route('**/fontes/**', (route) =>
      route.fulfill({ status: 200, contentType: 'font/ttf', body: FONT_FILE }),
    )
    await mount(page, {
      customFonts: [{ family: 'Marca Sans', sources: [{ url: '/fontes/marca.ttf' }] }],
    })
    expect(await page.locator('style[id^="versaedit-custom-fonts"]').count()).toBe(1)
    await page.evaluate(() => window.__mount({ initialContent: '<p>x</p>' }, {}))
    await expect(page.locator('style[id^="versaedit-custom-fonts"]')).toHaveCount(0)
  })
})
