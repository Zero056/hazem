/**
 * The ZER0 name badge. Its "0" has a lightning Z inside, just like Zer0's
 * body, so the name and the character match.
 */
export default function ZeroMark({ className = '', withArabic = false }: { className?: string; withArabic?: boolean }) {
  return (
    <span className={`zero-mark inline-flex items-center gap-[0.06em] ${className}`} dir="ltr" aria-label="Zer0">
      <span aria-hidden>ZER</span>
      <svg aria-hidden viewBox="0 0 24 32" className="zero-ring" width="0.78em" height="1em">
        <ellipse cx="12" cy="16" rx="8.5" ry="12.5" fill="none" stroke="#0B2236" strokeWidth="6" />
        <ellipse cx="12" cy="16" rx="8.5" ry="12.5" fill="none" stroke="#FFE66B" strokeWidth="3.2" />
        {/* a small lightning Z inside the 0, like Zer0 itself */}
        <path d="M8.5 10.5 H15.5 L10 18.5 H12.5 L8.5 22 H15.5" fill="none" stroke="#0B2236" strokeWidth="4.2" strokeLinejoin="round" strokeLinecap="round" />
        <path d="M8.5 10.5 H15.5 L10 18.5 H12.5 L8.5 22 H15.5" fill="none" stroke="#FFE66B" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      {withArabic ? (
        <span aria-hidden className="ms-2 font-['Cairo',sans-serif] text-[0.62em] font-bold tracking-normal text-paper/60">
          · زيرو
        </span>
      ) : null}
    </span>
  )
}
