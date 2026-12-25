/** Add/edit prompt dialog: label, optional tag, optional id (create only), prompt text. */

import { useState } from 'react'
import { Autocomplete, Button, Group, Modal, Stack, Textarea, TextInput } from '@mantine/core'

import type { PromptEntry } from '../types'

export interface PromptFormValues {
  id: string
  label: string
  tag: string
  prompt: string
}

interface Props {
  open: boolean
  /** Existing prompt when editing; null when adding. */
  initial: PromptEntry | null
  availableTags: string[]
  saving: boolean
  onClose: () => void
  onSubmit: (values: PromptFormValues) => void
}

// Seeded from `initial` at mount; the parent remounts via `key` per dialog target.
export default function PromptFormDialog({
  open,
  initial,
  availableTags,
  saving,
  onClose,
  onSubmit,
}: Props) {
  const [id, setId] = useState(initial?.id ?? '')
  const [label, setLabel] = useState(initial?.label ?? '')
  const [tag, setTag] = useState(initial?.tag ?? '')
  const [prompt, setPrompt] = useState(initial?.prompt ?? '')
  const [submitted, setSubmitted] = useState(false)

  const labelError = submitted && label.trim() === '' ? 'Title is required' : null
  const promptError = submitted && prompt.trim() === '' ? 'Prompt text is required' : null

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    if (label.trim() === '' || prompt.trim() === '') return
    onSubmit({
      id: id.trim(),
      label: label.trim(),
      tag: tag.trim(),
      prompt: prompt.trim(),
    })
  }

  return (
    <Modal
      opened={open}
      onClose={onClose}
      centered
      title={initial ? 'Edit prompt' : 'Add prompt'}
    >
      <form onSubmit={handleFormSubmit} noValidate>
        <Stack gap="md">
          {!initial && (
            <TextInput
              label="ID"
              description="Leave blank to generate one from the title. Lowercase letters, digits, dashes."
              placeholder="my-prompt"
              value={id}
              onChange={(e) => setId(e.currentTarget.value)}
            />
          )}
          <TextInput
            label="Title"
            withAsterisk
            placeholder="Orbital mechanic"
            value={label}
            error={labelError}
            onChange={(e) => setLabel(e.currentTarget.value)}
          />
          <Autocomplete
            label="Tag"
            description="What the prompt tests (for browsing and filtering)."
            placeholder="Portrait, Text, World, Craft, Illustration, Stress"
            data={availableTags}
            value={tag}
            onChange={setTag}
          />
          <Textarea
            label="Prompt"
            withAsterisk
            autosize
            minRows={4}
            maxRows={10}
            placeholder="Describe the image..."
            value={prompt}
            error={promptError}
            onChange={(e) => setPrompt(e.currentTarget.value)}
          />
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {initial ? 'Save changes' : 'Add prompt'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  )
}
