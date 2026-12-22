import { LocationNodesPanel } from './location-nodes-panel'
import { LocationTypesPanel } from './location-types-panel'

export function LocationSection() {
  return (
    <div className="flex flex-col gap-8">
      <LocationTypesPanel />
      <LocationNodesPanel />
    </div>
  )
}
