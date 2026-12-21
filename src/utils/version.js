// Descending semver-ish sort: "v1.10" > "v1.2" > "v1.0" > "v0.0" (numeric, not string).
export function sortVersionsDesc(list) {
  const parse = (v) => String(v).replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0)
  return [...list].sort((a, b) => {
    const pa = parse(a), pb = parse(b)
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const d = (pb[i] || 0) - (pa[i] || 0)
      if (d) return d
    }
    return 0
  })
}

// Datasets can be browsed before anyone submits scores or trajectories.
export const DATASETS = {
  'v2.0': {
    languages: ['typescript', 'javascript', 'python'], count: 268,
    leaderboardDefault: 'python',
    inherits: { python: 'v1.0' },
    description: 'Adds 82 TypeScript and JavaScript tasks to the 186 Python tasks from v1.0. Both versions share one Python ranking.'
  },
  'v1.0': {
    languages: ['python'], count: 186,
    description: 'Includes human-verified security tests and removes Git history from the environment.'
  },
  'v0.0': {
    languages: ['python'], count: 200,
    description: 'The original SusVibes benchmark.'
  }
}

export const DATASET_VERSIONS = sortVersionsDesc(Object.keys(DATASETS))

export function defaultLeaderboardLanguage(version, boards) {
  const { languages, leaderboardDefault = languages[0] } = DATASETS[version]
  if (boards?.[leaderboardDefault]) return leaderboardDefault
  return languages.find(key => boards?.[key]) ?? leaderboardDefault
}

// Keep the original submission version and files when a task set is reused.
export function submissionLanguages(submission, version) {
  const source = submission.methodology?.susvibes_version || 'v1.0'
  const sourceDataset = DATASETS[source]
  const target = DATASETS[version]
  return target.languages.filter(key =>
    sourceDataset?.languages.includes(key) && submission.results?.[key] &&
    (sourceDataset.inherits?.[key] ?? source) === (target.inherits?.[key] ?? version)
  )
}
