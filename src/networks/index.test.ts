import { afterEach, describe, expect, it } from 'vitest'
import { DOWN_MS, candidates, firstAnswer, isDown, markDown, resetHealth, opendata } from './index'
import { transitous } from './transitous'

const ZURICH = [47.378, 8.54] as const
const BERLIN = [52.52, 13.41] as const

describe('network failover', () => {
  afterEach(resetHealth)

  it('prefers Transitous, then the others covering the position', () => {
    expect(candidates('auto', ...ZURICH, 0)).toEqual([transitous, opendata])
    expect(candidates('auto', ...BERLIN, 0)).toEqual([transitous])
    expect(candidates('ch', ...ZURICH, 0)).toEqual([opendata, transitous])
  })

  it('puts a network that just failed last, and tries it first again after the pause', () => {
    markDown(transitous, 1000)
    expect(isDown(transitous, 1000)).toBe(true)
    expect(candidates('auto', ...ZURICH, 1000)).toEqual([opendata, transitous])
    expect(candidates('auto', ...ZURICH, 1000 + DOWN_MS + 1)).toEqual([transitous, opendata])
  })

  it('asks the next network when one finds nothing, without marking it down', async () => {
    const asked: string[] = []
    const found = await firstAnswer(
      [transitous, opendata],
      async (n) => {
        asked.push(n.id)
        return n === transitous ? [] : ['Luzern → Paris']
      },
      () => 0,
    )
    expect(asked).toEqual(['eu', 'ch'])
    expect(found).toEqual({ network: opendata, items: ['Luzern → Paris'] })
    expect(isDown(transitous, 0)).toBe(false)
  })

  it('marks a failing network down, skips null answers and gives null when nobody answers', async () => {
    const found = await firstAnswer(
      [transitous, opendata],
      async (n) => {
        if (n === transitous) throw new Error('down')
        return null
      },
      () => 5,
    )
    expect(found).toBeNull()
    expect(isDown(transitous, 5)).toBe(true)
    expect(isDown(opendata, 5)).toBe(false)
  })
})
