/** Confirm-with-receipts sheet shown before a qualifying run spends anything. */

import { Stack, Text } from '@chakra-ui/react'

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
    <DialogRoot open={preview !== null} onOpenChange={(e) => !e.open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Qualify {preview ? displayModelName(preview.model_slug) : ''}?
          </DialogTitle>
        </DialogHeader>
        <DialogBody>
          {preview && (
            <Stack gap={3} fontSize="sm">
              <Text color="fg.muted">
                It faces the current champion and median model. Generations run in the background;
                the pairs then appear in Blind Eval like any others.
              </Text>
              <Stack gap={1}>
                <Text><strong>Champion:</strong> {opponentLabel(preview.champion_slug, '–')}</Text>
                <Text><strong>Median:</strong> {opponentLabel(preview.median_slug, '–')}</Text>
                <Text><strong>Prompts (random):</strong> {preview.prompt_labels.join(' · ')}</Text>
                <Text><strong>Generations:</strong> {preview.generations}</Text>
                <Text><strong>Estimated cost:</strong> ~${preview.est_cost_usd.toFixed(2)}</Text>
                <Text><strong>Your votes to decide:</strong> ~{preview.expected_votes}</Text>
              </Stack>
              <Text color="fg.muted" fontSize="xs">
                Pass = finish top-half of the mini-league (tie → one playoff prompt). Pass takes a
                seat: fills a vacancy below the league target, otherwise swaps out last place. Fail
                = archived until a major-version successor appears.
              </Text>
            </Stack>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={confirming}>
            Cancel
          </Button>
          <Button
            bg="primarySolid"
            color="primarySolidFg"
            colorPalette="brand"
            loading={confirming}
            loadingText="Starting…"
            disabled={confirming || !preview}
            onClick={onConfirm}
          >
            Start qualifying
          </Button>
        </DialogFooter>
        <DialogCloseTrigger />
      </DialogContent>
    </DialogRoot>
  )
}
