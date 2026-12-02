// ─── FONTES: PACOTE DO GOOGLE FONTS E FONTES PRÓPRIAS (beta.4) ───────
// Regra: só entra no menu a fonte que aparece igual no editor e na página
// publicada. As do sistema já estão em todo computador; as do pacote vêm do
// Google Fonts (no editor e, pelo endereço de googleFontsUrlFor, no site); as
// próprias vêm dos arquivos do projeto (no site, pelo CSS de customFontsCss).
import { googleFontsUrl, type FontFamilyOption } from './defaults'

/** Fonte do pacote do Google Fonts: a opção do menu e a especificação do pedido */
export interface GoogleFontOption extends FontFamilyOption {
  /** Família e pesos no formato do Google Fonts (css2) */
  google: string
}

const ITALIC_400_700 = 'ital,wght@0,400;0,700;1,400;1,700'
const pack = (label: string, fallback: string, group: string, axes?: string): GoogleFontOption => {
  const family = /\s/.test(label) ? `'${label}'` : label
  return {
    label,
    value: `${family}, ${fallback}`,
    group,
    google: axes ? `${label}:${axes}` : label,
  }
}

/**
 * Pacote opcional de 25 fontes livres (licença OFL), servidas pelo Google
 * Fonts. Ligue com a prop fontPack="google". Os pesos pedidos são o normal (400)
 * e o negrito (700), com itálico onde a fonte tem.
 */
export const GOOGLE_FONT_PACK: GoogleFontOption[] = [
  pack('Inter', 'Arial, sans-serif', 'sans', ITALIC_400_700),
  pack('Lato', 'Arial, sans-serif', 'sans', ITALIC_400_700),
  pack('Montserrat', 'Arial, sans-serif', 'sans', ITALIC_400_700),
  pack('Nunito', 'Arial, sans-serif', 'sans', ITALIC_400_700),
  pack('Open Sans', 'Arial, sans-serif', 'sans', ITALIC_400_700),
  pack('Poppins', 'Arial, sans-serif', 'sans', ITALIC_400_700),
  pack('Raleway', 'Arial, sans-serif', 'sans', ITALIC_400_700),
  pack('Roboto', 'Arial, sans-serif', 'sans', ITALIC_400_700),
  pack('Source Sans 3', 'Arial, sans-serif', 'sans', ITALIC_400_700),
  pack('Work Sans', 'Arial, sans-serif', 'sans', ITALIC_400_700),
  pack('EB Garamond', 'Georgia, serif', 'serif', ITALIC_400_700),
  pack(
    'Fraunces',
    'Georgia, serif',
    'serif',
    'ital,opsz,wght@0,9..144,400;0,9..144,700;1,9..144,400;1,9..144,700',
  ),
  pack('Libre Baskerville', 'Georgia, serif', 'serif', 'ital,wght@0,400;0,700;1,400'),
  pack('Lora', 'Georgia, serif', 'serif', ITALIC_400_700),
  pack('Merriweather', 'Georgia, serif', 'serif', ITALIC_400_700),
  pack('Playfair Display', 'Georgia, serif', 'serif', ITALIC_400_700),
  pack('Archivo Black', 'Arial, sans-serif', 'display'),
  pack('Bebas Neue', 'Impact, Arial, sans-serif', 'display'),
  pack('Oswald', 'Arial, sans-serif', 'display', 'wght@400;700'),
  pack('Caveat', 'cursive', 'handwriting', 'wght@400;700'),
  pack('Dancing Script', 'cursive', 'handwriting', 'wght@400;700'),
  pack('Pacifico', 'cursive', 'handwriting'),
  pack('Fira Code', '"Courier New", monospace', 'mono', 'wght@400;700'),
  pack('JetBrains Mono', '"Courier New", monospace', 'mono', ITALIC_400_700),
  pack('Source Code Pro', '"Courier New", monospace', 'mono', ITALIC_400_700),
]

/** Endereço do Google Fonts com o pacote inteiro (o editor usa este) */
export const GOOGLE_FONT_PACK_URL = googleFontsUrl(GOOGLE_FONT_PACK.map((font) => font.google))

