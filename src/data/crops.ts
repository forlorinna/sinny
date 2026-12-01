import type { Season } from '../systems/time'

export type Crop = {
  label: string; seasons: readonly Season[]; days: number; regrow?: number
  seedPrice: number; sell: number; energy: number; color: string
}

export const CROPS = {
  turnip: { label: 'Turnip', seasons: ['Spring'], days: 3, seedPrice: 12, sell: 25, energy: 18, color: '#ece0bd' },
  sweetpea: { label: 'Sweetpea', seasons: ['Spring'], days: 4, regrow: 2, seedPrice: 24, sell: 33, energy: 15, color: '#dda0b4' },
  tomato: { label: 'Tomato', seasons: ['Summer'], days: 5, regrow: 3, seedPrice: 32, sell: 42, energy: 21, color: '#da745b' },
  corn: { label: 'Corn', seasons: ['Summer', 'Autumn'], days: 6, regrow: 3, seedPrice: 40, sell: 48, energy: 26, color: '#edce75' },
  pumpkin: { label: 'Pumpkin', seasons: ['Autumn'], days: 6, seedPrice: 36, sell: 88, energy: 31, color: '#e79a53' },
  cranberry: { label: 'Cranberry', seasons: ['Autumn'], days: 5, regrow: 2, seedPrice: 42, sell: 50, energy: 16, color: '#ce6f82' },
  snowroot: { label: 'Snowroot', seasons: ['Winter'], days: 4, seedPrice: 18, sell: 40, energy: 23, color: '#9cc6d3' },
  frostberry: { label: 'Frostberry', seasons: ['Winter'], days: 6, regrow: 3, seedPrice: 45, sell: 60, energy: 22, color: '#adb4e5' },
} satisfies Record<string, Crop>

export type CropId = keyof typeof CROPS
export const CROP_IDS = Object.keys(CROPS) as CropId[]
export const cropData = (id: CropId): Crop => CROPS[id]
export const isCrop = (id: unknown): id is CropId => typeof id === 'string' && Object.hasOwn(CROPS, id)
