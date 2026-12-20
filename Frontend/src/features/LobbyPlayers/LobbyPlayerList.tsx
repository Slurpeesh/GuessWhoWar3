import { useAppSelector } from '@/app/hooks/useActions'
import { cn } from '@/app/lib/utils'
import { socket } from '@/app/socket'
import { memo } from 'react'

interface LobbyPlayerListProps {
  layout: 'accordion' | 'results'
}

export default memo(function LobbyPlayerList({ layout }: LobbyPlayerListProps) {
  const userId = useAppSelector((state) => state.user.value.id)
  const stage = useAppSelector((state) => state.stage.value)
  const players = useAppSelector((state) => state.lobbyPlayers.value)
  const highestScore = players.reduce((highest, player) => Math.max(highest, player.points), -Infinity)
  const isAccordion = layout === 'accordion'

  return (
    <ul className={isAccordion
      ? 'p-1 flex flex-col gap-2 justify-center items-center'
      : 'relative z-20 p-0 md:p-1 flex flex-col gap-2 justify-center items-center text-sm md:text-base'}>
      {players.map((player) => {
        const highlightWinner = stage === 'results' && player.points === highestScore
        const isCurrentSocket = player.id === socket.id
        return (
          <li
            key={player.id}
            className={cn('py-1 px-2 rounded-lg w-full flex gap-2 justify-between', {
              'bg-success/50': player.id === userId,
              'ring-2 ring-alert bg-linear-to-br/srgb from-success to-alert': highlightWinner && isCurrentSocket && player.points > 0,
              'ring-2 ring-alert bg-linear-to-br/srgb from-accent/30 to-alert': highlightWinner && !isCurrentSocket && player.points > 0,
              'ring-2 ring-danger bg-linear-to-br/srgb from-success to-danger': highlightWinner && isCurrentSocket && player.points === 0,
              'ring-2 ring-danger bg-linear-to-br/srgb from-accent/30 to-danger': highlightWinner && !isCurrentSocket && player.points === 0,
            })}
          >
            <span className={cn('md:w-40 break-all', isAccordion ? 'w-24' : 'w-28')}>
              Name: {player.name}
            </span>
            <span className="w-20 md:w-24 wrap-break-word">Role: {player.role}</span>
            <span className={cn('md:w-20 wrap-break-word', isAccordion ? 'w-16' : 'w-14')}>
              Points: {player.points}
            </span>
          </li>
        )
      })}
    </ul>
  )
})