// Primeira família de um valor CSS de font-family, sem aspas e em minúsculas
const firstFamily = (value: string): string =>
  value.split(',')[0].replace(/['"]/g, '').trim().toLowerCase()

/**
 * Famílias usadas num HTML (o atributo style, como o VersaEdit grava), pela
 * primeira família de cada font-family. Funciona sem navegador (servidor).
 */
export function usedFontFamilies(html: string): Set<string> {
  const text = html.replace(/&quot;|&#0*34;|&#x0*22;/gi, "'").replace(/&#0*39;|&#x0*27;/gi, "'")
  const used = new Set<string>()
  for (const match of text.matchAll(/font-family\s*:\s*([^;"}<>]+)/gi)) {
    const family = firstFamily(match[1])
    if (family) used.add(family)
  }
  return used
}

/**
 * Para a página publicada: o endereço do Google Fonts só com as fontes do pacote
 * usadas no HTML, ou null quando nenhuma é usada. `alsoUse` recebe outros
 * valores de font-family em uso no site, como as props fontFamily e
 * headingFontFamily do editor.
 *
 *   const href = googleFontsUrlFor(html, [fontFamily])
 *   if (href) <link rel="stylesheet" href={href} />
 */
export function googleFontsUrlFor(
  html: string,
  alsoUse: (string | undefined)[] = [],
): string | null {
  const used = usedFontFamilies(html)
  for (const value of alsoUse) if (value) used.add(firstFamily(value))
  const fonts = GOOGLE_FONT_PACK.filter((font) => used.has(firstFamily(font.value)))
  return fonts.length ? googleFontsUrl(fonts.map((font) => font.google)) : null
}

/** Um arquivo de uma fonte própria */
export interface CustomFontSource {
  /** Endereço do arquivo (.woff2 de preferência) */
  url: string
  /** Peso: 400 (normal, padrão), 700 (negrito) ou uma faixa "100 900" */
  weight?: number | string
  /** 'normal' (padrão) ou 'italic' */
  style?: 'normal' | 'italic'
}

/** Fonte própria do projeto: o VersaEdit carrega no editor e põe no menu */
export interface CustomFont {
  /** Nome da família, como vai no CSS (ex.: "Marca Sans") */
  family: string
  /** Nome no menu (padrão: o da família) */
  label?: string
  /** Fontes de reserva enquanto carrega ou se falhar (padrão: sans-serif) */
  fallback?: string
  /** Arquivos: um por peso e estilo */
  sources: CustomFontSource[]
}

const cssString = (value: string) =>
  `"${value
    .replace(/[\\"]/g, (c) => `\\${c}`)
    .replace(/[\n\r\f]/g, ' ')
    // Num <style> escrito no servidor, "</style>" fecharia o elemento
    .replace(/</g, '\\3c ')}"`
const FONT_FORMATS: Record<string, string> = {
  woff2: 'woff2',
  woff: 'woff',
  ttf: 'truetype',
  otf: 'opentype',
}
const safeWeight = (weight: number | string | undefined) => {
  const text = String(weight ?? 400).trim()
  return /^\d{1,4}(\s+\d{1,4})?$/.test(text) ? text : '400'
}
// Fallback só com nomes de fonte (sem chaves, ponto e vírgula ou url)
const safeFallback = (fallback: string | undefined) =>
  fallback && /^[\w\s"',-]+$/.test(fallback) ? fallback : 'sans-serif'

/** Nome da família entre aspas, pronto para o CSS */
export const customFontFamily = (font: CustomFont): string => cssString(font.family.trim())

/** Valor de font-family de uma fonte própria (o que o menu grava no texto) */
export const customFontValue = (font: CustomFont): string =>
  `${customFontFamily(font)}, ${safeFallback(font.fallback)}`

/** Opções do menu para as fontes próprias (grupo 'custom') */
export const customFontOptions = (fonts: CustomFont[]): FontFamilyOption[] =>
  fonts
    .filter((font) => font.family.trim() && font.sources.length)
    .map((font) => ({
      label: font.label || font.family,
      value: customFontValue(font),
      group: 'custom',
    }))

/**
 * O CSS (@font-face) das fontes próprias. O editor usa o mesmo; ponha-o na página
 * publicada para o texto aparecer igual (font-display: swap).
 */
export function customFontsCss(fonts: CustomFont[]): string {
  return fonts
    .filter((font) => font.family.trim())
    .flatMap((font) =>
      font.sources
        .filter((source) => source.url && !/^\s*javascript:/i.test(source.url))
        .map((source) => {
          const ext = source.url.split(/[?#]/)[0].split('.').pop()?.toLowerCase() ?? ''
          const format = FONT_FORMATS[ext] ? ` format(${cssString(FONT_FORMATS[ext])})` : ''
          return (
            `@font-face{font-family:${customFontFamily(font)};` +
            `src:url(${cssString(source.url)})${format};` +
            `font-weight:${safeWeight(source.weight)};` +
            `font-style:${source.style === 'italic' ? 'italic' : 'normal'};` +
            'font-display:swap}'
          )
        }),
    )
    .join('\n')
}
