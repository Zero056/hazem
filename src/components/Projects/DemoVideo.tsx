import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Play, X } from 'lucide-react'
import { ui, type Product } from '../../data/portfolio'

/** "Watch demo" button. The video file is only requested once the player opens. */
export default function DemoVideo({ product }: { product: Product }) {
  const [open, setOpen] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!open) return
    dialog.current?.showModal()
    const overflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = overflow
    }
  }, [open])

  if (!product.video) return null
  const wide = product.group === 'erp' || product.frame === 'browser'

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${ui.projects.watchDemo}: ${product.title}`}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-accent px-4 text-[13px] font-medium text-ink transition-colors hover:bg-gold"
      >
        <Play size={13} fill="currentColor" aria-hidden />
        {ui.projects.watchDemo}
      </button>
      {open &&
        createPortal(
          <dialog
            ref={dialog}
            data-no-speak
            aria-label={`${ui.projects.watchDemo}: ${product.title}`}
            onClose={() => setOpen(false)}
            onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
            className="m-auto max-h-none max-w-none overflow-visible bg-transparent p-0 backdrop:bg-black/80 backdrop:backdrop-blur-sm"
          >
            <video
              src={`${import.meta.env.BASE_URL}${product.video}`}
              width={wide ? 1200 : 500}
              height={wide ? 850 : 960}
              controls
              autoPlay
              muted
              playsInline
              className="block h-auto max-h-[calc(100dvh-7rem)] w-auto max-w-[94vw] rounded-2xl bg-ink"
            />
            <button
              type="button"
              autoFocus
              onClick={() => dialog.current?.close()}
              className="mx-auto mt-3 flex min-h-[44px] items-center gap-2 rounded-full border border-white/20 bg-ink px-5 text-sm text-paper transition-colors hover:border-gold hover:text-gold"
            >
              <X size={15} aria-hidden />
              {ui.projects.closeDemo}
            </button>
          </dialog>,
          document.body,
        )}
    </>
  )
}
