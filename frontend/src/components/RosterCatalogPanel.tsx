/** Editable suggestion filters + on-demand browsable image model catalog. */

import { useMemo, useState } from 'react'
import {
  Badge,
  Box,
  Button,
  Divider,
  Group,
  NumberInput,
  Paper,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { LuSearch } from 'react-icons/lu'

import type {
  CatalogModelResponse,
  RosterSettingsResponse,
  RosterSettingsUpdatePayload,
} from '../types'
import { formatPerImage } from '../utils/format'

interface Props {
  settings: RosterSettingsResponse
  catalogEntries: CatalogModelResponse[]
  catalogLoading: boolean
  catalogError: string | null
  onSaveSettings: (patch: RosterSettingsUpdatePayload) => Promise<void>
  onBrowse: (options?: { require_2k?: boolean; max_price_usd?: number | null }) => Promise<void>
}

export default function RosterCatalogPanel({
  settings,
  catalogEntries,
  catalogLoading,
  catalogError,
  onSaveSettings,
  onBrowse,
}: Props) {
  const [require2k, setRequire2k] = useState(settings.require_2k)
  const [maxPrice, setMaxPrice] = useState<string | number>(settings.max_price_usd ?? '')
  const [saving, setSaving] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [query, setQuery] = useState('')
  const [hasLoaded, setHasLoaded] = useState(false)
  const [syncedSettings, setSyncedSettings] = useState(settings)

  if (
    syncedSettings.require_2k !== settings.require_2k ||
    syncedSettings.max_price_usd !== settings.max_price_usd
  ) {
    setSyncedSettings(settings)
    setRequire2k(settings.require_2k)
    setMaxPrice(settings.max_price_usd ?? '')
  }

  const parsedPrice =
    maxPrice === '' || maxPrice === null ? null : typeof maxPrice === 'number' ? maxPrice : Number(maxPrice)
  const validPrice = parsedPrice === null || (Number.isFinite(parsedPrice) && parsedPrice >= 0)
  const dirty =
    require2k !== settings.require_2k ||
    (validPrice && parsedPrice !== settings.max_price_usd)

  async function handleSave() {
    if (!validPrice) return
    setSaving(true)
    try {
      await onSaveSettings({
        require_2k: require2k,
        max_price_usd: parsedPrice,
      })
      if (hasLoaded) {
        await onBrowse({ require_2k: require2k, max_price_usd: parsedPrice })
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleBrowse() {
    setHasLoaded(true)
    await onBrowse({
      require_2k: require2k,
      max_price_usd: validPrice ? parsedPrice : undefined,
    })
  }

  const visibleEntries = useMemo(() => {
    const q = query.trim().toLowerCase()
    return catalogEntries.filter((entry) => {
      if (!showAll && !entry.matches_filter) return false
      if (!q) return true
      return `${entry.id} ${entry.name} ${entry.lab}`.toLowerCase().includes(q)
    })
  }, [catalogEntries, showAll, query])

  const matchCount = catalogEntries.filter((e) => e.matches_filter).length

  return (
    <Paper withBorder p="lg">
      <Stack gap="md">
        <Group justify="space-between" align="flex-start" gap="sm" wrap="wrap">
          <Box>
            <Title order={2} size="h3">
              Suggestion filters &amp; catalog
            </Title>
            <Text size="sm">
              Inbox notifications only fire for new models matching these defaults. Unknown
              (token-billed) prices stay visible below when browsing.
            </Text>
          </Box>
          <Button variant="default" onClick={() => void handleBrowse()} loading={catalogLoading}>
            {hasLoaded ? 'Reload catalog' : 'Browse catalog'}
          </Button>
        </Group>

        <Group gap="md" align="flex-end" wrap="wrap">
          <Switch
            label="Requires 2K"
            checked={require2k}
            onChange={(e) => setRequire2k(e.currentTarget.checked)}
          />
          <NumberInput
            label="Max $/img (blank = no cap)"
            placeholder="0.03"
            min={0}
            step={0.005}
            decimalScale={4}
            prefix="$"
            w={200}
            value={maxPrice}
            onChange={setMaxPrice}
          />
          <Button
            variant={dirty ? 'filled' : 'default'}
            disabled={!dirty || !validPrice}
            loading={saving}
            onClick={() => void handleSave()}
          >
            Save filters
          </Button>
        </Group>

        {hasLoaded && (
          <>
            <Divider />
            <Group justify="space-between" gap="sm" wrap="wrap">
              <TextInput
                aria-label="Filter catalog models"
                placeholder="Search model or lab..."
                leftSection={<LuSearch size={15} aria-hidden="true" />}
                w={{ base: '100%', sm: 260 }}
                value={query}
                onChange={(e) => setQuery(e.currentTarget.value)}
              />
              <Group gap="md">
                <Text size="xs" c="dimmed">
                  {matchCount} matching · {catalogEntries.length} total text-to-image
                </Text>
                <Switch
                  size="xs"
                  label="Show all models"
                  checked={showAll}
                  onChange={(e) => setShowAll(e.currentTarget.checked)}
                />
              </Group>
            </Group>

            {catalogError ? (
              <Text size="sm" c="red">
                Could not load catalog: {catalogError}
              </Text>
            ) : catalogLoading && catalogEntries.length === 0 ? (
              <Text size="sm">Fetching live endpoint pricing...</Text>
            ) : visibleEntries.length === 0 ? (
              <Text size="sm">No models match the current filter.</Text>
            ) : (
              <Stack gap={0}>
                {visibleEntries.map((entry, idx) => (
                  <Box key={entry.id}>
                    {idx > 0 && <Divider />}
                    <Group gap="sm" py="xs" wrap="nowrap" align="center">
                      <Box flex={1} miw={0}>
                        <Group gap="xs" wrap="wrap">
                          <Text size="sm" fw={500}>
                            {entry.name}
                          </Text>
                          {entry.roster_status && (
                            <Badge variant="default" size="xs">
                              {entry.roster_status}
                            </Badge>
                          )}
                          {entry.supports_2k && (
                            <Badge variant="light" size="xs">
                              2K
                            </Badge>
                          )}
                          {entry.is_token_billed && (
                            <Badge variant="light" color="yellow" size="xs">
                              Token-billed
                            </Badge>
                          )}
                          {!entry.matches_filter && (
                            <Badge variant="outline" color="gray" size="xs">
                              Filtered out
                            </Badge>
                          )}
                        </Group>
                        <Text size="xs" ff="monospace" c="dimmed" truncate>
                          {entry.id}
                        </Text>
                      </Box>
                      <Text size="sm" className="tabular-nums" ta="right" miw={76}>
                        {entry.price_2k_usd !== null
                          ? formatPerImage(entry.price_2k_usd)
                          : entry.is_token_billed
                            ? 'varies'
                            : '–'}
                      </Text>
                    </Group>
                  </Box>
                ))}
              </Stack>
            )}
          </>
        )}
      </Stack>
    </Paper>
  )
}
