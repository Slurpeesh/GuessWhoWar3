import { act, fireEvent, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom'
import { render } from '@testing-library/react'
import { useRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
vi.mock('@/app/socket', () => import('./socket'))
vi.mock('@/app/lib/utils', async (original) => ({ ...await original<typeof import('@/app/lib/utils')>(), waitAndPlaySound: vi.fn().mockResolvedValue(undefined) }))
import { socket } from './socket'
import { waitAndPlaySound } from '@/app/lib/utils'
import { createAppStore } from '@/app/store'
import { setRoundDuration } from '@/app/store/slices/roomConfigSlice'
import { setStage } from '@/app/store/slices/stageSlice'
import { setRole, setUserId } from '@/app/store/slices/userSlice'
import { setDevice } from '@/app/store/slices/deviceSlice'
import { addMessage } from '@/app/store/slices/messagesSlice'
import { setChosenUnit, setRoundSound, setRoundStarted, setTimeLeft } from '@/app/store/slices/roundSlice'
import { setPlayers } from '@/app/store/slices/lobbyPlayers'
import Lobby from '@/pages/Lobby/Lobby'

function Shell() {
  const scroll = useRef<HTMLDivElement | null>(null)
  return <Outlet context={scroll} />
}
function mount(stage: 'init' | 'lobby' | 'game' | 'results' = 'lobby', role: 'host' | 'player' | null = 'host', mobile = false, roundDuration = 20) {
  const store = createAppStore()
  store.dispatch(setRoundDuration(roundDuration))
  store.dispatch(setStage(stage)); store.dispatch(setRole(role)); store.dispatch(setUserId('self'))
  store.dispatch(setPlayers([{ id: 'self', name: 'Alice', role: 'host', points: 2 }, { id: 'guest', name: 'Bob', role: 'player', points: 0 }]))
  if (mobile) store.dispatch(setDevice('mobile'))
  const router = createMemoryRouter([{ element: <Shell />, children: [{ path: '/', element: <p>Home</p> }, { path: '/lobby', element: <Lobby /> }] }], { initialEntries: ['/lobby'] })
  return { store, router, ...render(<Provider store={store}><RouterProvider router={router} /></Provider>) }
}

async function advanceClock(milliseconds: number) {
  for (let elapsed = 0; elapsed < milliseconds; elapsed += 1000) {
    act(() => { vi.advanceTimersByTime(Math.min(1000, milliseconds - elapsed)) })
  }
  await act(async () => {})
}

describe('lobby controls', () => {
  it('redirects an uninitialized session home', async () => {
    const { router } = mount('init')
    await act(async () => {})
    expect(router.state.location.pathname).toBe('/')
  })
  it('lets the host start the game', () => {
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(socket.emit).toHaveBeenCalledWith('startGame')
  })
  it('hides the start button for regular players', () => {
    mount('lobby', 'player')
    expect(screen.queryByRole('button', { name: 'Start' })).not.toBeInTheDocument()
  })
  it('leaves the room and clears the local role and selection', () => {
    const { store } = mount()
    store.dispatch(setChosenUnit('Footman'))
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }))
    expect(socket.emit).toHaveBeenCalledWith('leaveLobby', 'self', 'host')
    expect(store.getState().user.value.role).toBeNull()
    expect(store.getState().round.value.chosenUnit).toBe('')
    expect(screen.getByRole('button', { name: 'Leave' })).toBeDisabled()
  })
  it('ignores leaving when there is no role', () => {
    mount('lobby', null)
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }))
    expect(socket.emit).not.toHaveBeenCalled()
  })
  it('lets the host return to the lobby after results', () => {
    mount('results')
    fireEvent.click(screen.getByRole('button', { name: 'To lobby' }))
    expect(socket.emit).toHaveBeenCalledWith('toLobby')
  })
  it('asks regular players to wait after results', () => {
    mount('results', 'player')
    expect(screen.getByText('Waiting for host to return to lobby...')).toBeVisible()
  })
  it('opens mobile chat and marks its messages seen', () => {
    const { store } = mount('lobby', 'player', true)
    act(() => { store.dispatch(addMessage({ senderId: 'other', senderName: 'Bob', value: 'Hello', isSeen: false })) })
    fireEvent.click(screen.getByRole('button', { name: 'Open chat' }))
    expect(screen.getByRole('dialog')).toBeVisible()
    expect(screen.getByText('Hello')).toBeVisible()
    expect(store.getState().messages.value.every((message) => message.isSeen)).toBe(true)
  })
  it('requests round audio after the intro', async () => {
    mount('game')
    await act(async () => {})
    expect(socket.emit).toHaveBeenCalledWith('getSoundForRound')
  })
  it('counts down, submits the selected answer, and resets the timer', async () => {
    vi.useFakeTimers()
    const { store } = mount('game')
    await act(async () => {})
    act(() => { store.dispatch(setTimeLeft(1)); store.dispatch(setChosenUnit('Footman')); store.dispatch(setRoundStarted(true)) })
    // The ref starts from the initial round's time limit.
    await advanceClock(21000)
    expect(socket.emit).toHaveBeenCalledWith('roundAnswer', 'Footman')
    expect(store.getState().round.value.started).toBe(false)
    expect(store.getState().round.value.timeLeft).toBe(20)
  })
  it.each([1, 7, 30])('uses the configured %s seconds in every round', async (duration) => {
    vi.useFakeTimers()
    const { store } = mount('game', 'player', false, duration)
    await act(async () => {})
    act(() => { store.dispatch(setChosenUnit('Footman')); store.dispatch(setRoundStarted(true)) })
    expect(store.getState().round.value.timeLeft).toBe(duration)
    await advanceClock(1000)
    expect(store.getState().round.value.timeLeft).toBe(duration - 1)
    await advanceClock(duration * 1000)
    expect(socket.emit).toHaveBeenCalledWith('roundAnswer', 'Footman')
    expect(store.getState().round.value.timeLeft).toBe(duration)
    act(() => { store.dispatch(setRoundStarted(true)) })
    expect(store.getState().round.value.timeLeft).toBe(duration)
    await advanceClock(1000)
    expect(store.getState().round.value.timeLeft).toBe(duration - 1)
  })

  it('replays the current sound and ignores replay without a URL', async () => {
    const { store } = mount('game')
    await act(async () => {})
    act(() => { store.dispatch(setRoundStarted(true)) })
    fireEvent.click(screen.getByRole('button', { name: 'Repeat sound' }))
    const play = vi.mocked(HTMLMediaElement.prototype.play)
    expect(play).not.toHaveBeenCalled()
    act(() => { store.dispatch(setRoundSound('blob:round')) })
    fireEvent.click(screen.getByRole('button', { name: 'Repeat sound' }))
    fireEvent.click(screen.getByRole('button', { name: 'Repeat sound' }))
    expect(play).toHaveBeenCalledTimes(2)
  })
})


it('submits the answer even if the times-up sound fails', async () => {
  vi.useFakeTimers()
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const { store } = mount('game', 'player', false, 1)
  await act(async () => {})
  vi.mocked(waitAndPlaySound).mockRejectedValueOnce(new Error('Audio unavailable'))
  act(() => { store.dispatch(setChosenUnit('Footman')); store.dispatch(setRoundStarted(true)) })
  await advanceClock(2000)
  expect(socket.emit).toHaveBeenCalledWith('roundAnswer', 'Footman')
  expect(log).toHaveBeenCalled()
})
