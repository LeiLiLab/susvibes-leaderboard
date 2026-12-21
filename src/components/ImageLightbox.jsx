import { useState, useEffect } from 'react'
import './ImageLightbox.css'

/**
 * ImageLightbox – click-to-expand overlay for blog images.
 *
 * Usage: wrap any <img> you want expandable:
 *   <ImageLightbox src={url} alt="..." className="..." />
 *
 * The blog uses the standalone <Lightbox> overlay for its delegated image clicks.
 */

/* ── Standalone controlled overlay ───────────────────────────────── */
export function Lightbox({ src, alt, onClose }) {
  // Close on Escape
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onClose])

  // Prevent body scroll while open
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  if (!src) return null

  return (
    <div className="lightbox-overlay" onClick={onClose}>
      <button className="lightbox-close" onClick={onClose} aria-label="Close">
        ×
      </button>
      <img
        src={src}
        alt={alt || ''}
        className="lightbox-image"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  )
}

export default function ImageLightbox({ src, alt, className, style, ...rest }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <img
        src={src}
        alt={alt || ''}
        className={className}
        style={{ ...style, cursor: 'zoom-in' }}
        onClick={() => setOpen(true)}
        {...rest}
      />
      {open && <Lightbox src={src} alt={alt} onClose={() => setOpen(false)} />}
    </>
  )
}
