// 0.5.0-beta.4, Lote 3: a área de edição dentro de um contêiner escondido (aba com
// display:none). Escondida, a moldura mede zero: isso não pode virar tamanho
// (área encolhida), nem aviso de 0×0, nem limite de largura zero. Ao aparecer,
// vale o tamanho de antes, ou o pedido pela aplicação enquanto estava escondida.
import { expect, test, type Page } from '@playwright/test'
import { mount } from './helpers'

test.use({ viewport: { width: 1300, height: 1000 } })

type Size = { width: number; height: number }
const getSize = (page: Page) =>
  page.evaluate(() => window.__ref.current!.getSize()) as Promise<Size | null>
const setSize = (page: Page, size: Partial<Size>) =>
  page.evaluate((s) => window.__ref.current!.setSize(s), size) as Promise<Size | null>
const resizes = (page: Page) => page.evaluate(() => window.__out.resizes)
const nextFrames = (page: Page) =>
  page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))),
  )
const setHidden = async (page: Page, hidden: boolean) => {
  await page.evaluate((h) => {
    document.getElementById('host')!.style.display = h ? 'none' : ''
  }, hidden)
  await nextFrames(page)
}
const contentBox = (page: Page) =>
  page.locator('#host .ve-content').evaluate((el) => ({
    width: (el as HTMLElement).offsetWidth,
    height: (el as HTMLElement).offsetHeight,
    styleWidth: (el as HTMLElement).style.width,
  }))

const PROPS = {
  initialContent: '<p>texto</p>',
  width: 700,
  height: 300,
  resizable: { minWidth: 300, maxWidth: 900, minHeight: 150, maxHeight: 500 },
}

test.describe('área de edição em contêiner escondido (beta.4)', () => {
  test('montada escondida: ao aparecer tem o tamanho configurado', async ({ page }) => {
    await page.goto('/harness.html')
    await page.waitForFunction(() => typeof window.__mount === 'function')
    await page.evaluate(() => {
      document.getElementById('host')!.style.display = 'none'
    })
    await page.evaluate((p) => window.__mount(p, {}), PROPS)
    await nextFrames(page)
    await setHidden(page, false)
    expect(await getSize(page)).toEqual({ width: 700, height: 300 })
    const box = await contentBox(page)
    expect(box.width).toBeGreaterThan(600)
    expect(box.height).toBeGreaterThan(250)
    // Nada de tamanho zero avisado ou gravado enquanto estava escondida
    expect(await resizes(page)).toEqual([])
  })

  test('tamanho escolhido pelo usuário continua depois de esconder e mostrar', async ({ page }) => {
    await mount(page, PROPS)
    expect(await setSize(page, { width: 820, height: 420 })).toEqual({ width: 820, height: 420 })
    await setHidden(page, true)
    await setHidden(page, false)
    expect(await getSize(page)).toEqual({ width: 820, height: 420 })
    const box = await contentBox(page)
    expect(box.styleWidth).not.toBe('0px')
    expect(box.width).toBeGreaterThan(700)
    // Esconder não é um redimensionamento (nenhum 'end' com 0 ou o mínimo)
    expect(await resizes(page)).toEqual([])
  })

  test('setSize com a área escondida vale quando ela aparece', async ({ page }) => {
    await mount(page, PROPS)
    await setHidden(page, true)
    await setSize(page, { width: 640, height: 360 })
    await setHidden(page, false)
    expect(await getSize(page)).toEqual({ width: 640, height: 360 })
  })
})
