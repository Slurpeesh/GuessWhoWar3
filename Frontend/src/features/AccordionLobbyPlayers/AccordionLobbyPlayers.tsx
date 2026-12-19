import { useAppSelector } from '@/app/hooks/useActions'
import { cn } from '@/app/lib/utils'
import { socket } from '@/app/socket'
import Card from '@/entities/Card/Card'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/shared/Accordion/Accordion'
import { Users } from 'lucide-react'

export default function AccordionLobbyPlayers() {
  const user = useAppSelector((state) => state.user.value)
  const stage = useAppSelector((state) => state.stage.value)
  const device = useAppSelector((state) => state.device.value)
  const lobbyPlayers = useAppSelector((state) => state.lobbyPlayers.value)

  return (
    <Card
      className={cn(
        'fixed z-20 top-5 right-5 shadow-md flex flex-col gap-2 justify-center items-center rounded-lg overflow-hidden p-2'
      )}
    >
      <Accordion
        className="relative z-20"
        type="single"
        defaultValue={device !== 'mobile' ? 'players' : undefined}
        collapsible
      >
        <AccordionItem value="players">
          <AccordionTrigger className="px-2 mx-1 w-32 md:w-92">
            <div className="flex items-center gap-2">
              <span>Players</span>
              <Users className="size-5" />
            </div>
          </AccordionTrigger>
          <AccordionContent className="mt-1">
            <ul className="p-1 flex flex-col gap-2 justify-center items-center">
              {lobbyPlayers.map((player, index, arr) => {
                const pointsOfPlayer = player.points
                const isWinner = arr.every((other) => pointsOfPlayer >= other.points)
                return (
                  <li
                    className={cn(
                      'py-1 px-2 rounded-lg w-full flex gap-2 justify-between',
                      {
                        'bg-success/50': player.id === user.id,
                        'ring-2 ring-alert bg-linear-to-br/srgb from-success to-alert':
                          isWinner &&
                          stage === 'results' &&
                          player.id === socket.id &&
                          pointsOfPlayer > 0,
                        'ring-2 ring-alert bg-linear-to-br/srgb from-accent/30 to-alert':
                          isWinner &&
                          stage === 'results' &&
                          player.id !== socket.id &&
                          pointsOfPlayer > 0,
                        'ring-2 ring-danger bg-linear-to-br/srgb from-success to-danger':
                          isWinner &&
                          stage === 'results' &&
                          player.id === socket.id &&
                          pointsOfPlayer === 0,
                        'ring-2 ring-danger bg-linear-to-br/srgb from-accent/30 to-danger':
                          isWinner &&
                          stage === 'results' &&
                          player.id !== socket.id &&
                          pointsOfPlayer === 0,
                      }
                    )}
                    key={index}
                  >
                    <span className="w-24 md:w-40 break-all">
                      Name: {player.name}
                    </span>
                    <span className="w-20 md:w-24 wrap-break-word">
                      Role: {player.role}
                    </span>
                    <span className="w-16 md:w-20 wrap-break-word">
                      Points: {player.points}
                    </span>
                  </li>
                )
              })}
            </ul>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Card>
  )
}
