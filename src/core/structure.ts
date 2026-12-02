// ─── ESTRUTURA DO HTML COLADO OU CARREGADO ──────────────────────────
// 0.5.0-beta.4 (Lote 1): o HTML de outras fontes chega, às vezes, com blocos
// (parágrafos, títulos, listas) DENTRO de elementos de linha — o span com o
// estilo calculado que o Chrome põe em volta de uma cópia de página, ou o
// <b id="docs-internal-guid-…"> do Google Docs. Isso é HTML inválido: o
// navegador não junta as linhas com Backspace e os comandos de bloco (alinhar,
// recuar) se perdem. Aqui os blocos saem do elemento de linha, e o estilo dele
// desce para o conteúdo de cada bloco (a formatação de origem fica, como no
// "Manter formatação original" do Word).

/** Elementos de linha que podem envolver blocos por engano */
const INLINE_WRAPPERS = new Set([
  'A',
  'B',
  'CODE',
  'DEL',
  'EM',
  'FONT',
  'I',
  'S',
  'SPAN',
  'STRONG',
  'SUB',
  'SUP',
  'U',
])

/** Blocos que não podem ficar dentro de um elemento de linha */
const BLOCKS = new Set([
  'P',
  'DIV',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'UL',
  'OL',
  'LI',
  'BLOCKQUOTE',
  'PRE',
  'TABLE',
  'HR',
  'FIGURE',
])

/** Blocos que saem como estão, sem receber o estilo do elemento de linha */
const MOVE_ONLY = new Set(['TABLE', 'HR', 'FIGURE'])

/** Onde o alinhamento (text-align) tem efeito: blocos de texto e células */
export const TEXT_ALIGN_TAGS = new Set([
  'P',
  'DIV',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'LI',
  'BLOCKQUOTE',
  'PRE',
  'TD',
  'TH',
  'CAPTION',
  'FIGURE',
  'FIGCAPTION',
])

const isBlockElement = (node: Node): node is Element =>
  node instanceof Element && BLOCKS.has(node.tagName)

const wrapsBlock = (el: Element) =>
  INLINE_WRAPPERS.has(el.tagName) && Array.from(el.children).some(isBlockElement)

/** O <b> sem efeito que o Google Docs põe em volta de toda a cópia */
export function unwrapGoogleDocsWrapper(root: ParentNode): void {
  root.querySelectorAll('b[id^="docs-internal-guid"]').forEach((b) => {
    b.replaceWith(...Array.from(b.childNodes))
  })
}

/**
 * Tira os blocos de dentro de elementos de linha. Cada bloco sai para o lugar
 * do elemento de linha, e o conteúdo dele fica envolvido por uma cópia rasa do
 * elemento (mesma tag e mesmo estilo); o texto solto entre blocos também fica
 * numa cópia. Do mais interno para o mais externo, até não sobrar nenhum.
 */
export function liftBlocksOutOfInline(root: Element): void {
  // Limite de segurança: cada volta resolve um elemento de linha
  for (let guard = 0; guard < 2000; guard++) {
    // Ordem do documento invertida: os elementos mais internos vêm primeiro
    const inline = Array.from(root.querySelectorAll('*')).reverse().find(wrapsBlock)
    if (!inline) return
    const pieces: Node[] = []
    let run: Element | null = null
    for (const child of Array.from(inline.childNodes)) {
      if (isBlockElement(child)) {
        run = null
        if (!MOVE_ONLY.has(child.tagName) && child.childNodes.length) {
          const wrapper = inline.cloneNode(false) as Element
          wrapper.removeAttribute('id')
          while (child.firstChild) wrapper.appendChild(child.firstChild)
          child.appendChild(wrapper)
        }
        pieces.push(child)
        continue
      }
      // Espaço em branco entre blocos não vira um elemento de linha vazio
      if (child.nodeType === Node.TEXT_NODE && !(child.textContent ?? '').trim()) {
        if (run) run.appendChild(child)
        continue
      }
      if (!run) {
        run = inline.cloneNode(false) as Element
        run.removeAttribute('id')
        pieces.push(run)
      }
      run.appendChild(child)
    }
    inline.replaceWith(...pieces)
  }
}
