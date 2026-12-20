import Card from '@/entities/Card/Card'
import LobbyPlayerList from './LobbyPlayerList'

export default function LobbyPlayers() {
  return (
    <Card className="relative z-20 shadow-md flex flex-col gap-2 justify-center items-center rounded-lg overflow-hidden p-2">
      <LobbyPlayerList layout="results" />
    </Card>
  )
}
