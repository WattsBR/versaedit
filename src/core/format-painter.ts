// ─── PINCEL DE FORMATAÇÃO (beta.4) ─────────────────────────────────
// Copia a formatação de um trecho e aplica em outro, como no Word:
// - do texto: fonte, tamanho, cor, negrito, itálico, sublinhado, tachado e
//   marca-texto (o que se vê no trecho de origem, mesmo vindo do bloco);
// - do parágrafo: alinhamento, espaço antes e depois, entrelinha e recuo da
//   primeira linha. Vão para os parágrafos de destino selecionados por inteiro.
// O tipo do bloco (parágrafo, título, lista) não muda.
import { exec } from './commands'
import { applyInlineStyle } from './inline-style'

export interface CopiedFormat {
  fontFamily: string
  /** Em pontos, como o editor grava ("13.5pt") */
  fontSize: string
  color: string
  /** Cor do marca-texto, ou null sem marca-texto */
  highlight: string | null
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
  /** Estilo próprio do parágrafo de origem (vazio: o padrão) */
  block: Record<BlockProperty, string>
}

const BLOCK_PROPERTIES = [
  'text-align',
  'margin-top',
  'margin-bottom',
  'line-height',
  'text-indent',
] as const
type BlockProperty = (typeof BLOCK_PROPERTIES)[number]

const BLOCK_TAGS = new Set([
  'P',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'LI',
  'BLOCKQUOTE',
  'PRE',
  'DIV',
  'TD',
  'TH',
])

const isTransparent = (color: string) =>
  !color || color === 'transparent' || /^rgba\([^)]*,\s*0\)$/.test(color.replace(/\s+/g, ' '))

/** Bloco de texto que contém o nó (parágrafo, título, item, célula), dentro do editor */
export function blockOf(node: Node, root: HTMLElement): HTMLElement | null {
  let el: Element | null = node.nodeType === 1 ? (node as Element) : node.parentElement
  while (el && el !== root) {
    if (BLOCK_TAGS.has(el.tagName) && !el.classList.contains('rich-textbox'))
      return el as HTMLElement
    el = el.parentElement
  }
  return null
}

// Elemento do primeiro caractere de texto do trecho (ou o do cursor)
function sourceElement(range: Range, root: HTMLElement): HTMLElement | null {
  const container = range.startContainer
  let node: Node | null = container
  if (container.nodeType === 1) {
    node = container.childNodes[range.startOffset] ?? container
    // Começo antes de um elemento: o primeiro texto dentro dele
    if (node.nodeType === 1) {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
      node = walker.nextNode() ?? node
    }
  } else if (
    !range.collapsed &&
    container.nodeType === 3 &&
    range.startOffset >= (container as Text).length
  ) {
    // Começo no fim de um texto: a formatação é a do texto seguinte
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    walker.currentNode = container
    node = walker.nextNode() ?? container
  }
  const el = node.nodeType === 1 ? (node as HTMLElement) : node.parentElement
  return el && root.contains(el) ? el : null
}

/** Lê a formatação no começo do trecho (ou no cursor) */
export function readFormat(root: HTMLElement, range: Range): CopiedFormat | null {
  const el = sourceElement(range, root)
  if (!el) return null
  const style = getComputedStyle(el)
  const block = blockOf(el, root)
  let highlight: string | null = null
  let underline = false
  let strike = false
  // Marca-texto e linhas não são herdados: procura nos elementos até o bloco
  for (let node: HTMLElement | null = el; node && node !== block && node !== root;) {
    const own = getComputedStyle(node)
    if (!highlight && !isTransparent(own.backgroundColor)) highlight = own.backgroundColor
    const lines = own.textDecorationLine || own.textDecoration
    if (/underline/.test(lines)) underline = true
    if (/line-through/.test(lines)) strike = true
    node = node.parentElement
  }
  const points = Math.round(parseFloat(style.fontSize) * 0.75 * 10) / 10
  const blockStyle = {} as Record<BlockProperty, string>
  for (const property of BLOCK_PROPERTIES) {
    blockStyle[property] = block?.style.getPropertyValue(property) ?? ''
  }
  return {
    fontFamily: style.fontFamily,
    fontSize: `${points}pt`,
    color: style.color,
    highlight,
    bold: parseInt(style.fontWeight, 10) >= 600 || style.fontWeight === 'bold',
    italic: style.fontStyle === 'italic' || style.fontStyle.startsWith('oblique'),
    underline,
    strike,
    block: blockStyle,
  }
}

