import { useAppSelector } from '@/app/hooks/useActions'
import { socket } from '@/app/socket'
import { SendHorizontal } from 'lucide-react'
import { SubmitEvent, useState } from 'react'

export default function LobbyChatForm() {
  const [value, setValue] = useState('')
  const user = useAppSelector((state) => state.user.value)

  function onSubmit(e: SubmitEvent) {
    e.preventDefault()
    if (value.trim().length === 0) {
      return
    }

    socket.emit('createMessage', value, user.name)
    setValue('')
  }

  return (
    <form onSubmit={onSubmit} className="flex gap-2 justify-between">
      <input
        className="min-w-0 bg-muted grow rounded-md px-1"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Throm'ka"
      />

      <button
        className="min-w-9 p-1 px-2 bg-accent text-foreground-within-accent hover:bg-accent-hover transition-colors rounded-md"
        type="submit"
      >
        <SendHorizontal className="size-5" />
      </button>
    </form>
  )
}
