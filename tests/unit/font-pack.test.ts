// 0.5.0-beta.4, Lote 4: fontes em três camadas (sistema, pacote do Google Fonts,
// fontes próprias). Só entra no menu a fonte que aparece igual no editor e no site.
import { describe, expect, it } from 'vitest'
import { DEFAULT_FONT, DEFAULT_FONT_FAMILIES } from '../../src/core/defaults'
import {
  customFontOptions,
  customFontsCss,
  customFontValue,
  GOOGLE_FONT_PACK,
  GOOGLE_FONT_PACK_URL,
  googleFontsUrlFor,
  usedFontFamilies,
} from '../../src/core/font-pack'
import { en } from '../../src/core/i18n/en'
import { fontOptionLabel, groupFontOptions } from '../../src/react/toolbar/FontPicker'

describe('camada 1: fontes do sistema', () => {
  it('o menu padrão não tem Segoe UI nem os nomes genéricos', () => {
    const labels = DEFAULT_FONT_FAMILIES.map((font) => font.label)
    expect(labels).toEqual([
      'System UI',
      'Arial',
      'Courier New',
      'Georgia',
      'Tahoma',
      'Times New Roman',
      'Trebuchet MS',
      'Verdana',
    ])
    expect(DEFAULT_FONT_FAMILIES.every((font) => font.group === 'system')).toBe(true)
  })
  it('a fonte da interface aparece como "Padrão do sistema" (traduzida)', () => {
    const system = DEFAULT_FONT_FAMILIES[0]
    expect(system.value).toBe(DEFAULT_FONT)
    expect(fontOptionLabel(system, en)).toBe('System default')
    expect(fontOptionLabel(DEFAULT_FONT_FAMILIES[1], en)).toBe('Arial')
  })
})

describe('camada 2: pacote do Google Fonts', () => {
  it('25 fontes em 5 grupos, sem repetir', () => {
    expect(GOOGLE_FONT_PACK).toHaveLength(25)
    expect(new Set(GOOGLE_FONT_PACK.map((font) => font.label)).size).toBe(25)
    const count = (group: string) => GOOGLE_FONT_PACK.filter((f) => f.group === group).length
    expect([
      count('sans'),
      count('serif'),
      count('display'),
      count('handwriting'),
      count('mono'),
    ]).toEqual([10, 6, 3, 3, 3])
  })
  it('cada fonte tem reserva parecida e a especificação do Google', () => {
    const open = GOOGLE_FONT_PACK.find((font) => font.label === 'Open Sans')!
    expect(open.value).toBe("'Open Sans', Arial, sans-serif")
    expect(open.google).toBe('Open Sans:ital,wght@0,400;0,700;1,400;1,700')
    // Fontes com um peso só não pedem pesos (o Google recusaria o pedido)
    expect(GOOGLE_FONT_PACK.find((f) => f.label === 'Pacifico')!.google).toBe('Pacifico')
    expect(GOOGLE_FONT_PACK.find((f) => f.label === 'Bebas Neue')!.google).toBe('Bebas Neue')
  })
  it('um endereço só para o pacote inteiro', () => {
    expect(GOOGLE_FONT_PACK_URL.startsWith('https://fonts.googleapis.com/css2?')).toBe(true)
    expect(GOOGLE_FONT_PACK_URL.match(/family=/g)).toHaveLength(25)
    expect(GOOGLE_FONT_PACK_URL).toContain('family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&')
    expect(GOOGLE_FONT_PACK_URL.endsWith('&display=swap')).toBe(true)
  })
})

