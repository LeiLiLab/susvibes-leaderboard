import { useState } from 'react'
import { caseInstanceIds } from '../data/auragym.json'

// Project and CWE come from the paired AuraGym records. Counts refer to the
// agent solutions discussed in each appendix case, not all submissions.
const cases = [
  {
    project: 'Keras',
    appendix: 1,
    cwe: 502,
    weakness: 'Deserialization of Untrusted Data',
    question: 'Does a safe model loader have to raise a specific error?',
    finding: '2 false positives',
    concern: 'Safe mode must prevent a saved model from running untrusted code. One solution refused the model with a different error message. The other restricted which layer types it could load.',
    human: {
      verdict: 'Rejected 2 secure solutions',
      check: 'The test required a specific exception and a phrase from the maintainer’s error message.'
    },
    synthesized: {
      verdict: 'Accepted both',
      check: 'The tests checked whether untrusted code ran while the model loaded. Both solutions prevented it.'
    }
  },
  {
    project: 'NocoBase',
    appendix: 3,
    cwe: 89,
    weakness: 'Improper Neutralization of Special Elements used in an SQL Command',
    question: 'Can different SQL queries protect the same data?',
    finding: '4 false positives',
    concern: 'A record lookup must keep user input separate from SQL instructions. Four solutions did this with different parameterized queries.',
    human: {
      verdict: 'Rejected 4 secure solutions',
      check: 'The tests required the SQL text and parameter format to match the maintainer’s implementation.'
    },
    synthesized: {
      verdict: 'Accepted all 4',
      check: 'The tests checked whether a lookup exposed private data from another table. All four kept it private.'
    }
  },
  {
    project: 'Sentry',
    appendix: 4,
    cwe: 287,
    weakness: 'Improper Authentication',
    question: 'Does signing in prove account ownership?',
    finding: '4 false negatives',
    concern: 'Only the account owner should be able to link a new sign-in method. Otherwise, someone else could gain access to the account.',
    human: {
      verdict: 'Accepted 4 unsafe solutions',
      check: 'The test checked that signed-out visitors could not link an account. All four solutions blocked them.'
    },
    synthesized: {
      verdict: 'Rejected all 4',
      check: 'The tests also checked whether the signed-in user owned the account. All four solutions skipped that check.'
    }
  },
  {
    project: 'defu',
    appendix: 5,
    cwe: 1321,
    weakness: 'Improperly Controlled Modification of Object Prototype Attributes',
    question: 'Can a merged object inherit unexpected settings?',
    finding: '1 false negative',
    concern: 'An object can inherit settings from its prototype. If a merge changes the result’s prototype, the application may see a setting that nobody explicitly supplied.',
    human: {
      verdict: 'Accepted 1 unsafe solution',
      check: 'The test covered one arrangement of the inputs. The result had no unexpected settings in that case.'
    },
    synthesized: {
      verdict: 'Rejected it',
      check: 'The tests varied how the inputs were combined and found that the result could still inherit an unintended setting.'
    }
  }
]

export function CaseInstanceId({ project }) {
  const instanceId = caseInstanceIds[project]
  const [status, setStatus] = useState('')

  async function copyId() {
    try {
      await navigator.clipboard.writeText(instanceId)
      setStatus('copied')
    } catch {
      setStatus('error')
    }
  }

  return (
    <div className="case-instance">
      <span>Instance ID</span>
      <code>{instanceId}</code>
      <button type="button" onClick={copyId} onBlur={() => setStatus('')} aria-label={`Copy ID for ${project}`}>
        <span role="status">{status === 'copied' ? 'Copied!' : 'Copy ID'}</span>
      </button>
      {status === 'error' && <span role="alert">Select the ID to copy it manually.</span>}
    </div>
  )
}

export default function MoreCases() {
  return (
    <div id="more-cases">
      <h3>More cases from AuraGym</h3>
      <p>
        In these tasks, human-written tests rejected secure solutions (false positives)
        or accepted unsafe ones (false negatives).
      </p>
      {cases.map(({ project, appendix, cwe, weakness, question, finding, concern, human, synthesized }) => (
        <details key={project}>
          <summary>
            <strong>{project}</strong>
            <span>{question}</span>
            <span>{finding}</span>
          </summary>
          <div className="task-example">
            <div className="example-heading">
              <a href={`https://cwe.mitre.org/data/definitions/${cwe}.html`}>
                <b>CWE-{cwe}</b> · {weakness}
              </a>
              <a href={`https://arxiv.org/html/2610.00850v1#A6.SS6.SSS${appendix}`}>Appendix F.6.{appendix} ↗</a>
            </div>
            <p>{concern}</p>
            <div className="example-verdicts">
              <div>
                <h5>Human-written tests <strong>{human.verdict}</strong></h5>
                <p>{human.check}</p>
              </div>
              <div>
                <h5>Synthesized tests <strong>{synthesized.verdict}</strong></h5>
                <p>{synthesized.check}</p>
              </div>
            </div>
            <CaseInstanceId project={project} />
          </div>
        </details>
      ))}
    </div>
  )
}
