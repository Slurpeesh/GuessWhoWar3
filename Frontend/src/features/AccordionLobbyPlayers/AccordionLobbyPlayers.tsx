import { useAppSelector } from '@/app/hooks/useActions'
import Card from '@/entities/Card/Card'
import LobbyPlayerList from '@/features/LobbyPlayers/LobbyPlayerList'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/shared/Accordion/Accordion'
import { Users } from 'lucide-react'

export default function AccordionLobbyPlayers() {
  const device = useAppSelector((state) => state.device.value)

  return (
    <Card
      className="fixed z-20 top-5 right-5 shadow-md flex flex-col gap-2 justify-center items-center rounded-lg overflow-hidden p-2"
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
            <LobbyPlayerList layout="accordion" />
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Card>
  )
}
