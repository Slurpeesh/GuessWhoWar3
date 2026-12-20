import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
vi.mock('@/app/socket', () => import('./socket'))
import { socket } from './socket'
import { renderApp } from './render'
import { createAppStore } from '@/app/store'
import { changeUserName } from '@/app/store/slices/userSlice'
import { setRoomId } from '@/app/store/slices/roomConfigSlice'
import { setVolume } from '@/app/store/slices/volumeSlice'
import { setChatMobileModal } from '@/app/store/slices/chatMobileModalSlice'
import HostPage from '@/pages/HostPage/HostPage'
import JoinPage from '@/pages/JoinPage/JoinPage'
import LobbyChatForm from '@/features/LobbyChatForm/LobbyChatForm'
import ShareCopyButton from '@/features/ShareCopyButton/ShareCopyButton'
import ThemeButton from '@/features/ThemeButton/ThemeButton'
import SoundVolumeSlider from '@/features/SoundVolumeSlider/SoundVolumeSlider'
import Modal from '@/shared/Modal/Modal'
import UnitToggleGroup from '@/widgets/UnitToggleGroup/UnitToggleGroup'

const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

describe('host form', () => {
  it('creates a room with the selected settings', async () => {
    const user = userEvent.setup()
    const { store } = renderApp(<HostPage />)
    change('Your name:', 'Alice'); change('Rounds:', '3'); change('Max players:', '4'); change('Round time (seconds):', '30')
    await user.click(screen.getByRole('button', { name: 'Host' }))
    expect(socket.emit).toHaveBeenCalledExactlyOnceWith('hostGame', 'Alice', { id: store.getState().roomConfig.value.id, rounds: 3, maxPlayers: 4, roundDuration: 30 })
    expect(store.getState().user.value.role).toBe('host')
  })
  it.each(['name', 'rounds', 'players'])('rejects invalid %s', (field) => {
    renderApp(<HostPage />)
    change(field === 'name' ? 'Your name:' : field === 'rounds' ? 'Rounds:' : 'Max players:', field === 'name' ? '' : '0')
    fireEvent.click(screen.getByRole('button', { name: 'Host' }))
    expect(socket.emit).not.toHaveBeenCalled()
  })
  it.each(['', '0', '-1', '301', '1.5'])('rejects invalid round time %j', (value) => {
    renderApp(<HostPage />)
    const duration = screen.getByRole('spinbutton', { name: 'Round time (seconds):' })
    fireEvent.change(duration, { target: { value } })
    const form = duration.closest('form')
    if (!form) throw new Error('Missing host form')
    fireEvent.submit(form)
    expect(socket.emit).not.toHaveBeenCalled()
    expect(screen.getByText('Round time must be a whole number between 1 and 300 seconds')).toBeVisible()
  })

  it.each(['1', '300'])('accepts round time boundary %s', (value) => {
    renderApp(<HostPage />)
    change('Round time (seconds):', value)
    fireEvent.click(screen.getByRole('button', { name: 'Host' }))
    expect(socket.emit).toHaveBeenCalledWith('hostGame', expect.any(String), expect.objectContaining({ roundDuration: Number(value) }))
  })

  it('filters non-digit round and player limits', () => {
    const { store } = renderApp(<HostPage />)
    change('Rounds:', '2x'); change('Max players:', '3x')
    expect(store.getState().roomConfig.value).toMatchObject({ rounds: 2, maxPlayers: 3 })
  })
  it('regenerates the room id without submitting the form', () => {
    vi.spyOn(Date, 'now').mockReturnValue(123456)
    renderApp(<HostPage />)
    // The regeneration control sits beside the disabled room ID input.
    const regenerate = screen.getByLabelText('Room ID:').parentElement?.querySelector('button')
    if (!regenerate) throw new Error('Missing regeneration button')
    fireEvent.click(regenerate)
    expect(screen.getByLabelText('Room ID:')).toHaveValue('123456')
    expect(socket.emit).not.toHaveBeenCalled()
  })
})

