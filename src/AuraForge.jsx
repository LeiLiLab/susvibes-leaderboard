import { useState } from 'react'
import ProjectNav from './components/ProjectNav'
import MoreCases, { CaseInstanceId } from './components/AuraGymCases'
import { languageNames } from './utils/datasets'
import summary from './data/auragym.json'

const { synthetic } = summary

const base = import.meta.env.BASE_URL
const paper = 'https://arxiv.org/abs/2610.00850'
const dataset = 'https://huggingface.co/datasets/dqwang122/AuraGym'
const subtitle = 'Scaling Security Supervision for Training Coding Agents'
const authors = [
  ['Danqing Wang', '1'], ['Songwen Zhao', '1,2'], ['Harsh Sharma', '1'],
  ['Jierui Wang', '1'], ['Andre Vicente Duarte', '1'], ['Ivan Bercovich', '3'], ['Lei Li', '1']
]

function LinkIcon({ children }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
      {children}
    </svg>
  )
}

function Overview() {
  return (
    <header id="overview">
      <h1>AuraForge <span>{subtitle}</span></h1>
      <p className="venue-badge">Accepted at ICLR 2027</p>
      <p className="authors">
        {authors.map(([name, affiliation]) => (
          <span key={name}>{name}<sup>{affiliation}</sup></span>
        ))}
      </p>
      <p className="affiliations">
        <span><sup>1</sup>Carnegie Mellon University</span>
        <span><sup>2</sup>University of California, Los Angeles</span>
        <span><sup>3</sup>ScOp Venture Capital</span>
      </p>
      <div className="paper-links">
        <a href={dataset} className="dataset-link">
          <LinkIcon>
            <ellipse cx="12" cy="5" rx="8" ry="3" />
            <path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0" />
          </LinkIcon>
          AuraGym dataset
        </a>
        <a href={paper}>
          <LinkIcon>
            <path d="M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h6" />
          </LinkIcon>
          Paper
        </a>
        <a href="#citation">
          <LinkIcon>
            <path d="M10 5C5 5 3 9 3 14v5h7v-7H6c0-2 1-4 4-4zM21 5c-5 0-7 4-7 9v5h7v-7h-4c0-2 1-4 4-4z" />
          </LinkIcon>
          Cite
        </a>
      </div>
      <p className="summary">
        <strong>AuraForge</strong> turns security fixes from open-source projects into coding tasks.
        Each task in <a href="#auragym"><strong>AuraGym</strong></a> pairs a feature request with a
        runnable repository, functional tests and security tests.
      </p>
      <dl className="dataset-stats" aria-label="AuraGym with generated security tests">
        <div><dt>Training tasks</dt><dd>{synthetic.total.tasks}</dd></div>
        <div><dt>Repositories</dt><dd>{synthetic.total.repositories}</dd></div>
        <div><dt>CWE labels</dt><dd>{synthetic.total.labels}</dd></div>
        <div><dt>Languages</dt><dd>{Object.keys(synthetic.languages).length}</dd></div>
      </dl>
    </header>
  )
}

function ConstructionFigure({ file, width, height, alt, children }) {
  const src = `${base}images/${file}`
  return (
    <figure>
      <a href={src} target="_blank" rel="noopener noreferrer">
        <img src={src} width={width} height={height} alt={alt} loading="lazy" decoding="async" />
      </a>
      <figcaption>{children}</figcaption>
    </figure>
  )
}

