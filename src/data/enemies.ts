import type { ItemId } from './items'

type Enemy = { label: string; health: number; damage: number; speed: number; range: number; drop: ItemId; color: string }
export const ENEMIES = {
  slime: { label: 'Slime', health: 2, damage: 9, speed: 22, range: 68, drop: 'gel', color: '#8caf70' },
  bat: { label: 'Bat', health: 2, damage: 12, speed: 38, range: 87, drop: 'wing', color: '#9d86bf' },
  crab: { label: 'Rock crab', health: 3, damage: 15, speed: 16, range: 47, drop: 'shell', color: '#c08b6b' },
} satisfies Record<string, Enemy>
export type EnemyId = keyof typeof ENEMIES
