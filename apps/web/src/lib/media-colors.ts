// Los anillos fuertes se reservan para marcar atención requerida por tiquetes.
const surfaceClass =
  'bg-[color-mix(in_oklab,var(--media-color)_12%,var(--popover))]'
const subtleClass =
  'bg-[color-mix(in_oklab,var(--media-color)_6%,var(--popover))]'
const softClass =
  'border-[color-mix(in_oklab,var(--media-color)_45%,var(--border))] bg-[color-mix(in_oklab,var(--media-color)_16%,var(--popover))] text-[color-mix(in_oklab,var(--media-color)_55%,var(--foreground))]'
const selectedHoverClass =
  'hover:bg-[color-mix(in_oklab,var(--media-color)_22%,var(--popover))]'
const selectedClass = `${softClass} ${selectedHoverClass}`

const slateVar = '[--media-color:var(--media-slate)]'
const blueVar = '[--media-color:var(--media-blue)]'
const emeraldVar = '[--media-color:var(--media-emerald)]'
const amberVar = '[--media-color:var(--media-amber)]'
const roseVar = '[--media-color:var(--media-rose)]'
const violetVar = '[--media-color:var(--media-violet)]'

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
