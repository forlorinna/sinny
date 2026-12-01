export function random(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

export function cellNoise(x: number, y: number) {
  return (Math.imul(x + 7, 97) ^ Math.imul(y + 13, 89) ^ Math.imul(x * y, 137)) >>> 0
}
