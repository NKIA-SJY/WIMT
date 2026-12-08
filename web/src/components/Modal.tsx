import { useEffect, useRef, type ReactNode } from 'react'
import './modal.css'

type Props = { open: boolean; onClose: () => void; title?: string; children: ReactNode; sheet?: boolean }

/** Native <dialog>: Esc, focus trap/restore and top-layer come from the browser. Backdrop click closes. */
export default function Modal({ open, onClose, title, children, sheet }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className={sheet ? 'modal modal--sheet' : 'modal'} aria-label={title} onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      {open && (
        <div className="modal__body">
          {title && <h2 className="modal__title">{title}</h2>}
          {children}
          <button type="button" className="btn btn--ghost modal__close" onClick={onClose}>닫기</button>
        </div>
      )}
    </dialog>
  )
}
