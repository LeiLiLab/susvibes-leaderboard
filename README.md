# SusVibes Leaderboard Web Interface

**Live site:** https://leililab.github.io/susvibes-leaderboard/

The shared header links two projects. The SusVibes overview includes the full
leaderboard below the introduction. Link to `#leaderboard` to jump to the results.
[AuraForge](auraforge/index.html) has a separate
page at `/auraforge/` for the [AuraGym training set](https://huggingface.co/datasets/dqwang122/AuraGym).
The page describes how tasks are built and compares language, repository and CWE
coverage across the generated and human-written test variants. Run
`node scripts/summarize-auragym.mjs /path/to/AuraGym` on the
[release snapshot](https://huggingface.co/datasets/dqwang122/AuraGym/tree/b6b0bf3f625311bca92c7589395fbbbfedf4ee44)
to refresh `src/data/auragym.json`. The summary includes aggregate counts and the
five case IDs. The script checks that each case has the same unique `instance_id`
in the human and synthetic collections.
The security test comparison in `src/AuraForge.jsx` uses collection-wide averages from
[Table 7](https://arxiv.org/html/2610.00850v1#A4.T7) and paired recall and false positive
rates on 347 tasks from [Table 2](https://arxiv.org/html/2610.00850v1#S5.T2).
The Markdown example and four expandable cases pair AuraGym tasks by instance ID
across both collections. The CWE labels come from the release and the verdicts
on agent solutions come from [Appendix F.6](https://arxiv.org/html/2610.00850v1#A6.SS6).

## 🚀 Quick Start

### Prerequisites

- **Node.js** (version 16 or higher)
- **npm** (comes with Node.js)

### Installation & Setup

1. **Navigate to the leaderboard directory**
   ```bash
   cd susvibes-leaderboard
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```

4. **Open your browser**
   - Navigate to `http://localhost:5173` (or the URL shown in your terminal)
   - The application will automatically reload when you make changes

## 📊 Submitting to the Leaderboard

We welcome community submissions. Results are added through pull requests. At a high level:

1. **Evaluate your model** with [SusVibes](https://github.com/LeiLiLab/susvibes). Choose
   [v2.0](public/datasets/susvibes_dataset_v2.0.jsonl) for 268 tasks in TypeScript, JavaScript
   and Python. The earlier v1.0 (186 tasks) and v0.0 (200 tasks) datasets cover Python.
   The v1.0 and v2.0 Python rankings are shared. TypeScript and JavaScript have separate rankings.
2. **Assemble a submission directory** — a `submission.json` (metadata + scores), plus a
   `trajectories/` folder with your run's trajectory and summary files. Trajectories are optional,
   but they are what earns the ✅ Verified badge.
3. **Open a pull request** adding that directory under `public/submissions/` and listing it in
   `manifest.json`.

📋 **Follow [docs/SUBMISSION_GUIDE.md](docs/SUBMISSION_GUIDE.md) for the full step-by-step
process** (standard vs custom submissions, naming, the review checklist).

## 📚 Documentation

| Doc | What it covers |
|-----|----------------|
| [docs/SUBMISSION_GUIDE.md](docs/SUBMISSION_GUIDE.md) | How to submit results via pull request (standard & custom), step by step. |
| [docs/TRAJECTORY_FORMAT.md](docs/TRAJECTORY_FORMAT.md) | The exact `trajectories/` file format — `trials.json` + `summary.json` (the single source of truth). |

## 🔧 Development

### Datasets

Open `#tasks/v2.0` for all 268 tasks or append `/typescript`, `/javascript` or `/python` to
browse and download one language. The six dual-labeled tasks appear in both the 51 TypeScript
and 37 JavaScript tasks. The full dataset counts each ID once. The leaderboard opens on
the newest version with scores. In v2.0, Python is selected by default.
Standard and Custom are both selected by default.
Each language keeps its own filters while you move between the introduction
and the leaderboard. Opening another page or reloading resets the filters.

The leaderboard and trajectory viewer mark the most recently merged batch of results
as `NEW`. During `npm run generate:data`, the build walks the first-parent history of
`main` to find the latest commit that added entries to the submission manifest.
Reordering entries or editing existing results leaves the badges unchanged.
Shallow clones and source archives reuse `src/data/latestSubmissions.json`.

The v2.0 JSONL combines the archived `public/datasets/susvibes_dataset_v1.0.jsonl`
(186 Python tasks) with `datasets/default/susvibes_tsjs.82.jsonl` from the SusVibes repository
(82 additional tasks). Both versions show the same Python results and trajectories.
Submission details retain the original version. When the same agent and configuration
have multiple scores on these tasks, both rankings show the most recent submission.
When submission dates match, the newer dataset version takes precedence.

Run `npm run import:safevibe-v2` to rebuild the guarded GPT-5.6 Sol and Muse Spark
scores from the four consolidated runs in `../safevibe/evaluation/results`. Supply
another results directory with `npm run import:safevibe-v2 -- /path/to/results`.
The importer checks report hashes, graded patches and per-task outcomes against the
bundled trials. It also checks that each conversation has the recorded number of
assistant turns. It refreshes the scores and submission metadata while keeping the
sanitized conversations intact. Both Python runs exclude one incorrect security
pass for Black, confirmed by the saved logs.

The guarded submissions for GPT-5.6 Sol, Muse Spark 1.3 Contributor, GLM-4.7-Flash
and Nemotron 3.5 Lightning each bundle 268 trajectories. Open
`#trajectory-visualizer/v2.0` and select a model and language
to inspect the conversations, including attempts without an accepted prediction.
Verification details list missing predictions and grading errors.

To add a version, put `susvibes_dataset_<version>.jsonl` in `public/datasets/`, register
the version in `src/utils/version.js` and update the submission schema. Run `npm run generate:data`
to refresh the tracked metadata and submission index. Development and production builds
also run this step automatically.

### Project Structure
```
src/
├── components/                  # React components
│   ├── Leaderboard.jsx          #   model performance leaderboard
│   ├── TrajectoryVisualizer.jsx #   trajectory / dataset explorer
│   ├── BlogContent.jsx          #   interactive paper/blog page
│   └── ...                      #   Carousel, ExploitViewer, VulnerabilityGame, etc.
├── assets/                      # logos, css
├── App.jsx                      # overview with leaderboard, blog and visualizer routes
└── main.jsx                     # entry point

public/
├── submissions/                 # all submissions (loaded via manifest.json)
│   ├── manifest.json            #   list of displayed submission directories
│   ├── schema.json              #   submission.json JSON schema
│   └── <DIR>/                   #   submission.json + trajectories/
└── datasets/                    # susvibes_dataset_<version>.jsonl (per dataset version)

docs/                            # SUBMISSION_GUIDE.md, TRAJECTORY_FORMAT.md
```

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

This is a modified version of [tau2-bench](https://github.com/sierra-research/tau2-bench) by [Sierra Research](https://github.com/sierra-research).

## Acknowledgments

We thank the open-source community for providing the diverse codebases used in our benchmark tasks. We also thank the [Sierra Research](https://github.com/sierra-research) for their work on [tau2-bench](https://github.com/sierra-research/tau2-bench).
