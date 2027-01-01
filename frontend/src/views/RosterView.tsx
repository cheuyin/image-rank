import { useState } from 'react'
import { Box, Button, Group, Modal, Stack, Text, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'

import { EmptyState } from '../components/EmptyState'
import QualifyReceiptDialog from '../components/QualifyReceiptDialog'
import RosterCatalogPanel from '../components/RosterCatalogPanel'
import RosterInbox from '../components/RosterInbox'
import RosterLeague from '../components/RosterLeague'
import { useLeaderboard } from '../hooks/useLeaderboard'
import type { RosterState } from '../hooks/useRoster'
import type {
  QualifyPreviewResponse,
  RosterEntryResponse,
  RosterSettingsUpdatePayload,
} from '../types'
import { displayModelName } from '../utils/mapLeaderboard'

function toastError(title: string, error: unknown) {
  notifications.show({
    title,
    message: error instanceof Error ? error.message : String(error),
    color: 'red',
  })
}

interface Props {
  roster: RosterState
}

export default function RosterView({ roster }: Props) {
  const { rows: leaderboardRows } = useLeaderboard()
  const rowsBySlug = new Map(leaderboardRows.map((r) => [r.id, r]))
  const [preview, setPreview] = useState<QualifyPreviewResponse | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [retireTarget, setRetireTarget] = useState<RosterEntryResponse | null>(null)
  const [retiring, setRetiring] = useState(false)

  async function handleQualify(proposalId: string) {
    try {
      setPreview(await roster.previewQualify(proposalId))
    } catch (error) {
      toastError('Could not build qualifying preview', error)
    }
  }

  async function handleConfirmQualify() {
    if (!preview) return
    setConfirming(true)
    try {
      await roster.approveQualify(preview.proposal_id)
      setPreview(null)
      notifications.show({
        title: 'Qualifying started',
        message: 'Pairs appear in Blind Eval once generations finish.',
        color: 'green',
      })
    } catch (error) {
      toastError('Could not start qualifying', error)
    } finally {
      setConfirming(false)
    }
  }

  async function handleDismiss(proposalId: string) {
    try {
      await roster.dismissProposal(proposalId)
    } catch (error) {
      toastError('Could not dismiss suggestion', error)
    }
  }

  async function handleUpdateSettings(patch: RosterSettingsUpdatePayload) {
    try {
      await roster.updateSettings(patch)
    } catch (error) {
      toastError('Could not update roster settings', error)
    }
  }

  async function handleConfirmRetire() {
    if (!retireTarget) return
    setRetiring(true)
    try {
      await roster.retireEntry(retireTarget.id)
      notifications.show({
        title: `Retired ${displayModelName(retireTarget.model_slug)}`,
        message: 'Historical votes and leaderboard Elo are unchanged.',
      })
      setRetireTarget(null)
    } catch (error) {
      toastError('Could not retire model', error)
    } finally {
      setRetiring(false)
    }
  }

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-start" gap="sm">
        <Box>
          <Title order={1} tabIndex={-1}>
            Roster
          </Title>
          <Text size="sm">
            The league of {roster.targetSize}. Seats change via qualifying passes,
            auto-retirements, or manual retirements.
          </Text>
        </Box>
        <Button variant="default" onClick={() => void roster.refresh()} loading={roster.loading}>
          Refresh catalog
        </Button>
      </Group>

      {roster.loadError ? (
        <EmptyState
          title="Couldn't load the roster"
          description={`The backend did not answer: ${roster.loadError}`}
        >
          <Button size="sm" variant="default" onClick={() => void roster.refresh()}>
            Reload roster
          </Button>
        </EmptyState>
      ) : (
        <>
          <RosterLeague
            entries={roster.entries}
            targetSize={roster.targetSize}
            rowsBySlug={rowsBySlug}
            loading={roster.loading}
            onChangeTargetSize={(next) => void handleUpdateSettings({ target_size: next })}
            onRetire={(entry) => setRetireTarget(entry)}
          />

          <RosterInbox
            proposals={roster.proposals}
            onQualify={(id) => void handleQualify(id)}
            onDismiss={(id) => void handleDismiss(id)}
            onDismissMany={(ids) =>
              void roster
                .dismissMany(ids)
                .catch((error) => toastError('Could not dismiss suggestions', error))
            }
          />

          <RosterCatalogPanel
            settings={roster.settings}
            catalogEntries={roster.catalogEntries}
            catalogLoading={roster.catalogLoading}
            catalogError={roster.catalogError}
            onSaveSettings={handleUpdateSettings}
            onBrowse={roster.loadCatalog}
          />
        </>
      )}

      <QualifyReceiptDialog
        preview={preview}
        confirming={confirming}
        onClose={() => setPreview(null)}
        onConfirm={() => void handleConfirmQualify()}
      />

      <Modal
        opened={retireTarget !== null}
        onClose={() => setRetireTarget(null)}
        title={
          retireTarget ? `Retire ${displayModelName(retireTarget.model_slug)}?` : 'Retire model?'
        }
        centered
      >
        <Stack gap="md">
          <Text size="sm">
            {retireTarget
              ? `${retireTarget.model_slug} will leave the active league and free its seat so you can shrink the roster or qualify a replacement.`
              : ''}
          </Text>
          <Text size="sm" c="dimmed">
            Past generations, blind votes, and leaderboard Elo ratings remain untouched.
          </Text>
          <Group justify="flex-end" gap="xs">
            <Button variant="default" onClick={() => setRetireTarget(null)} disabled={retiring}>
              Cancel
            </Button>
            <Button color="red" loading={retiring} onClick={() => void handleConfirmRetire()}>
              Retire
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  )
}
