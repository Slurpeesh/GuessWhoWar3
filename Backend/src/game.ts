import { isValidRoundDuration } from './roundDuration'
import fs from 'node:fs'
import path from 'node:path'
import type { Server, Socket } from 'socket.io'
import { areClientsSynced, setClientsUnsynced, setClientSynced } from './syncRoom'
import type { ClientToServerEvents, InterServerEvents, IRoomsMapValue, ServerToClientEvents, SocketData } from './types'

export type GameServer = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>
export type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>

export interface GameDependencies {
  rooms: Map<string, IRoomsMapValue>
  audioFiles: Promise<string[]>
  directoryPath: string
  readAudio?: (file: string, callback: (error: NodeJS.ErrnoException | null, data: Buffer) => void) => void
  random?: () => number
}

export function registerGameHandlers(
  io: GameServer,
  socket: GameSocket,
  { rooms, audioFiles, directoryPath, readAudio = fs.readFile, random = Math.random }: GameDependencies
) {
  function finishRound(roomId: string, room: IRoomsMapValue) {
    if (room.phase !== 'answering' || !areClientsSynced(room.clients)) return
    const ended = room.currentRound.value === room.rounds
    room.phase = ended ? 'results' : 'loading'
    room.currentRound.sound = ''
    io.to(roomId).emit('roundEnd', room.currentRound.answer, ended, room.currentRound.guesses, room.clients)
    setClientsUnsynced(room.clients)
    room.currentRound.value += 1
  }

  function publishSound(roomId: string, room: IRoomsMapValue) {
    if (room.phase !== 'loading' || !room.currentRound.sound || !areClientsSynced(room.clients)) return
    const round = room.currentRound
    room.phase = 'reading'
    readAudio(round.sound, (err, data) => {
      if (rooms.get(roomId) !== room || room.currentRound !== round || room.phase !== 'reading') return
      if (err) {
        console.error('Error reading file:', err)
        room.phase = 'loading'
        return
      }
      room.phase = 'answering'
      room.currentRound.guesses = room.clients.map(client => ({ socketId: client.id, isCorrect: null }))
      setClientsUnsynced(room.clients)
      io.to(roomId).emit('soundForRound', data)
    })
  }

  function leaveRoom(reason: 'left' | 'disconnected') {
    const roomId = socket.data.room
    const room = rooms.get(roomId)
    const client = room?.clients.find(client => client.id === socket.id)
    if (!room || !client) return
    if (client.role === 'host') {
      io.to(roomId).emit('playerData', [])
      io.in(roomId).socketsLeave(roomId)
      rooms.delete(roomId)
    } else {
      room.clients = room.clients.filter(client => client.id !== socket.id)
      room.currentRound.guesses = room.currentRound.guesses.filter(guess => guess.socketId !== socket.id)
      socket.leave(roomId)
      io.to(roomId).emit('playerData', room.clients)
      io.to(roomId).emit('playerLeft', client.name, reason)
      socket.emit('playerData', [])
      publishSound(roomId, room)
      finishRound(roomId, room)
    }
    socket.data.room = ''
  }

  socket.on('disconnecting', () => leaveRoom('disconnected'))

  socket.on('createMessage', (value: string, name: string) => {
    io.to(socket.data.room).emit('message', value, socket.id, name)
  })

  socket.on('hostGame', (name: string, roomConfig) => {
    if (
      !roomConfig || typeof roomConfig.id !== 'string' || !roomConfig.id.trim()
      || typeof name !== 'string'
      || !Number.isSafeInteger(roomConfig.rounds) || roomConfig.rounds < 1
      || !Number.isSafeInteger(roomConfig.maxPlayers) || roomConfig.maxPlayers < 1
    ) {
      socket.emit('invalidRoomConfig')
      return
    }
    if (rooms.get(socket.data.room)?.clients.some(client => client.id === socket.id)) return
    if (rooms.has(roomConfig.id)) {
      socket.emit('roomExists')
    } else {
      if (!isValidRoundDuration(roomConfig.roundDuration)) {
        socket.emit('invalidRoomConfig')
        return
      }
      const room: IRoomsMapValue = {
        clients: [
          { id: socket.id, name, role: 'host', isSynced: true, points: 0 },
        ],
        rounds: roomConfig.rounds,
        maxPlayers: roomConfig.maxPlayers,
        roundDuration: roomConfig.roundDuration,
        isGameStarted: false,
        phase: 'lobby',
        currentRound: {
          value: 1,
          sound: '',
          answer: '',
          guesses: [{ socketId: socket.id, isCorrect: null }],
        },
      }
      rooms.set(roomConfig.id, room)
      socket.data.room = roomConfig.id
      const clients = room.clients
      socket.join(roomConfig.id)
      io.to(roomConfig.id).emit('playerData', clients)
      socket.emit('roomConfig', {
        id: roomConfig.id,
        rounds: room.rounds,
        maxPlayers: room.maxPlayers,
        roundDuration: room.roundDuration,
      })
      socket.emit('stageConfirm', 'lobby')
    }
  })

  socket.on('joinGame', (name: string, roomId) => {
    if (typeof name !== 'string' || typeof roomId !== 'string') return
    if (rooms.get(socket.data.room)?.clients.some(client => client.id === socket.id)) return
    const room = rooms.get(roomId)
    if (!room) {
      socket.emit('noSuchRoom')
    } else if (room.isGameStarted) {
      socket.emit('gameAlreadyStarted')
    } else {
      const clients = room.clients
      const guesses = room.currentRound.guesses
      const maxPlayers = room.maxPlayers
      if (clients.length >= maxPlayers) {
        socket.emit('roomIsFull')
        return
      }
      const rounds = room.rounds
      clients.push({
        id: socket.id,
        name,
        role: 'player',
        isSynced: true,
        points: 0,
      })
      guesses.push({ socketId: socket.id, isCorrect: null })
      socket.data.room = roomId
      socket.join(roomId)
      io.to(roomId).emit('playerData', clients)
      io.to(roomId).emit('playerJoined', name)
      socket.emit('roomConfig', { id: roomId, maxPlayers, rounds, roundDuration: room.roundDuration })
      socket.emit('stageConfirm', 'lobby')
    }
  })

  socket.on('leaveLobby', () => leaveRoom('left'))

  socket.on('startGame', () => {
    const roomId = socket.data.room
    const room = rooms.get(roomId)
    if (!room) return
    const clients = room.clients
    if (room.isGameStarted || !clients.some(client => client.id === socket.id && client.role === 'host')) return
    room.phase = 'loading'
    room.isGameStarted = true
    setClientsUnsynced(clients)
    io.to(roomId).emit('gameStarted', clients)
  })

  socket.on('getSoundForRound', async () => {
    const roomId = socket.data.room
    const room = rooms.get(roomId)
    if (!room) return
    if (room.phase !== 'loading' || !room.clients.some(client => client.id === socket.id)) return
    const round = room.currentRound
    if (!room.currentRound.sound) {
      const sounds = await audioFiles
      const sound = sounds[Math.floor(random() * sounds.length)]
      if (!sound) return
      if (rooms.get(roomId) !== room || room.currentRound !== round || room.phase !== 'loading') return
      if (round.sound) {
        const client = room.clients.find(client => client.id === socket.id)
        if (client) setClientSynced(client)
        publishSound(roomId, room)
        return
      }
      const match = sound.match(/([^\d\\\/]*)\d+\.aac$/)
      if (match?.[1]) {
        room.currentRound.answer = match[1]
      } else {
        throw Error('Wrong aac name')
      }
      room.currentRound.sound = path.join(directoryPath, sound)
    }
    const clients = room.clients
    const client = clients.find((client) => client.id === socket.id)
    if (!client) return
    setClientSynced(client)

    publishSound(roomId, room)
  })

  socket.on('roundAnswer', (answer: string) => {
    const roomId = socket.data.room
    const room = rooms.get(roomId)
    if (!room) return
    const rightAnswer = room.currentRound.answer
    const clients = room.clients
    const client = clients.find((client) => client.id === socket.id)
    const guesses = room.currentRound.guesses

    if (!client) {
      console.error(`Client with id ${socket.id} not found in room ${roomId}`)
      return
    }
    if (room.phase !== 'answering' || typeof answer !== 'string' || client.isSynced) return
    const guess = guesses.find(guess => guess.socketId === socket.id)
    if (!guess) return
    guess.isCorrect = Boolean(rightAnswer) && answer === rightAnswer
    if (guess.isCorrect) client.points += 1
    setClientSynced(client)
    finishRound(roomId, room)
  })

  socket.on('toLobby', () => {
    const roomId = socket.data.room
    const room = rooms.get(roomId)
    if (!room) return
    const clients = room.clients
    if (!clients.some(client => client.id === socket.id && client.role === 'host')) return
    room.phase = 'lobby'
    room.currentRound = { value: 1, sound: '', answer: '', guesses: clients.map(client => ({ socketId: client.id, isCorrect: null })) }
    room.isGameStarted = false
    clients.forEach((client) => (client.points = 0))
    io.to(roomId).emit('transferToLobby')
  })
}