describe('página publicada: só as fontes usadas', () => {
  const html =
    '<p style="font-family: &quot;Open Sans&quot;, Arial, sans-serif;">a</p>' +
    '<h2><span style="font-family: Lora, Georgia, serif">b</span></h2>' +
    '<p style="font-family: Arial, Helvetica, sans-serif">c</p>'

  it('lê as famílias do HTML gravado pelo editor', () => {
    expect([...usedFontFamilies(html)].sort()).toEqual(['arial', 'lora', 'open sans'])
  })
  it('endereço com as fontes do pacote usadas, e nada mais', () => {
    expect(googleFontsUrlFor(html)).toBe(
      'https://fonts.googleapis.com/css2?family=Open+Sans:ital,wght@0,400;0,700;1,400;1,700' +
        '&family=Lora:ital,wght@0,400;0,700;1,400;1,700&display=swap',
    )
  })
  it('sem fonte do pacote: null (nenhum acesso ao Google)', () => {
    expect(googleFontsUrlFor('<p style="font-family: Arial">x</p><p>y</p>')).toBeNull()
  })
  it('inclui a fonte padrão do texto informada pelo site', () => {
    expect(googleFontsUrlFor('<p>x</p>', ["'Playfair Display', Georgia, serif", undefined])).toBe(
      'https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,700;1,400;1,700&display=swap',
    )
  })
})

describe('camada 3: fontes próprias', () => {
  const marca = {
    family: 'Marca Sans',
    sources: [
      { url: '/fontes/marca.woff2' },
      { url: '/fontes/marca-bold.woff2', weight: 700 },
      { url: '/fontes/marca-italic.ttf', style: 'italic' as const },
    ],
  }
  it('gera um @font-face por arquivo, com formato, peso e estilo', () => {
    expect(customFontsCss([marca]).split('\n')).toEqual([
      '@font-face{font-family:"Marca Sans";src:url("/fontes/marca.woff2") format("woff2");font-weight:400;font-style:normal;font-display:swap}',
      '@font-face{font-family:"Marca Sans";src:url("/fontes/marca-bold.woff2") format("woff2");font-weight:700;font-style:normal;font-display:swap}',
      '@font-face{font-family:"Marca Sans";src:url("/fontes/marca-italic.ttf") format("truetype");font-weight:400;font-style:italic;font-display:swap}',
    ])
  })
  it('opção do menu no grupo das fontes próprias', () => {
    expect(customFontOptions([marca, { family: 'Sem arquivo', sources: [] }])).toEqual([
      { label: 'Marca Sans', value: '"Marca Sans", sans-serif', group: 'custom' },
    ])
    expect(customFontValue({ ...marca, fallback: 'Georgia, serif' })).toBe(
      '"Marca Sans", Georgia, serif',
    )
  })
  it('"</style>" no nome ou no endereço não fecha o elemento <style>', () => {
    const css = customFontsCss([
      { family: 'X</style><script>', sources: [{ url: 'a.woff2?</style>' }] },
    ])
    expect(css).not.toContain('<')
    expect(css).toContain('font-family:"X\\3c /style>')
  })
  it('valores hostis não escapam do CSS', () => {
    const css = customFontsCss([
      {
        family: 'X"}body{color:red',
        fallback: 'serif; } body { display:none',
        sources: [
          { url: 'javascript:alert(1)' },
          { url: 'a.woff2")}body{color:red}', weight: '700;color:red' },
        ],
      },
    ])
    expect(css.split('\n')).toHaveLength(1)
    expect(css).toContain('font-family:"X\\"}body{color:red"')
    expect(css).toContain('src:url("a.woff2\\")}body{color:red}")')
    expect(css).toContain('font-weight:400;')
    expect(
      customFontValue({ family: 'X', fallback: 'serif; } body { display:none', sources: [] }),
    ).toBe('"X", sans-serif')
  })
})

describe('menu em grupos', () => {
  it('agrupa na ordem em que aparecem; sem grupo, um bloco só', () => {
    const groups = groupFontOptions([...DEFAULT_FONT_FAMILIES, ...GOOGLE_FONT_PACK])
    expect(groups.map((g) => [g.group, g.fonts.length])).toEqual([
      ['system', 8],
      ['sans', 10],
      ['serif', 6],
      ['display', 3],
      ['handwriting', 3],
      ['mono', 3],
    ])
    const flat = groupFontOptions([
      { label: 'A', value: 'A' },
      { label: 'B', value: 'B' },
    ])
    expect(flat).toEqual([
      {
        group: undefined,
        fonts: [
          { label: 'A', value: 'A' },
          { label: 'B', value: 'B' },
        ],
      },
    ])
  })
})
