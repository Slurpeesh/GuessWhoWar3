import { beforeEach, describe, expect, it, vi } from 'vitest'
import path from 'node:path'
import { registerGameHandlers, type GameDependencies, type GameServer, type GameSocket } from './game'
import type { ClientToServerEvents, IRoomsMapValue } from './types'

function setup() {
  const rooms = new Map<string, IRoomsMapValue>()
  const broadcast = vi.fn()
  const socketsLeave = vi.fn()
  const io = { to: vi.fn(() => ({ emit: broadcast })), in: vi.fn(() => ({ socketsLeave })) }
  const readAudio = vi.fn<NonNullable<GameDependencies['readAudio']>>((_file, callback) => callback(null, Buffer.from('audio')))
  const dependencies: GameDependencies = { rooms, audioFiles: Promise.resolve(['Alliance/Footman1.aac']), directoryPath: '/sounds', readAudio, random: () => 0 }

  function connect(id: string) {
    const listeners = new Map<string, (...args: unknown[]) => unknown>()
    const socket = {
      id, data: { room: '' }, emit: vi.fn(), join: vi.fn(), leave: vi.fn(),
      on: vi.fn((name: string, handler: (...args: unknown[]) => unknown) => listeners.set(name, handler)),
    }
    registerGameHandlers(io as unknown as GameServer, socket as unknown as GameSocket, dependencies)
    async function trigger<E extends keyof ClientToServerEvents>(name: E, ...args: Parameters<ClientToServerEvents[E]>) {
      const listener = listeners.get(name)
      if (!listener) throw new Error('Unregistered event: ' + name)
      await listener(...args)
    }
    async function disconnect() {
      await listeners.get('disconnecting')?.()
    }
    return { socket, trigger, disconnect }
  }
  return { rooms, broadcast, socketsLeave, io, readAudio, dependencies, connect }
}

const config = { id: 'room', rounds: 2, maxPlayers: 3, roundDuration: 30 }
let app: ReturnType<typeof setup>
let host: ReturnType<ReturnType<typeof setup>['connect']>
let guest: typeof host

function room() {
  const value = app.rooms.get(config.id)
  if (!value) throw new Error('Expected room to exist')
  return value
}

async function lobby() {
  await host.trigger('hostGame', 'Host', config)
  await guest.trigger('joinGame', 'Guest', config.id)
}

beforeEach(() => {
  app = setup()
  host = app.connect('host')
  guest = app.connect('guest')
})

