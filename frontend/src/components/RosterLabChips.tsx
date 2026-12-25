/** Big-lab removable pills for the Roster lab editor. */

import { Pill } from '@mantine/core'

interface Props {
  labs: string[]
  onRemove: (lab: string) => void
}

export default function RosterLabChips({ labs, onRemove }: Props) {
  if (labs.length === 0) {
    return null
  }
  return (
    <Pill.Group>
      {labs.map((lab) => (
        <Pill
          key={lab}
          withRemoveButton
          onRemove={() => onRemove(lab)}
          removeButtonProps={{ 'aria-label': `Remove lab ${lab}` }}
        >
          {lab}
        </Pill>
      ))}
    </Pill.Group>
  )
}
