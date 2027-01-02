import { PageHeader } from '@/components/shared/page-header'
import { useAuth } from '@/features/auth'
import { DashboardKpis } from './dashboard-kpis'
import { DashboardLayout } from './dashboard-layout'
import {
  dashboardDescription,
  resolveDashboardProfile,
} from '../domain/profiles'

export function DashboardPage() {
  const { user } = useAuth()
  const profile = resolveDashboardProfile(user?.capabilities ?? [])
  return (
    <>
      <PageHeader
        title={`Hola, ${user?.fullName ?? ''}`}
        description={dashboardDescription(
          profile,
          user?.hasGlobalScope ?? false,
        )}
      />
      <DashboardKpis profile={profile} />
      <DashboardLayout profile={profile} />
    </>
  )
}
