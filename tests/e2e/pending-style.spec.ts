// 0.5.0-beta.4, Lote 2: fonte, tamanho e cor escolhidos sem seleção (antes de
// digitar), como no Word: a barra mostra a escolha, o texto digitado — inclusive
// letras com acento, que chegam por composição — sai com ela, e mover o cursor
// desfaz a escolha. A barra mostra o tamanho real (13,5) e escolher 14 aplica.
import { expect, test, type Page } from '@playwright/test'
import { mount, selectText } from './helpers'

const sizeSelect = (page: Page) => page.locator('#host select[aria-label="Font size"]')
const fontButton = (page: Page) => page.locator('#host button[aria-label="Font family"]')

// Estilo calculado do trecho de texto que contém `text`
const styleOf = (page: Page, text: string) =>
  page.locator('#host .ve-content').evaluate((el, t) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const node = walker.currentNode as Text
      if (node.data.includes(t)) {
        const css = getComputedStyle(node.parentElement!)
        return { size: css.fontSize, family: css.fontFamily, color: css.color }
      }
    }
    return null
  }, text)

test.describe('estilo escolhido antes de digitar (beta.4)', () => {
  test('tamanho: a barra mostra a escolha e o texto digitado sai com ele', async ({ page }) => {
    const t = await mount(page, { initialContent: '<p>abc</p>' })
    await t.caretToEnd()
    await sizeSelect(page).selectOption('24')
    // A barra não volta para o tamanho do texto em volta (12)
    await page.waitForTimeout(100)
    await expect(sizeSelect(page)).toHaveValue('24')
    await page.keyboard.type('XY')
    expect((await styleOf(page, 'XY'))?.size).toBe('32px')
    await expect(sizeSelect(page)).toHaveValue('24')
  })

  test('fonte: a barra mostra a escolha e o texto digitado sai com ela', async ({ page }) => {
    const t = await mount(page, { initialContent: '<p>abc</p>' })
    await t.caretToEnd()
    await fontButton(page).click()
    await page.locator('#host .ve-font-option', { hasText: 'Georgia' }).click()
    await page.waitForTimeout(100)
    await expect(fontButton(page)).toContainText('Georgia')
    await page.keyboard.type('XY')
    expect((await styleOf(page, 'XY'))?.family).toContain('Georgia')
    await expect(fontButton(page)).toContainText('Georgia')
  })

  test('fonte e tamanho juntos valem para o mesmo texto', async ({ page }) => {
    const t = await mount(page, { initialContent: '<p>abc</p>' })
    await t.caretToEnd()
    await sizeSelect(page).selectOption('20')
    await fontButton(page).click()
    await page.locator('#host .ve-font-option', { hasText: 'Georgia' }).click()
    await expect(sizeSelect(page)).toHaveValue('20')
    await page.keyboard.type('XY')
    const css = await styleOf(page, 'XY')
    expect(Number.parseFloat(css!.size)).toBeCloseTo((20 * 96) / 72, 1)
    expect(css?.family).toContain('Georgia')
  })

  test('mover o cursor desfaz a escolha (como no Word)', async ({ page }) => {
    const t = await mount(page, { initialContent: '<p>abc def</p>' })
    await t.caretToEnd()
    await sizeSelect(page).selectOption('24')
    await page.keyboard.press('Home')
    await page.waitForTimeout(100)
    await expect(sizeSelect(page)).toHaveValue('12')
    await page.keyboard.type('Z')
    expect((await styleOf(page, 'Z'))?.size).toBe('16px')
  })

  test('letra com acento (composição: tecla morta, sugestões do Windows)', async ({
    page,
    browserName,
  }) => {
    // A composição é simulada como o navegador a faz: compositionstart, o texto
    // entra no cursor (sem beforeinput cancelável) e compositionend com o texto
    test.skip(browserName === 'firefox', 'o Firefox não dispara composição sintética igual')
    const t = await mount(page, { initialContent: '<p>abc</p>' })
    await t.caretToEnd()
    await sizeSelect(page).selectOption('24')
    await page.locator('#host .ve-content').evaluate((el) => {
      el.dispatchEvent(new CompositionEvent('compositionstart', { data: '' }))
      // Como o navegador: o texto composto entra no nó de texto, com o cursor nele
      const range = getSelection()!.getRangeAt(0)
      const node = range.startContainer as Text
      node.insertData(range.startOffset, 'á')
      const caret = document.createRange()
      caret.setStart(node, range.startOffset + 1)
      caret.collapse(true)
      getSelection()!.removeAllRanges()
      getSelection()!.addRange(caret)
      el.dispatchEvent(new CompositionEvent('compositionend', { data: 'á' }))
    })
    await page.waitForTimeout(50)
    expect((await styleOf(page, 'á'))?.size).toBe('32px')
    // O resto da palavra continua no tamanho escolhido
    await page.keyboard.type('gua')
    expect((await styleOf(page, 'gua'))?.size).toBe('32px')
  })
})

test.describe('tamanho real na barra (beta.4)', () => {
  test('texto de 13,5 pt: a barra mostra 13.5 e escolher 14 aplica', async ({ page }) => {
    const t = await mount(page, {
      initialContent: '<p><span style="font-size: 13.5pt">colado do site</span></p>',
    })
    await selectText(page, 'colado do site')
    await page.waitForTimeout(100)
    await expect(sizeSelect(page)).toHaveValue('13.5')
    await expect(sizeSelect(page).locator('option:checked')).toHaveText('13.5 pt')
    await sizeSelect(page).selectOption('14')
    expect(Number.parseFloat((await styleOf(page, 'colado do site'))!.size)).toBeCloseTo(
      (14 * 96) / 72,
      1,
    )
    expect(await t.dom()).toContain('font-size: 14pt')
    // 13,5 não está mais no texto: some do menu
    await expect(sizeSelect(page).locator('option[value="13.5"]')).toHaveCount(0)
  })

  test('em português, a barra mostra 13,5 pt', async ({ page }) => {
    await mount(page, {
      locale: 'pt-BR',
      initialContent: '<p><span style="font-size: 13.5pt">texto</span></p>',
    })
    await selectText(page, 'texto')
    await expect(
      page.locator('#host select[aria-label="Tamanho da fonte"] option:checked'),
    ).toHaveText('13,5 pt')
  })

  test('tamanho do menu continua mostrado como sempre', async ({ page }) => {
    await mount(page, { initialContent: '<p><span style="font-size: 18pt">abc</span></p>' })
    await selectText(page, 'abc')
    await expect(sizeSelect(page)).toHaveValue('18')
    await expect(sizeSelect(page).locator('option')).toHaveCount(16)
  })
})
