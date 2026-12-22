const slate = {
  id: 'slate',
  label: 'Gris',
  dot: 'bg-slate-500',
  surface:
    'border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-900/60',
  soft: 'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
}

export const MEDIA_COLORS = [
  slate,
  {
    id: 'blue',
    label: 'Azul',
    dot: 'bg-blue-500',
    surface:
      'border-blue-300 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/60',
    soft: 'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200',
  },
  {
    id: 'emerald',
    label: 'Esmeralda',
    dot: 'bg-emerald-500',
    surface:
      'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/60',
    soft: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  },
  {
    id: 'amber',
    label: 'Ámbar',
    dot: 'bg-amber-500',
    surface:
      'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/60',
    soft: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200',
  },
  {
    id: 'rose',
    label: 'Rosa',
    dot: 'bg-rose-500',
    surface:
      'border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/60',
    soft: 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200',
  },
  {
    id: 'violet',
    label: 'Violeta',
    dot: 'bg-violet-500',
    surface:
      'border-violet-300 bg-violet-50 dark:border-violet-800 dark:bg-violet-950/60',
    soft: 'border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-800 dark:bg-violet-950 dark:text-violet-200',
  },
] as const

export type MediaColor = (typeof MEDIA_COLORS)[number]

export function getMediaColor(color: string | null | undefined): MediaColor {
  return MEDIA_COLORS.find((item) => item.id === color) ?? slate
}
