import { Button } from '@/components/ui/button'

export function SignatureClearButton({
  disabled,
  onClick,
}: {
  disabled: boolean
  onClick: () => void
}) {
  return (
    <div className="flex justify-end">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11"
        disabled={disabled}
        onClick={onClick}
      >
        Limpiar firma
      </Button>
    </div>
  )
}
