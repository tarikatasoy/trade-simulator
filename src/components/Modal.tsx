import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

/** Tarayıcının kendi <dialog> öğesi: Escape ile kapanır, odağı içinde tutar */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="panel m-auto w-[min(24rem,calc(100vw-2rem))] p-0 text-text shadow-xl backdrop:bg-black/60"
    >
      <div className="space-y-4 p-5">
        <div className="flex items-center justify-between">
          <h2 id={titleId} className="font-bold">{title}</h2>
          <button type="button" aria-label="Kapat" onClick={onClose} className="rounded p-1 text-text-muted hover:text-text">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
