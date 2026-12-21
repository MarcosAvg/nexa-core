import { registerSW } from 'virtual:pwa-register'

let applyUpdate: ((reload?: boolean) => Promise<void>) | undefined

export function startPwa(): void {
  applyUpdate = registerSW({
    immediate: true,
    onNeedRefresh() {
      window.dispatchEvent(new Event('nexa:pwa-update'))
    },
  })
}

export function applyPwaUpdate(): void {
  void applyUpdate?.(true)
}
