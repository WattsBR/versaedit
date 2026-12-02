// 0.5.0-beta.4, Lote 5: pincel de formatação, como no Word. Um clique no botão
// aplica uma vez; clique duplo deixa ligado até Esc ou novo clique no botão.
import { expect, test, type Page } from '@playwright/test'
import { mount, selectText } from './helpers'

const painter = (page: Page) => page.locator('#host .ve-painter')

// Retângulo de um trecho de texto do editor (primeira ocorrência)
const textRect = (page: Page, text: string) =>
  page.evaluate((t) => {
    const ed = document.querySelector<HTMLElement>('#host .ve-content')!
    const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const node = walker.currentNode as Text
      const i = node.data.indexOf(t)
      if (i < 0) continue
      const range = document.createRange()
      range.setStart(node, i)
      range.setEnd(node, i + t.length)
      const r = range.getBoundingClientRect()
      return { left: r.left, right: r.right, y: r.top + r.height / 2 }
    }
    throw new Error(`texto não encontrado: ${t}`)
  }, text)

// Clique no meio de uma palavra
async function clickWord(page: Page, word: string) {
  const r = await textRect(page, word)
  await page.mouse.click((r.left + r.right) / 2, r.y)
}

// Arrasta o mouse do começo do primeiro caractere até logo depois do último
async function dragOver(page: Page, text: string) {
  const r = await textRect(page, text)
  await page.mouse.move(r.left + 1, r.y)
  await page.mouse.down()
  await page.mouse.move((r.left + r.right) / 2, r.y, { steps: 4 })
  await page.mouse.move(r.right + 1, r.y, { steps: 4 })
  await page.mouse.up()
}

