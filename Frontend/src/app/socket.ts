import { io, Socket } from 'socket.io-client'
import { ClientToServerEvents, ServerToClientEvents } from './types'

const localServer = new URL(window.location.origin)
localServer.port = '6122'

const backendUrl =
  import.meta.env.VITE_BACKEND_URL ||
  import.meta.env.BACKEND_URL ||
  (import.meta.env.MODE === 'development' ? localServer.origin : undefined)

export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(
  backendUrl,
  {
    autoConnect: false,
  }
)

if (import.meta.hot) {
  import.meta.hot.dispose(() => socket.disconnect())
}
