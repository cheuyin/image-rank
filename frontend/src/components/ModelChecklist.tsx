/** Multi-model picker at catalog scale: search filter, selected chips,
 * height-capped scroll list with selected models first.
 *
 * Rows use native checkbox inputs inside labels: the Chakra/zag checkbox
 * toggles on input activation but not reliably on label/control pointer
 * clicks in this stack, which broke real mouse use (verified headlessly). */

import { useMemo, useState } from 'react'
import { Box, HStack, IconButton, Input, Stack, Text } from '@chakra-ui/react'
import { LuX } from 'react-icons/lu'

export interface ChecklistModel {
  id: string
  name: string
  detail: string
}

interface Props {
  models: ChecklistModel[]
  selectedIds: string[]
  onToggle: (modelId: string, checked: boolean) => void
}

export default function ModelChecklist({ models, selectedIds, onToggle }: Props) {
  const [query, setQuery] = useState('')

  const selected = useMemo(
    () => models.filter((m) => selectedIds.includes(m.id)),
    [models, selectedIds],
  )

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = q
      ? models.filter((m) => `${m.name} ${m.id} ${m.detail}`.toLowerCase().includes(q))
      : models
    return [...filtered].sort(
      (a, b) => Number(selectedIds.includes(b.id)) - Number(selectedIds.includes(a.id)),
    )
  }, [models, query, selectedIds])

  return (
    <Stack gap={2}>
      {selected.length > 0 && (
        <HStack gap={1} flexWrap="wrap" aria-label={`Selected models: ${selected.map((m) => m.name).join(', ')}`}>
          {selected.map((model) => (
            <HStack
              key={model.id}
              gap={1}
              bg="bg.subtle"
              borderWidth="1px"
              borderColor="border.subtle"
              rounded="full"
              pl={2}
              pr={1}
              py={0.5}
            >
              <Text fontSize="xs" fontWeight="medium">{model.name}</Text>
              <IconButton
                size="xs"
                variant="ghost"
                aria-label={`Remove ${model.name} from selection`}
                disabled={selectedIds.length === 1}
                onClick={() => onToggle(model.id, false)}
              >
                <LuX aria-hidden="true" />
              </IconButton>
            </HStack>
          ))}
        </HStack>
      )}

      <Input
        size="sm"
        aria-label="Search models"
        placeholder={`Search ${models.length} models…`}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {visible.length === 0 ? (
        <Text fontSize="sm" color="fg.muted">No models match “{query}”.</Text>
      ) : (
        <Box maxH="280px" overflowY="auto" pr={1}>
          <Stack gap={1}>
            {visible.map((model) => {
              const checked = selectedIds.includes(model.id)
              const disabled = checked && selectedIds.length === 1
              return (
                <Box
                  as="label"
                  key={model.id}
                  display="flex"
                  alignItems="center"
                  gap={2}
                  cursor={disabled ? 'not-allowed' : 'pointer'}
                  opacity={disabled ? 0.7 : 1}
                  py={0.5}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={disabled}
                    onChange={(e) => onToggle(model.id, e.target.checked)}
                    aria-label={`${model.name}, ${model.detail}`}
                    style={{ width: 16, height: 16, flexShrink: 0, accentColor: 'var(--chakra-colors-brand-500)' }}
                  />
                  <HStack justify="space-between" flex="1" minWidth={0} gap={2}>
                    <Text fontSize="sm" lineClamp={1}>{model.name}</Text>
                    <Text fontSize="xs" color="fg.muted" whiteSpace="nowrap" flexShrink={0}>
                      {model.detail}
                    </Text>
                  </HStack>
                </Box>
              )
            })}
          </Stack>
        </Box>
      )}
    </Stack>
  )
}
