import type { DistributionGroup } from '../domain/chart-data'

export function DistributionList({
  groups,
  label,
}: {
  groups: DistributionGroup[]
  label: string
}) {
  return (
    <div
      role="region"
      aria-label={label}
      // Scrollable region must be keyboard-focusable so long lists can scroll.
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className="max-h-[420px] overflow-y-auto pr-1"
    >
      <ul className="flex flex-col divide-y">
        {groups.map((group) => (
          <li key={group.id} className="py-3 first:pt-0 last:pb-0">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold">{group.label}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {group.total} {group.total === 1 ? 'persona' : 'personas'}
              </span>
            </div>
            <ul className="flex flex-col gap-1.5">
              {group.items.map((item) => (
                <li key={item.id} className="flex items-center gap-2">
                  <span
                    title={item.label}
                    className="w-20 shrink-0 truncate text-xs text-muted-foreground sm:w-24"
                  >
                    {item.label}
                  </span>
                  <div
                    aria-hidden="true"
                    className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className="h-full rounded-full bg-[var(--chart-1)]"
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right text-xs font-medium tabular-nums">
                    {item.total}
                  </span>
                  <span className="w-9 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                    {item.percent}%
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  )
}
