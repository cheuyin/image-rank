/** Multi-model picker: one checkbox row per mock model with inline facts. */

import { HStack, Stack, Text } from '@chakra-ui/react'

import { Checkbox } from './ui/checkbox'
import { MOCK_MODELS, type MockModel } from '../mock/data'
import { formatPerImage } from '../utils/format'

interface Props {
  selectedIds: string[]
  onToggle: (model: MockModel, checked: boolean) => void
}

export default function ModelChecklist({ selectedIds, onToggle }: Props) {
  return (
    <Stack gap={2}>
      {MOCK_MODELS.map((model) => {
        const checked = selectedIds.includes(model.id)
        return (
          <Checkbox
            key={model.id}
            checked={checked}
            disabled={checked && selectedIds.length === 1}
            onCheckedChange={(e) => onToggle(model, e.checked === true)}
            aria-label={`${model.name}, ${formatPerImage(model.pricePerImageUsd)} per image, provider ${model.provider}${model.supportsSeed ? ', supports seed' : ', no seed support'}`}
          >
            <HStack justify="space-between" width="100%">
              <Text fontSize="sm">{model.name}</Text>
              <Text fontSize="xs" color="fg.muted">
                {model.provider} · {model.latencySeconds}s · {formatPerImage(model.pricePerImageUsd)}
                {model.supportsSeed ? ' · seed' : ''}
              </Text>
            </HStack>
          </Checkbox>
        )
      })}
    </Stack>
  )
}
