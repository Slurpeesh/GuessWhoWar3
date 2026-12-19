import { useAppDispatch, useAppSelector } from '@/app/hooks/useActions'
import { setAllSeen } from '@/app/store/slices/messagesSlice'
import Modal from '@/shared/Modal/Modal'
import { forwardRef, useEffect } from 'react'
import LobbyChat from '../LobbyChat/LobbyChat'

const MobileModalChat = forwardRef<HTMLDivElement>(function MobileModalChat(
  _props,
  ref
) {
  const messages = useAppSelector((state) => state.messages.value)
  const dispatch = useAppDispatch()

  useEffect(() => {
    if (ref && typeof ref !== 'function' && ref.current) {
      ref.current.scrollTop = ref.current.scrollHeight
    }
  }, [])

  useEffect(() => {
    dispatch(setAllSeen())
  }, [messages])

  return (
    <Modal>
      <LobbyChat ref={ref} />
    </Modal>
  )
})

export default MobileModalChat
