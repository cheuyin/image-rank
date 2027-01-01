/** Primary navigation items shared between desktop rail and mobile drawer. */

import { LuEye, LuListChecks, LuSparkles, LuTrophy, LuUsers } from 'react-icons/lu'

import type { ViewId } from '../hooks/useHashView'

export interface NavItem {
  id: ViewId
  label: string
  icon: typeof LuEye
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'eval', label: 'Blind eval', icon: LuEye },
  { id: 'roster', label: 'Roster', icon: LuUsers },
  { id: 'prompts', label: 'Prompts', icon: LuListChecks },
  { id: 'leaderboard', label: 'Leaderboard', icon: LuTrophy },
  { id: 'generate', label: 'Generate', icon: LuSparkles },
]
