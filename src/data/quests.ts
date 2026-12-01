import type { ItemId } from './items'
import type { NpcId } from './npcs'

type Quest = {
  title: string; npc: NpcId; description: string; reward: number
} & ({ item: ItemId; count: number } | { floor: true })

export const QUESTS = {
  table: { title: 'A Place at the Table', npc: 'mira', item: 'turnip', count: 2, reward: 90,
    description: 'Bring Mira two turnips for the village kitchen.' },
  forge: { title: 'The Forge’s First Fire', npc: 'rowan', item: 'copper', count: 3, reward: 110,
    description: 'Bring Rowan three copper ore from the mine.' },
  seats: { title: 'Seats in the Square', npc: 'fern', item: 'wood', count: 5, reward: 65,
    description: 'Bring Fern five wood to repair the square’s benches.' },
  still: { title: 'A Stillness Below', npc: 'fern', floor: true, reward: 160,
    description: 'Defeat every creature on any one mine floor, then tell Fern.' },
} satisfies Record<string, Quest>

export type QuestId = keyof typeof QUESTS
export const QUEST_IDS = Object.keys(QUESTS) as QuestId[]
export const questData = (id: QuestId): Quest => QUESTS[id]

export const BUNDLE: readonly { item: ItemId; count: number }[] = [
  { item: 'turnip', count: 2 }, { item: 'sweetpea', count: 1 }, { item: 'wood', count: 8 },
  { item: 'copper', count: 3 }, { item: 'iron', count: 2 }, { item: 'goldOre', count: 1 },
]