describe('lobby', () => {
  it('creates a room with a host, initial guesses and round settings', async () => {
    await host.trigger('hostGame', 'Host', config)
    expect(room()).toMatchObject({ rounds: 2, maxPlayers: 3, roundDuration: 30, isGameStarted: false,
      clients: [{ id: 'host', name: 'Host', role: 'host', points: 0, isSynced: true }],
      currentRound: { value: 1, sound: '', answer: '', guesses: [{ socketId: 'host', isCorrect: null }] } })
    expect(host.socket.data.room).toBe('room')
    expect(host.socket.join).toHaveBeenCalledWith('room')
    expect(host.socket.emit).toHaveBeenCalledWith('stageConfirm', 'lobby')
    expect(app.broadcast).toHaveBeenCalledWith('playerData', room().clients)
  })

  it('confirms the saved round time to the host', async () => {
    await host.trigger('hostGame', 'Host', config)
    expect(host.socket.emit).toHaveBeenCalledWith('roomConfig', config)
  })

  it.each([1, 300])('accepts round duration boundary %s', async (roundDuration) => {
    await host.trigger('hostGame', 'Host', { ...config, roundDuration })
    expect(room().roundDuration).toBe(roundDuration)
  })

  it.each([0, -1, 301, 1.5, NaN, Infinity, undefined, '30'])('rejects invalid round time %j from the client', async (duration) => {
    await host.trigger('hostGame', 'Host', { ...config, roundDuration: duration as number })
    expect(host.socket.emit).toHaveBeenCalledExactlyOnceWith('invalidRoomConfig')
    expect(app.rooms.size).toBe(0)
    expect(host.socket.join).not.toHaveBeenCalled()
  })

  it('does not overwrite an existing room', async () => {
    await host.trigger('hostGame', 'Host', config)
    const original = room()
    await guest.trigger('hostGame', 'Other host', config)
    expect(guest.socket.emit).toHaveBeenCalledWith('roomExists')
    expect(room()).toBe(original)
    expect(guest.socket.join).not.toHaveBeenCalled()
  })

  it('rejects unknown rooms', async () => {
    await guest.trigger('joinGame', 'Guest', 'missing')
    expect(guest.socket.emit).toHaveBeenCalledExactlyOnceWith('noSuchRoom')
    expect(app.rooms.size).toBe(0)
  })

  it('joins a player and announces their name and room configuration', async () => {
    await lobby()
    expect(room().clients).toHaveLength(2)
    expect(room().currentRound.guesses).toContainEqual({ socketId: 'guest', isCorrect: null })
    expect(guest.socket.emit).toHaveBeenCalledWith('roomConfig', config)
    expect(guest.socket.emit).toHaveBeenCalledWith('stageConfirm', 'lobby')
    expect(app.broadcast).toHaveBeenCalledWith('playerJoined', 'Guest')
  })

  it('rejects joining after a game starts', async () => {
    await host.trigger('hostGame', 'Host', config)
    await host.trigger('startGame')
    await guest.trigger('joinGame', 'Guest', 'room')
    expect(guest.socket.emit).toHaveBeenCalledWith('gameAlreadyStarted')
    expect(room().clients).toHaveLength(1)
  })

  it('rejects joining a full room', async () => {
    await host.trigger('hostGame', 'Host', { ...config, maxPlayers: 1 })
    await guest.trigger('joinGame', 'Guest', 'room')
    expect(guest.socket.emit).toHaveBeenCalledWith('roomIsFull')
    expect(room().clients).toHaveLength(1)
  })

  it('relays chat with the socket identity', async () => {
    await lobby()
    await guest.trigger('createMessage', 'Hello', 'Guest')
    expect(app.io.to).toHaveBeenLastCalledWith('room')
    expect(app.broadcast).toHaveBeenLastCalledWith('message', 'Hello', 'guest', 'Guest')
  })

  it.each(['leave', 'disconnect'] as const)('removes a guest on %s and notifies remaining players', async (action) => {
    await lobby()
    if (action === 'leave') await guest.trigger('leaveLobby', 'guest', 'player')
    else await guest.disconnect()
    expect(room().clients.map((client) => client.id)).toEqual(['host'])
    expect(guest.socket.leave).toHaveBeenCalledWith('room')
    expect(guest.socket.emit).toHaveBeenCalledWith('playerData', [])
    expect(app.broadcast).toHaveBeenCalledWith('playerLeft', 'Guest', action === 'leave' ? 'left' : 'disconnected')
  })

  it.each(['leave', 'disconnect'] as const)('closes the room when its host chooses %s', async (action) => {
    await lobby()
    if (action === 'leave') await host.trigger('leaveLobby', 'host', 'host')
    else await host.disconnect()
    expect(app.rooms.size).toBe(0)
    expect(app.socketsLeave).toHaveBeenCalledWith('room')
    expect(app.broadcast).toHaveBeenCalledWith('playerData', [])
  })

  it('ignores disconnecting sockets without a room or membership', async () => {
    await guest.disconnect()
    guest.socket.data.room = 'missing'
    await guest.disconnect()
    await host.trigger('hostGame', 'Host', config)
    guest.socket.data.room = 'room'
    await guest.disconnect()
    await guest.trigger('leaveLobby', 'guest', 'player')
    expect(room().clients).toHaveLength(1)
    expect(guest.socket.leave).not.toHaveBeenCalled()
  })
})

