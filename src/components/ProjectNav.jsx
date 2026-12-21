import { useEffect, useRef, useState } from 'react'
import labLogo from '../assets/cmu_lti_logo_sm.jpg?inline'

const base = import.meta.env.BASE_URL

export default function ProjectNav({ project, children }) {
  const [open, setOpen] = useState(false)
  const nav = useRef(null)
  const toggle = useRef(null)

  useEffect(() => {
    if (!open) return
    const closeOutside = event => {
      if (!nav.current.contains(event.target)) setOpen(false)
    }
    const onKey = event => {
      if (event.key === 'Escape') {
        setOpen(false)
        toggle.current.focus()
      }
    }
    document.addEventListener('click', closeOutside)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('click', closeOutside)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <nav className="navbar" aria-label="Main" ref={nav}>
      <div className="nav-container">
        <div className="project-links" onClick={() => setOpen(false)}>
          <a href="https://leililab.github.io/" target="_blank" rel="noopener noreferrer" className="logo-attribution">
            <img src={labLogo} alt="CMU LTI" className="lti-logo" />
            <span>Lei Li Lab</span>
          </a>
          <a href={project === 'susvibes' ? '#home' : base} aria-current={project === 'susvibes' ? 'page' : undefined}>
            SusVibes <span>Benchmark</span>
          </a>
          <a href={project === 'auraforge' ? '#overview' : `${base}auraforge/`} aria-current={project === 'auraforge' ? 'page' : undefined}>
            AuraForge <span>Training</span>
          </a>
        </div>
        <button
          type="button"
          className="mobile-menu-toggle"
          aria-label="Toggle navigation"
          aria-expanded={open}
          aria-controls="page-links"
          ref={toggle}
          onClick={() => setOpen(!open)}
        >
          <span></span><span></span><span></span>
        </button>
        <div id="page-links" className={`nav-links ${open ? '' : 'mobile-hidden'}`} onClick={() => setOpen(false)}>
          {children}
        </div>
      </div>
    </nav>
  )
}
