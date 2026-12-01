export function random(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

export function cellNoise(x: number, y: number) {
  const pair = Math.imul(x + 7, 0x45d9f3b) ^ Math.imul(y + 13, 0x119de1f3)
  const hash = Math.imul(pair ^ (pair >>> 16), 0x45d9f3b)
  return (hash ^ (hash >>> 16)) >>> 0
}
