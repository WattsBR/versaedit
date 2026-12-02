// 0.5.0-beta.4, Lote 1: colagem com blocos dentro de elementos de linha (o span
// de estilo do Chrome, o <b> do Google Docs). Depois de colar: HTML válido, o
// Backspace junta as linhas como no Word, os botões de alinhar funcionam e o
// tamanho de origem fica (como o "Manter formatação original" do Word).
// Colar só o texto (Ctrl+Shift+V: o navegador entrega só text/plain) assume a
// formatação de onde se cola, como o "Manter somente texto" do Word.
import { expect, test, type Page } from '@playwright/test'
import { mount, selectText } from './helpers'

async function caretIn(page: Page, text: string, offset: number) {
  await page.evaluate(
    ([t, o]) => {
      const ed = document.querySelector<HTMLElement>('#host .ve-content')!
      const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const node = walker.currentNode as Text
        const i = node.data.indexOf(t)
        if (i < 0) continue
        ed.focus()
        const range = document.createRange()
        range.setStart(node, i + o)
        range.collapse(true)
        getSelection()!.removeAllRanges()
        getSelection()!.addRange(range)
        return
      }
      throw new Error(`texto não encontrado: ${t}`)
    },
    [text, offset] as const,
  )
}

// Cola como o navegador: com text/html (se houver) e text/plain. No Firefox os
// dados de um evento criado por script não chegam: o tratador do núcleo recebe
// um evento simulado com os mesmos dados (o caminho do editor é o mesmo)
const paste = (page: Page, html: string | null, text: string) =>
  page.evaluate(
    ([html, text]) => {
      const data = new DataTransfer()
      if (html !== null) data.setData('text/html', html)
      data.setData('text/plain', text)
      const event = new ClipboardEvent('paste', {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      })
      const delivered = event.clipboardData?.getData('text/plain') === text
      document.querySelector('#host .ve-content')!.dispatchEvent(event)
      if (delivered) return
      const simulated = {
        clipboardData: {
          getData: (type: string) => (type === 'text/html' ? (html ?? '') : text),
        },
        preventDefault: () => {},
      }
      const core = window.__ref.current!.core as unknown as { handlePaste(e: unknown): void }
      core.handlePaste(simulated)
    },
    [html, text] as const,
  )

// Bloco dentro de bloco de texto ou de elemento de linha (HTML inválido)
const structureErrors = (page: Page) =>
  page.evaluate(() => {
    const ed = document.querySelector('#host .ve-content')!
    const errors: string[] = []
    ed.querySelectorAll('p, h1, h2, h3, h4, h5, h6, span, b, strong, i, em, u, a').forEach((el) => {
      const inner = el.querySelector(
        'p, div, h1, h2, h3, h4, h5, h6, ul, ol, li, table, blockquote, pre, hr',
      )
      if (inner) errors.push(`${inner.tagName} dentro de ${el.tagName}`)
    })
    return errors
  })

const CHROME = `<meta charset="utf-8"><span style="color: rgb(0, 0, 0); font-family: Arial; font-size: 18px; text-align: start;"><p>Primeira linha</p><p>Segunda linha</p></span>`
const GOOGLE_DOCS = `<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1234"><p dir="ltr"><span style="font-size:12pt;">Alfa do Docs</span></p><p dir="ltr"><span style="font-size:12pt;">Beta do Docs</span></p></b>`

