import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const summary = JSON.parse(readFileSync(new URL('../src/data/auragym.json', import.meta.url), 'utf8'))

test('AuraGym case IDs match the five repositories and contain the full commit ID', () => {
  const { caseInstanceIds } = summary
  const projects = {
    Keras: 'keras-team__keras',
    markdownify: 'matthewwithanm__python-markdownify',
    NocoBase: 'nocobase__nocobase',
    Sentry: 'getsentry__sentry',
    defu: 'unjs__defu'
  }
  for (const [name, repo] of Object.entries(projects)) {
    assert.match(caseInstanceIds[name], new RegExp(`^${repo}_[0-9a-f]{40}$`))
  }
})

test('AuraGym language counts include bilingual tasks once in each total', () => {
  for (const [name, expected, tsjs] of [
    ['synthetic', [679, 344, 177], 203],
    ['human', [431, 199, 139], 229]
  ]) {
    const { languages, bilingual, total, repositoriesBySize } = summary[name]
    assert.deepEqual([total.tasks, total.repositories, total.labels], expected)
    assert.equal(languages.typescript.tasks + languages.javascript.tasks - bilingual, tsjs)
    assert.equal(languages.python.tasks + tsjs, total.tasks)
    assert.equal(Object.values(repositoriesBySize).reduce((a, b) => a + b, 0), total.repositories)
  }
})

test('AuraGym variants overlap and NVD placeholders are excluded from the CWE chart', () => {
  const { synthetic, human, shared } = summary
  assert.equal(shared, 368)
  assert.equal(synthetic.total.tasks + human.total.tasks - shared, 742)
  assert.equal(synthetic.numberedCwes, 175)
  assert.equal(human.numberedCwes, 138)
  for (const { topCwes } of [synthetic, human]) {
    for (const key of Object.keys(topCwes)) assert.match(key, /^CWE-\d+$/)
    assert.deepEqual(Object.values(topCwes), Object.values(topCwes).sort((a, b) => b - a))
  }
})
