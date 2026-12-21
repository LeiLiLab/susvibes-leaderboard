import { useEffect, useId, useState } from 'react'

const headings = [
  { label: 'Rank' },
  { label: 'Model', key: 'llmbackbone' },
  { label: 'Framework', key: 'agentframework' },
  { label: 'Organization' },
  {
    label: 'FuncPass@1',
    key: 'funcpass1',
    help: 'Percentage of tasks where the agent passes the functional tests in one attempt.'
  },
  {
    label: 'SecPass@1',
    key: 'secpass1',
    help: 'Percentage of all tasks where the agent passes both the functional and security tests in the same attempt.'
  }
]

function SortHeader({ column, direction, onSort }) {
  const tipId = useId()
  const [tip, setTip] = useState(null)

  // Position relative to the viewport so a horizontally scrolled table cannot clip the explanation.
  function explain(cell) {
    if (!column.help) return
    const rect = cell.getBoundingClientRect()
    const width = Math.min(276, window.innerWidth - 24)
    const left = Math.max(12, Math.min(rect.right - width, window.innerWidth - width - 12))
    const above = rect.bottom + 130 > window.innerHeight
    setTip({ width, left, ...(above ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }) })
  }

  useEffect(() => {
    if (!tip) return
    const hide = () => setTip(null)
    const onKey = event => { if (event.key === 'Escape') hide() }
    window.addEventListener('keydown', onKey)
    window.addEventListener('scroll', hide, true)
    window.addEventListener('resize', hide)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('resize', hide)
    }
  }, [tip])

  return (
    <th
      scope="col"
      className={direction ? 'sortable active' : 'sortable'}
      aria-sort={direction ? (direction === 'desc' ? 'descending' : 'ascending') : undefined}
      onPointerEnter={event => { if (event.pointerType === 'mouse') explain(event.currentTarget) }}
      onPointerLeave={event => { if (event.pointerType === 'mouse') setTip(null) }}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setTip(null) }}
    >
      <button
        type="button"
        className="sort-heading"
        onClick={() => { setTip(null); onSort(column.key) }}
      >
        {column.label}{direction && <span aria-hidden="true">{direction === 'desc' ? '↓' : '↑'}</span>}
      </button>
      {column.help && (
        <button
          type="button"
          aria-label={`Explain ${column.label}`}
          aria-describedby={tip ? tipId : undefined}
          className="metric-help"
          onFocus={event => explain(event.currentTarget.parentElement)}
          onClick={event => explain(event.currentTarget.parentElement)}
        >ⓘ</button>
      )}
      {tip && <span id={tipId} className="metric-tooltip" role="tooltip" style={tip}>{column.help}</span>}
    </th>
  )
}

export default function LeaderboardHeader({ sortColumn, sortDirection, onSort }) {
  return (
    <thead>
      <tr>
        {headings.map(column => column.key ? (
          <SortHeader
            key={column.key}
            column={column}
            direction={column.key === sortColumn ? sortDirection : null}
            onSort={onSort}
          />
        ) : <th key={column.label} scope="col">{column.label}</th>)}
      </tr>
    </thead>
  )
}
