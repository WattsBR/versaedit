import React, { useEffect, useRef, useState } from 'react'
import { DEFAULT_FONT, type FontFamilyOption } from '../../core/defaults'
import type { VersaEditCore } from '../../core/editor'
import type { VersaEditLabels } from '../../core/i18n'
import { useCloseOnSignal, useEscapeToClose, useKeepInViewport } from './usePopup'

// Títulos traduzidos dos grupos do menu (beta.4); outro grupo usa o próprio texto
const GROUP_LABELS: Record<string, keyof VersaEditLabels> = {
  system: 'fontGroupSystem',
  sans: 'fontGroupSans',
  serif: 'fontGroupSerif',
  display: 'fontGroupDisplay',
  handwriting: 'fontGroupHandwriting',
  mono: 'fontGroupMono',
  custom: 'fontGroupCustom',
}

/** Nome da fonte no menu: a fonte da interface aparece como "Padrão do sistema" */
export const fontOptionLabel = (font: FontFamilyOption, L: VersaEditLabels): string =>
  font.value === DEFAULT_FONT ? L.fontSystemDefault : font.label

/** Opções em grupos, na ordem em que aparecem; sem grupo nenhum, um bloco só */
export function groupFontOptions(
  fontFamilies: FontFamilyOption[],
): { group: string | undefined; fonts: FontFamilyOption[] }[] {
  const groups: { group: string | undefined; fonts: FontFamilyOption[] }[] = []
  for (const font of fontFamilies) {
    const last = groups[groups.length - 1]
    if (last && last.group === font.group) last.fonts.push(font)
    else groups.push({ group: font.group, fonts: [font] })
  }
  return groups
}

// Menu de famílias de fonte: pré-visualiza a fonte no trecho selecionado ao
// passar o mouse e grava ao clicar
export function FontPicker({
  core,
  labels: L,
  fontFamilies,
  currentFont,
  onChoose,
}: {
  core: () => VersaEditCore | null
  labels: VersaEditLabels
  fontFamilies: FontFamilyOption[]
  currentFont: string
  onChoose: (font: string) => void
}) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const optionsRef = useRef<HTMLDivElement>(null)
  const close = () => {
    setOpen(false)
    core()?.restorePreview()
  }
  useKeepInViewport(open, optionsRef)
  useEscapeToClose(open, menuRef, close)
  useCloseOnSignal(open, close)

  // Fecha ao clicar fora do menu
  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false)
        core()?.restorePreview()
      }
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open, core])

  return (
    <div className="ve-font-picker" ref={menuRef}>
      <button
        type="button"
        className="ve-select ve-font-button"
        title={L.fontFamily}
        aria-label={L.fontFamily}
        aria-haspopup="listbox"
        aria-expanded={open}
        onMouseDown={(e) => {
          e.preventDefault()
          core()?.saveSelection()
        }}
        onClick={() => {
          if (open) {
            setOpen(false)
            core()?.restorePreview()
          } else {
            setOpen(true)
          }
        }}
      >
        <span>
          {(() => {
            const font = fontFamilies.find((option) => option.value === currentFont)
            return font ? fontOptionLabel(font, L) : L.fontFallback
          })()}
        </span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div
          ref={optionsRef}
          className="ve-font-options"
          role="listbox"
          aria-label={L.fontFamily}
          onMouseLeave={() => core()?.restorePreview()}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false)
              core()?.restorePreview()
            }
          }}
        >
          {groupFontOptions(fontFamilies).map(({ group, fonts }, index) => {
            const options = fonts.map((font) => (
              <button
                key={font.value}
                type="button"
                className="ve-font-option"
                role="option"
                aria-selected={currentFont === font.value}
                style={{ fontFamily: font.value }}
                onMouseDown={(e) => {
                  e.preventDefault()
                  core()?.saveSelection()
                }}
                onMouseEnter={() => core()?.previewStyle('fontFamily', font.value)}
                onClick={() => {
                  onChoose(font.value)
                  setOpen(false)
                }}
              >
                {fontOptionLabel(font, L)}
              </button>
            ))
            if (!group) return <React.Fragment key={`_${index}`}>{options}</React.Fragment>
            const title = GROUP_LABELS[group] ? L[GROUP_LABELS[group]] : group
            return (
              <div
                key={`${group}-${index}`}
                className="ve-font-group"
                role="group"
                aria-label={title}
              >
                <div className="ve-font-group-title" aria-hidden="true">
                  {title}
                </div>
                {options}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
