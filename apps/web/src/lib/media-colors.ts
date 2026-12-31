// Los anillos fuertes se reservan para marcar atención requerida por tiquets.
const surfaceClass =
  'bg-[color-mix(in_oklab,var(--media-color)_14%,var(--card))]'
const subtleClass = 'bg-[color-mix(in_oklab,var(--media-color)_8%,var(--card))]'
const softClass =
  'border-[color-mix(in_oklab,var(--media-color)_40%,var(--border))] bg-[color-mix(in_oklab,var(--media-color)_16%,var(--card))] text-[var(--media-ink)]'
const selectedHoverClass =
  'hover:bg-[color-mix(in_oklab,var(--media-color)_24%,var(--card))]'
const selectedClass = `${softClass} ${selectedHoverClass}`

const slateVar =
  '[--media-color:var(--media-slate)] [--media-ink:var(--media-slate-ink)]'
const blueVar =
  '[--media-color:var(--media-blue)] [--media-ink:var(--media-blue-ink)]'
const emeraldVar =
  '[--media-color:var(--media-emerald)] [--media-ink:var(--media-emerald-ink)]'
const amberVar =
  '[--media-color:var(--media-amber)] [--media-ink:var(--media-amber-ink)]'
const roseVar =
  '[--media-color:var(--media-rose)] [--media-ink:var(--media-rose-ink)]'
const violetVar =
  '[--media-color:var(--media-violet)] [--media-ink:var(--media-violet-ink)]'

const slate = {
  id: 'slate',
  label: 'Gris',
  dot: 'bg-slate-500',
  surface: `${slateVar} ${surfaceClass}`,
  subtle: `${slateVar} ${subtleClass}`,
  soft: `${slateVar} ${softClass}`,
  selected: `${slateVar} ${selectedClass}`,
}

export const MEDIA_COLORS = [
  slate,
  {
    id: 'blue',
    label: 'Azul',
    dot: 'bg-blue-500',
    surface: `${blueVar} ${surfaceClass}`,
    subtle: `${blueVar} ${subtleClass}`,
    soft: `${blueVar} ${softClass}`,
    selected: `${blueVar} ${selectedClass}`,
  },
  {
    id: 'emerald',
    label: 'Esmeralda',
    dot: 'bg-emerald-500',
    surface: `${emeraldVar} ${surfaceClass}`,
    subtle: `${emeraldVar} ${subtleClass}`,
    soft: `${emeraldVar} ${softClass}`,
    selected: `${emeraldVar} ${selectedClass}`,
  },
  {
    id: 'amber',
    label: 'Ámbar',
    dot: 'bg-amber-500',
    surface: `${amberVar} ${surfaceClass}`,
    subtle: `${amberVar} ${subtleClass}`,
    soft: `${amberVar} ${softClass}`,
    selected: `${amberVar} ${selectedClass}`,
  },
  {
    id: 'rose',
    label: 'Rosa',
    dot: 'bg-rose-500',
    surface: `${roseVar} ${surfaceClass}`,
    subtle: `${roseVar} ${subtleClass}`,
    soft: `${roseVar} ${softClass}`,
    selected: `${roseVar} ${selectedClass}`,
  },
  {
    id: 'violet',
    label: 'Violeta',
    dot: 'bg-violet-500',
    surface: `${violetVar} ${surfaceClass}`,
    subtle: `${violetVar} ${subtleClass}`,
    soft: `${violetVar} ${softClass}`,
    selected: `${violetVar} ${selectedClass}`,
  },
] as const

export type MediaColor = (typeof MEDIA_COLORS)[number]

export function getMediaColor(color: string | null | undefined): MediaColor {
  return MEDIA_COLORS.find((item) => item.id === color) ?? slate
}
