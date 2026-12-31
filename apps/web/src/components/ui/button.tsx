import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-transparent text-sm font-semibold whitespace-nowrap transition-all duration-200 outline-none select-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-sm hover:bg-primary/90',
        outline:
          'border-border bg-popover shadow-none hover:bg-muted/60 hover:text-foreground',
        secondary:
          'bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80',
        ghost: 'shadow-none hover:bg-muted/70 hover:text-foreground',
        destructive:
          'border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/50 focus-visible:ring-destructive dark:border-destructive/35 dark:bg-destructive/15 dark:hover:bg-destructive/25 dark:focus-visible:ring-destructive',
        success:
          'border-success/30 bg-success/12 text-success hover:bg-success/20 focus-visible:border-success/50 focus-visible:ring-success dark:border-success/35 dark:bg-success/15 dark:hover:bg-success/25 dark:focus-visible:ring-success',
        info: 'border-info/30 bg-info/12 text-info hover:bg-info/20 focus-visible:border-info/50 focus-visible:ring-info dark:border-info/35 dark:bg-info/15 dark:hover:bg-info/25 dark:focus-visible:ring-info',
        warning:
          'border-warning/35 bg-warning/20 text-warning-foreground hover:bg-warning/30 focus-visible:border-warning/50 focus-visible:ring-warning dark:border-warning/35 dark:bg-warning/20 dark:text-warning-foreground dark:hover:bg-warning/30 dark:focus-visible:ring-warning',
        link: 'shadow-none text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-11 px-4',
        sm: 'h-9 px-3 text-xs',
        lg: 'h-12 px-5',
        icon: 'size-11',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : 'button'
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
