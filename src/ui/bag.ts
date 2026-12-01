import { isCrop } from '../data/crops'
import { ITEMS, type ItemId } from '../data/items'
import { eat } from '../systems/farming'
import type { GameState } from '../systems/save'
import { button, element, ui } from './interface'

export function bagPanel(state: GameState, back: () => void, changed: () => void) {
  const content = element('div', 'stack')
  const details = element('div', 'details')
  details.textContent = 'Select an item to see its uses.'
  const grid = element('div', 'bag-grid')
  const select = (id: ItemId, count: number) => {
    const item = ITEMS[id]
    details.replaceChildren(element('strong', '', `${item.label} ×${count}`), element('p', '', item.info))
    const crop = id.startsWith('seed:') ? id.slice(5) : null
    if (isCrop(crop)) {
      details.append(button('Equip seeds', () => {
        state.gear.seed = crop
        state.gear.selected = 'seed'
        changed()
        back()
      }, 'primary'))
    }
    if (item.energy) {
      details.append(button('Eat one', () => {
        if (eat(state, id)) {
          changed()
          bagPanel(state, back, changed)
        } else ui.toast('Your stamina is already full.')
      }))
    }
  }
  for (const stack of state.bag.slots) {
    if (!stack) {
      grid.append(element('div', 'bag-empty', '·'))
      continue
    }
    const slot = button(`${ITEMS[stack.id].label} ×${stack.count}`, () => select(stack.id, stack.count))
    grid.append(slot)
  }
  content.append(details, grid, button('Back', back))
  ui.onBack = back
  ui.panel('Backpack', `${state.bag.slots.filter(Boolean).length} / ${state.bag.size} slots used`, content, 'wide-panel')
}
