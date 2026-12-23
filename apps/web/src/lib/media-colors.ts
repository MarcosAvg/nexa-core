// Los anillos fuertes se reservan para marcar atención requerida por tiquetes.
const slate = {
  id: 'slate',
  label: 'Gris',
  dot: 'bg-slate-500',
  surface: 'bg-slate-100/80 dark:bg-slate-900/60',
  subtle: 'bg-slate-50/60 dark:bg-slate-900/30',
  soft: 'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
}

export const MEDIA_COLORS = [
  slate,
  {
    id: 'blue',
    label: 'Azul',
    dot: 'bg-blue-500',
    surface: 'bg-blue-100/70 dark:bg-blue-950/60',
    subtle: 'bg-blue-50/50 dark:bg-blue-950/30',
    soft: 'border-blue-300 bg-blue-100 text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200',
  },
  {
    id: 'emerald',
    label: 'Esmeralda',
    dot: 'bg-emerald-500',
    surface: 'bg-emerald-100/70 dark:bg-emerald-950/60',
    subtle: 'bg-emerald-50/50 dark:bg-emerald-950/30',
    soft: 'border-emerald-300 bg-emerald-100 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  },
  {
    id: 'amber',
    label: 'Ámbar',
    dot: 'bg-amber-500',
    surface: 'bg-amber-100/70 dark:bg-amber-950/60',
    subtle: 'bg-amber-50/50 dark:bg-amber-950/30',
    soft: 'border-amber-300 bg-amber-100 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200',
  },
  {
    id: 'rose',
    label: 'Rosa',
    dot: 'bg-rose-500',
    surface: 'bg-rose-100/70 dark:bg-rose-950/60',
    subtle: 'bg-rose-50/50 dark:bg-rose-950/30',
    soft: 'border-rose-300 bg-rose-100 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200',
  },
  {
    id: 'violet',
    label: 'Violeta',
    dot: 'bg-violet-500',
    surface: 'bg-violet-100/70 dark:bg-violet-950/60',
    subtle: 'bg-violet-50/50 dark:bg-violet-950/30',
    soft: 'border-violet-300 bg-violet-100 text-violet-800 dark:border-violet-800 dark:bg-violet-950 dark:text-violet-200',
  },
] as const

export type MediaColor = (typeof MEDIA_COLORS)[number]

export function getMediaColor(color: string | null | undefined): MediaColor {
  return MEDIA_COLORS.find((item) => item.id === color) ?? slate
}
