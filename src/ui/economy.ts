import { CROP_IDS, cropData } from '../data/crops'
import { ITEMS } from '../data/items'
import { BACKPACK_PRICES, TOOL_PRICES } from '../data/shop'
import { TIERS, TOOL_NAMES, UPGRADEABLE } from '../data/tools'
import { buySeeds, consign, expandBag, upgradeTool, type Transaction } from '../systems/economy'
import type { GameState } from '../systems/save'
import { calendar } from '../systems/time'
import { button, element, ui } from './interface'

const messages: Record<Transaction, string> = {
  ok: 'Purchase complete.', gold: 'You need more gold.', space: 'Your backpack is full.',
  items: 'You do not have the required materials.', max: 'Already fully upgraded.',
}

function itemRow(name: string, note: string, controls: HTMLElement[]) {
  const row = element('div', 'shop-row')
  const text = element('div')
  text.append(element('strong', '', name), element('p', '', note))
  row.append(text, ...controls)
  return row
}

export function storePanel(state: GameState, back: () => void, changed: () => void) {
  const content = element('div', 'stack')
  const season = calendar(state.clock.day).season
  const buy = (transaction: Transaction) => {
    if (transaction === 'ok') { changed(); storePanel(state, back, changed) }
    ui.toast(messages[transaction])
  }
  for (const id of CROP_IDS) {
    const crop = cropData(id)
    if (!crop.seasons.includes(season)) continue
    content.append(itemRow(`${crop.label} seeds`, `${crop.days} watered days`, [
      button(`1 · ${crop.seedPrice}g`, () => buy(buySeeds(state, id, 1))),
      button(`5 · ${crop.seedPrice * 5}g`, () => buy(buySeeds(state, id, 5))),
    ]))
  }
  const size = state.bag.size
  if (size !== 36) {
    content.append(itemRow('Bigger backpack', `${size + 12} inventory slots`, [
      button(`${BACKPACK_PRICES[size]}g`, () => buy(expandBag(state))),
    ]))
  }
  content.append(button('Back', back))
  ui.onBack = back
  ui.panel('General store', `${season} seeds · ${state.wallet.gold}g available`, content, 'wide-panel')
}

export function smithPanel(state: GameState, back: () => void, changed: () => void) {
  const content = element('div', 'stack')
  for (const tool of UPGRADEABLE) {
    const tier = state.gear.tiers[tool]
    const price = tier === 2 ? null : TOOL_PRICES[tier === 0 ? 1 : 2]
    content.append(itemRow(TOOL_NAMES[tool], price
      ? `${TIERS[tier]} → ${TIERS[tier + 1]} · ${price.gold}g + ${price.amount} ${ITEMS[price.ore].label.toLowerCase()}`
      : 'Iron · fully upgraded', price ? [button('Upgrade', () => {
        const result = upgradeTool(state, tool)
        if (result === 'ok') { changed(); smithPanel(state, back, changed) }
        ui.toast(messages[result])
      })] : []))
  }
  content.append(button('Back', back))
  ui.onBack = back
  ui.panel('Tool upgrades', `${state.wallet.gold}g available`, content, 'wide-panel')
}

export function shippingPanel(state: GameState, back: () => void, changed: () => void) {
  const content = element('div', 'stack')
  const counts = new Map<keyof typeof ITEMS, number>()
  for (const stack of state.bag.slots) {
    if (stack) counts.set(stack.id, (counts.get(stack.id) ?? 0) + stack.count)
  }
  const total = Object.entries(state.wallet.shipping)
    .reduce((gold, [id, count]) => gold + ITEMS[id as keyof typeof ITEMS].sale * count, 0)
  for (const [id, count] of counts) {
    const item = ITEMS[id]
    const ship = (amount: number) => {
      if (!consign(state, id, amount)) return
      changed()
      shippingPanel(state, back, changed)
    }
    content.append(itemRow(`${item.label} ×${count}`, `${item.sale}g each`, [
      button('Ship 1', () => ship(1)),
      ...(count > 1 ? [button('Ship all', () => ship(count))] : []),
    ]))
  }
  if (!counts.size) content.append(element('p', 'report-line', 'Your backpack is empty.'))
  content.append(button('Back', back, 'primary'))
  ui.onBack = back
  ui.panel('Shipping bin', `${total}g due tomorrow`, content, 'wide-panel')
}
