import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
vi.mock('@/app/socket', () => import('./socket'))
import { renderApp } from './render'
import { createAppStore } from '@/app/store'
import { setPlayers } from '@/app/store/slices/lobbyPlayers'
import { setStage } from '@/app/store/slices/stageSlice'
import { setUserId } from '@/app/store/slices/userSlice'
import LobbyPlayerList from '@/features/LobbyPlayers/LobbyPlayerList'

describe.each(['accordion', 'results'] as const)('player list: %s', (layout) => {
  function mount(points: [number, number], results = true) {
    const store = createAppStore()
    store.dispatch(setUserId('self'))
    store.dispatch(setStage(results ? 'results' : 'lobby'))
    store.dispatch(setPlayers([
      { id: 'self', name: 'Alice', role: 'host', points: points[0] },
      { id: 'guest', name: 'Bob', role: 'player', points: points[1] },
    ]))
    renderApp(<LobbyPlayerList layout={layout} />, store)
    return screen.getAllByRole('listitem')
  }

  it('keeps player order and highlights only the highest score', () => {
    const rows = mount([1, 3])
    const [alice, bob] = rows
    if (!alice || !bob) throw new Error('Expected both players')
    expect(within(alice).getByText('Name: Alice')).toBeVisible()
    expect(within(bob).getByText('Name: Bob')).toBeVisible()
    expect(alice).toHaveClass('bg-success/50')
    expect(alice).not.toHaveClass('ring-alert')
    expect(bob).toHaveClass('ring-alert', 'from-accent/30')
  })

  it('highlights all tied winners with nonzero scores', () => {
    const rows = mount([3, 3])
    rows.forEach((row) => expect(row).toHaveClass('ring-alert'))
    expect(rows[0]).toHaveClass('from-success')
    expect(rows[1]).toHaveClass('from-accent/30')
  })

  it('uses the zero-score highlight when nobody has scored', () => {
    mount([0, 0]).forEach((row) => expect(row).toHaveClass('ring-danger'))
  })

  it('does not highlight winners before results', () => {
    mount([1, 3], false).forEach((row) => {
      expect(row).not.toHaveClass('ring-alert', 'ring-danger')
    })
  })
})
