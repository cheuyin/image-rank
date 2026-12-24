import { useState } from 'react'
import { Badge, Box, Card, Heading, HStack, Stack, Text } from '@chakra-ui/react'

import PromptFormDialog, { type PromptFormValues } from '../components/PromptFormDialog'
import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'
import { usePrompts } from '../hooks/usePrompts'
import { toaster } from '../components/ui/toaster'
import type { PromptEntry } from '../types'

type DialogState = { mode: 'create' } | { mode: 'edit'; prompt: PromptEntry } | null

export default function PromptsView() {
  const { prompts, loading, loadError, refresh, addPrompt, editPrompt } = usePrompts()
  const [dialog, setDialog] = useState<DialogState>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(values: PromptFormValues) {
    setSaving(true)
    try {
      if (dialog?.mode === 'edit') {
        await editPrompt(dialog.prompt.id, {
          label: values.label,
          prompt: values.prompt,
        })
        toaster.create({ title: 'Prompt updated', description: values.label, type: 'success' })
      } else {
        await addPrompt({
          id: values.id || null,
          label: values.label,
          prompt: values.prompt,
        })
        toaster.create({ title: 'Prompt added', description: values.label, type: 'success' })
      }
      setDialog(null)
    } catch (error) {
      toaster.create({
        title: dialog?.mode === 'edit' ? 'Could not save changes' : 'Could not add prompt',
        description: error instanceof Error ? error.message : String(error),
        type: 'error',
      })
    } finally {
      setSaving(false)
    }
  }

  const renderList = (rows: PromptEntry[]) =>
    rows.length === 0 ? (
      <Text color="fg.muted" fontSize="sm">No prompts yet. Add the first one above.</Text>
    ) : (
      <Stack gap={3}>
        {rows.map((prompt) => (
          <HStack key={prompt.id} justify="space-between" align="start" gap={3} flexWrap="wrap">
            <Box minWidth={0} flex="1">
              <HStack gap={2} flexWrap="wrap">
                <Text fontWeight="medium">{prompt.label}</Text>
                <Badge colorPalette="gray" variant="subtle" fontFamily="mono">{prompt.id}</Badge>
                <Badge colorPalette="brand" variant="subtle">v{prompt.version}</Badge>
              </HStack>
              <Text color="fg.muted" fontSize="sm" lineClamp={{ base: 'none', md: 2 }}>{prompt.prompt}</Text>
            </Box>
            <Button
              size="sm"
              variant="outline"
              colorPalette="brand"
              aria-label={`Edit prompt ${prompt.label}`}
              onClick={() => setDialog({ mode: 'edit', prompt })}
            >
              Edit
            </Button>
          </HStack>
        ))}
      </Stack>
    )

  return (
    <Stack gap={6}>
      <Box>
        <HStack justify="space-between" align="start" flexWrap="wrap" gap={3}>
          <Box>
            <Heading as="h1" size="xl" tabIndex={-1} _focus={{ outline: 'none' }}>Prompts</Heading>
            <Text color="fg.muted">
              The versioned prompt bank behind every pair. Edits bump the version; generations
              already made keep the prompt text they were created with.
            </Text>
          </Box>
          <Button
            bg="primarySolid"
            color="white"
            colorPalette="brand"
            onClick={() => setDialog({ mode: 'create' })}
          >
            Add prompt
          </Button>
        </HStack>
      </Box>

      {loading ? (
        <Text color="fg.muted">Loading prompts…</Text>
      ) : loadError ? (
        <EmptyState
          title="Couldn't load prompts"
          description={`The backend did not answer: ${loadError}`}
        >
          <Button size="sm" variant="outline" colorPalette="brand" onClick={() => void refresh()}>
            Reload prompts
          </Button>
        </EmptyState>
      ) : (
        <Card.Root>
          <Card.Header>
            <Card.Title as="h2">Prompt bank</Card.Title>
            <Card.Description>{prompts.length} prompt(s), seeded from the versioned bank file.</Card.Description>
          </Card.Header>
          <Card.Body>{renderList(prompts)}</Card.Body>
        </Card.Root>
      )}

      <PromptFormDialog
        key={dialog === null ? 'closed' : dialog.mode === 'edit' ? dialog.prompt.id : 'new'}
        open={dialog !== null}
        initial={dialog?.mode === 'edit' ? dialog.prompt : null}
        saving={saving}
        onClose={() => setDialog(null)}
        onSubmit={(values) => void handleSubmit(values)}
      />
    </Stack>
  )
}
