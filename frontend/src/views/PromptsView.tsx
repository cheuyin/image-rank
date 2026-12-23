import { Badge, Box, Card, Heading, HStack, Stack, Text } from '@chakra-ui/react'

import { Button } from '../components/ui/button'
import { Tooltip } from '../components/ui/tooltip'
import { usePromptBank } from '../hooks/usePromptBank'
import type { BankPrompt } from '../mock/data'

interface Props {
  onUsePrompt: (preset: BankPrompt) => void
}

function PromptList({ prompts, onUsePrompt }: { prompts: BankPrompt[]; onUsePrompt: Props['onUsePrompt'] }) {
  return (
    <Stack gap={3}>
      {prompts.map((preset) => (
        <HStack key={preset.id} justify="space-between" align="start" gap={3} flexWrap="wrap">
          <Box minWidth={0} flex="1">
            <HStack gap={2} flexWrap="wrap">
              <Text fontWeight="medium">{preset.label}</Text>
              <Badge colorPalette="brand" variant="subtle">{preset.category}</Badge>
              {preset.heldOut && <Badge colorPalette="orange" variant="subtle">Held-out</Badge>}
            </HStack>
            <Text color="fg.muted" fontSize="sm" lineClamp={2}>{preset.prompt}</Text>
          </Box>
          <Button size="sm" variant="outline" colorPalette="brand" onClick={() => onUsePrompt(preset)}>
            Use in Generate
          </Button>
        </HStack>
      ))}
    </Stack>
  )
}

export default function PromptsView({ onUsePrompt }: Props) {
  const { prompts, live } = usePromptBank()
  const dev = prompts.filter((p) => !p.heldOut)
  const heldOut = prompts.filter((p) => p.heldOut)

  return (
    <Stack gap={6}>
      <Box>
        <Heading as="h1" size="2xl" tabIndex={-1} _focus={{ outline: 'none' }}>Prompts</Heading>
        <Text color="fg.muted">
          The versioned prompt bank{live ? '' : ' (offline fixtures: backend unreachable)'}.
          Dev prompts drive iteration; the held-out set is never tuned against, so rankings on
          it stay honest.
        </Text>
      </Box>

      <HStack gap={2} flexWrap="wrap">
        <Badge colorPalette="brand" variant="subtle">{dev.length} dev prompts</Badge>
        <Tooltip content="Held-out prompts are generated against but excluded from prompt-tuning comparisons: they measure models, not prompt tweaks.">
          <Badge
            colorPalette="orange"
            variant="subtle"
            cursor="help"
            tabIndex={0}
            role="button"
            aria-label={`${heldOut.length} held-out prompts. Definition: generated against but excluded from prompt-tuning comparisons.`}
          >
            {heldOut.length} held-out prompts
          </Badge>
        </Tooltip>
      </HStack>

      <Card.Root>
        <Card.Header>
          <Card.Title as="h2">Dev set</Card.Title>
          <Card.Description>Iterate freely: tune prompts against these.</Card.Description>
        </Card.Header>
        <Card.Body>
          <PromptList prompts={dev} onUsePrompt={onUsePrompt} />
        </Card.Body>
      </Card.Root>

      <Card.Root>
        <Card.Header>
          <Card.Title as="h2">Held-out set</Card.Title>
          <Card.Description>Generation allowed; excluded from tuning comparisons.</Card.Description>
        </Card.Header>
        <Card.Body>
          <PromptList prompts={heldOut} onUsePrompt={onUsePrompt} />
        </Card.Body>
      </Card.Root>
    </Stack>
  )
}
