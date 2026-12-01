import { CROP_IDS, cropData, type CropId } from './crops'

export type Material = 'wood' | 'stone' | 'copper' | 'iron' | 'goldOre' | 'gel' | 'wing' | 'shell'
export type ItemId = Material | CropId | `seed:${CropId}`
export type Item = { label: string; info: string; sale: number; energy?: number }

const materials: Record<Material, Item> = {
  wood: { label: 'Wood', info: 'Timber from trees and stumps.', sale: 4 },
  stone: { label: 'Stone', info: 'A fragment chipped from a mine rock.', sale: 2 },
  copper: { label: 'Copper ore', info: 'Used for copper tool upgrades.', sale: 10 },
  iron: { label: 'Iron ore', info: 'Used for iron tool upgrades.', sale: 20 },
  goldOre: { label: 'Gold ore', info: 'A rare vein found deep in the mine.', sale: 42 },
  gel: { label: 'Slime gel', info: 'A resilient drop from slimes.', sale: 6 },
  wing: { label: 'Bat wing', info: 'A drop from a mine bat.', sale: 8 },
  shell: { label: 'Crab shell', info: 'A broken rock crab shell.', sale: 13 },
}

export const seedItem = (id: CropId): `seed:${CropId}` => `seed:${id}`
export const ITEMS = { ...materials } as Record<ItemId, Item>
for (const id of CROP_IDS) {
  const crop = cropData(id)
  ITEMS[id] = { label: crop.label, info: `Restores ${crop.energy} stamina when eaten.`, sale: crop.sell, energy: crop.energy }
  ITEMS[seedItem(id)] = {
    label: `${crop.label} seeds`,
    info: `${crop.seasons.join(' / ')} · ${crop.days} watered days${crop.regrow ? ` · Regrows in ${crop.regrow}` : ''}`,
    sale: Math.floor(crop.seedPrice / 2),
  }
}
export const isItem = (id: unknown): id is ItemId => typeof id === 'string' && Object.hasOwn(ITEMS, id)