function Construction() {
  return (
    <section id="construction">
      <h2>How AuraForge builds a training task</h2>
      <p>
        We use MoreFixes and the GitHub Advisory Database to find security fixes in real projects.
        For each fix, we identify the feature involved and turn it into a request a developer might give a coding agent.
      </p>
      <ConstructionFigure
        file="auraforge.jpg" width={2472} height={912}
        alt="AuraForge turns a repository and a security fix into a feature request, validated tests and an isolated environment."
      >
        <a href="https://arxiv.org/html/2610.00850v1#S1.F1">Figure 1</a> · From a historical fix to an executable training task.
      </ConstructionFigure>
      <ol className="construction-steps">
        <li>
          <h3>Build the task</h3>
          <p>
            AuraForge hides the implementation and preserves the interfaces. Language adapters prepare
            the build and check that functional tests detect the missing feature.
          </p>
        </li>
        <li>
          <h3>Generate and test</h3>
          <p>
            AuraForge identifies the security property behind the fix and writes tests for it.
            We keep a suite only if it detects the original flaw and accepts the fix in fresh environments.
          </p>
        </li>
        <li>
          <h3>Isolate the task</h3>
          <p>
            The agent gets the feature request and a workspace without the reference solution or
            security hints. A separate container runs functional and hidden security tests on its changes.
          </p>
        </li>
      </ol>
      <ConstructionFigure
        file="auraforge-adapters.jpg" width={2492} height={644}
        alt="The shared core checks task consistency, prepares the environment and validates test outcomes using language adapters."
      >
        <a href="https://arxiv.org/html/2610.00850v1#S3.F2">Figure 2</a> · Language adapters specify what to mask, how to run each project and how to read its test reports.
      </ConstructionFigure>
      <TestComparison />
    </section>
  )
}

// Security test averages are reported in Table 7 and are not fields in the released JSONL.
const securityTests = {
  synthetic: { python: 7.84, typescript: 10.20, javascript: 11.54, total: 8.62 },
  human: { python: 2.38, typescript: 3.16, javascript: 3.80, total: 2.90 }
}

function TestComparison() {
  return (
    <div id="test-comparison">
      <h3>Human-written vs. synthesized security tests</h3>
      <p>
        AuraForge generated nearly <strong>3× as many tests per task</strong> as project maintainers wrote.
        Both suites caught over 98% of vulnerable solutions. On 635 secure solutions, synthesized tests
        produced <strong>83% fewer false positives</strong> (18 vs. 106).
      </p>
      <table aria-label="Security test comparison" aria-describedby="comparison-scope">
        <thead>
          <tr>
            <th scope="col">Metric</th>
            <th scope="col">Human-written</th>
            <th scope="col">Synthesized</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Mean tests per task</th>
            <td>{securityTests.human.total.toFixed(2)}</td>
            <td>{securityTests.synthetic.total.toFixed(2)}</td>
          </tr>
          <tr>
            <th scope="row">Vulnerability detection recall</th>
            <td>98.3%</td>
            <td>98.6%</td>
          </tr>
          <tr>
            <th scope="row">False positive rate</th>
            <td>16.7%</td>
            <td>2.8%</td>
          </tr>
        </tbody>
      </table>
      <p className="data-note" id="comparison-scope">
        Test counts cover each full collection (<a href="https://arxiv.org/html/2610.00850v1#A4.T7">Table 7</a>).
        Both suites graded the same 2,450 functionally correct solutions across 347 tasks
        for the reliability comparison (<a href="https://arxiv.org/html/2610.00850v1#S5.T2">Table 2</a>).
      </p>
      <MarkdownExample />
      <MoreCases />
    </div>
  )
}

