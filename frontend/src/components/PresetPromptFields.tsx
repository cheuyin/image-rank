/** Preset picker (with dirty-overwrite guard) + prompt textarea + held-out warning. */

import type { RefObject } from 'react'
import { Box, HStack, Text, Textarea } from '@chakra-ui/react'

import { Button } from './ui/button'
import { Field } from './ui/field'
import { NativeSelectField, NativeSelectRoot } from './ui/native-select'
import type { BankPrompt } from '../mock/data'

interface Props {
  presets: BankPrompt[]
  presetId: string
  prompt: string
  promptError: string | null
  pendingPreset: BankPrompt | undefined
  promptRef: RefObject<HTMLTextAreaElement | null>
  onPresetChange: (presetId: string) => void
  onPromptChange: (prompt: string) => void
  onApplyPreset: (presetId: string) => void
  onCancelPending: () => void
}

export default function PresetPromptFields(props: Props) {
  const activePreset = props.presets.find((p) => p.id === props.presetId)

  return (
    <>
      <Field label="Preset prompt">
        <NativeSelectRoot>
          <NativeSelectField
            aria-label="Preset prompt"
            value={props.presetId}
            onChange={(e) => props.onPresetChange(e.target.value)}
            items={props.presets.map((p) => ({
              value: p.id,
              label: `${p.label} · ${p.category} · ${p.heldOut ? 'Held-out' : 'Dev'}`,
            }))}
          />
        </NativeSelectRoot>
      </Field>

      {props.pendingPreset && (
        <Box bg="bg.subtle" borderWidth="1px" borderColor="border.subtle" rounded="lg" p={3}>
          <Text fontSize="sm" fontWeight="medium">
            Replace your edits with “{props.pendingPreset.label}”?
          </Text>
          <HStack mt={2} gap={2}>
            <Button size="sm" colorPalette="red" onClick={() => props.onApplyPreset(props.pendingPreset!.id)}>
              Replace prompt
            </Button>
            <Button size="sm" variant="outline" onClick={props.onCancelPending}>
              Keep mine
            </Button>
          </HStack>
        </Box>
      )}

      {activePreset?.heldOut && !props.pendingPreset && (
        <Box bg="heldOutBg" borderWidth="1px" borderColor="heldOutBorder" color="heldOutFg" rounded="lg" p={3}>
          <Text fontSize="sm">
            <strong>Held-out prompt.</strong> Generation is fine; results are excluded from
            prompt-tuning comparisons so this set stays an honest test.
          </Text>
        </Box>
      )}

      <Field
        label="Prompt"
        required
        invalid={!!props.promptError}
        errorText={props.promptError ?? undefined}
      >
        <Textarea
          ref={props.promptRef}
          value={props.prompt}
          onChange={(e) => props.onPromptChange(e.target.value)}
          rows={4}
          placeholder="Describe the image…"
          aria-invalid={!!props.promptError}
        />
      </Field>
    </>
  )
}
