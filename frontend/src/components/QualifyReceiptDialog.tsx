/** Confirm-with-receipts modal shown before a qualifying run spends anything. */

import { Button, Divider, Group, Modal, Stack, Text } from '@mantine/core'

import type { QualifyPreviewResponse } from '../types'
import { displayModelName } from '../utils/mapLeaderboard'

interface Props {
  preview: QualifyPreviewResponse | null
  confirming: boolean
  onClose: () => void
  onConfirm: () => void
}

function opponentLabel(slug: string | null, fallback: string): string {
  return slug ? `${displayModelName(slug)} (${slug})` : fallback
}

export default function QualifyReceiptDialog({ preview, confirming, onClose, onConfirm }: Props) {
  return (
    <Modal
      opened={preview !== null}
      onClose={onClose}
      centered
      title={`Qualify ${preview ? displayModelName(preview.model_slug) : ''}?`}
    >
      {preview && (
        <Stack gap="sm">
          <Text size="sm">
            It faces the current champion and median model. Generations run in the background; the
            pairs then appear in Blind Eval like any others.
          </Text>
          <Divider />
          <Stack gap={4}>
            <Text size="sm">
              <strong>Champion:</strong> {opponentLabel(preview.champion_slug, '–')}
            </Text>
            <Text size="sm">
              <strong>Median:</strong> {opponentLabel(preview.median_slug, '–')}
            </Text>
            <Text size="sm">
              <strong>Prompts (random):</strong> {preview.prompt_labels.join(' · ')}
            </Text>
            <Text size="sm">
              <strong>Generations:</strong> {preview.generations}
            </Text>
            <Text size="sm">
              <strong>Estimated cost:</strong> ~${preview.est_cost_usd.toFixed(2)}
            </Text>
            <Text size="sm">
              <strong>Your votes to decide:</strong> ~{preview.expected_votes}
            </Text>
          </Stack>
          <Text size="xs">
            Pass = finish top-half of the mini-league (tie → one playoff prompt). Pass takes a seat:
            fills a vacancy below the league target, otherwise swaps out last place. Fail = archived
            until a major-version successor appears.
          </Text>
          <Group justify="flex-end" mt="xs">
            <Button variant="default" onClick={onClose} disabled={confirming}>
              Cancel
            </Button>
            <Button
              loading={confirming}
              disabled={confirming || !preview}
              onClick={onConfirm}
            >
              Start qualifying
            </Button>
          </Group>
        </Stack>
      )}
    </Modal>
  )
}
