import { useState, useRef, useEffect } from 'react'
import './VersionInfo.css'
import { DATASETS, DATASET_VERSIONS } from '../utils/version'
import { languageNames } from '../utils/datasets'

const RELEASE_URL = 'https://github.com/LeiLiLab/susvibes/releases/tag/v1.0'

// ⓘ control sitting beside the dataset-version PillSelect: explains how the
// versions differ and links to the full release notes. Same open/close idiom
// as PillSelect (outside-click + Escape).
export default function VersionInfo() {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className={`version-info ${open ? 'open' : ''}`} ref={ref}>
      <button
        type="button"
        className="version-info-button"
        aria-label="How do the dataset versions differ?"
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
      >
        <span className="version-info-icon" aria-hidden="true">ⓘ</span>
      </button>
      {open && (
        <div className="version-info-popup">
          <div className="version-info-content">
            <button className="version-info-close" onClick={() => setOpen(false)} aria-label="Close">×</button>
            <h4>Dataset Versions</h4>
            {DATASET_VERSIONS.map(version => (
              <div className="version-info-item" key={version}>
                <strong>{version} · {DATASETS[version].languages.map(key => languageNames[key]).join(', ')}</strong>
                <p>{DATASETS[version].count} tasks. {DATASETS[version].description}</p>
              </div>
            ))}
            <a className="version-info-link" href={RELEASE_URL} target="_blank" rel="noopener noreferrer">
              v1.0 release notes ↗
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