test.describe('colar com blocos dentro de elementos de linha (beta.4)', () => {
  test('cópia do Chrome: HTML válido e tamanho de origem (13,5 pt)', async ({ page }) => {
    const t = await mount(page, { initialContent: '<p>ola</p>' })
    await caretIn(page, 'ola', 3)
    await paste(page, CHROME, 'Primeira linha\nSegunda linha')
    expect(await structureErrors(page)).toEqual([])
    const sizes = await t.content.evaluate((el) =>
      Array.from(el.querySelectorAll('span'))
        .filter((s) => /linha/.test(s.textContent ?? ''))
        .map((s) => s.style.fontSize),
    )
    expect(sizes.length).toBeGreaterThan(0)
    expect(new Set(sizes)).toEqual(new Set(['13.5pt']))
  })

  test('Backspace no início da segunda linha junta com a primeira', async ({ page }) => {
    const t = await mount(page, { initialContent: '<p><br></p>' })
    await t.content.click()
    await paste(page, CHROME, 'Primeira linha\nSegunda linha')
    const antes = await t.content.evaluate((el) => el.querySelectorAll('p').length)
    await caretIn(page, 'Segunda linha', 0)
    await page.keyboard.press('Backspace')
    expect(await structureErrors(page)).toEqual([])
    const depois = await t.content.evaluate((el) => ({
      paragrafos: el.querySelectorAll('p').length,
      texto: Array.from(el.querySelectorAll('p')).map((p) => p.textContent),
    }))
    expect(depois.paragrafos).toBe(antes - 1)
    expect(depois.texto.some((s) => s?.includes('Primeira linhaSegunda linha'))).toBe(true)
  })

  test('Google Docs: sem negrito fantasma, e Centralizar funciona no texto colado', async ({
    page,
  }) => {
    const t = await mount(page, { initialContent: '<p><br></p>' })
    await t.content.click()
    await paste(page, GOOGLE_DOCS, 'Alfa do Docs\nBeta do Docs')
    expect(await structureErrors(page)).toEqual([])
    expect(await t.content.evaluate((el) => el.querySelector('b'))).toBeNull()
    await selectText(page, 'Beta do Docs')
    await t.btn('Center').click()
    const alinhamento = await t.content.evaluate((el) => {
      const bloco = Array.from(el.querySelectorAll<HTMLElement>('p, div')).find((p) =>
        p.textContent?.includes('Beta do Docs'),
      )!
      return getComputedStyle(bloco).textAlign
    })
    expect(alinhamento).toBe('center')
  })

  test('colar só o texto (Ctrl+Shift+V) assume a formatação de onde se cola', async ({ page }) => {
    const t = await mount(page, {
      initialContent:
        '<p><span style="font-size: 20pt; color: rgb(200, 0, 0);">ola mundo</span></p>',
    })
    await caretIn(page, 'ola mundo', 4)
    await paste(page, null, 'XYZ ')
    const resultado = await t.content.evaluate((el) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const node = walker.currentNode as Text
        if (node.data.includes('XYZ')) {
          const css = getComputedStyle(node.parentElement!)
          return { tamanho: css.fontSize, cor: css.color, texto: el.textContent }
        }
      }
      return null
    })
    expect(resultado?.texto).toBe('ola XYZ mundo')
    // 20 pt = 26,6667 px
    expect(Number.parseFloat(resultado!.tamanho)).toBeCloseTo(26.67, 1)
    expect(resultado?.cor).toBe('rgb(200, 0, 0)')
  })
})

// O HTML do botão "copiar" de um chat (sem nenhum estilo), como colado em 01/12
const CHAT = `<h1>PROCURAÇÃO PARTICULAR</h1><p><strong>COM PODERES ESPECIAIS</strong></p><p><strong>OUTORGANTE:</strong> WALTER, brasileiro.</p><p><strong>IDENTIFICAÇÃO DO VEÍCULO:</strong></p><ul><li><p>Marca/modelo: HONDA</p></li><li><p>Ano: 2019</p></li></ul><p>Fim.</p>`

test.describe('colar de chat ou página sem estilo (beta.4)', () => {
  test("com pasteSpacing 'preserve': um espaço depois dos parágrafos e lista compacta", async ({
    page,
  }) => {
    const t = await mount(page, { initialContent: '<p><br></p>', pasteSpacing: 'preserve' })
    await t.content.click()
    await paste(page, CHAT, 'PROCURAÇÃO PARTICULAR')
    expect(await structureErrors(page)).toEqual([])
    const medidas = await t.content.evaluate((el) => {
      const css = (sel: string) => getComputedStyle(el.querySelector(sel)!)
      const p = Array.from(el.querySelectorAll(':scope > p')).find((x) =>
        x.textContent?.includes('OUTORGANTE'),
      )!
      return {
        paragrafo: getComputedStyle(p).marginBottom,
        entrelinha: getComputedStyle(p).lineHeight,
        fonte: getComputedStyle(p).fontSize,
        titulo: css('h1').marginBottom,
        item: css('li p').marginBottom,
      }
    })
    // 12 pt = 16 px; entrelinha 1,5 de 12 pt = 24 px
    expect(medidas.paragrafo).toBe('16px')
    expect(Number.parseFloat(medidas.entrelinha)).toBeCloseTo(
      Number.parseFloat(medidas.fonte) * 1.5,
      0,
    )
    expect(medidas.titulo).toBe('16px')
    expect(medidas.item).toBe('0px')
  })

  test("com pasteSpacing 'remove' (padrão): sem espaçamento, como sempre", async ({ page }) => {
    const t = await mount(page, { initialContent: '<p><br></p>' })
    await t.content.click()
    await paste(page, CHAT, 'PROCURAÇÃO PARTICULAR')
    expect(await t.content.evaluate((el) => el.querySelector('p[style*="margin"]'))).toBeNull()
  })
})
