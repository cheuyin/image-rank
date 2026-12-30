import { useState } from 'react'
import { Box, Button, Group, Paper, Select, Stack, Text, Title } from '@mantine/core'
import { notifications } from '@mantine/notifications'

import { EmptyState } from '../components/EmptyState'
import QualifyReceiptDialog from '../components/QualifyReceiptDialog'
import RosterCatalogPanel from '../components/RosterCatalogPanel'
import RosterInbox from '../components/RosterInbox'
import RosterLabChips from '../components/RosterLabChips'
import RosterLeague from '../components/RosterLeague'
import { useLeaderboard } from '../hooks/useLeaderboard'
import type { RosterState } from '../hooks/useRoster'
import type { QualifyPreviewResponse, RosterSettingsUpdatePayload } from '../types'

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
  const [selectedLab, setSelectedLab] = useState('')
  const unwatchedLabs = roster.catalogLabs.filter((l) => !l.watched)
  const effectiveLab =
    unwatchedLabs.find((l) => l.lab === selectedLab)?.lab ?? unwatchedLabs[0]?.lab ?? ''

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

  async function handleAddLab() {
    if (!effectiveLab) return
    try {
      await roster.addLab(effectiveLab)
    } catch (error) {
      toastError('Could not add lab', error)
    }
  }

  async function handleRemoveLab(lab: string) {
    try {
      await roster.removeLab(lab)
    } catch (error) {
      toastError('Could not remove lab', error)
    }
  }

  async function handleUpdateSettings(patch: RosterSettingsUpdatePayload) {
    try {
      await roster.updateSettings(patch)
    } catch (error) {
      toastError('Could not update roster settings', error)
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
            The league of {roster.targetSize}. Seats change only by qualifying passes and
            auto-retirements, never by hand.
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

          <Paper withBorder p="lg">
            <Stack gap="md">
              <Box>
                <Title order={2} size="h3">
                  Big labs
                </Title>
                <Text size="sm">
                  New text-to-image models from these labs become suggestions. Editing the list
                  changes future suggestions only.
                </Text>
              </Box>
              <RosterLabChips labs={roster.labs} onRemove={(lab) => void handleRemoveLab(lab)} />
              <Group gap="xs" align="flex-end">
                <Select
                  searchable
                  aria-label="Catalog lab to watch"
                  w={{ base: '100%', sm: 280 }}
                  value={effectiveLab || null}
                  onChange={(value) => setSelectedLab(value ?? '')}
                  data={unwatchedLabs.map((l) => ({
                    value: l.lab,
                    label: `${l.lab} (${l.modelCount} models)`,
                  }))}
                  placeholder={
                    roster.loading
                      ? 'Loading catalog labs...'
                      : unwatchedLabs.length === 0
                        ? 'All catalog labs watched'
                        : 'Select a lab...'
                  }
                />
                <Button variant="default" onClick={() => void handleAddLab()} disabled={!effectiveLab}>
                  Add lab
                </Button>
              </Group>
            </Stack>
          </Paper>
        </>
      )}

      <QualifyReceiptDialog
        preview={preview}
        confirming={confirming}
        onClose={() => setPreview(null)}
        onConfirm={() => void handleConfirmQualify()}
      />
    </Stack>
  )
}
