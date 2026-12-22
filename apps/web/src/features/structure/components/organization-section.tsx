import { OrgTypesPanel } from './org-types-panel'
import { OrgUnitsPanel } from './org-units-panel'

export function OrganizationSection() {
  return (
    <div className="flex flex-col gap-8">
      <OrgTypesPanel />
      <OrgUnitsPanel />
    </div>
  )
}
