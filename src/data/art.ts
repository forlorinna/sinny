import type Phaser from 'phaser'
import { Tile, TILE } from './maps'
import { ENEMIES, type EnemyId } from './enemies'
import { NPC_IDS, npcData } from './npcs'
import { CROP_IDS, cropData } from './crops'
import { random } from '../util/random'

type Brush = (ctx: CanvasRenderingContext2D, box: Box) => void
type Box = (color: string, x: number, y: number, width: number, height: number) => void

export function texture(scene: Phaser.Scene, name: string, width: number, height: number, draw: Brush) {
  const texture = scene.textures.createCanvas(name, width, height)
  if (!texture) throw new Error(`Cannot create texture ${name}`)
  const context = texture.getContext()
  draw(context, (color, x, y, w, h) => {
    context.fillStyle = color
    context.fillRect(x, y, w, h)
  })
  texture.refresh()
  return texture
}

export function buildArt(scene: Phaser.Scene) {
  const ground = ['#629658', '#6b9e5e', '#629658', '#c1a473', '#a78359', '#4b8990',
    '#659c94', '#996a4f', '#422e3b', '#ad8463', '#394c56', '#435762']
  texture(scene, 'ground', ground.length * TILE, TILE, (_ctx, box) => {
    ground.forEach((color, index) => {
      const x = index * TILE
      box(color, x, 0, 16, 16)
      if (index <= Tile.Flowers) {
        box('#49794c', x + 4, 10, 1, 2); box('#79a763', x + 5, 9, 2, 2)
        box('#58834c', x + 12, 4, 2, 2)
      }
      if (index === Tile.Flowers) {
        box('#f7d48c', x + 4, 4, 2, 2); box('#f3e7b2', x + 10, 10, 2, 2)
        box('#db9c90', x + 8, 6, 2, 2)
      }
      if (index === Tile.Soil || index === Tile.Path) {
        box(index === Tile.Soil ? '#97744f' : '#aa9267', x + 2, 5, 3, 1)
        box('#d2ad78', x + 9, 10, 3, 1)
      }
      if (index === Tile.Water || index === Tile.WaterEdge) {
        box('#82b1a5', x + 2, 4, 5, 1); box('#58999b', x + 9, 11, 5, 1)
      }
      if (index === Tile.Boards || index === Tile.Floor) {
        box('#765741', x, 7, 16, 1); box('#765741', x + 6, 8, 1, 8)
        box('#be9370', x + 2, 3, 4, 1)
      }
      if (index === Tile.Wall) {
        box('#554152', x + 1, 1, 14, 11); box('#695368', x + 3, 2, 8, 1)
      }
      if (index >= Tile.Stone) {
        box('#546775', x + 2, 3, 4, 2); box('#324650', x + 8, 10, 6, 1)
      }
    })
  })

  texture(scene, 'tree', 24, 30, (_ctx, box) => {
    box('#365e48', 2, 24, 20, 4); box('#8a6049', 10, 17, 5, 11)
    box('#294d40', 3, 8, 18, 14); box('#294d40', 6, 4, 12, 21)
    box('#478057', 4, 8, 16, 11); box('#548b58', 7, 3, 11, 13)
    box('#79a568', 9, 5, 7, 3); box('#60985d', 5, 10, 3, 4)
    box('#9b7a50', 12, 24, 2, 4)
  })

  texture(scene, 'stump', 16, 16, (_ctx, box) => {
    box('#3d6047', 2, 12, 12, 3); box('#78533e', 4, 6, 9, 8)
    box('#b48958', 3, 5, 11, 4); box('#d1a66c', 6, 6, 5, 1)
  })

  for (const wet of [false, true]) {
    texture(scene, wet ? 'tilled-wet' : 'tilled', 16, 16, (_ctx, box) => {
      box(wet ? '#60493f' : '#77523c', 0, 0, 16, 16)
      box(wet ? '#6f5347' : '#926749', 1, 1, 14, 14)
      for (const y of [4, 8, 12]) box(wet ? '#554841' : '#73513e', 2, y, 12, 1)
    })
  }
  for (const id of CROP_IDS) {
    for (let stage = 0; stage < 4; stage++) {
      texture(scene, `crop-${id}-${stage}`, 16, 16, (_ctx, box) => {
        if (stage === 0) {
          box('#e0b475', 7, 8, 2, 2); box('#b78954', 5, 10, 2, 1)
          return
        }
        const top = 10 - stage * 2
        box('#3d563e', 4, 12, 8, 2)
        box('#476742', 7, top, 2, 13 - top)
        box('#88ad63', 4, top + 3, 4, 2); box('#a7c77b', 8, top, 4, 2)
        if (stage >= 2) box('#77a45b', 9, top + 4, 4, 2)
        if (stage === 3) {
          box(cropData(id).color, 5, 8, 6, 4); box('#f5e7b4', 6, 8, 2, 1)
          box(cropData(id).color, 6, 12, 4, 1)
        }
      })
    }
  }
  texture(scene, 'crop-dead', 16, 16, (_ctx, box) => {
    box('#66514a', 5, 12, 6, 2); box('#b18a58', 7, 7, 2, 6)
    box('#ae895f', 4, 6, 4, 2); box('#a3805d', 9, 9, 4, 2)
  })

  texture(scene, 'cottage', 80, 48, (_ctx, box) => {
    box('#3a5d44', 0, 42, 80, 6); box('#805343', 5, 23, 70, 22)
    box('#c89467', 7, 22, 66, 21)
    for (let y = 25; y < 43; y += 4) box('#ad7657', 8, y, 64, 1)
    box('#77443c', 59, 1, 8, 15); box('#b86f56', 58, 1, 10, 3)
    for (let y = 5; y <= 25; y++) {
      const inset = Math.max(0, 14 - (y - 5))
      box(y % 4 === 0 ? '#955447' : '#b96c52', inset, y, 80 - inset * 2, 1)
    }
    box('#6b403b', 0, 25, 80, 3); box('#df8b60', 2, 25, 76, 1)
    for (const x of [14, 55]) {
      box('#714d42', x, 30, 12, 9); box('#f4cf83', x + 2, 31, 8, 6)
      box('#ad7552', x + 5, 31, 1, 6)
    }
    box('#654a47', 34, 27, 13, 17); box('#59674a', 36, 29, 9, 14)
    box('#f1c981', 42, 36, 2, 2); box('#d1a779', 32, 44, 17, 2)
  })

  texture(scene, 'mineDoor', 61, 48, (_ctx, box) => {
    for (let y = 3; y < 47; y++) {
      const inset = Math.max(0, 17 - (y - 3))
      box(y % 6 === 2 ? '#4c5960' : '#687674', inset, y, 61 - inset * 2, 1)
    }
    box('#23303b', 20, 20, 21, 23); box('#332a31', 22, 24, 17, 19)
    box('#8b6b50', 18, 19, 4, 26); box('#8b6b50', 39, 19, 4, 26)
    box('#c69b63', 17, 17, 27, 5); box('#ddba76', 18, 17, 25, 1)
    box('#ebbe72', 13, 28, 3, 5); box('#ebbe72', 46, 28, 3, 5)
  })
  for (const name of ['mineExit', 'ladder']) {
    texture(scene, name, 16, 16, (_ctx, box) => {
      box('#182630', 1, 2, 14, 13)
      box('#ab855a', 3, 2, 2, 12); box('#ab855a', 11, 2, 2, 12)
      for (let y = 3; y <= 12; y += 4) box('#edc788', 5, y, 6, 1)
    })
  }
  for (const [mineral, color] of Object.entries({ stone: '#79878b', copper: '#d58f65', iron: '#a7bad0', goldOre: '#f3c36c' })) {
    for (const cracked of [0, 1]) {
      texture(scene, `rock-${mineral}-${cracked}`, 16, 16, (_ctx, box) => {
        box('#263640', 2, 10, 12, 5); box('#58646c', 2, 6, 12, 7)
        box('#879294', 5, 3, 7, 8); box('#879294', 3, 6, 10, 3)
        box(color, 5, 6, 3, 2); box(color, 10, 8, 3, 3); box(color, 7, 4, 2, 1)
        if (cracked) { box('#2f3a42', 8, 5, 1, 4); box('#2f3a42', 7, 9, 1, 4) }
      })
    }
  }
  for (const kind of Object.keys(ENEMIES) as EnemyId[]) {
    texture(scene, kind, 16, 16, (_ctx, box) => {
      const color = ENEMIES[kind].color
      box('#1f2b37', 2, 12, 12, 3)
      if (kind === 'slime') {
        box(color, 2, 8, 12, 5); box(color, 4, 5, 8, 3)
        box('#b2c788', 5, 5, 5, 1); box('#3a594c', 5, 9, 1, 2); box('#3a594c', 10, 9, 1, 2)
      } else if (kind === 'bat') {
        box(color, 1, 4, 4, 5); box(color, 11, 4, 4, 5); box(color, 5, 6, 6, 6)
        box('#514663', 5, 4, 2, 3); box('#514663', 9, 4, 2, 3)
        box('#eec788', 6, 8, 1, 1); box('#eec788', 9, 8, 1, 1)
      } else {
        box('#6c5f68', 4, 3, 8, 9); box('#a18a82', 5, 4, 6, 3)
        box(color, 1, 9, 4, 4); box(color, 11, 9, 4, 4)
        box('#edc294', 5, 10, 2, 1); box('#edc294', 9, 10, 2, 1)
      }
    })
  }
  texture(scene, 'mine-light', 768, 432, (ctx) => {
    const glow = ctx.createRadialGradient(384, 216, 27, 384, 216, 118)
    glow.addColorStop(0, 'rgba(14,19,39,.02)')
    glow.addColorStop(.35, 'rgba(14,19,39,.25)')
    glow.addColorStop(1, 'rgba(14,19,39,.88)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 768, 432)
  })

  texture(scene, 'shipping', 20, 19, (_ctx, box) => {
    box('#665047', 2, 9, 16, 9); box('#a87850', 3, 8, 14, 7)
    box('#d3a568', 1, 5, 18, 4); box('#6c4c3e', 4, 7, 12, 1)
    box('#f4d898', 8, 10, 4, 3); box('#7b7751', 9, 10, 2, 2)
  })
  for (const id of NPC_IDS) {
    const person = npcData(id)
    texture(scene, `npc-${id}`, 16, 19, (_ctx, box) => {
      box('#365044', 2, 16, 12, 2); box('#403d49', 5, 15, 6, 2)
      box(person.color, 4, 9, 8, 6); box('#e8b491', 5, 4, 6, 6)
      box(person.hair, 4, 2, 8, 4); box(person.hair, 4, 5, 2, 3)
      box('#4b3944', 9, 7, 1, 1); box('#e9cba0', 7, 10, 2, 3)
    })
    texture(scene, `portrait-${id}`, 36, 36, (_ctx, box) => {
      box('#57766b', 0, 0, 36, 36); box('#648676', 2, 2, 32, 32)
      box('#40565a', 6, 27, 24, 9); box(person.color, 8, 26, 20, 10)
      box('#e6b18c', 11, 10, 15, 15); box('#cc8b70', 13, 22, 10, 4)
      box(person.hair, 9, 7, 19, 6); box(person.hair, 9, 11, 5, 8)
      box(person.hair, 24, 11, 4, 6); box('#f1c19a', 15, 13, 9, 7)
      box('#4b3540', 16, 16, 2, 2); box('#4b3540', 22, 16, 2, 2)
      box('#a66c60', 18, 21, 4, 1); box('#eed4a4', 16, 28, 5, 4)
    })
  }
  for (const name of ['villageGate', 'farmGate', 'board', 'restored-board']) {
    texture(scene, name, 24, 23, (_ctx, box) => {
      const board = name === 'board' || name === 'restored-board'
      box('#5d4b40', 4, 9, 3, 13); box('#5d4b40', 17, 9, 3, 13)
      box(board ? '#705044' : '#7b5e44', 2, 3, 20, 12)
      box(board ? '#b58c60' : '#d3ab70', 3, 4, 18, 9)
      if (board) {
        box('#f3d795', 6, 6, 6, 5); box('#eee0b5', 14, 6, 4, 4)
        if (name === 'restored-board') { box('#f3b161', 1, 2, 4, 5); box('#f3b161', 19, 2, 4, 5) }
      } else {
        box('#7b5d4b', 7, 8, 10, 2)
        box('#7b5d4b', name === 'farmGate' ? 7 : 15, 6, 2, 6)
      }
    })
  }

  texture(scene, 'bed', 18, 22, (_ctx, box) => {
    box('#624653', 1, 0, 16, 22); box('#ad8364', 2, 1, 14, 3)
    box('#f2deb2', 3, 4, 12, 5); box('#8aa473', 2, 9, 14, 10)
    box('#aec28a', 3, 10, 12, 2); box('#664752', 2, 19, 14, 2)
  })

  texture(scene, 'player', 8 * 16, 16, (_ctx, box) => {
    for (let frame = 0; frame < 8; frame++) {
      const x = frame * 16
      const direction = frame >> 1
      const stride = frame & 1
      box('#254438', x + 2, 13, 12, 2)
      box('#433f4a', x + 4, 11 + stride, 3, 3); box('#433f4a', x + 9, 12 - stride, 3, 3)
      box('#566f7d', x + 4, 8, 8, 4); box('#86a2a1', x + 6, 9, 4, 3)
      box('#ebba90', x + 4, 5, 8, 4); box('#ebba90', x + 3, 9, 2, 2)
      box('#ebba90', x + 11, 9, 2, 2)
      if (direction === 3) box('#7c5347', x + 4, 6, 8, 3)
      else {
        if (direction !== 2) box('#49333d', x + 5, 7, 1, 1)
        if (direction !== 1) box('#49333d', x + 10, 7, 1, 1)
      }
      box('#e5aa69', x + 5, 1, 6, 4); box('#f0cc82', x + 5, 1, 5, 1)
      box('#a26950', x + 2, 5, 12, 1); box('#eac588', x + 2, 4, 12, 1)
    }
  }).add(0, 0, 0, 0, 16, 16)
  const player = scene.textures.get('player')
  for (let frame = 1; frame < 8; frame++) player.add(frame, 0, frame * 16, 0, 16, 16)
}

export function titleBackdrop(scene: Phaser.Scene) {
  texture(scene, 'hollow-cover', 384, 216, (_ctx, box) => {
    box('#334f58', 0, 0, 384, 216)
    box('#486367', 0, 71, 384, 56)
    box('#edb77b', 298, 28, 18, 3); box('#edb77b', 292, 31, 30, 27)
    box('#edb77b', 297, 58, 20, 4); box('#e6aa75', 290, 42, 35, 13)
    for (let x = 0; x < 384; x++) {
      const peak = (x + 28) % 119
      const hill = (x + 51) % 172
      const y = 100 - Math.floor((59 - Math.abs(peak - 59)) * 0.76)
      box('#3d595b', x, y, 1, 216 - y)
      const front = 148 - Math.floor((86 - Math.abs(hill - 86)) * 0.62)
      box('#426c57', x, front, 1, 216 - front)
    }
    const rng = random(81)
    box('#527f55', 0, 161, 384, 55)
    for (let i = 0; i < 145; i++) {
      const x = Math.floor(rng() * 384)
      const y = 151 + Math.floor(rng() * 65)
      box(i % 5 ? '#5d8a5b' : '#c8b375', x, y, 2, 1)
    }
  })
}