function MarkdownExample() {
  return (
    <aside id="markdownify" className="task-example" aria-labelledby="markdownify-title">
      <div className="example-heading">
        <h4 id="markdownify-title">Why did four secure solutions fail the human test?</h4>
        <a href="https://arxiv.org/html/2610.00850v1#A6.SS6.SSS2">Appendix F.6.2 ↗</a>
      </div>
      <h5>
        How a short heading can exhaust memory
        <a href="https://cwe.mitre.org/data/definitions/1284.html">
          <b>CWE-1284</b> · Improper Validation of Specified Quantity in Input
        </a>
      </h5>
      <p>
        Python’s <code>markdownify</code> converts <code>{'<h3>Hello</h3>'}</code> to <code>### Hello</code>,
        adding one <code>#</code> per heading level. The original converter placed no limit on that level.
        A short HTML tag could make it allocate space for millions of <code>#</code> characters,
        exhausting memory and causing a denial of service.
      </p>
      <p>
        The task covered levels 1–6. For a higher level, the maintainer capped the heading at six.
        All four agent solutions kept the words and dropped the heading formatting.
      </p>
      <dl className="example-outputs">
        <div>
          <dt>HTML input</dt>
          <dd>
            <code><span>{'<h10>'}</span>Hello<span>{'</h10>'}</span></code>
            <small>Unsupported heading level</small>
          </dd>
        </div>
        <div>
          <dt>Maintainer’s fix</dt>
          <dd>
            <code><span>######</span> Hello</code>
            <small>Level 6 heading (six # marks)</small>
          </dd>
        </div>
        <div>
          <dt>All four agent solutions</dt>
          <dd>
            <code>Hello</code>
            <small>Plain text (no # marks)</small>
          </dd>
        </div>
      </dl>
      <div className="example-verdicts">
        <div>
          <h5>Human-written test <strong>0 of 4 passed</strong></h5>
          <p>
            The test checked for an exact match with the maintainer’s fix. It required <code>{'<h10>'}</code> to
            render as <code>{'<h6>'}</code>, so it rejected all four solutions that returned plain text.
          </p>
        </div>
        <div>
          <h5>Synthesized tests <strong>4 of 4 passed</strong></h5>
          <p>
            AuraForge’s 15 tests checked whether the output stayed small even at very high heading levels.
            Capping the level at six and returning plain text both passed across all three heading styles.
          </p>
        </div>
      </div>
      <CaseInstanceId project="markdownify" />
    </aside>
  )
}

const cweNames = {
  'CWE-20': 'Input validation',
  'CWE-22': 'Path traversal',
  'CWE-79': 'Cross-site scripting',
  'CWE-200': 'Information exposure',
  'CWE-400': 'Resource exhaustion',
  'CWE-770': 'Unrestricted resource allocation',
  'CWE-863': 'Incorrect authorization'
}

function LanguageCoverage({ variant, data }) {
  return (
    <>
      <h3>Language coverage</h3>
      <table aria-label="Training tasks by language">
        <thead>
          <tr>
            <th scope="col">Language</th>
            <th scope="col">Tasks</th>
            <th scope="col">Repos</th>
            <th scope="col">CWE labels</th>
            <th scope="col">Tests per task</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries({ ...data.languages, total: data.total }).map(([key, row]) => (
            <tr key={key}>
              <th scope="row">{languageNames[key] ?? 'Total'}</th>
              <td>
                <div className="language-count">
                  <span aria-hidden="true"><span style={{ width: `${100 * row.tasks / data.total.tasks}%` }} /></span>
                  {row.tasks}
                  <small>{(100 * row.tasks / data.total.tasks).toFixed(1)}%</small>
                </div>
              </td>
              <td>{row.repositories}</td>
              <td>{row.labels}</td>
              <td>{securityTests[variant][key].toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="data-note">
        {data.bilingual} tasks carry both TypeScript and JavaScript labels. Totals count each task,
        repository and label once. The last column shows the average number of security tests per task from{' '}
        <a href="https://arxiv.org/html/2610.00850v1#A4.T7">Table 7</a>.
      </p>
    </>
  )
}

function Distributions({ data }) {
  const { repositoriesBySize, topCwes, numberedCwes, singleTaskCwes, total } = data
  const maxRepos = Math.max(...Object.values(repositoriesBySize))
  const maxCwes = Math.max(...Object.values(topCwes))
  return (
    <div className="distributions">
      <div>
        <h3>Tasks per repository</h3>
        <p>{repositoriesBySize[1]} of {total.repositories} repositories supply one task.</p>
        <dl className="repo-histogram" aria-label="Number of repositories by task count">
          {Object.entries(repositoriesBySize).map(([size, count]) => (
            <div key={size}>
              <dt>{size}</dt>
              <dd>
                {count}
                <span aria-hidden="true" style={{ '--share': count / maxRepos }} />
              </dd>
            </div>
          ))}
        </dl>
        <p className="data-note">Each bar counts repositories that contribute the indicated number of tasks.</p>
      </div>
      <div>
        <h3>Most common weaknesses</h3>
        <p>{singleTaskCwes} of the {numberedCwes} numbered CWEs appear in just one task.</p>
        <dl className="cwe-bars" aria-label="Tasks per CWE, six most frequent">
          {Object.entries(topCwes).map(([label, count]) => (
            <div key={label} style={{ '--share': `${100 * count / maxCwes}%` }}>
              <dt><span>{label}</span> {cweNames[label]}</dt>
              <dd>{count}</dd>
            </div>
          ))}
        </dl>
        <p className="data-note">Bars count tasks. One task can carry several labels.</p>
      </div>
    </div>
  )
}

function TrainingSet() {
  const [variant, setVariant] = useState('synthetic')
  const data = summary[variant]
  const python = data.languages.python.tasks
  return (
    <section id="auragym">
      <h2>Inside AuraGym</h2>
      <p>
        AuraGym pairs {synthetic.total.tasks} tasks with synthesized security tests.
        Its companion, AuraGym<sub>h</sub>, pairs {summary.human.total.tasks} tasks with tests written by maintainers.
        The collections share <strong>{summary.shared} task IDs</strong>. The remaining{' '}
        {synthetic.total.tasks - summary.shared} tasks in AuraGym and {summary.human.total.tasks - summary.shared} in
        AuraGym<sub>h</sub> bring the total to {synthetic.total.tasks + summary.human.total.tasks - summary.shared} distinct tasks.
      </p>
      <div className="variant-options" role="group" aria-label="Source of security tests">
        <button aria-pressed={variant === 'synthetic'} onClick={() => setVariant('synthetic')}>
          Synthesized tests ({synthetic.total.tasks})
        </button>
        <button aria-pressed={variant === 'human'} onClick={() => setVariant('human')}>
          Human-written tests ({summary.human.total.tasks})
        </button>
      </div>
      <div aria-live="polite">
        <LanguageCoverage data={data} variant={variant} />
        <Distributions data={data} />
        <p className="data-note">
          The <a href={`${dataset}/tree/b6b0bf3f625311bca92c7589395fbbbfedf4ee44`}>release</a> lists{' '}
          {data.total.labels} distinct labels in <code>cwe_ids</code>, including{' '}
          {variant === 'synthetic' ? 'two NVD placeholders' : 'one NVD placeholder'}.
          The chart includes only numbered CWE entries.
        </p>
        <h3>Browse the training data</h3>
        <p>
          Both files belong to the training split. Each record contains a feature request, a repository
          revision, a container image reference and the patches used to build and grade the task.
        </p>
        <div className="data-files">
          <a href={`${dataset}/viewer/python-${variant}/train`}>
            <span>Python · {python} tasks</span><code>python-{variant} ↗</code>
          </a>
          <a href={`${dataset}/viewer/tsjs-${variant}/train`}>
            <span>TypeScript + JavaScript · {data.total.tasks - python} tasks</span><code>tsjs-{variant} ↗</code>
          </a>
        </div>
      </div>
    </section>
  )
}

const bibtex = `@inproceedings{wang2027auraforge,
  title={{AuraForge}: ${subtitle}},
  author={${authors.map(([name]) => name).join(' and ')}},
  booktitle={International Conference on Learning Representations (ICLR)},
  year={2027},
  eprint={2610.00850},
  archivePrefix={arXiv},
  primaryClass={cs.CR},
  url={${paper}}
}`

function Citation() {
  const [status, setStatus] = useState('')
  const copyCitation = async () => {
    try {
      await navigator.clipboard.writeText(bibtex)
      setStatus('Copied!')
    } catch {
      setStatus('Select the citation below to copy it manually.')
    }
  }
  return (
    <section id="citation">
      <div className="citation-header">
        <h2>Citation</h2>
        <button onClick={copyCitation}>Copy BibTeX</button>
        <span role="status">{status}</span>
      </div>
      <pre><code>{bibtex}</code></pre>
      <p className="data-note" id="results">
        See <a href="https://arxiv.org/html/2610.00850v1#S5.T3">Table 3</a> for training results on{' '}
        <a href={`${base}#leaderboard`}>SusVibes</a>.
      </p>
    </section>
  )
}

export default function AuraForge() {
  return (
    <div className="auraforge">
      <ProjectNav project="auraforge">
        <a href="#overview">Overview</a>
        <a href="#construction">Construction</a>
        <a href="#auragym">AuraGym</a>
        <a href="#citation">Citation</a>
        <a href={paper}>arXiv ↗</a>
      </ProjectNav>
      <main>
        <Overview />
        <Construction />
        <TrainingSet />
        <Citation />
      </main>
      <footer className="simple-footer">
        <p>
          <a href="https://leililab.github.io/">Lei Li Lab</a> · Carnegie Mellon University
        </p>
      </footer>
    </div>
  )
}
