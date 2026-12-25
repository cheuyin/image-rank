/** Centered bordered empty/error state panel with optional follow-up action. */

import type { ReactNode } from 'react'
import { Paper, Stack, Text, Title } from '@mantine/core'

interface Props {
  title: string
  description?: string
  children?: ReactNode
}

export function EmptyState({ title, description, children }: Props) {
  return (
    <Paper withBorder p="xl">
      <Stack align="center" gap="xs">
        <Title order={3} size="h4" ta="center">
          {title}
        </Title>
        {description && (
          <Text size="sm" ta="center" maw={480}>
            {description}
          </Text>
        )}
        {children}
      </Stack>
    </Paper>
  )
}
