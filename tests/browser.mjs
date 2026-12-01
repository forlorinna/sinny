import assert from 'node:assert/strict'
import { chromium, expect } from '@playwright/test'

const url = process.env.BRAMBLE_URL ?? 'http://localhost:3000/'
const browser = await chromium.launch({
  executablePath: process.env.BRAMBLE_CHROMIUM,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader'],
})
const slotKey = 'bramble-hollow:slot:1'
const androidDownload = 'https://github.com/forlorinna/sinny/releases/download/latest/bramble-hollow.apk'
const button = (page, name) => page.getByRole('button', { name, exact: true })
const initial = (place, x, y, extra = {}) => ({
  version: 2, seed: 123, place, position: { x, y }, ...extra,
})

async function scenario(name, check, state, viewport = { width: 640, height: 360 }, native = false) {
  const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  try {
    if (native) await page.addInitScript(() => { window.androidBridge = {} })
    if (state) {
      await page.addInitScript(({ key, data }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data))
      }, { key: slotKey, data: state })
    }
    await page.goto(url)
    if (state) {
      await button(page, 'Continue').tap()
      await button(page, 'Load').tap()
    }
    await check(page, context)
    assert.deepEqual(errors, [])
    console.log(`✓ ${name}`)
  } finally {
    await context.close()
  }
}

async function multitouchAction(page, context) {
  const joystick = await page.locator('.joystick').boundingBox()
  const action = await page.locator('.action').boundingBox()
  assert(joystick && action)
  const pad = { x: joystick.x + joystick.width * 0.50, y: joystick.y + joystick.height * 0.57, id: 1 }
  const use = { x: action.x + action.width / 2, y: action.y + action.height / 2, id: 2 }
  const cdp = await context.newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pad] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pad, use] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

try {
  await scenario('the web menu opens the APK link in a new tab at 360 × 640', async (page, context) => {
    await context.route(androidDownload, route => route.fulfill({ body: 'APK download' }))
    const download = page.getByRole('link', { name: 'Download Android APK' })
    await expect(download).toHaveAttribute('href', androidDownload)
    const [tab] = await Promise.all([context.waitForEvent('page'), download.tap()])
    await tab.waitForURL(androidDownload)
  }, undefined, { width: 360, height: 640 })

  await scenario('the APK link is hidden when Capacitor detects Android', async page => {
    await expect(button(page, 'New Game')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Download Android APK' })).toHaveCount(0)
  }, undefined, undefined, true)

  await scenario('touch joystick, simultaneous action, farming, and save / continue', async (page, context) => {
    await button(page, 'New Game').tap()
    await page.getByRole('button', { name: 'Start farm', exact: true }).first().tap()
    await expect(page.locator('.identity')).toHaveText('Bramble Farm')
    await multitouchAction(page, context)
    await expect(page.locator('.notice')).toHaveText('Soil tilled.')
    await button(page, 'Cycle tool · Hoe selected').tap()
    await button(page, 'Use').tap()
    await expect(page.locator('.notice')).toHaveText('Turnip planted.')
    await button(page, 'Cycle tool · Seeds selected').tap()
    await button(page, 'Use').tap()
    await expect(page.locator('.notice')).toContainText('Watered')
    const joystick = await page.locator('.joystick').boundingBox()
    assert(joystick)
    const cdp = await context.newCDPSession(page)
    const right = { x: joystick.x + joystick.width * 0.91, y: joystick.y + joystick.height / 2, id: 3 }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [right] })
    await page.waitForTimeout(440)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await button(page, 'Menu').tap()
    await button(page, 'Save & quit to menu').tap()
    await button(page, 'Continue').tap()
    await button(page, 'Load').tap()
    await expect(page.locator('.caption')).toHaveText('11/12 water')
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), slotKey)
    assert.equal(saved.farm.plots['11,14'].wet, true)
    assert(saved.position.x > 11, 'holding the touch joystick walks east')
  })

  await scenario('bed sleep, growth, shipping payment, and autosave at 360 × 640', async page => {
    await button(page, 'Sleep').tap()
    await expect(page.getByRole('heading', { name: 'Good morning · Spring 4' })).toBeVisible()
    await expect(page.locator('.report-line').last()).toHaveText('You shipped 2 items and earned 50g.')
    await button(page, 'Start the day').tap()
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), slotKey)
    assert.equal(saved.farm.plots['11,14'].age, 3)
    assert.equal(saved.wallet.gold, 190)
  }, initial('house', 5, 3, {
    clock: { day: 3, minute: 700, weather: 'Sunny' },
    farm: { plots: { '11,14': { crop: 'turnip', age: 2, wet: true } } },
    wallet: { gold: 140, shipping: { turnip: 2 } },
  }), { width: 360, height: 640 })

  await scenario('mining collects ore and persists a cracked rock at tablet size', async page => {
    await expect(page.locator('.identity')).toHaveText('Hollow Mine · Floor 5')
    await button(page, 'Mine').tap()
    await expect(page.locator('.notice')).toHaveText('Rock cracked.')
    await page.waitForTimeout(380)
    await button(page, 'Mine').tap()
    await expect(page.locator('.notice')).toHaveText('+1 copper')
    await button(page, 'Menu').tap()
    await button(page, 'Save').tap()
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), slotKey)
    assert.equal(saved.mine.floors['5'].damage['8,9'], 2)
    assert(saved.bag.slots.some(stack => stack?.id === 'copper' && stack.count === 1))
  }, initial('mine', 8, 8, { gear: { selected: 'pickaxe' }, mine: { floor: 5, checkpoint: 5 } }),
  { width: 1024, height: 768 })

  await scenario('all six donations, ending, and continued play on a phone', async page => {
    await button(page, 'Read').tap()
    await expect(page.getByRole('heading', { name: 'Restore the Hollow' })).toBeVisible()
    for (let i = 0; i < 6; i++) await button(page, 'Donate').first().tap()
    await expect(page.getByRole('heading', { name: 'The Hollow is restored' })).toBeVisible()
    await button(page, 'Keep playing').tap()
    await expect(page.locator('.identity')).toHaveText('Hollow Village')
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), slotKey)
    assert.equal(saved.community.restored, true)
  }, initial('village', 18, 9, {
    bag: { size: 12, slots: [
      { id: 'turnip', count: 2 }, { id: 'sweetpea', count: 1 }, { id: 'wood', count: 8 },
      { id: 'copper', count: 3 }, { id: 'iron', count: 2 }, { id: 'goldOre', count: 1 },
    ] },
  }))
} finally {
  await browser.close()
}
