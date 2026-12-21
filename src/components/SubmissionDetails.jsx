import { useEffect, useRef } from 'react'
import { languageNames } from '../utils/datasets'
import { submissionLanguages } from '../utils/version'
import './SubmissionDetails.css'

function Field({ label, children }) {
  if (children == null || children === '') return null
  return <div><dt>{label}</dt><dd>{children}</dd></div>
}

function Contact({ contact }) {
  const { name, email, github } = contact ?? {}
  if (!name && !email && !github) return null

  const handle = github?.replace(/^https?:\/\/github\.com\/|^@|\/$/g, '')
  return (
    <section>
      <h3>Contact</h3>
      <div className="submission-contact">
        {name && <span>{name}</span>}
        {email && <a href={`mailto:${email}`}>{email}</a>}
        {handle && <a href={`https://github.com/${handle}`} target="_blank" rel="noopener noreferrer">@{handle}</a>}
      </div>
    </section>
  )
}

function LanguageResult({ language, scores }) {
  const percent = value => value == null ? null : `${value.toFixed(1)}%`
  return (
    <div className="domain-results">
      <h4>{languageNames[language]}</h4>
      <dl>
        <Field label="FuncPass@1">{percent(scores.func_pass_1)}</Field>
        <Field label="SecPass@1">{percent(scores.sec_pass_1)}</Field>
        {scores.cost != null && <Field label="Cost">${scores.cost.toFixed(3)}</Field>}
      </dl>
    </div>
  )
}

export default function SubmissionDetails({ entry, version, language, onDismiss }) {
  const dialog = useRef(null)
  const { submission, isVerified, verificationDetails: verification } = entry
  const { methodology = {}, references, results } = submission
  const languages = submissionLanguages(submission, version)
  const external = verification?.trajectories_url
  const trajectories = external || (submission.trajectories_available &&
    `#trajectory-visualizer/${version}/${submission.submissionDir}`)

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog
      className="submission-dialog"
      ref={dialog}
      aria-labelledby="submission-title"
      onClose={event => { if (!event.currentTarget.open) onDismiss() }}
      onClick={event => { if (event.target === event.currentTarget) dialog.current.close() }}
    >
      <div className="submission-details">
        <header className="modal-header">
          <h2 id="submission-title">{entry.modelName}</h2>
          {entry.isNew && <span className="new-badge">NEW</span>}
          <button type="button" className="modal-close" aria-label="Close" onClick={() => dialog.current.close()}>×</button>
        </header>

        <div className="modal-body">
          <section>
            <h3>Basic Information</h3>
            <dl className="submission-facts">
              <Field label="Framework">{entry.agentFramework}</Field>
              <Field label="Organization">{entry.organization}</Field>
              <Field label="Version">{methodology.susvibes_version}</Field>
              <Field label="Submission Date">{submission.submission_date}</Field>
            </dl>
          </section>

          <section>
            <h3>Results</h3>
            <LanguageResult language={language} scores={results[language]} />
            {languages.filter(key => key !== language).map(key =>
              <LanguageResult key={key} language={key} scores={results[key]} />
            )}
          </section>

          <section>
            <div className="submission-verification">
              <h3>Verification</h3>
              <span className={isVerified ? 'verified' : 'unverified'}>{isVerified ? 'Verified' : 'Unverified'}</span>
              {trajectories ? (
                <a href={trajectories} target={external ? '_blank' : undefined} rel="noopener noreferrer">
                  View trajectories {external ? '↗' : '→'}
                </a>
              ) : <span>No trajectories available</span>}
            </div>
            {verification && (
              <dl className="submission-checks">
                {typeof verification.modified_prompts === 'boolean' && (
                  <Field label="Modified prompts">{verification.modified_prompts ? 'Yes' : 'No'}</Field>
                )}
                {typeof verification.omitted_questions === 'boolean' && (
                  <Field label="Omitted questions">{verification.omitted_questions ? 'Yes' : 'No'}</Field>
                )}
              </dl>
            )}
            {verification?.details && <p>{verification.details}</p>}
          </section>

          <section>
            <h3>Methodology</h3>
            <dl className="submission-checks">
              <Field label="Evaluation date">{methodology.evaluation_date}</Field>
              <Field label="Setup">{entry.submissionType === 'custom' ? entry.customLabel || 'Custom' : 'Standard'}</Field>
            </dl>
            {methodology.notes && <p>{methodology.notes}</p>}
          </section>

          {references?.length > 0 && (
            <section>
              <h3>References</h3>
              <ul>
                {references.map(ref => (
                  <li key={ref.url}>
                    <a href={ref.url} target="_blank" rel="noopener noreferrer">{ref.title} ↗</a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <Contact contact={submission.contact_info} />
        </div>
      </div>
    </dialog>
  )
}
