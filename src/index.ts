export { default as VersaEdit, default } from './react/VersaEdit'
export type { ResizableOptions, VersaEditHandle, VersaEditProps } from './react/VersaEdit'
export { VersaEditDictation } from './react/VersaEditDictation'
export { TOOLBAR_GROUPS, type ToolbarGroup } from './react/toolbar/Toolbar'
export type { SettingsPanel } from './react/toolbar/SettingsMenu'
export type { VersaEditDictationProps } from './react/VersaEditDictation'
export type { VersaEditLabels, VersaEditLocale } from './core/i18n'
export type { FontFamilyOption, FrameOptions, ObjectMargin } from './core/defaults'
export {
  DEFAULT_COLOR_PALETTE,
  DEFAULT_FONT_FAMILIES,
  DEFAULT_FONT_SIZES,
  DEFAULT_HIGHLIGHT_COLORS,
  DEFAULT_OBJECT_MARGIN,
  objectMarginStyle,
} from './core/defaults'
// Fontes (beta.4): pacote do Google Fonts e fontes próprias, também para a página publicada
export {
  customFontsCss,
  GOOGLE_FONT_PACK,
  GOOGLE_FONT_PACK_URL,
  googleFontsUrlFor,
  usedFontFamilies,
} from './core/font-pack'
export type { CustomFont, CustomFontSource, GoogleFontOption } from './core/font-pack'
// Núcleo sem React, para quem quiser montar a própria interface
export { VersaEditCore } from './core/editor'
export { createFrameResizer, DEFAULT_FRAME_HANDLES } from './core/frame-resize'
export type {
  FrameHandle,
  FrameLimits,
  FrameResizePhase,
  FrameResizer,
  FrameResizerOptions,
  FrameSize,
} from './core/frame-resize'
export { applyVoiceCommands, browserSpeechRecognition, createDictation } from './core/speech'
export type {
  Dictation,
  DictationOptions,
  SpeechRecognitionConstructor,
  SpeechRecognitionLike,
} from './core/speech'
export type {
  FormatPainterMode,
  VersaEditConfirm,
  VersaEditError,
  VersaEditErrorCode,
} from './core/editor'
export type {
  ContentLimit,
  CoreCallbacks,
  CoreOptions,
  ObjectState,
  SelectionStyle,
  TextboxBorder,
} from './core/editor'
