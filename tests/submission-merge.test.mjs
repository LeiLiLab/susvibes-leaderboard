import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { latestSubmissionMerge } from '../scripts/generate-public-data.mjs'

test('NEW follows the latest batch added on main, ignoring edits and pending PRs', t => {
  const root = mkdtempSync(path.join(tmpdir(), 'susvibes-merge-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
  const dir = path.join(root, 'public/submissions')
  mkdirSync(dir, { recursive: true })
  const commit = submissions => {
    writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ submissions }))
    git('add', 'public/submissions/manifest.json')
    git('commit', '-qm', 'Update submissions')
  }

  assert.equal(latestSubmissionMerge(root), null)
  git('init', '-q', '-b', 'main')
  git('config', 'user.name', 'Test')
  git('config', 'user.email', 'test@example.com')
  git('config', 'commit.gpgsign', 'false')
  const existing = 'model_2026-12-19'
  const incoming = ['model-a_2026-11-29', 'model-b_2026-11-30']
  commit([existing])
  git('switch', '-qc', 'submission')
  commit([...incoming, existing])
  assert.deepEqual(latestSubmissionMerge(root).submissions, [existing])
  git('switch', '-q', 'main')
  git('merge', '--no-ff', '-qm', 'Merge submissions', 'submission')
  const merge = git('rev-parse', 'HEAD')
  commit([existing, ...incoming])
  const latest = latestSubmissionMerge(root)
  assert.equal(latest.commit, merge)
  assert.deepEqual(latest.submissions, incoming)
  commit([existing])
  assert.deepEqual(latestSubmissionMerge(root).submissions, [existing])
})
