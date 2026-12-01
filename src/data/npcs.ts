import type { ItemId } from './items'

type Npc = {
  name: string; role: string; color: string; hair: string; likes: readonly ItemId[]
  greeting: string; evening: string; schedule: readonly [number, number][]
}

export const NPCS = {
  mira: {
    name: 'Mira', role: 'Shopkeeper', color: '#9a7bad', hair: '#573f4e', likes: ['sweetpea', 'tomato'],
    greeting: 'There’s room on every shelf for something grown here.',
    evening: 'I’m counting the empty seed jars. That usually means a good season.',
    schedule: [[13, 10], [10, 9], [15, 14]],
  },
  rowan: {
    name: 'Rowan', role: 'Blacksmith', color: '#b86e55', hair: '#583d3d', likes: ['copper', 'iron'],
    greeting: 'Bring me ore from the old mine. I can turn it into a tool that feels lighter in the hand.',
    evening: 'The forge has cooled. There’s always time to talk tools.',
    schedule: [[23, 11], [25, 9], [22, 15]],
  },
  fern: {
    name: 'Fern', role: 'Gardener', color: '#7d9e66', hair: '#785444', likes: ['turnip', 'wood'],
    greeting: 'I remember when the square was full of people. The restoration board is how we get there again.',
    evening: 'I like the square best once the lanterns come on.',
    schedule: [[19, 16], [18, 13], [14, 10]],
  },
} satisfies Record<string, Npc>

export type NpcId = keyof typeof NPCS
export const NPC_IDS = Object.keys(NPCS) as NpcId[]
export const npcData = (id: NpcId): Npc => NPCS[id]
export const isNpc = (id: unknown): id is NpcId => typeof id === 'string' && Object.hasOwn(NPCS, id)

export function scheduleSlot(minute: number) {
  return minute < 9 * 60 ? 0 : minute < 17 * 60 ? 1 : 2
}
