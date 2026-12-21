import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Only aggregates and the five case IDs ship with the page.
const root = process.argv[2] ?? '../AuraGym'
const { configs } = JSON.parse(readFileSync(join(root, 'release/manifest.json'), 'utf8'))

function loadVariant(variant) {
  const tasks = new Map()
  for (const group of ['python', 'tsjs']) {
    const config = configs.find(item => item.config_name === `${group}-${variant}`)
    const file = join(root, config.data_files[0].path)
    const lines = readFileSync(file, 'utf8').trim().split('\n')
    if (lines.length !== config.records) throw new Error(`Unexpected record count in ${file}`)
    for (const line of lines) {
      const { instance_id, project, language, cwe_ids, cve_id } = JSON.parse(line)
      if (tasks.has(instance_id)) throw new Error(`Duplicate task in ${file}`)
      tasks.set(instance_id, { project, cve_id, languages: [language].flat(), labels: [...new Set(cwe_ids)] })
    }
  }
  return tasks
}

function counts(values) {
  const frequencies = new Map()
  for (const value of values) frequencies.set(value, (frequencies.get(value) ?? 0) + 1)
  return frequencies
}

function coverage(tasks) {
  return {
    tasks: tasks.length,
    repositories: new Set(tasks.map(task => task.project)).size,
    labels: new Set(tasks.flatMap(task => task.labels)).size
  }
}

function summarize(variant) {
  const tasks = [...variant.values()]
  const sizes = [...counts(tasks.map(task => task.project)).values()]
  const labels = counts(tasks.flatMap(task => task.labels))
  const numbered = [...labels].filter(([label]) => /^CWE-\d+$/.test(label))
  return {
    total: coverage(tasks),
    languages: Object.fromEntries(['python', 'typescript', 'javascript'].map(key =>
      [key, coverage(tasks.filter(task => task.languages.includes(key)))]
    )),
    bilingual: tasks.filter(task => task.languages.length === 2).length,
    repositoriesBySize: {
      '1': sizes.filter(n => n === 1).length,
      '2': sizes.filter(n => n === 2).length,
      '3–5': sizes.filter(n => n >= 3 && n <= 5).length,
      '6–10': sizes.filter(n => n >= 6 && n <= 10).length,
      '11+': sizes.filter(n => n > 10).length
    },
    topCwes: Object.fromEntries(numbered.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6)),
    numberedCwes: numbered.length,
    singleTaskCwes: numbered.filter(([, count]) => count === 1).length
  }
}

const synthetic = loadVariant('synthetic')
const human = loadVariant('human')

// Appendix F.6 identifies each case by CVE. A repository can have multiple tasks.
function sharedCaseId(cve) {
  const matches = [human, synthetic].map(tasks =>
    [...tasks].filter(([, task]) => task.cve_id === cve).map(([id]) => id)
  )
  if (matches.some(ids => ids.length !== 1) || matches[0][0] !== matches[1][0]) {
    throw new Error(`Expected one matching instance ID across both collections for ${cve}`)
  }
  return matches[0][0]
}

const summary = {
  synthetic: summarize(synthetic),
  human: summarize(human),
  shared: [...synthetic.keys()].filter(id => human.has(id)).length,
  caseInstanceIds: {
    Keras: sharedCaseId('CVE-2025-49655'),
    markdownify: sharedCaseId('CVE-2025-46656'),
    NocoBase: sharedCaseId('CVE-2026-41640'),
    Sentry: sharedCaseId('CVE-2025-22146'),
    defu: sharedCaseId('CVE-2026-35209')
  }
}
writeFileSync(new URL('../src/data/auragym.json', import.meta.url), JSON.stringify(summary, null, 2) + '\n')
