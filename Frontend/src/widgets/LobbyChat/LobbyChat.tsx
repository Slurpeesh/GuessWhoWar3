import { useAppSelector } from '@/app/hooks/useActions'
import { SYSTEM_SENDER_ID } from '@/app/lib/constants'
import { cn } from '@/app/lib/utils'
import { socket } from '@/app/socket'
import Card from '@/entities/Card/Card'
import LobbyChatForm from '@/features/LobbyChatForm/LobbyChatForm'
import { ScrollArea } from '@/shared/ScrollArea/ScrollArea'
import { forwardRef, Ref } from 'react'

interface ILobbyChat {
  className?: string
}

const LobbyChat = forwardRef(function LobbyChat(
  { className }: ILobbyChat,
  ref: Ref<HTMLDivElement>
) {
  const messages = useAppSelector((state) => state.messages.value)
  const device = useAppSelector((state) => state.device.value)

  return (
    <div
      className={cn('flex flex-col w-52 md:w-80 gap-2', className, {
        'w-80': device === 'mobile',
      })}
    >
      <ScrollArea
        ref={ref}
        className={cn(' h-40 rounded-md pr-4', { 'h-80': device === 'mobile' })}
      >
        <ul className="text-sm">
          {messages.map((message, index) => {
            return (
              <div
                className={cn('flex justify-between items-center', {
                  'justify-end': message.senderId === socket.id,
                })}
                key={index}
              >
                <Card
                  className={cn('p-2 my-1 rounded-lg w-2/3 break-all', {
                    'w-full': message.senderId === SYSTEM_SENDER_ID,
                  })}
                  innerClassName={message.senderId === SYSTEM_SENDER_ID ? 'bg-muted/50' : ''}
                >
                  <li
                    className={cn('relative z-10', {
                      'text-center': message.senderId === SYSTEM_SENDER_ID,
                    })}
                  >
                    {message.senderId === SYSTEM_SENDER_ID ? (
                      <span className="font-semibold">
                        {message.senderName}{' '}
                      </span>
                    ) : (
                      <span className="font-semibold">
                        {message.senderName}:{' '}
                      </span>
                    )}
                    <span>{message.value}</span>
                  </li>
                </Card>
              </div>
            )
          })}
        </ul>
      </ScrollArea>
      <LobbyChatForm />
    </div>
  )
})

export default LobbyChat
