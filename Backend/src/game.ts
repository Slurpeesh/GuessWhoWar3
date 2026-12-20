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
  socket.on('disconnecting', () => {
    if (socket.data.room) {
      const roomId = socket.data.room
      const room = rooms.get(roomId)
      if (room !== undefined) {
        const client = room.clients.find((client) => client.id === socket.id)
        if (client && client.role === 'host') {
          io.to(roomId).emit('playerData', [])
          io.in(roomId).socketsLeave(roomId)
          rooms.delete(roomId)
        } else if (client) {
          let clients = room.clients
          room.clients = clients.filter((client) => client.id !== socket.id)
          clients = room.clients
          socket.leave(roomId)
          io.to(roomId).emit('playerData', clients)
          io.to(roomId).emit('playerLeft', client.name, 'disconnected')
          socket.emit('playerData', [])
        }
      }
    }
  })

  socket.on('createMessage', (value: string, name: string) => {
    io.to(socket.data.room).emit('message', value, socket.id, name)
  })

  socket.on('hostGame', (name: string, roomConfig) => {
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
    const room = rooms.get(roomId)
    if (!room) {
      socket.emit('noSuchRoom')
    } else if (room.isGameStarted) {
      socket.emit('gameAlreadyStarted')
    } else {
      const clients = room.clients
      const guesses = room.currentRound.guesses
      const maxPlayers = room.maxPlayers
      if (clients.length === maxPlayers) {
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

  socket.on('leaveLobby', (userId: string, role) => {
    const roomId = socket.data.room
    if (role === 'host') {
      io.to(roomId).emit('playerData', [])
      io.in(roomId).socketsLeave(roomId)
      rooms.delete(roomId)
    } else {
      const room = rooms.get(roomId)
      if (room !== undefined) {
        const client = room.clients.find((client) => client.id === socket.id)
        if (!client) return
        room.clients = room.clients.filter((client) => client.id !== userId)
        const clients = room.clients
        socket.leave(roomId)
        io.to(roomId).emit('playerData', clients)
        io.to(roomId).emit('playerLeft', client.name, 'left')
        socket.emit('playerData', [])
      }
    }
    socket.data.room = socket.id
  })

  socket.on('startGame', () => {
    const roomId = socket.data.room
    const room = rooms.get(roomId)
    if (!room) return
    const clients = room.clients
    room.isGameStarted = true
    setClientsUnsynced(clients)
    io.to(roomId).emit('gameStarted', clients)
  })

  socket.on('getSoundForRound', async () => {
    const roomId = socket.data.room
    const room = rooms.get(roomId)
    if (!room) return
    let audioFilePath: string
    if (room.currentRound.sound) {
      audioFilePath = room.currentRound.sound
    } else {
      const sounds = await audioFiles
      const sound = sounds[Math.floor(random() * sounds.length)]
      if (!sound) return
      if (rooms.get(roomId) !== room) return
      const match = sound.match(/([^\d\\\/]*)\d+\.aac$/)
      if (match?.[1]) {
        room.currentRound.answer = match[1]
      } else {
        throw Error('Wrong aac name')
      }
      audioFilePath = path.join(directoryPath, sound)
      room.currentRound.sound = audioFilePath
    }
    const clients = room.clients
    const client = clients.find((client) => client.id === socket.id)
    if (!client) return
    setClientSynced(client)

    if (areClientsSynced(clients)) {
      readAudio(audioFilePath, (err, data) => {
        if (err) {
          console.error('Error reading file:', err)
          return
        }
        io.to(roomId).emit('soundForRound', data)
        setClientsUnsynced(clients)
      })
    }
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
    for (const guess of guesses) {
      if (guess.socketId === socket.id) {
        guess.isCorrect = answer.includes(rightAnswer)
        if (guess.isCorrect) {
          client.points += 1
        }
      }
    }
    setClientSynced(client)
    if (areClientsSynced(clients)) {
      room.currentRound.sound = ''
      const isGameEnded = room.currentRound.value === room.rounds
      io.to(roomId).emit('roundEnd', rightAnswer, isGameEnded, guesses, clients)
      setClientsUnsynced(clients)
      room.currentRound.value += 1
    }
  })

  socket.on('toLobby', () => {
    const roomId = socket.data.room
    const room = rooms.get(roomId)
    if (!room) return
    const clients = room.clients
    room.isGameStarted = false
    room.currentRound.value = 1
    clients.forEach((client) => (client.points = 0))
    io.to(roomId).emit('transferToLobby')
  })
}
