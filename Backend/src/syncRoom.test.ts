import { describe, expect, it } from 'vitest'
import { areClientsSynced, setClientsUnsynced, setClientSynced } from './syncRoom'
import type { IPlayer } from './types'

function player(isSynced = false): IPlayer {
  return { id: 'player', name: 'Player', role: 'player', points: 3, isSynced }
}

describe('room synchronization', () => {
  it.each([[], [true], [true, true], [false], [true, false], [false, true]].map((states) => ({ states })))(
    'reports whether every player is ready: $states', ({ states }) => {
      const players = states.map((state) => player(state))
      const before = structuredClone(players)
      expect(areClientsSynced(players)).toBe(states.every(Boolean))
      expect(players).toEqual(before)
    }
  )

  it('marks a player ready without changing their identity or score', () => {
    const client = player()
    setClientSynced(client)
    setClientSynced(client)
    expect(client).toEqual({ ...player(), isSynced: true })
  })

  it('resets every player without replacing the objects', () => {
    const first = player(true)
    const second = player(false)
    const players = [first, second]
    setClientsUnsynced(players)
    expect(players).toEqual([{ ...first, isSynced: false }, { ...second, isSynced: false }])
    expect(players[0]).toBe(first)
    expect(players[1]).toBe(second)
    expect(first.points).toBe(3)
    expect(areClientsSynced(players)).toBe(false)
  })

  it('can reset an empty room', () => {
    expect(() => setClientsUnsynced([])).not.toThrow()
  })
})
