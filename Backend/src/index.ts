import { createServer } from 'node:http'
import path from 'node:path'
import { Server } from 'socket.io'
import { getAudioFiles } from './soundsSrcs'
import { registerGameHandlers, type GameServer } from './game'
import { handleRequest } from './http'
import type { IRoomsMapValue } from './types'

const PORT = Number(process.env.PORT) || 6122
const directoryPath = path.join(__dirname, '../assets/sounds/')
const audioFiles = getAudioFiles(directoryPath)
const httpServer = createServer(handleRequest)
const io: GameServer = new Server(httpServer, { cors: { origin: '*' } })
const rooms = new Map<string, IRoomsMapValue>()

io.on('connection', (socket) => {
  registerGameHandlers(io, socket, { rooms, audioFiles, directoryPath })
})

httpServer.listen(PORT, () => {
  console.log(`Server is listening on port ${PORT}`)
})