// Estilo calculado do texto (no elemento do primeiro caractere)
const styleOf = (page: Page, text: string) =>
  page.evaluate((t) => {
    const ed = document.querySelector<HTMLElement>('#host .ve-content')!
    const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const node = walker.currentNode as Text
      if (!node.data.includes(t)) continue
      const el = node.parentElement!
      const s = getComputedStyle(el)
      let lines = ''
      let highlight = ''
      for (let e: HTMLElement | null = el; e && e !== ed; e = e.parentElement) {
        const own = getComputedStyle(e)
        lines += ` ${own.textDecorationLine}`
        if (!highlight && own.backgroundColor !== 'rgba(0, 0, 0, 0)')
          highlight = own.backgroundColor
      }
      return {
        family: s.fontFamily.split(',')[0].replace(/["']/g, ''),
        size: Math.round(parseFloat(s.fontSize) * 0.75 * 10) / 10,
        color: s.color,
        bold: parseInt(s.fontWeight, 10) >= 600,
        italic: s.fontStyle === 'italic',
        underline: lines.includes('underline'),
        highlight,
      }
    }
    throw new Error(`texto não encontrado: ${t}`)
  }, text)

const SOURCE =
  '<p><span style="font-family: Georgia, serif; font-size: 18pt; color: rgb(200, 0, 0);">' +
  '<b>fonte</b></span> e o alvo aqui, mais outro alvo2 no fim</p>'

test.describe('pincel de formatação (beta.4)', () => {
  test('um clique: copia do trecho e aplica uma vez na palavra clicada', async ({ page }) => {
    const { content } = await mount(page, { initialContent: SOURCE })
    await content.click()
    await selectText(page, 'fonte')
    await painter(page).click()
    await expect(painter(page)).toHaveAttribute('aria-pressed', 'true')
    await expect(content).toHaveClass(/ve-painting/)
    await clickWord(page, 'alvo')
    await expect(painter(page)).toHaveAttribute('aria-pressed', 'false')
    await expect(content).not.toHaveClass(/ve-painting/)
    await expect
      .poll(() => styleOf(page, 'alvo'))
      .toMatchObject({
        family: 'Georgia',
        size: 18,
        color: 'rgb(200, 0, 0)',
        bold: true,
      })
    // Desligado: clicar em outra palavra não muda nada
    await clickWord(page, 'alvo2')
    await page.waitForTimeout(300)
    expect(await styleOf(page, 'alvo2')).toMatchObject({
      family: expect.not.stringMatching(/Georgia/),
      bold: false,
    })
  })

  test('clique duplo: fica ligado para vários trechos, Esc desliga', async ({ page }) => {
    const { content } = await mount(page, { initialContent: SOURCE })
    await content.click()
    await selectText(page, 'fonte')
    await painter(page).dblclick()
    await expect(painter(page)).toHaveAttribute('aria-pressed', 'true')
    await clickWord(page, 'alvo')
    // A palavra muda de fonte e a linha se mexe: mede o próximo trecho depois
    await expect.poll(() => styleOf(page, 'alvo')).toMatchObject({ family: 'Georgia' })
    await dragOver(page, 'outro alvo2')
    await expect(painter(page)).toHaveAttribute('aria-pressed', 'true')
    for (const text of ['alvo', 'outro', 'alvo2']) {
      await expect
        .poll(() => styleOf(page, text), text)
        .toMatchObject({
          family: 'Georgia',
          size: 18,
          bold: true,
        })
    }
    await page.keyboard.press('Escape')
    await expect(painter(page)).toHaveAttribute('aria-pressed', 'false')
    await expect(content).not.toHaveClass(/ve-painting/)
  })

  test('novo clique no botão desliga sem aplicar', async ({ page }) => {
    const { content, dom } = await mount(page, { initialContent: SOURCE })
    await content.click()
    await selectText(page, 'fonte')
    const before = await dom()
    await painter(page).click()
    await page.waitForTimeout(400)
    await painter(page).click()
    await expect(painter(page)).toHaveAttribute('aria-pressed', 'false')
    await clickWord(page, 'alvo')
    expect(await dom()).toBe(before)
  })

  test('troca a formatação do destino: itálico e sublinhado saem; marca-texto vem', async ({
    page,
  }) => {
    const { content } = await mount(page, {
      initialContent:
        '<p><span style="background-color: rgb(255, 255, 0);">marcado</span> e ' +
        '<i><u>enfeitado</u></i> no fim</p>',
    })
    await content.click()
    await selectText(page, 'marcado')
    await painter(page).click()
    await clickWord(page, 'enfeitado')
    await expect
      .poll(() => styleOf(page, 'enfeitado'))
      .toMatchObject({
        italic: false,
        underline: false,
        highlight: 'rgb(255, 255, 0)',
      })
  })

  test('parágrafo inteiro recebe também o alinhamento e o espaçamento', async ({ page }) => {
    const { content } = await mount(page, {
      initialContent:
        '<p style="text-align: center; margin-bottom: 24pt; line-height: 2;">origem</p>' +
        '<p>destino inteiro</p><p>só uma parte daqui</p>',
    })
    await content.click()
    await selectText(page, 'origem')
    await painter(page).dblclick()
    await dragOver(page, 'destino inteiro')
    await expect.poll(() => content.locator('p').nth(1).getAttribute('style')).toBeTruthy()
    await dragOver(page, 'uma parte')
    await expect.poll(() => content.locator('p').nth(2).innerHTML()).toContain('<span')
    await page.waitForTimeout(100)
    const blocks = await content.locator('p').evaluateAll((ps) =>
      ps.map((p) => ({
        align: (p as HTMLElement).style.textAlign,
        after: (p as HTMLElement).style.marginBottom,
        line: (p as HTMLElement).style.lineHeight,
      })),
    )
    expect(blocks[1]).toEqual({ align: 'center', after: '24pt', line: '2' })
    // Parte de um parágrafo: só o texto muda, o parágrafo não
    expect(blocks[2]).toEqual({ align: '', after: '', line: '' })
  })

  test('um Ctrl+Z desfaz a aplicação inteira', async ({ page }) => {
    const { content, dom } = await mount(page, { initialContent: SOURCE })
    await content.click()
    await selectText(page, 'fonte')
    await painter(page).click()
    const before = await dom()
    await clickWord(page, 'alvo')
    await expect.poll(dom).not.toBe(before)
    await page.keyboard.press('Control+z')
    await expect.poll(dom).toBe(before)
  })

  test('sem cursor no editor, o botão não liga', async ({ page }) => {
    await mount(page, { initialContent: SOURCE })
    await painter(page).click()
    await expect(painter(page)).toHaveAttribute('aria-pressed', 'false')
  })
})
