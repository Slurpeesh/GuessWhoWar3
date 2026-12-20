import { describe, expect, it, vi } from 'vitest'
vi.mock('@/app/socket', () => import('./socket'))
import { createAppStore } from '@/app/store'
import { addMessage, deleteMessages, setAllSeen, selectMessages } from '@/app/store/slices/messagesSlice'
import { addPlayer, setPlayers, setNullifyPoints, selectLobbyPlayers } from '@/app/store/slices/lobbyPlayers'
import { setChosenUnit, setRightAnswer, setRound, setRoundInit, setRoundSound, setRoundStarted, setTimeLeft, selectRound } from '@/app/store/slices/roundSlice'
import { setRoomId, setRoomMaxPlayers, setRoomRounds, setRoundDuration, selectRoomConfig } from '@/app/store/slices/roomConfigSlice'
import { setRole, setUserId, changeUserName, selectUser } from '@/app/store/slices/userSlice'
import { setVolume, selectVolume } from '@/app/store/slices/volumeSlice'
import { setDark, setLight, selectTheme } from '@/app/store/slices/themeSlice'
import { showError, hideError, selectError } from '@/app/store/slices/errorSlice'
import { defineDevice, setDevice, selectDevice } from '@/app/store/slices/deviceSlice'
import { setStage, selectStage } from '@/app/store/slices/stageSlice'
import { setConnected, selectIsConnected } from '@/app/store/slices/isConnectedSlice'
import { setChatMobileModal, selectChatMobileModal } from '@/app/store/slices/chatMobileModalSlice'

describe('application store', () => {
  it('isolates store instances', () => {
    const a = createAppStore(), b = createAppStore()
    a.dispatch(setRoomId('changed'))
    expect(b.getState().roomConfig.value.id).not.toBe('changed')
  })

  it('tracks unread chat, marks messages seen, and clears history without mutating prior state', () => {
    const store = createAppStore()
    const initial = store.getState()
    store.dispatch(addMessage({ senderId: 'p', senderName: 'Player', value: 'Hello', isSeen: false }))
    store.dispatch(setAllSeen())
    expect(selectMessages(store.getState())).toEqual([{ senderId: 'p', senderName: 'Player', value: 'Hello', isSeen: true }])
    expect(initial.messages.value).toEqual([])
    store.dispatch(deleteMessages())
    expect(selectMessages(store.getState())).toEqual([])
  })

  it('resets scores while preserving players', () => {
    const store = createAppStore()
    const player = { id: 'p', name: 'Player', role: 'player' as const, points: 3 }
    store.dispatch(addPlayer(player))
    store.dispatch(setNullifyPoints())
    expect(selectLobbyPlayers(store.getState())).toEqual([{ ...player, points: 0 }])
    expect(player.points).toBe(3)
    store.dispatch(setPlayers([]))
    expect(selectLobbyPlayers(store.getState())).toEqual([])
  })

  it('updates all round fields and fully resets the round', () => {
    const store = createAppStore()
    const initial = selectRound(store.getState())
    for (const action of [setRound(4), setChosenUnit('Footman'), setTimeLeft(2), setRoundStarted(true), setRoundSound('blob:audio'), setRightAnswer('Grunt')]) store.dispatch(action)
    expect(selectRound(store.getState())).toEqual({ currentRound: 4, chosenUnit: 'Footman', timeLeft: 2, started: true, soundUrl: 'blob:audio', rightAnswer: 'Grunt' })
    store.dispatch(setRoundInit())
    expect(selectRound(store.getState())).toEqual(initial)
  })

  it('updates room configuration', () => {
    const store = createAppStore()
    store.dispatch(setRoomId('room')); store.dispatch(setRoomMaxPlayers(4)); store.dispatch(setRoomRounds(3)); store.dispatch(setRoundDuration(30))
    expect(selectRoomConfig(store.getState())).toEqual({ id: 'room', maxPlayers: 4, rounds: 3, roundDuration: 30 })
  })

  it('persists user name and volume, and clears the user role', () => {
    const store = createAppStore()
    store.dispatch(changeUserName('Alice')); store.dispatch(setUserId('self')); store.dispatch(setRole('host')); store.dispatch(setVolume(0.25))
    expect(selectUser(store.getState())).toEqual({ id: 'self', name: 'Alice', role: 'host' })
    expect(selectVolume(store.getState())).toBe(0.25)
    expect(localStorage.getItem('name')).toBe('Alice')
    expect(localStorage.getItem('volume')).toBe('0.25')
    store.dispatch(setRole(null))
    expect(selectUser(store.getState()).role).toBeNull()
  })

  it('changes the document theme', () => {
    const store = createAppStore()
    store.dispatch(setDark())
    expect(selectTheme(store.getState())).toBe('dark'); expect(document.documentElement).toHaveClass('dark')
    store.dispatch(setLight())
    expect(selectTheme(store.getState())).toBe('light'); expect(document.documentElement).toHaveClass('light')
  })

  it('shows and hides server errors', () => {
    const store = createAppStore()
    store.dispatch(showError('Room is full'))
    expect(selectError(store.getState())).toEqual({ text: 'Room is full', isVisible: true })
    store.dispatch(hideError())
    expect(selectError(store.getState()).isVisible).toBe(false)
  })

  it('updates navigation, connection, device, and mobile chat', () => {
    const store = createAppStore()
    store.dispatch(setStage('game')); store.dispatch(setConnected(true)); store.dispatch(setDevice('mobile')); store.dispatch(setChatMobileModal(true))
    expect(selectStage(store.getState())).toBe('game')
    expect(selectIsConnected(store.getState())).toBe(true)
    expect(selectDevice(store.getState())).toBe('mobile')
    expect(selectChatMobileModal(store.getState())).toBe(true)
  })

  it.each([
    { matches: [true, false, false], device: 'mobile' },
    { matches: [false, true, false], device: 'tablet' },
    { matches: [false, false, true], device: 'desktop' },
    { matches: [true, true, false], device: 'mobile' },
  ])('detects $device from media queries', ({ matches, device }) => expect(defineDevice(matches)).toBe(device))
  it.each([[], [false, false, false], [false, false, false, true]])('rejects unknown devices: %j', (...matches: boolean[]) => expect(() => defineDevice(matches)).toThrow('No device was defined'))
})
