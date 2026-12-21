import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

import { Toaster } from '@/components/ui/sonner'
import { AuthProvider } from '@/features/auth'
import { PwaUpdatePrompt } from './pwa-update-prompt'
import { queryClient } from './query-client'

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {children}
        <PwaUpdatePrompt />
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  )
}
