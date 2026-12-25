import { useCallback, useMemo, useState } from 'react'
import { Box, Heading, HStack, SimpleGrid, Stack, Text } from '@chakra-ui/react'

import PromptCard from '../components/PromptCard'
import PromptFormDialog, { type PromptFormValues } from '../components/PromptFormDialog'
import PromptPreviewDialog from '../components/PromptPreviewDialog'
import { Button } from '../components/ui/button'
import { EmptyState } from '../components/ui/empty-state'
import { toaster } from '../components/ui/toaster'
import { usePrompts } from '../hooks/usePrompts'
import type { PromptEntry } from '../types'

type DialogState = { mode: 'create' } | { mode: 'edit'; prompt: PromptEntry } | null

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
  const [activeTag, setActiveTag] = useState<string | null>(null)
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
    () => (activeTag === null ? prompts : prompts.filter((row) => row.tag === activeTag)),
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
          toaster.create({ title: 'Prompt updated', description: values.label, type: 'success' })
        } else {
          await addPrompt({
            id: values.id || null,
            label: values.label,
            tag: values.tag || null,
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
    },
    [addPrompt, dialog, editPrompt],
  )

  const handleGenerateSample = useCallback(
    async (prompt: PromptEntry) => {
      try {
        await generateSample(prompt.id)
        toaster.create({ title: 'Sample updated', description: prompt.label, type: 'success' })
      } catch (error) {
        toaster.create({
          title: 'Could not generate sample',
          description: error instanceof Error ? error.message : String(error),
          type: 'error',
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
      toaster.create({
        title: `Generated ${missing.length - failed} of ${missing.length} samples`,
        description: `${failed} failed. Try regenerating individual cards.`,
        type: 'error',
      })
    } else if (missing.length > 0) {
      toaster.create({
        title: `Generated ${missing.length} sample(s)`,
        type: 'success',
      })
    }
  }, [generateSample, prompts])

  return (
    <Stack gap={6}>
      <Box>
        <HStack justify="space-between" align="start" flexWrap="wrap" gap={3}>
          <Box>
            <Heading as="h1" size="xl" tabIndex={-1} _focus={{ outline: 'none' }}>
              Prompts
            </Heading>
            <Text color="fg.muted">
              {prompts.length} prompt(s) in the versioned bank. Edits bump the version; existing
              generations keep the prompt text they were created with.
            </Text>
          </Box>
          <HStack gap={2} flexWrap="wrap">
            {missingCount > 0 && (
              <Button
                variant="outline"
                colorPalette="brand"
                disabled={anyGenerating}
                loading={anyGenerating}
                loadingText="Generating…"
                onClick={() => void handleGenerateMissing()}
              >
                Generate missing ({missingCount})
              </Button>
            )}
            <Button
              bg="primarySolid"
              color="primarySolidFg"
              colorPalette="brand"
              onClick={() => setDialog({ mode: 'create' })}
            >
              Add prompt
            </Button>
          </HStack>
        </HStack>
      </Box>

      {!loading && !loadError && tagCounts.length > 0 && (
        <HStack gap={2} flexWrap="wrap" role="group" aria-label="Filter prompts by tag">
          <Button
            size="xs"
            rounded="full"
            bg={activeTag === null ? 'primarySolid' : undefined}
            color={activeTag === null ? 'primarySolidFg' : undefined}
            variant={activeTag === null ? 'solid' : 'outline'}
            colorPalette="brand"
            aria-pressed={activeTag === null}
            onClick={() => setActiveTag(null)}
          >
            All ({prompts.length})
          </Button>
          {tagCounts.map(([tag, count]) => {
            const selected = activeTag === tag
            return (
              <Button
                key={tag}
                size="xs"
                rounded="full"
                bg={selected ? 'primarySolid' : undefined}
                color={selected ? 'primarySolidFg' : undefined}
                variant={selected ? 'solid' : 'outline'}
                colorPalette="brand"
                aria-pressed={selected}
                onClick={() => setActiveTag(selected ? null : tag)}
              >
                {tag} ({count})
              </Button>
            )
          })}
        </HStack>
      )}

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
      ) : prompts.length === 0 ? (
        <EmptyState
          title="No prompts yet"
          description="Add your first prompt to start building the evaluation bank."
        >
          <Button
            size="sm"
            bg="primarySolid"
            color="primarySolidFg"
            colorPalette="brand"
            onClick={() => setDialog({ mode: 'create' })}
          >
            Add prompt
          </Button>
        </EmptyState>
      ) : visiblePrompts.length === 0 ? (
        <EmptyState
          title={`No prompts tagged "${activeTag}"`}
          description="Pick another tag or clear the filter to view all prompts."
        >
          <Button size="sm" variant="outline" colorPalette="brand" onClick={() => setActiveTag(null)}>
            Show all prompts
          </Button>
        </EmptyState>
      ) : (
        <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} gap={5}>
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
