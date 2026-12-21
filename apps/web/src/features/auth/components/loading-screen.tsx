export function LoadingScreen() {
  return (
    <main
      aria-busy="true"
      aria-live="polite"
      className="flex min-h-svh items-center justify-center bg-background p-6 text-sm text-muted-foreground"
    >
      Cargando…
    </main>
  )
}