describe('rounds', () => {
  it('starts the game and waits for every player to synchronize', async () => {
    await lobby()
    await host.trigger('startGame')
    expect(room().isGameStarted).toBe(true)
    expect(room().clients.every((client) => !client.isSynced)).toBe(true)
    expect(app.broadcast).toHaveBeenCalledWith('gameStarted', room().clients)
    await host.trigger('getSoundForRound')
    expect(app.readAudio).not.toHaveBeenCalled()
    await guest.trigger('getSoundForRound')
    expect(app.readAudio).toHaveBeenCalledTimes(1)
    expect(app.readAudio).toHaveBeenCalledWith(path.join('/sounds', 'Alliance/Footman1.aac'), expect.any(Function))
    expect(room().currentRound.answer).toBe('Footman')
    expect(app.broadcast).toHaveBeenCalledWith('soundForRound', Buffer.from('audio'))
    expect(room().clients.every((client) => !client.isSynced)).toBe(true)
  })

  it('waits for all answers, awards correct answers and advances the round', async () => {
    await lobby()
    await host.trigger('startGame')
    await host.trigger('getSoundForRound')
    await guest.trigger('getSoundForRound')
    app.broadcast.mockClear()
    await host.trigger('roundAnswer', 'Footman')
    expect(app.broadcast).not.toHaveBeenCalled()
    await guest.trigger('roundAnswer', 'Grunt')
    expect(room().clients.map((client) => client.points)).toEqual([1, 0])
    expect(app.broadcast).toHaveBeenCalledWith('roundEnd', 'Footman', false,
      [{ socketId: 'host', isCorrect: true }, { socketId: 'guest', isCorrect: false }], room().clients)
    expect(room().currentRound.value).toBe(2)
    expect(room().currentRound.sound).toBe('')
    expect(room().clients.every((client) => !client.isSynced)).toBe(true)
  })

  it('marks the final round as game end', async () => {
    await host.trigger('hostGame', 'Host', { ...config, rounds: 1 })
    await host.trigger('startGame')
    await host.trigger('getSoundForRound')
    await host.trigger('roundAnswer', 'Footman')
    expect(app.broadcast).toHaveBeenCalledWith('roundEnd', 'Footman', true, expect.any(Array), room().clients)
  })

  it('returns to the lobby and clears scores and round number', async () => {
    await lobby()
    room().isGameStarted = true
    room().currentRound.value = 2
    for (const client of room().clients) client.points = 5
    await host.trigger('toLobby')
    expect(room().isGameStarted).toBe(false)
    expect(room().currentRound.value).toBe(1)
    expect(room().clients.map((client) => client.points)).toEqual([0, 0])
    expect(app.broadcast).toHaveBeenLastCalledWith('transferToLobby')
  })

  it('ignores game events after the room has been removed', async () => {
    host.socket.data.room = 'missing'
    await host.trigger('startGame')
    await host.trigger('getSoundForRound')
    await host.trigger('roundAnswer', 'Footman')
    await host.trigger('toLobby')
    await host.trigger('leaveLobby', 'host', 'player')
    expect(app.broadcast).not.toHaveBeenCalled()
  })

  it('handles an empty audio catalog without reading a nonexistent file', async () => {
    app.dependencies.audioFiles = Promise.resolve([])
    host = app.connect('host')
    await host.trigger('hostGame', 'Host', config)
    await host.trigger('startGame')
    await host.trigger('getSoundForRound')
    expect(app.readAudio).not.toHaveBeenCalled()
    expect(room().currentRound.sound).toBe('')
  })

  it('ignores audio requests if the room disappears while catalog loading is pending', async () => {
    let resolve!: (files: string[]) => void
    app.dependencies.audioFiles = new Promise((done) => { resolve = done })
    host = app.connect('host')
    await host.trigger('hostGame', 'Host', config)
    await host.trigger('startGame')
    const request = host.trigger('getSoundForRound')
    app.rooms.delete('room')
    resolve(['Footman1.aac'])
    await request
    expect(app.readAudio).not.toHaveBeenCalled()
  })

  it('rejects malformed sound names', async () => {
    app.dependencies.audioFiles = Promise.resolve(['invalid.aac'])
    host = app.connect('host')
    await host.trigger('hostGame', 'Host', config)
    await host.trigger('startGame')
    await expect(host.trigger('getSoundForRound')).rejects.toThrow('Wrong aac name')
  })

  it('does not emit audio when reading fails', async () => {
    const error = new Error('Cannot read audio')
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    app.readAudio.mockImplementation((_file, callback) => callback(error, Buffer.alloc(0)))
    await host.trigger('hostGame', 'Host', config)
    await host.trigger('startGame')
    await host.trigger('getSoundForRound')
    expect(log).toHaveBeenCalledWith('Error reading file:', error)
    expect(app.broadcast).not.toHaveBeenCalledWith('soundForRound', expect.anything())
  })

  it('ignores audio and answers from a socket not present in the room', async () => {
    await host.trigger('hostGame', 'Host', config)
    guest.socket.data.room = 'room'
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    await guest.trigger('getSoundForRound')
    await guest.trigger('roundAnswer', 'Footman')
    expect(app.readAudio).not.toHaveBeenCalled()
    expect(log).toHaveBeenCalledOnce()
    expect(room().clients[0]?.points).toBe(0)
  })
})


