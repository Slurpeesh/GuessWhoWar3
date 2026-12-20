import { act, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { createMemoryRouter, RouterProvider, useOutletContext } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
vi.mock('@/app/socket', () => import('./socket'))
vi.mock('@/app/lib/utils', async (original) => ({ ...await original<typeof import('@/app/lib/utils')>(), waitAndPlaySound: vi.fn().mockResolvedValue(undefined) }))
import { render } from '@testing-library/react'
import { socket, serverEvent } from './socket'
import { createAppStore } from '@/app/store'
import { setVolume } from '@/app/store/slices/volumeSlice'
import { setDevice } from '@/app/store/slices/deviceSlice'
import { waitAndPlaySound } from '@/app/lib/utils'
import App from '@/app/App'
import type { RefObject } from 'react'
import { mediaDeviceQueries } from '@/app/store/slices/deviceSlice'

function ChatViewport() {
  const scrollRef = useOutletContext<RefObject<HTMLDivElement | null>>()
  return <div ref={scrollRef}>Home</div>
}

function mount() {
  const store = createAppStore()
  const router = createMemoryRouter([{ path: '/', element: <App />, children: [{ index: true, element: <ChatViewport /> }, { path: 'lobby', element: <p>Lobby</p> }] }])
  return { store, router, ...render(<Provider store={store}><RouterProvider router={router} /></Provider>) }
}
const players = [{ id: 'self', name: 'Alice', role: 'host' as const, points: 2 }]

describe('server events', () => {
  it('connects once, tracks connection identity, and removes all listeners on unmount', async () => {
    const { store, unmount } = mount()
    expect(socket.connect).toHaveBeenCalledOnce()
    expect(screen.getByText('Connecting...')).toBeVisible()
    await act(() => serverEvent('connect'))
    expect(store.getState().user.value.id).toBe('self')
    expect(screen.queryByText('Connecting...')).not.toBeInTheDocument()
    await act(() => serverEvent('disconnect'))
    expect(store.getState().isConnected.value).toBe(false)
    const registrations = [...socket.on.mock.calls]
    unmount()
    expect(socket.disconnect).toHaveBeenCalledOnce()
    for (const [event, listener] of registrations) expect(socket.off).toHaveBeenCalledWith(event, listener)
  })

  it.each([
    ['roomExists', 'Room already exists'], ['noSuchRoom', 'No such room'],
    ['gameAlreadyStarted', 'Game already started'], ['roomIsFull', 'Room is full'], ['invalidRoomConfig', 'Invalid round time'],
  ])('shows and dismisses %s', async (event, text) => {
    vi.useFakeTimers()
    mount()
    await act(() => serverEvent(event))
    expect(screen.getByText(text)).toBeVisible()
    await act(() => vi.advanceTimersByTimeAsync(2000))
    expect(screen.queryByText(text)).not.toBeInTheDocument()
  })

  it('applies room settings and navigates to the confirmed stage', async () => {
    const { store, router } = mount()
    await act(() => serverEvent('roomConfig', { id: 'room-42', rounds: 3, maxPlayers: 4, roundDuration: 30 }))
    expect(store.getState().roomConfig.value).toEqual({ id: 'room-42', rounds: 3, maxPlayers: 4, roundDuration: 30 })
    await act(() => serverEvent('stageConfirm', 'lobby'))
    expect(router.state.location.pathname).toBe('/lobby')
    expect(store.getState().round.value.timeLeft).toBe(30)
    await act(() => serverEvent('gameStarted'))
    expect(store.getState().stage.value).toBe('game')
    await act(() => serverEvent('stageConfirm', 'init'))
    expect(router.state.location.pathname).toBe('/')
  })

  it('appends chat, join, and leave announcements and resets a closed room', async () => {
    const { store } = mount()
    await act(() => serverEvent('message', 'Hello', 'other', 'Bob'))
    await act(() => serverEvent('playerJoined', 'Bob'))
    await act(() => serverEvent('playerLeft', 'Bob', 'disconnected'))
    expect(store.getState().messages.value.map((message) => message.value)).toEqual(['Hello', 'joined', 'disconnected'])
    await act(() => serverEvent('playerData', players))
    expect(store.getState().lobbyPlayers.value).toEqual(players)
    await act(() => serverEvent('playerData', []))
    expect(store.getState().messages.value).toEqual([])
    expect(store.getState().stage.value).toBe('init')
    expect(store.getState().round.value.soundUrl).toBeNull()
  })

  it('plays round audio before starting the timer and applies live volume changes', async () => {
    const { store } = mount()
    await act(() => serverEvent('soundForRound', new ArrayBuffer(4)))
    expect(waitAndPlaySound).toHaveBeenCalledWith(expect.any(HTMLAudioElement), 2000, expect.any(AbortSignal))
    expect(store.getState().round.value).toMatchObject({ started: true, soundUrl: 'blob:round' })
    act(() => { store.dispatch(setVolume(0.2)) })
    const audio = vi.mocked(waitAndPlaySound).mock.calls[0]?.[0]
    expect(audio?.volume).toBe(0.2)
  })

  it('logs playback failures without starting the round', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const error = new Error('Audio unavailable')
    vi.mocked(waitAndPlaySound).mockRejectedValueOnce(error)
    const { store } = mount()
    await act(() => serverEvent('soundForRound', new ArrayBuffer(1)))
    expect(log).toHaveBeenCalledWith(error)
    expect(store.getState().round.value.started).toBe(false)
  })

  it('silently handles aborted playback', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(waitAndPlaySound).mockRejectedValueOnce(new DOMException('Aborted', 'AbortError'))
    mount()
    await act(() => serverEvent('soundForRound', new ArrayBuffer(1)))
    expect(log).not.toHaveBeenCalled()
  })

  it('reveals the answer before advancing and requesting another round', async () => {
    vi.useFakeTimers()
    const { store } = mount()
    let pending: Promise<void>
    act(() => { pending = serverEvent('roundEnd', 'Footman', false, [], players) })
    expect(store.getState().round.value.rightAnswer).toBe('Footman')
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); await pending })
    expect(store.getState().round.value).toMatchObject({ rightAnswer: '', currentRound: 2 })
    expect(socket.emit).toHaveBeenCalledWith('getSoundForRound')
  })

  it.each([0, 2])('shows final results with a score of %s and resets the lobby', async (points) => {
    vi.useFakeTimers()
    const { store } = mount()
    await act(async () => {
      const pending = serverEvent('roundEnd', 'Footman', true, [], [{ ...players[0], points }])
      await vi.advanceTimersByTimeAsync(5000)
      await pending
    })
    expect(store.getState().stage.value).toBe('results')
    expect(waitAndPlaySound).toHaveBeenCalledWith(expect.any(HTMLAudioElement), 1000, expect.any(AbortSignal))
    await act(() => serverEvent('transferToLobby'))
    expect(store.getState().stage.value).toBe('lobby')
    expect(store.getState().lobbyPlayers.value[0]?.points).toBe(0)
  })

  it('preserves the host duration when returning to the lobby and starting again', async () => {
    const { store } = mount()
    await act(() => serverEvent('roomConfig', { id: 'custom', rounds: 2, maxPlayers: 3, roundDuration: 45 }))
    await act(() => serverEvent('gameStarted'))
    expect(store.getState().round.value.timeLeft).toBe(45)
    act(() => { store.dispatch(setVolume(0.25)) })
    await act(() => serverEvent('transferToLobby'))
    expect(store.getState().round.value.timeLeft).toBe(45)
    await act(() => serverEvent('gameStarted'))
    expect(store.getState().round.value.timeLeft).toBe(45)
  })

  it('uses the mobile layout after a device change', () => {
    const { store } = mount()
    act(() => { store.dispatch(setDevice('mobile')) })
    expect(screen.queryByRole('slider')).not.toBeInTheDocument()
  })
  it('scrolls new messages near the bottom, preserves reading position, and always follows own messages', async () => {
    vi.useFakeTimers()
    mount()
    const viewport = screen.getByText('Home')
    Object.defineProperties(viewport, { scrollHeight: { value: 1000 }, clientHeight: { value: 200 } })
    viewport.scrollTop = 750
    await act(() => serverEvent('message', 'New message', 'other', 'Bob'))
    await act(() => vi.advanceTimersByTimeAsync(0))
    expect(viewport.scrollTop).toBe(1000)

    viewport.scrollTop = 100
    await act(() => serverEvent('message', 'Another message', 'other', 'Bob'))
    await act(() => vi.advanceTimersByTimeAsync(0))
    expect(viewport.scrollTop).toBe(100)

    await act(() => serverEvent('message', 'My message', 'self', 'Alice'))
    await act(() => vi.advanceTimersByTimeAsync(0))
    expect(viewport.scrollTop).toBe(1000)
  })

  it('updates device detection when an outer breakpoint changes', () => {
    const { store } = mount()
    const query = mediaDeviceQueries.mobile
    const listener: unknown = vi.mocked(query.addEventListener).mock.calls[0]?.[1]
    if (typeof listener !== 'function') throw new Error('Missing media query listener')
    Object.defineProperty(query, 'matches', { configurable: true, value: true })
    try {
      act(() => { listener(new Event('change')) })
      expect(store.getState().device.value).toBe('mobile')
    } finally {
      Object.defineProperty(query, 'matches', { configurable: true, value: false })
    }
  })

})


