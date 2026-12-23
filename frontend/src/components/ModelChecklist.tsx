/** Multi-model picker: one checkbox row per model with inline facts. */

import { HStack, Stack, Text } from '@chakra-ui/react'

import { Checkbox } from './ui/checkbox'

export interface ChecklistModel {
  id: string
  name: string
  supportsSeed: boolean
  detail: string
}

interface Props {
  models: ChecklistModel[]
  selectedIds: string[]
  onToggle: (modelId: string, checked: boolean) => void
}

export default function ModelChecklist({ models, selectedIds, onToggle }: Props) {
  return (
    <Stack gap={2}>
      {models.map((model) => {
        const checked = selectedIds.includes(model.id)
        return (
          <Checkbox
            key={model.id}
            checked={checked}
            disabled={checked && selectedIds.length === 1}
            onCheckedChange={(e) => onToggle(model.id, e.checked === true)}
            aria-label={`${model.name}, ${model.detail}`}
          >
            <HStack justify="space-between" width="100%">
              <Text fontSize="sm">{model.name}</Text>
              <Text fontSize="xs" color="fg.muted">{model.detail}</Text>
            </HStack>
          </Checkbox>
        )
      })}
    </Stack>
  )
}