// Caractere de palavra (letras, números, apóstrofo e hífen entre letras)
const WORD_CHAR = /[\p{L}\p{N}_'’-]/u

/** Cursor sem seleção: a palavra em que ele está (null fora de uma palavra) */
export function wordAt(range: Range): Range | null {
  const node = range.startContainer
  if (node.nodeType !== 3) return null
  const text = (node as Text).data
  let start = range.startOffset
  let end = range.startOffset
  while (start > 0 && WORD_CHAR.test(text[start - 1])) start--
  while (end < text.length && WORD_CHAR.test(text[end])) end++
  if (start === end) return null
  const word = document.createRange()
  word.setStart(node, start)
  word.setEnd(node, end)
  return word
}

// Parágrafos selecionados por inteiro (todo o texto deles está no trecho)
function blocksCovered(root: HTMLElement, range: Range): HTMLElement[] {
  const blocks = new Set<HTMLElement>()
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const text = walker.currentNode as Text
    if (!text.data.trim() || !range.intersectsNode(text)) continue
    const block = blockOf(text, root)
    if (block) blocks.add(block)
  }
  return [...blocks].filter((block) => {
    const texts = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
    while (texts.nextNode()) {
      const text = texts.currentNode as Text
      if (!text.data.trim()) continue
      const fromStart = range.comparePoint(text, text.data.search(/\S/))
      const lastChar = text.data.length - (text.data.length - text.data.trimEnd().length)
      const toEnd = range.comparePoint(text, lastChar)
      if (fromStart !== 0 || toEnd !== 0) return false
    }
    return true
  })
}

function setSelection(range: Range): void {
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
}

function queryState(command: string): boolean {
  try {
    return document.queryCommandState(command)
  } catch {
    return false
  }
}

// Trecho do primeiro ao último texto formatado
function spanning(first: Text, last: Text): Range {
  const range = document.createRange()
  range.setStart(first, 0)
  range.setEnd(last, last.length)
  return range
}

/**
 * Aplica a formatação copiada ao trecho: tira a formatação de texto que ele tem e
 * põe a copiada (os links ficam). Devolve o trecho formatado, ou null sem texto.
 */
export function applyFormat(root: HTMLElement, range: Range, format: CopiedFormat): Range | null {
  if (range.collapsed) return null
  // Parágrafos inteiros: medidos antes, porque a formatação divide os nós de texto
  const blocks = blocksCovered(root, range)

  setSelection(range)
  exec('styleWithCSS', 'false')
  exec('removeFormat')
  // Negrito, itálico, sublinhado e tachado: liga ou desliga o que for diferente
  // (num título, o negrito vem do bloco e é desligado no trecho, se preciso)
  const toggles: [string, boolean][] = [
    ['bold', format.bold],
    ['italic', format.italic],
    ['underline', format.underline],
    ['strikeThrough', format.strike],
  ]
  for (const [command, wanted] of toggles) {
    if (queryState(command) !== wanted) exec(command)
  }
  if (format.highlight) {
    exec('styleWithCSS', 'true')
    exec('hiliteColor', format.highlight)
    exec('styleWithCSS', 'false')
  }

  // Fonte, tamanho e cor: o mesmo caminho dos menus (um span por trecho do bloco)
  let current: Range | null = window.getSelection()?.rangeCount
    ? window.getSelection()!.getRangeAt(0).cloneRange()
    : null
  for (const [property, value] of [
    ['fontFamily', format.fontFamily],
    ['fontSize', format.fontSize],
    ['color', format.color],
  ] as const) {
    if (!current || current.collapsed) return null
    const result = applyInlineStyle(root, current, property, value)
    if (!result) return null
    current = spanning(result.first, result.last)
  }

  // Parágrafo: alinhamento e espaçamento nos parágrafos selecionados por inteiro
  for (const block of blocks) {
    for (const property of BLOCK_PROPERTIES) {
      const value = format.block[property]
      if (value) block.style.setProperty(property, value)
      else block.style.removeProperty(property)
    }
    if (!block.getAttribute('style')?.trim()) block.removeAttribute('style')
  }
  if (current) setSelection(current)
  return current
}
