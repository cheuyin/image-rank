/** Add/edit prompt dialog: label, optional id (create only), prompt text, held-out set. */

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
import { SegmentedControl } from './ui/segmented-control'
import type { PromptEntry } from '../types'

export interface PromptFormValues {
  id: string
  label: string
  prompt: string
  heldOut: boolean
}

interface Props {
  open: boolean
  /** Existing prompt when editing; null when adding. */
  initial: PromptEntry | null
  saving: boolean
  onClose: () => void
  onSubmit: (values: PromptFormValues) => void
}

// Seeded from `initial` at mount; the parent remounts via `key` per dialog target.
export default function PromptFormDialog({ open, initial, saving, onClose, onSubmit }: Props) {
  const [id, setId] = useState(initial?.id ?? '')
  const [label, setLabel] = useState(initial?.label ?? '')
  const [prompt, setPrompt] = useState(initial?.prompt ?? '')
  const [heldOut, setHeldOut] = useState(initial?.heldOut ?? false)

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
            <Field label="Label" required>
              <Input
                aria-label="Prompt label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Portrait: golden hour"
              />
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
            <Field
              label="Set"
              helperText="Held-out prompts are generated against but excluded from prompt-tuning comparisons."
            >
              <SegmentedControl
                aria-label="Prompt set"
                items={['Dev', 'Held-out']}
                value={heldOut ? 'Held-out' : 'Dev'}
                onValueChange={(e) => setHeldOut(e.value === 'Held-out')}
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
            color="white"
            colorPalette="brand"
            loading={saving}
            loadingText="Saving…"
            disabled={!valid || saving}
            onClick={() => onSubmit({ id: id.trim(), label: label.trim(), prompt: prompt.trim(), heldOut })}
          >
            {initial ? 'Save changes' : 'Add prompt'}
          </Button>
        </DialogFooter>
        <DialogCloseTrigger />
      </DialogContent>
    </DialogRoot>
  )
}
