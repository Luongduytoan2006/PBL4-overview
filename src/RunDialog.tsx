import { tr } from './language.ts'
import { useRef, type ReactNode } from 'react'
import { Play, SlidersHorizontal, X } from 'lucide-react'

interface Props {
  title: string
  children: ReactNode
  run: (data: FormData) => void
}

export function RunDialog({ title, children, run }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  return <>
    <button data-action="configure" onClick={() => {
      dialog.current?.querySelector('form')?.reset()
      dialog.current?.showModal()
    }}><SlidersHorizontal size={15}/>{tr('Đổi độ trễ và trạng thái node', 'Change latency and node status')}</button>
    <dialog ref={dialog} aria-labelledby="run-title" className="run-dialog">
      <form onSubmit={event => {
        event.preventDefault()
        dialog.current?.close()
        run(new FormData(event.currentTarget))
      }}>
        <header><h3 id="run-title">{title}</h3>
          <button className="icon" type="button" aria-label={tr('Đóng cấu hình', 'Close settings')} onClick={() => dialog.current?.close()}><X size={18}/></button>
        </header>
        {children}
        <button className="start-run" type="submit" data-action="compare"><Play size={15}/>{tr('Chạy so sánh', 'Run comparison')}</button>
      </form>
    </dialog>
  </>
}
