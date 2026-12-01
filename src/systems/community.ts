import { NPC_IDS, npcData, type NpcId } from '../data/npcs'
import { BUNDLE, QUEST_IDS, questData, type QuestId } from '../data/quests'
import type { ItemId } from '../data/items'
import { removeItem } from './inventory'
import type { GameState } from './save'
import { integer, record } from './validation'

export type QuestStatus = 'available' | 'active' | 'done'
type Relationship = { points: number; giftedDay: number }
export type Community = {
  friends: Partial<Record<NpcId, Relationship>>
  quests: Partial<Record<QuestId, 'active' | 'done'>>
  bundle: Partial<Record<ItemId, true>>
  restored: boolean
}

export const freshCommunity = (): Community => ({ friends: {}, quests: {}, bundle: {}, restored: false })

export function readCommunity(input: unknown): Community {
  const data = record(input)
  const result = freshCommunity()
  const friends = record(data?.friends)
  const quests = record(data?.quests)
  const bundle = record(data?.bundle)
  for (const npc of NPC_IDS) {
    const friend = record(friends?.[npc])
    if (friend) result.friends[npc] = { points: integer(friend.points, 0, 0, 10), giftedDay: integer(friend.giftedDay, 0) }
  }
  for (const quest of QUEST_IDS) {
    const status = quests?.[quest]
    if (status === 'active' || status === 'done') result.quests[quest] = status
  }
  for (const { item } of BUNDLE) {
    if (bundle?.[item] === true) result.bundle[item] = true
  }
  result.restored = BUNDLE.every(({ item }) => result.bundle[item])
  return result
}

export function hearts(state: GameState, npc: NpcId) {
  return Math.floor((state.community.friends[npc]?.points ?? 0) / 2)
}

export function giveGift(state: GameState, npc: NpcId, item: ItemId) {
  const relationship = state.community.friends[npc] ?? { points: 0, giftedDay: 0 }
  if (relationship.giftedDay === state.clock.day) return 'today'
  if (item.startsWith('seed:') || !removeItem(state.bag, item, 1)) return 'missing'
  const liked = npcData(npc).likes.includes(item)
  relationship.points = Math.min(10, relationship.points + (liked ? 2 : 1))
  relationship.giftedDay = state.clock.day
  state.community.friends[npc] = relationship
  return liked ? 'liked' : 'accepted'
}

export function questStatus(state: GameState, id: QuestId): QuestStatus {
  return state.community.quests[id] ?? 'available'
}

export function acceptQuest(state: GameState, id: QuestId) {
  if (questStatus(state, id) !== 'available') return false
  state.community.quests[id] = 'active'
  return true
}

export function completeQuest(state: GameState, id: QuestId) {
  if (questStatus(state, id) !== 'active') return false
  const quest = questData(id)
  if ('floor' in quest) {
    if (!Object.values(state.mine.cleared).some(Boolean)) return false
  } else if (!removeItem(state.bag, quest.item, quest.count)) return false
  state.community.quests[id] = 'done'
  state.wallet.gold += quest.reward
  return true
}

export function donate(state: GameState, item: ItemId) {
  if (state.community.bundle[item]) return 'done'
  const requirement = BUNDLE.find(entry => entry.item === item)
  if (!requirement || !removeItem(state.bag, item, requirement.count)) return 'missing'
  state.community.bundle[item] = true
  if (!BUNDLE.every(entry => state.community.bundle[entry.item])) return 'donated'
  state.community.restored = true
  return 'restored'
}
