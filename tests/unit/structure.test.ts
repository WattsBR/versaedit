// 0.5.0-beta.4, Lote 1: estrutura do HTML colado ou carregado (blocos dentro de
// elementos de linha, o <b> do Google Docs e o alinhamento só onde tem efeito)
import { describe, expect, it } from 'vitest'
import { DEFAULT_FONT_FAMILIES } from '../../src/core/defaults'
import { sanitizeRichPaste } from '../../src/core/paste'
import { sanitizeHtml } from '../../src/core/sanitize'
import { liftBlocksOutOfInline } from '../../src/core/structure'

const FAMILIES = DEFAULT_FONT_FAMILIES

const corpo = (html: string) => {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return doc.body
}
/** Algum bloco dentro de um elemento de linha? */
const blocoEmLinha = (html: string) =>
  corpo(html).querySelector(
    ':is(span,b,strong,i,em,u,a,s,sub,sup,code) :is(p,div,h1,h2,h3,h4,h5,h6,ul,ol,li,blockquote,pre,table,hr)',
  ) !== null

// O que o Chrome põe na área de transferência ao copiar parte de uma página:
// um span com o estilo calculado em volta de toda a cópia
const CHROME = `<meta charset="utf-8"><span style="color: rgb(0, 0, 0); font-family: Arial; font-size: 18px; text-align: start;"><h2>Título</h2><p>Primeiro parágrafo</p><p>Segundo <b>forte</b></p></span>`

// O que o Google Docs põe: um <b> sem efeito (font-weight:normal) em volta de tudo
const GOOGLE_DOCS = `<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1234-abcd"><p dir="ltr" style="text-align: center;"><span style="font-size:12pt;">Centro</span></p><p dir="ltr"><span style="font-size:12pt;font-weight:700;">Negrito</span></p></b>`

describe('colagem: blocos dentro de elementos de linha (beta.4)', () => {
  it('o span do Chrome não fica em volta dos parágrafos', () => {
    const out = sanitizeRichPaste(CHROME, FAMILIES)
    expect(blocoEmLinha(out)).toBe(false)
    const body = corpo(out)
    expect(Array.from(body.children).map((el) => el.tagName)).toEqual(['H2', 'P', 'P'])
  })

  it('o tamanho de origem fica no texto de cada bloco (opção A: como o Word)', () => {
    const out = sanitizeRichPaste(CHROME, FAMILIES)
    const body = corpo(out)
    body.querySelectorAll('h2, p').forEach((bloco) => {
      const span = bloco.querySelector(':scope > span') as HTMLElement | null
      expect(span?.style.fontSize).toBe('13.5pt')
      expect(span?.style.fontFamily).toBe('Arial')
    })
    // O negrito de dentro continua dentro
    expect(body.querySelector('p:last-child b')?.textContent).toBe('forte')
  })

  it('o alinhamento "start" do span não fica em lugar nenhum', () => {
    const out = sanitizeRichPaste(CHROME, FAMILIES)
    expect(out).not.toContain('text-align')
  })

  it('o <b> do Google Docs some, e o negrito de verdade fica', () => {
    const out = sanitizeRichPaste(GOOGLE_DOCS, FAMILIES)
    const body = corpo(out)
    expect(Array.from(body.children).map((el) => el.tagName)).toEqual(['P', 'P'])
    expect(body.querySelector('b')).toBeNull()
    expect((body.querySelector('p:last-child span') as HTMLElement).style.fontWeight).toBe('700')
  })

  it('o alinhamento do parágrafo fica (como no Word)', () => {
    const out = sanitizeRichPaste(GOOGLE_DOCS, FAMILIES)
    expect((corpo(out).querySelector('p') as HTMLElement).style.textAlign).toBe('center')
  })

  it('alinhamento num elemento de linha sai; no parágrafo e na célula fica', () => {
    const out = sanitizeRichPaste(
      '<p style="text-align:right">a <span style="text-align:center">b</span></p><table><tr><td style="text-align:center">c</td></tr></table>',
      FAMILIES,
    )
    const body = corpo(out)
    expect((body.querySelector('p') as HTMLElement).style.textAlign).toBe('right')
    expect((body.querySelector('span') as HTMLElement | null)?.style.textAlign ?? '').toBe('')
    expect((body.querySelector('td') as HTMLElement).style.textAlign).toBe('center')
  })
})

describe('liftBlocksOutOfInline', () => {
  const corrigir = (html: string) => {
    const body = corpo(html)
    liftBlocksOutOfInline(body)
    return body.innerHTML
  }

  it('elementos de linha aninhados (span > b > p)', () => {
    const out = corrigir('<span style="color:red"><b><p>um</p><p>dois</p></b></span>')
    expect(out).toBe(
      '<p><span style="color:red"><b>um</b></span></p><p><span style="color:red"><b>dois</b></span></p>',
    )
  })

  it('texto solto entre blocos fica num elemento de linha próprio', () => {
    const out = corrigir('<span style="color:red">antes<p>meio</p>depois</span>')
    expect(out).toBe(
      '<span style="color:red">antes</span><p><span style="color:red">meio</span></p><span style="color:red">depois</span>',
    )
  })

  it('lista: os itens recebem o estilo, a lista sai inteira', () => {
    const out = corrigir('<span style="font-size:12pt"><ul><li>a</li><li>b</li></ul></span>')
    expect(blocoEmLinha(out)).toBe(false)
    expect(out).toBe(
      '<ul><li><span style="font-size:12pt">a</span></li><li><span style="font-size:12pt">b</span></li></ul>',
    )
  })

  it('tabela e linha horizontal saem como estão', () => {
    const out = corrigir(
      '<span style="color:red"><table><tbody><tr><td>x</td></tr></tbody></table><hr></span>',
    )
    expect(out).toBe('<table><tbody><tr><td>x</td></tr></tbody></table><hr>')
  })

  it('HTML já correto não muda', () => {
    const html = '<p><span style="color:red">a</span> <b>b</b></p><ul><li>c</li></ul>'
    expect(corrigir(html)).toBe(html)
  })
})

describe('conteúdo carregado (sanitizeHtml, beta.4)', () => {
  it('texto salvo com parágrafos dentro de um span se corrige ao abrir', () => {
    const out = sanitizeHtml('<span style="font-size:14pt"><p>um</p><p>dois</p></span>')
    expect(blocoEmLinha(out)).toBe(false)
    expect(out).toBe(
      '<p><span style="font-size: 14pt;">um</span></p><p><span style="font-size: 14pt;">dois</span></p>',
    )
  })

  it('abrir duas vezes dá o mesmo HTML', () => {
    const uma = sanitizeHtml(CHROME)
    expect(sanitizeHtml(uma)).toBe(uma)
  })

  it('alinhamento num span sai; no parágrafo fica', () => {
    const out = sanitizeHtml(
      '<p style="text-align:center"><span style="text-align:right">a</span></p>',
    )
    expect(out).toBe('<p style="text-align: center;"><span>a</span></p>')
  })
})
