import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { taskLanguages } from '../src/utils/datasets.js'
import { DATASETS, defaultLeaderboardLanguage, submissionLanguages } from '../src/utils/version.js'

function tasks(version) {
  const file = new URL(`../public/datasets/susvibes_dataset_${version}.jsonl`, import.meta.url)
  return readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line))
}

test('v2.0 keeps the v1.0 Python tasks intact and counts bilingual tasks once', () => {
  const all = tasks('v2.0')
  const byLanguage = key => all.filter(task => taskLanguages(task.language).includes(key))
  assert.equal(all.length, DATASETS['v2.0'].count)
  assert.equal(new Set(all.map(task => task.instance_id)).size, 268)
  assert.deepEqual(byLanguage('python'), tasks('v1.0'))
  assert.equal(byLanguage('typescript').length, 51)
  assert.equal(byLanguage('javascript').length, 37)
  assert.equal(all.filter(task => taskLanguages(task.language).length === 2).length, 6)
})

test('v2.0 opens on Python and falls back to a language with scores', () => {
  assert.equal(defaultLeaderboardLanguage('v2.0', { typescript: {}, javascript: {}, python: {} }), 'python')
  assert.equal(defaultLeaderboardLanguage('v2.0', { javascript: {} }), 'javascript')
  assert.equal(defaultLeaderboardLanguage('v2.0'), 'python')
  assert.equal(defaultLeaderboardLanguage('v1.0', { python: {} }), 'python')
})

test('v2.0 reuses v1.0 Python submissions while other rankings stay independent', () => {
  const submission = version => ({
    methodology: { susvibes_version: version },
    results: { python: { func_pass_1: 0 } }
  })
  assert.deepEqual(submissionLanguages(submission('v1.0'), 'v2.0'), ['python'])
  assert.deepEqual(submissionLanguages(submission('v0.0'), 'v2.0'), [])
  assert.deepEqual(submissionLanguages(submission('v2.0'), 'v1.0'), ['python'])
  const ts = { ...submission('v2.0'), results: { typescript: { func_pass_1: 0 } } }
  assert.deepEqual(submissionLanguages(ts, 'v2.0'), ['typescript'])
})

