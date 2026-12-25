/** Add/edit prompt dialog: label, optional tag, optional id (create only), prompt text. */

import { useState } from 'react'
import { Input, Stack, Textarea } from '@chakra-ui/react'

import { Button } from './ui/button'
import {
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogRoot,
  DialogTitle,
} from './ui/dialog'
import { Field } from './ui/field'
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

  const valid = label.trim() !== '' && prompt.trim() !== ''

  return (
    <DialogRoot open={open} onOpenChange={(e) => !e.open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initial ? 'Edit prompt' : 'Add prompt'}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <Stack gap={4}>
            {!initial && (
              <Field
                label="ID (optional)"
                helperText="Leave blank to generate one from the label. Lowercase letters, digits, dashes."
              >
                <Input
                  aria-label="Prompt ID (optional)"
                  value={id}
                  onChange={(e) => setId(e.target.value)}
                  placeholder="my-prompt"
                />
              </Field>
            )}
            <Field label="Title" required>
              <Input
                aria-label="Prompt title"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Orbital mechanic"
              />
            </Field>
            <Field
              label="Tag (optional)"
              helperText="What the prompt tests (for browsing and filtering)."
            >
              <Input
                aria-label="Prompt tag"
                list="prompt-tag-options"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="Portrait, Text, World, Craft, Illustration, Stress"
              />
              <datalist id="prompt-tag-options">
                {availableTags.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </Field>
            <Field label="Prompt" required>
              <Textarea
                aria-label="Prompt text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
                placeholder="Describe the image…"
              />
            </Field>
          </Stack>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            bg="primarySolid"
            color="primarySolidFg"
            colorPalette="brand"
            loading={saving}
            loadingText="Saving…"
            disabled={!valid || saving}
            onClick={() =>
              onSubmit({
                id: id.trim(),
                label: label.trim(),
                tag: tag.trim(),
                prompt: prompt.trim(),
              })
            }
          >
            {initial ? 'Save changes' : 'Add prompt'}
          </Button>
        </DialogFooter>
        <DialogCloseTrigger />
      </DialogContent>
    </DialogRoot>
  )
}