describe('session cancellation regressions', () => {
  it.each([true, false])('does not advance an old round after the room closes (final=%s)', async final => {
    vi.useFakeTimers()
    const { store } = mount()
    let pending!: Promise<void>
    act(() => { pending = serverEvent('roundEnd', 'Footman', final, [], players) })
    await act(() => serverEvent('playerData', []))
    socket.emit.mockClear()
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); await pending })
    expect(store.getState().stage.value).toBe('init')
    expect(store.getState().round.value.currentRound).toBe(1)
    expect(socket.emit).not.toHaveBeenCalledWith('getSoundForRound')
  })

  it('clears a lost session on disconnect', async () => {
    const { store, router } = mount()
    await act(() => serverEvent('stageConfirm', 'lobby'))
    await act(() => serverEvent('gameStarted'))
    await act(() => serverEvent('disconnect'))
    await act(() => serverEvent('connect'))
    expect(store.getState().stage.value).toBe('init')
    expect(router.state.location.pathname).toBe('/')
  })

  it('releases audio URLs when replacing the sound and closing the room', async () => {
    mount()
    await act(() => serverEvent('soundForRound', new ArrayBuffer(4)))
    await act(() => serverEvent('soundForRound', new ArrayBuffer(4)))
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1)
    await act(() => serverEvent('playerData', []))
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2)
  })
})
