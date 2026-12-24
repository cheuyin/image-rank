/** Big-lab chips with remove buttons for the Roster lab editor. */

import { Badge, HStack } from '@chakra-ui/react'
import { LuX } from 'react-icons/lu'

import { Button } from './ui/button'

interface Props {
  labs: string[]
  onRemove: (lab: string) => void
}

export default function RosterLabChips({ labs, onRemove }: Props) {
  if (labs.length === 0) {
    return null
  }
  return (
    <HStack gap={2} flexWrap="wrap">
      {labs.map((lab) => (
        <Badge key={lab} colorPalette="gray" variant="subtle" pl={2} pr={1} py={0.5}>
          {lab}
          <Button
            size="2xs"
            variant="ghost"
            colorPalette="gray"
            aria-label={`Remove lab ${lab}`}
            ml={1}
            onClick={() => onRemove(lab)}
          >
            <LuX aria-hidden="true" />
          </Button>
        </Badge>
      ))}
    </HStack>
  )
}
