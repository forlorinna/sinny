import { ITEMS, type ItemId } from '../data/items'
import { npcData, scheduleSlot, type NpcId } from '../data/npcs'
import { BUNDLE, QUEST_IDS, questData } from '../data/quests'
import { acceptQuest, completeQuest, donate, giveGift, hearts, questStatus } from '../systems/community'
import { countItem } from '../systems/inventory'
import type { GameState } from '../systems/save'
import { smithPanel, storePanel } from './economy'
import { button, element, ui } from './interface'

export function dialogue(
  state: GameState, npc: NpcId, portrait: string, back: () => void, changed: () => void,
) {
  const person = npcData(npc)
  const content = element('div', 'stack')
  const conversation = element('div', 'conversation')
  const image = element('img')
  image.alt = ''
  image.src = portrait
  const speech = element('div')
  const line = scheduleSlot(state.clock.minute) === 2 ? person.evening : person.greeting
  speech.append(element('p', '', line))
  const score = hearts(state, npc)
  const heart = element('div', 'hearts', '♥'.repeat(score) + '♡'.repeat(5 - score))
  heart.setAttribute('aria-label', `Friendship ${score} out of 5 hearts`)
  speech.append(heart)
  conversation.append(image, speech)
  content.append(conversation)

  const open = () => dialogue(state, npc, portrait, back, changed)
  const actions = element('div', 'row')
  if (npc === 'mira') actions.append(button('Shop', () => storePanel(state, open, changed), 'primary'))
  if (npc === 'rowan') actions.append(button('Upgrade tools', () => smithPanel(state, open, changed), 'primary'))
  actions.append(button('Give a gift', () => giftPanel(state, npc, open, changed)))
  content.append(actions)

  for (const id of QUEST_IDS) {
    const quest = questData(id)
    if (quest.npc !== npc) continue
    const status = questStatus(state, id)
    const row = element('div', 'shop-row')
    const text = element('div')
    text.append(element('strong', '', quest.title), element('p', '', `${quest.description} · ${quest.reward}g`))
    row.append(text)
    if (status === 'available') row.append(button('Accept', () => {
      if (acceptQuest(state, id)) { changed(); open() }
    }))
    else if (status === 'active') row.append(button('Turn in', () => {
      if (completeQuest(state, id)) { changed(); open(); ui.toast(`Quest complete · +${quest.reward}g`) }
      else ui.toast('The quest requirement is still open.')
    }, 'primary'))
    else row.append(element('span', 'complete', 'Complete'))
    content.append(row)
  }
  content.append(button('Leave', back))
  ui.onBack = back
  ui.panel(person.name, person.role, content, 'wide-panel')
}

function giftPanel(state: GameState, npc: NpcId, back: () => void, changed: () => void) {
  const content = element('div', 'stack')
  const ids = new Set<ItemId>()
  for (const stack of state.bag.slots) {
    if (stack && !stack.id.startsWith('seed:')) ids.add(stack.id)
  }
  for (const id of ids) {
    content.append(button(ITEMS[id].label, () => {
      const result = giveGift(state, npc, id)
      if (result === 'today') { ui.toast('You already gave a gift today.'); return }
      if (result === 'missing') return
      changed()
      back()
      ui.toast(result === 'liked' ? 'A favorite gift! Friendship increased.' : 'Gift accepted.')
    }))
  }
  if (!ids.size) content.append(element('p', 'report-line', 'Bring crops or materials to give as gifts.'))
  content.append(button('Back', back))
  ui.onBack = back
  ui.panel(`A gift for ${npcData(npc).name}`, 'One gift per person each day.', content)
}

export function questPanel(state: GameState, back: () => void) {
  const content = element('div', 'stack')
  for (const id of QUEST_IDS) {
    const quest = questData(id)
    const status = questStatus(state, id)
    const row = element('div', 'shop-row')
    const text = element('div')
    text.append(element('strong', '', quest.title), element('p', '', quest.description))
    row.append(text, element('span', status === 'done' ? 'complete' : '',
      status === 'available' ? `Ask ${npcData(quest.npc).name}` : status === 'active' ? 'In progress' : 'Complete'))
    content.append(row)
  }
  const count = BUNDLE.filter(({ item }) => state.community.bundle[item]).length
  content.append(element('p', 'report-line', `Restore the Hollow · ${count}/6 requests filled at the village board`))
  content.append(button('Back', back))
  ui.onBack = back
  ui.panel('Quest log', '', content, 'wide-panel')
}

export function restoration(
  state: GameState, back: () => void, changed: () => void, win: () => void,
) {
  const content = element('div', 'stack')
  for (const { item, count } of BUNDLE) {
    const row = element('div', 'shop-row')
    const text = element('div')
    text.append(element('strong', '', `${ITEMS[item].label} ×${count}`),
      element('p', '', `In backpack: ${countItem(state.bag, item)}`))
    const received = state.community.bundle[item]
    const send = button('Donate', () => {
      const result = donate(state, item)
      if (result === 'restored') {
        changed()
        win()
      } else if (result === 'donated') {
        changed()
        restoration(state, back, changed, win)
      } else ui.toast('Bring enough to complete this request.')
    })
    row.append(text, received ? element('span', 'complete', 'Donated') : send)
    content.append(row)
  }
  content.append(button('Back', back))
  ui.onBack = back
  ui.panel('Restore the Hollow', state.community.restored ? 'The village square is restored.'
    : 'Six deliveries will bring the village square back to life.', content, 'wide-panel')
}

export function ending(back: () => void) {
  const content = element('div', 'stack')
  content.append(element('p', '', 'The lanterns are lit, the benches are repaired, and the people of Bramble Hollow have a place to gather again.'),
    button('Keep playing', back, 'primary'))
  ui.onBack = back
  ui.panel('The Hollow is restored', 'Thank you for bringing the village together.', content, 'ending-panel')
}
