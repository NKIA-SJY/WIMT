import type { ReactNode } from 'react'
import Modal from './Modal'

/** Bottom sheet. */
export default function Menu(props: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  return <Modal {...props} sheet />
}