describe('review regressions', () => {
  it('rejects malformed configuration without throwing', async () => {
    await expect(host.trigger('hostGame', 'Host', null as unknown as typeof config)).resolves.toBeUndefined()
    expect(app.rooms.size).toBe(0)
  })

  it('uses server membership instead of the claimed leave role and identity', async () => {
    await lobby()
    await guest.trigger('leaveLobby', 'host', 'host')
    expect(room().clients.map(client => client.id)).toEqual(['host'])
  })

  it('rejects player attempts to start or reset the game', async () => {
    await lobby()
    await guest.trigger('startGame')
    expect(room().isGameStarted).toBe(false)
    room().clients[0]!.points = 3
    await guest.trigger('toLobby')
    expect(room().clients[0]!.points).toBe(3)
  })

  it('makes duplicate joins idempotent', async () => {
    await lobby()
    await guest.trigger('joinGame', 'Guest', config.id)
    expect(room().clients).toHaveLength(2)
    expect(room().currentRound.guesses).toHaveLength(2)
  })

  it('ignores answers outside an active round', async () => {
    await lobby()
    await host.trigger('roundAnswer', 'Footman')
    expect(room().clients[0]!.points).toBe(0)
  })

  it('accepts only one exact answer per player and handles invalid payloads', async () => {
    await lobby()
    await host.trigger('startGame')
    await host.trigger('getSoundForRound')
    await guest.trigger('getSoundForRound')
    await expect(host.trigger('roundAnswer', null as unknown as string)).resolves.toBeUndefined()
    await host.trigger('roundAnswer', 'Footman')
    await host.trigger('roundAnswer', 'Footman')
    await guest.trigger('roundAnswer', 'Footman Grunt')
    expect(room().clients.map(client => client.points)).toEqual([1, 0])
  })

  it.each(['Footman', 'Footman Grunt'])('does not overcount or accept composite answers: %s', async answer => {
    await lobby()
    await host.trigger('startGame')
    await host.trigger('getSoundForRound')
    await guest.trigger('getSoundForRound')
    await host.trigger('roundAnswer', answer)
    await host.trigger('roundAnswer', answer)
    expect(room().clients[0]!.points).toBe(answer === 'Footman' ? 1 : 0)
  })

  it('lets only the host reset scores', async () => {
    await lobby()
    room().clients[0]!.points = 3
    await guest.trigger('toLobby')
    expect(room().clients[0]!.points).toBe(3)
  })

  it.each(['leave', 'disconnect'] as const)('finishes loading and answers when the pending guest chooses %s', async action => {
    await lobby()
    await host.trigger('startGame')
    await host.trigger('getSoundForRound')
    if (action === 'leave') await guest.trigger('leaveLobby', 'guest', 'player')
    else await guest.disconnect()
    expect(app.broadcast).toHaveBeenCalledWith('soundForRound', expect.any(Buffer))
    await host.trigger('roundAnswer', 'Footman')
    expect(app.broadcast).toHaveBeenCalledWith('roundEnd', 'Footman', false, expect.any(Array), room().clients)
  })

  it('finishes the round if the only player still owing an answer disconnects', async () => {
    await lobby()
    await host.trigger('startGame')
    await host.trigger('getSoundForRound')
    await guest.trigger('getSoundForRound')
    await host.trigger('roundAnswer', 'Footman')
    await guest.disconnect()
    expect(app.broadcast).toHaveBeenCalledWith('roundEnd', 'Footman', false, expect.any(Array), room().clients)
  })

  it('does not publish stale audio into a replacement room', async () => {
    let complete!: Parameters<NonNullable<GameDependencies['readAudio']>>[1]
    app.readAudio.mockImplementation((_file, callback) => { complete = callback })
    await host.trigger('hostGame', 'Host', config)
    await host.trigger('startGame')
    await host.trigger('getSoundForRound')
    await host.trigger('leaveLobby', 'host', 'host')
    await guest.trigger('hostGame', 'Guest', config)
    app.broadcast.mockClear()
    complete(null, Buffer.from('old'))
    expect(app.broadcast).not.toHaveBeenCalledWith('soundForRound', expect.anything())
  })
})