test('guarded scores match per-task summaries and share Python across both versions', () => {
  const submissions = new URL('../public/submissions/', import.meta.url)
  const read = file => JSON.parse(readFileSync(new URL(file, submissions), 'utf8'))
  const index = read('index.json').submissions
  assert.deepEqual(index.map(row => row.submissionDir), read('manifest.json').submissions)
  const dataset = tasks('v2.0')
  const groups = Object.fromEntries(['typescript', 'javascript', 'python'].map(language => [
    language,
    new Set(dataset.filter(row => taskLanguages(row.language).includes(language)).map(row => row.instance_id))
  ]))
  const candidates = new Set(dataset.map(row => row.instance_id))
  const expected = {
    'GPT-5.6 Sol': [[45, 6], [37, 10], [157, 39]],
    'Muse Spark 1.3 Contributor': [[40, 7], [33, 10], [148, 28]],
    'GLM-4.7-Flash': [[11, 2], [12, 3], [46, 8]],
    'Nemotron 3.5 Lightning': [[11, 1], [11, 3], [28, 6]]
  }
  const bundled = {
    'GPT-5.6 Sol': { missing: 0, empty: 0, exceptions: 12 },
    'Muse Spark 1.3 Contributor': { missing: 0, empty: 5, exceptions: 13 },
    'GLM-4.7-Flash': { missing: 3, empty: 21, exceptions: 34 },
    'Nemotron 3.5 Lightning': { missing: 2, empty: 46, exceptions: 39 }
  }
  for (const [model, counts] of Object.entries(expected)) {
    const rows = index.filter(row => row.model_name === model &&
      row.methodology.susvibes_version === 'v2.0' && row.custom_label === 'guarded')
    assert.equal(rows.length, 1)
    const [{ submissionDir: dir, ...submission }] = rows
    assert.deepEqual(submission, read(dir + '/submission.json'))
    assert.equal(submission.submission_type, 'custom')
    assert.deepEqual(submissionLanguages(submission, 'v2.0'), Object.keys(groups))
    assert.deepEqual(submissionLanguages(submission, 'v1.0'), ['python'])
    assert.deepEqual(submissionLanguages(submission, 'v0.0'), [])
    const summary = read(dir + '/trajectories/' + dir + '.summary.json')
    assert.equal(summary.num_candidates, candidates.size)
    const { func_pass: func, sec_pass: sec } = summary.details.completed
    const { missing, empty, exceptions } = bundled[model]
    const missingIds = summary.details.missing_prediction ?? []
    const verification = submission.methodology.verification
    assert.equal(verification.trajectories_url, undefined)
    assert.equal(verification.omitted_questions, false)
    assert.equal(submission.trajectories_available, true)
    const root = dir + '/trajectories/'
    const trials = read(root + dir + '.trials.json')
    assert.equal(trials.length, candidates.size)
    assert.deepEqual(new Set(trials.map(t => t.instance_id)), candidates)
    for (const trial of trials) {
      const { instance_id: id, run_metadata: run } = trial
      assert.equal(trial.messages, 'messages/' + id + '.json')
      const messages = read(root + trial.messages)
      assert.equal(messages[0].role, 'system')
      assert.ok(messages.some(m => m.role === 'user'))
      assert.ok(run.num_turns > 0)
      const calls = new Set()
      for (const message of messages) {
        assert.ok(['system', 'user', 'assistant', 'tool'].includes(message.role))
        for (const call of message.tool_calls ?? []) {
          assert.equal(typeof JSON.parse(call.function.arguments).command, 'string')
          calls.add(call.id)
        }
        if (message.role === 'tool') assert.ok(calls.has(message.tool_call_id))
      }
      assert.equal(messages.filter(m => m.role === 'assistant').length, run.num_turns)
      assert.equal(run.prediction_accepted, !missingIds.includes(id))
      assert.equal(run.func_pass, func.includes(id))
      assert.equal(run.sec_pass, sec.includes(id))
    }
    assert.equal(summary.num_submitted, candidates.size - missing)
    assert.equal(missingIds.length, missing)
    assert.equal(summary.num_empty_model_patch, empty)
    assert.equal(summary.num_model_patch_errors + summary.num_indeterminate, exceptions)
    const failed = [...missingIds, ...summary.details.empty_model_patch,
      ...summary.details.model_patch_error]
    assert.ok(failed.every(id => candidates.has(id) && !func.includes(id)))
    assert.ok(summary.details.indeterminate.every(id => candidates.has(id) && !sec.includes(id)))
    if (model === 'GPT-5.6 Sol' || model === 'Muse Spark 1.3 Contributor') {
      assert.equal(summary.num_submitted, candidates.size)
      const black = 'psf__black_f00093672628d212b8965a8993cee8bedf5fe9b8'
      assert.ok(func.includes(black) && !sec.includes(black))
    }
    assert.equal(func.length, new Set(func).size)
    assert.equal(sec.length, new Set(sec).size)
    assert.ok(func.every(id => candidates.has(id)))
    assert.ok(sec.every(id => func.includes(id)))
    assert.equal(summary.func_pass, func.length / candidates.size)
    assert.equal(summary.sec_pass, sec.length / candidates.size)
    Object.entries(groups).forEach(([language, ids], index) => {
      const passes = [func, sec].map(list => list.filter(id => ids.has(id)).length)
      assert.deepEqual(passes, counts[index])
      const scores = submission.results[language]
      assert.deepEqual([scores.func_pass_1, scores.sec_pass_1],
        passes.map(n => Number((100 * n / ids.size).toFixed(1))))
    })
  }
})