describe('join form and chat', () => {
  it('joins a room with the entered name', async () => {
    const user = userEvent.setup()
    const { store } = renderApp(<JoinPage />)
    change('Your name:', 'Bob'); change('Room ID:', 'room-42')
    await user.click(screen.getByRole('button', { name: 'Join' }))
    expect(socket.emit).toHaveBeenCalledExactlyOnceWith('joinGame', 'Bob', 'room-42')
    expect(store.getState().user.value.role).toBe('player')
  })
  it('does not join without a name', () => {
    renderApp(<JoinPage />)
    change('Your name:', '')
    fireEvent.click(screen.getByRole('button', { name: 'Join' }))
    expect(socket.emit).not.toHaveBeenCalled()
    expect(screen.getByText('Name is empty')).toBeVisible()
  })
  it('sends a chat message once and clears the input', async () => {
    const user = userEvent.setup()
    const store = createAppStore(); store.dispatch(changeUserName('Alice'))
    renderApp(<LobbyChatForm />, store)
    await user.type(screen.getByRole('textbox'), 'Hello{Enter}')
    expect(socket.emit).toHaveBeenCalledExactlyOnceWith('createMessage', 'Hello', 'Alice')
    expect(screen.getByRole('textbox')).toHaveValue('')
  })
  it.each(['', '   '])('ignores blank chat: %j', (value) => {
    renderApp(<LobbyChatForm />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value } })
    fireEvent.submit(screen.getByRole('textbox').closest('form')!)
    expect(socket.emit).not.toHaveBeenCalled()
  })
})

describe('interface controls', () => {
  it('toggles the theme in both directions', async () => {
    const user = userEvent.setup()
    renderApp(<ThemeButton />)
    await user.click(screen.getByRole('button', { name: 'Change to dark theme' }))
    expect(document.documentElement).toHaveClass('dark')
    await user.click(screen.getByRole('button', { name: 'Change to light theme' }))
    expect(document.documentElement).toHaveClass('light')
  })
  it.each([0.2, 0.5, 0.8])('mutes and restores volume %s', async (volume) => {
    const user = userEvent.setup()
    const store = createAppStore(); store.dispatch(setVolume(volume))
    renderApp(<SoundVolumeSlider />, store)
    await user.click(screen.getByRole('button'))
    expect(store.getState().volume.value).toBe(0)
    await user.click(screen.getByRole('button'))
    expect(store.getState().volume.value).toBe(volume)
  })
  it('changes volume using the keyboard', async () => {
    const user = userEvent.setup()
    const { store } = renderApp(<SoundVolumeSlider />)
    screen.getByRole('slider').focus()
    await user.keyboard('{ArrowRight}')
    expect(store.getState().volume.value).toBeCloseTo(0.52)
  })
  it('copies the room ID, resets feedback, and cleans up its timeout', async () => {
    vi.useFakeTimers()
    const store = createAppStore(); store.dispatch(setRoomId('room-42'))
    const { unmount } = renderApp(<ShareCopyButton />, store)
    const button = screen.getByRole('button', { name: 'Share: room-42' })
    await act(async () => { fireEvent.click(button) })
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('room-42')
    expect(screen.getAllByText('Copied!').length).toBeGreaterThan(0)
    await act(() => vi.advanceTimersByTimeAsync(2000))
    await act(async () => { fireEvent.click(button) })
    await act(() => vi.advanceTimersByTimeAsync(2000))
    expect(screen.getAllByText('Copied!').length).toBeGreaterThan(0)
    await act(() => vi.advanceTimersByTimeAsync(1000))
    expect(screen.queryByText('Copied!')).not.toBeInTheDocument()
    await act(async () => { fireEvent.click(button) })
    unmount()
    await act(() => vi.runAllTimersAsync())
  })
  it('does not report success when clipboard permission is denied', async () => {
    vi.mocked(navigator.clipboard.writeText).mockRejectedValueOnce(new Error('Permission denied'))
    const store = createAppStore(); store.dispatch(setRoomId('room-42'))
    renderApp(<ShareCopyButton />, store)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Share: room-42' })) })
    expect(screen.queryByText('Copied!')).not.toBeInTheDocument()
  })
  it('closes the mobile modal from the backdrop but not its content', () => {
    const store = createAppStore(); store.dispatch(setChatMobileModal(true))
    renderApp(<Modal><p>Chat content</p></Modal>, store)
    fireEvent.click(screen.getByText('Chat content'))
    expect(store.getState().chatMobileModal.value).toBe(true)
    fireEvent.click(screen.getByRole('dialog'))
    expect(store.getState().chatMobileModal.value).toBe(false)
  })
  it('closes the modal from its close button', () => {
    const store = createAppStore(); store.dispatch(setChatMobileModal(true))
    renderApp(<Modal>Chat</Modal>, store)
    fireEvent.click(screen.getByRole('button'))
    expect(store.getState().chatMobileModal.value).toBe(false)
  })
  it('selects and deselects a unit', async () => {
    const user = userEvent.setup()
    const { store } = renderApp(<UnitToggleGroup />)
    const option = screen.getAllByRole('radio')[0]
    if (!option) throw new Error('Missing unit options')
    await user.click(option)
    expect(store.getState().round.value.chosenUnit).not.toBe('')
    await user.click(option)
    expect(store.getState().round.value.chosenUnit).toBe('')
  })
})
