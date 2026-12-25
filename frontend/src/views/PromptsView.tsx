import { useCallback, useMemo, useState } from 'react'
import { Box, Button, Chip, Group, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'

import { EmptyState } from '../components/EmptyState'
import PromptCard from '../components/PromptCard'
import PromptFormDialog, { type PromptFormValues } from '../components/PromptFormDialog'
import PromptPreviewDialog from '../components/PromptPreviewDialog'
import { usePrompts } from '../hooks/usePrompts'
import type { PromptEntry } from '../types'

type DialogState = { mode: 'create' } | { mode: 'edit'; prompt: PromptEntry } | null
const ALL_TAG = '__all__'

export default function PromptsView() {
  const {
    prompts,
    loading,
    loadError,
    generatingIds,
    refresh,
    addPrompt,
    editPrompt,
    generateSample,
  } = usePrompts()
  const [dialog, setDialog] = useState<DialogState>(null)
  const [preview, setPreview] = useState<PromptEntry | null>(null)
  const [activeTag, setActiveTag] = useState<string>(ALL_TAG)
  const [saving, setSaving] = useState(false)

  const tagCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const row of prompts) {
      if (row.tag) counts.set(row.tag, (counts.get(row.tag) ?? 0) + 1)
    }
    return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [prompts])

  const availableTags = useMemo(() => tagCounts.map(([tag]) => tag), [tagCounts])

  const visiblePrompts = useMemo(
    () => (activeTag === ALL_TAG ? prompts : prompts.filter((row) => row.tag === activeTag)),
    [activeTag, prompts],
  )

  const missingCount = useMemo(
    () => prompts.filter((row) => row.sampleImageUrl === null).length,
    [prompts],
  )
  const anyGenerating = Object.keys(generatingIds).length > 0

  const handleSubmit = useCallback(
    async (values: PromptFormValues) => {
      setSaving(true)
      try {
        if (dialog?.mode === 'edit') {
          await editPrompt(dialog.prompt.id, {
            label: values.label,
            tag: values.tag || null,
            prompt: values.prompt,
          })
          notifications.show({ title: 'Prompt updated', message: values.label, color: 'green' })
        } else {
          await addPrompt({
            id: values.id || null,
            label: values.label,
            tag: values.tag || null,
            prompt: values.prompt,
          })
          notifications.show({ title: 'Prompt added', message: values.label, color: 'green' })
        }
        setDialog(null)
      } catch (error) {
        notifications.show({
          title: dialog?.mode === 'edit' ? 'Could not save changes' : 'Could not add prompt',
          message: error instanceof Error ? error.message : String(error),
          color: 'red',
        })
      } finally {
        setSaving(false)
      }
    },
    [addPrompt, dialog, editPrompt],
  )

  const handleGenerateSample = useCallback(
    async (prompt: PromptEntry) => {
      try {
        await generateSample(prompt.id)
        notifications.show({ title: 'Sample updated', message: prompt.label, color: 'green' })
      } catch (error) {
        notifications.show({
          title: 'Could not generate sample',
          message: error instanceof Error ? error.message : String(error),
          color: 'red',
        })
      }
    },
    [generateSample],
  )

  const handleGenerateMissing = useCallback(async () => {
    const missing = prompts.filter((row) => row.sampleImageUrl === null)
    let failed = 0
    for (const row of missing) {
      try {
        await generateSample(row.id)
      } catch {
        failed += 1
      }
    }
    if (failed > 0) {
      notifications.show({
        title: `Generated ${missing.length - failed} of ${missing.length} samples`,
        message: `${failed} failed. Try regenerating individual cards.`,
        color: 'red',
      })
    } else if (missing.length > 0) {
      notifications.show({
        title: 'Samples generated',
        message: `Generated ${missing.length} sample(s).`,
        color: 'green',
      })
    }
  }, [generateSample, prompts])

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-start" gap="sm">
        <Box>
          <Title order={1} tabIndex={-1}>
            Prompts
          </Title>
          <Text size="sm">
            {prompts.length} prompt(s) in the versioned bank. Edits bump the version; existing
            generations keep the prompt text they were created with.
          </Text>
        </Box>
        <Group gap="xs">
          {missingCount > 0 && (
            <Button
              variant="default"
              disabled={anyGenerating}
              loading={anyGenerating}
              onClick={() => void handleGenerateMissing()}
            >
              Generate missing ({missingCount})
            </Button>
          )}
          <Button onClick={() => setDialog({ mode: 'create' })}>Add prompt</Button>
        </Group>
      </Group>

      {!loading && !loadError && tagCounts.length > 0 && (
        <Chip.Group
          value={activeTag}
          onChange={(value) => {
            if (typeof value === 'string') setActiveTag(value)
          }}
        >
          <Group gap="xs" role="group" aria-label="Filter prompts by tag">
            <Chip size="xs" value={ALL_TAG}>
              All ({prompts.length})
            </Chip>
            {tagCounts.map(([tag, count]) => (
              <Chip key={tag} size="xs" value={tag}>
                {tag} ({count})
              </Chip>
            ))}
          </Group>
        </Chip.Group>
      )}

      {loading ? (
        <Text size="sm">Loading prompts...</Text>
      ) : loadError ? (
        <EmptyState
          title="Couldn't load prompts"
          description={`The backend did not answer: ${loadError}`}
        >
          <Button size="sm" variant="default" onClick={() => void refresh()}>
            Reload prompts
          </Button>
        </EmptyState>
      ) : prompts.length === 0 ? (
        <EmptyState
          title="No prompts yet"
          description="Add your first prompt to start building the evaluation bank."
        >
          <Button size="sm" onClick={() => setDialog({ mode: 'create' })}>
            Add prompt
          </Button>
        </EmptyState>
      ) : visiblePrompts.length === 0 ? (
        <EmptyState
          title={`No prompts tagged "${activeTag}"`}
          description="Pick another tag or clear the filter to view all prompts."
        >
          <Button size="sm" variant="default" onClick={() => setActiveTag(ALL_TAG)}>
            Show all prompts
          </Button>
        </EmptyState>
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
          {visiblePrompts.map((prompt) => (
            <PromptCard
              key={prompt.id}
              prompt={prompt}
              generating={Boolean(generatingIds[prompt.id])}
              onPreview={setPreview}
              onEdit={(entry) => setDialog({ mode: 'edit', prompt: entry })}
              onGenerateSample={(entry) => void handleGenerateSample(entry)}
            />
          ))}
        </SimpleGrid>
      )}

      <PromptFormDialog
        key={dialog === null ? 'closed' : dialog.mode === 'edit' ? dialog.prompt.id : 'new'}
        open={dialog !== null}
        initial={dialog?.mode === 'edit' ? dialog.prompt : null}
        availableTags={availableTags}
        saving={saving}
        onClose={() => setDialog(null)}
        onSubmit={(values) => void handleSubmit(values)}
      />

      <PromptPreviewDialog prompt={preview} onClose={() => setPreview(null)} />
    </Stack>
  )
}
