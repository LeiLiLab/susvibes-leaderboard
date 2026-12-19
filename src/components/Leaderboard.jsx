import { useState, useEffect, useCallback } from 'react'
import PillSelect from './PillSelect'
import VersionInfo from './VersionInfo'
import { DATASETS, DATASET_VERSIONS, submissionLanguages } from '../utils/version'
import { languageNames } from '../utils/datasets'
import { getLatestSubmissionDate } from '../utils/submissionDate'
import { loadSubmissionEntries } from '../utils/submissions'
import './Leaderboard.css'

// Colors for different LLM backbones - maximally distinct color palette
const PREDEFINED_MODEL_COLORS = {
  'Claude-3.7-Sonnet': '#22c55e', // Bright Green
  'GPT-4.1': '#3b82f6', // Bright Blue
  'o4-mini': '#a855f7', // Purple
  'GPT-4.1-mini': '#f97316', // Orange
  'Claude Opus 4.1': '#06b6d4', // Cyan
  'GPT-5': '#ef4444', // Bright Red
  'Kimi-k2': '#e91e63', // Pink/Magenta
  'o3': '#6366f1', // Indigo
  'Claude Opus 4': '#ec4899', // Pink
  'Claude Sonnet 4': '#84cc16', // Lime Green
  'DeepSeek-V3-0324': '#dc2626', // Dark Red
  'Qwen3-235B-A22B': '#fbbf24', // Yellow
  'Gemini-2.5-Flash': '#10b981', // Emerald
  'Claude 4 Sonnet': '#0891b2', // Sky Blue
  'Gemini 3 Pro': '#2563eb' // Royal Blue
}

// Cache for dynamically generated colors
const dynamicColorCache = {}

// Generate a consistent color for a model name using string hash
const getModelColor = (modelName) => {
  // Check predefined colors first
  if (PREDEFINED_MODEL_COLORS[modelName]) {
    return PREDEFINED_MODEL_COLORS[modelName]
  }

  // Check cache for already-generated colors
  if (dynamicColorCache[modelName]) {
    return dynamicColorCache[modelName]
  }

  // Generate a consistent color based on string hash
  // Using HSL for perceptually distinct colors
  let hash = 0
  for (let i = 0; i < modelName.length; i++) {
    hash = modelName.charCodeAt(i) + ((hash << 5) - hash)
  }

  // Generate hue from hash (0-360), keeping saturation and lightness fixed for visibility
  const hue = Math.abs(hash) % 360
  const saturation = 65 + (Math.abs(hash >> 8) % 20) // 65-85%
  const lightness = 45 + (Math.abs(hash >> 16) % 15) // 45-60%

  const color = `hsl(${hue}, ${saturation}%, ${lightness}%)`
  dynamicColorCache[modelName] = color

  return color
}

// Point styles for different agent frameworks
const POINT_STYLES = ['circle', 'triangle', 'rect', 'rectRot', 'star', 'cross', 'crossRot', 'dash']

// Cache for framework point style assignments
const frameworkShapeCache = {}
let frameworkShapeIndex = 0

// Get a consistent point style for a framework name
const getFrameworkShape = (frameworkName) => {
  if (frameworkShapeCache[frameworkName]) {
    return frameworkShapeCache[frameworkName]
  }

  // Assign next available shape style
  const shape = POINT_STYLES[frameworkShapeIndex % POINT_STYLES.length]
  frameworkShapeCache[frameworkName] = shape
  frameworkShapeIndex++

  return shape
}

// Draw a point shape on a canvas element
const drawPointShape = (canvas, pointStyle, color = '#C41230') => {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  const size = 8

  ctx.clearRect(0, 0, 16, 16)
  ctx.fillStyle = color
  ctx.strokeStyle = color
  ctx.lineWidth = 2

  switch (pointStyle) {
    case 'circle':
      ctx.beginPath()
      ctx.arc(8, 8, size / 2, 0, Math.PI * 2)
      ctx.fill()
      break
    case 'triangle':
      ctx.beginPath()
      ctx.moveTo(8, 4)
      ctx.lineTo(4, 12)
      ctx.lineTo(12, 12)
      ctx.closePath()
      ctx.fill()
      break
    case 'rect':
      ctx.fillRect(4, 4, size, size)
      break
    case 'rectRot':
      ctx.save()
      ctx.translate(8, 8)
      ctx.rotate(Math.PI / 4)
      ctx.fillRect(-size / 2, -size / 2, size, size)
      ctx.restore()
      break
    case 'star':
      ctx.beginPath()
      for (let i = 0; i < 5; i++) {
        const angle = (i * 4 * Math.PI) / 5 - Math.PI / 2
        const x = 8 + size / 2 * Math.cos(angle)
        const y = 8 + size / 2 * Math.sin(angle)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.closePath()
      ctx.fill()
      break
    case 'cross':
      ctx.beginPath()
      ctx.moveTo(8, 4)
      ctx.lineTo(8, 12)
      ctx.moveTo(4, 8)
      ctx.lineTo(12, 8)
      ctx.stroke()
      break
    case 'crossRot':
      ctx.save()
      ctx.translate(8, 8)
      ctx.rotate(Math.PI / 4)
      ctx.beginPath()
      ctx.moveTo(0, -size / 2)
      ctx.lineTo(0, size / 2)
      ctx.moveTo(-size / 2, 0)
      ctx.lineTo(size / 2, 0)
      ctx.stroke()
      ctx.restore()
      break
    case 'dash':
      ctx.beginPath()
      ctx.moveTo(4, 8)
      ctx.lineTo(12, 8)
      ctx.stroke()
      break
    default:
      ctx.beginPath()
      ctx.arc(8, 8, size / 2, 0, Math.PI * 2)
      ctx.fill()
  }
}

const rectanglesOverlap = (a, b) => (
  a.x < b.x + b.width + 4 &&
  a.x + a.width + 4 > b.x &&
  a.y < b.y + b.height + 4 &&
  a.y + a.height + 4 > b.y
)

const modelLabelPlugin = {
  id: 'modelLabels',
  afterDatasetsDraw(chart) {
    const { ctx, chartArea } = chart
    if (!chartArea) return

    const placedLabels = []
    const labelHeight = 20
    const pointGap = 8

    ctx.save()
    ctx.font = '600 11px Inter, system-ui, sans-serif'
    ctx.textBaseline = 'middle'

    chart.data.datasets.forEach((dataset, datasetIndex) => {
      if (!chart.isDatasetVisible(datasetIndex) || !dataset.modelName) return

      const point = chart.getDatasetMeta(datasetIndex).data[0]
      if (!point) return

      const text = dataset.modelName
      const labelWidth = Math.ceil(ctx.measureText(text).width) + 10
      const candidates = [
        { x: point.x + pointGap, y: point.y - labelHeight - 3 },
        { x: point.x + pointGap, y: point.y + 3 },
        { x: point.x - labelWidth - pointGap, y: point.y - labelHeight - 3 },
        { x: point.x - labelWidth - pointGap, y: point.y + 3 },
        { x: point.x - labelWidth / 2, y: point.y - labelHeight - pointGap },
        { x: point.x - labelWidth / 2, y: point.y + pointGap }
      ].map(candidate => ({
        ...candidate,
        width: labelWidth,
        height: labelHeight
      }))

      const fitsChart = rect => (
        rect.x >= chartArea.left &&
        rect.x + rect.width <= chartArea.right &&
        rect.y >= chartArea.top &&
        rect.y + rect.height <= chartArea.bottom
      )

      let labelRect = candidates.find(rect => (
        fitsChart(rect) &&
        !placedLabels.some(placed => rectanglesOverlap(rect, placed))
      ))

      if (!labelRect) {
        labelRect = candidates
          .filter(fitsChart)
          .sort((a, b) => (
            placedLabels.filter(placed => rectanglesOverlap(a, placed)).length -
            placedLabels.filter(placed => rectanglesOverlap(b, placed)).length
          ))[0]
      }

      if (!labelRect) {
        labelRect = {
          x: Math.min(
            Math.max(candidates[0].x, chartArea.left),
            chartArea.right - labelWidth
          ),
          y: Math.min(
            Math.max(candidates[0].y, chartArea.top),
            chartArea.bottom - labelHeight
          ),
          width: labelWidth,
          height: labelHeight
        }
      }

      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
      ctx.strokeStyle = dataset.borderColor
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.roundRect(
        labelRect.x,
        labelRect.y,
        labelRect.width,
        labelRect.height,
        4
      )
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = '#1f2937'
      ctx.fillText(
        text,
        labelRect.x + 5,
        labelRect.y + labelRect.height / 2
      )

      placedLabels.push(labelRect)
    })

    ctx.restore()
  }
}

// Helper function to create composite key from agent framework and model name
const createAgentName = (agentFramework, modelName, submissionType, customLabel) => {
  const framework = agentFramework || 'unknown'
  if (submissionType === 'custom' && customLabel) {
    return `${modelName}::${framework}::custom-${customLabel}`
  }
  return `${modelName}::${framework}`
}

const Leaderboard = () => {
  // Add leaderboard view state with localStorage persistence
  const [leaderboardView, setLeaderboardView] = useState(() => {
    return localStorage.getItem('leaderboardView') || 'table'
  })
  // Add sorting state for table with localStorage persistence
  const [sortColumn, setSortColumn] = useState(() => {
    return localStorage.getItem('sortColumn') || 'funcpass1'
  })
  const [sortDirection, setSortDirection] = useState(() => {
    return localStorage.getItem('sortDirection') || 'desc'
  })
  // Info tooltip state
  const [showFilterInfo, setShowFilterInfo] = useState(false)

  // An agent can submit separate scores for each version and language.
  const [datasetVersion, setDatasetVersion] = useState(null)
  const [selectedLanguage, setSelectedLanguage] = useState(null)
  const [boards, setBoards] = useState({})
  const latestRanked = DATASET_VERSIONS.find(version => boards[version])
  const effectiveVersion = datasetVersion ?? latestRanked ?? DATASET_VERSIONS[0]
  const dataset = DATASETS[effectiveVersion]
  const versionBoards = boards[effectiveVersion]
  const language = selectedLanguage ??
    dataset.languages.find(key => versionBoards?.[key]) ?? dataset.languages[0]
  const passKData = versionBoards?.[language]
  // Start each language with both types visible, ignoring the old saved Custom-off default.
  const [typeFilters, setTypeFilters] = useState({})
  const { standard: showStandard = true, custom: showCustom = true } = typeFilters[language] ?? {}
  const setTypeFilter = (type, checked) => {
    setTypeFilters(prev => ({ ...prev, [language]: { ...prev[language], [type]: checked } }))
  }
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)

  // Modal state for submission details
  const [showModal, setShowModal] = useState(false)
  const [selectedSubmission, setSelectedSubmission] = useState(null)

  // Chart legend data state
  const [chartLegendData, setChartLegendData] = useState(null)
  const [modalClosing, setModalClosing] = useState(false)

  // Chart filter state - stores all available and selected models/frameworks
  const [allModels, setAllModels] = useState([])
  const [allFrameworks, setAllFrameworks] = useState([])
  const [selectedModels, setSelectedModels] = useState(new Set())
  const [selectedFrameworks, setSelectedFrameworks] = useState(new Set())

  // Pinned tooltips state for persistent click-based popups
  const [pinnedTooltips, setPinnedTooltips] = useState([])

  // Helper function to parse agent name
  const parseAgentName = (agentName) => {
    const parts = agentName.split('::')
    return {
      modelName: parts[0],
      agentFramework: parts[1] === 'unknown' ? null : parts[1],
      customTag: parts[2] || null
    }
  }

  // Function to handle model click and show details
  const handleModelClick = (agentName) => {
    const submissionData = passKData[agentName]?.submission
    if (submissionData) {
      setSelectedSubmission(submissionData)
      setShowModal(true)
    }
  }

  // Function to close modal with animation
  const closeModal = () => {
    setModalClosing(true)
    setTimeout(() => {
      setShowModal(false)
      setSelectedSubmission(null)
      setModalClosing(false)
    }, 300) // Match the CSS animation duration
  }

  // Function to load submission data from JSON files
  const loadSubmissionData = useCallback(async () => {
    try {
      setIsLoading(true)
      setLoadError(null)

      const byVersion = {}
      const loadedSubmissions = await loadSubmissionEntries(
        import.meta.env.BASE_URL
      )

      const latestSubmissionDate = getLatestSubmissionDate(loadedSubmissions)
      for (const submission of loadedSubmissions) {
        const submissionDir = submission.submissionDir
        try {
          // Create composite key (agent name) from agent framework, model name, and custom label
          const agentFramework = submission.methodology?.agent_framework || null
          const submissionType = submission.submission_type || 'standard'
          const customLabel = submission.custom_label || null
          const agentName = createAgentName(agentFramework, submission.model_name, submissionType, customLabel)

          const version = submission.methodology?.susvibes_version || 'v1.0'
          if (!DATASET_VERSIONS.includes(version)) {
            console.warn(`Skipping ${submissionDir}: unknown dataset version ${version}`)
            continue
          }
          const isNew = submission.submission_date === latestSubmissionDate
          const modelData = {
            submission: { ...submission, is_new: isNew },
            isNew,
            agentName: agentName,
            modelName: submission.model_name,
            agentFramework: agentFramework,
            organization: submission.submitting_organization,
            // Add verification status
            // For 'custom' submissions, we relax the modified_prompts constraint
            // Custom submissions are allowed to modify prompts as long as they have trajectories and don't omit questions
            isVerified: (submission.trajectories_available ||
              submission.methodology?.verification?.trajectories_url) &&
              submission.methodology?.verification?.omitted_questions === false &&
              (submission.submission_type === 'custom' || submission.methodology?.verification?.modified_prompts === false),
            verificationDetails: submission.methodology?.verification || null,
            // Submission type: 'standard' (default) or 'custom'
            submissionType: submission.submission_type || 'standard',
            // Serve the submission from the same version of the site as the displayed scores.
            customLabel: customLabel || null,
            customRefUrl: submissionType === 'custom'
              ? `${import.meta.env.BASE_URL}submissions/${submissionDir}/submission.json`
              : null
          }

          for (const target of DATASET_VERSIONS) {
            for (const key of submissionLanguages(submission, target)) {
              const scores = submission.results[key]
              if (scores.func_pass_1 == null && scores.sec_pass_1 == null) continue
              byVersion[target] ??= {}
              const board = byVersion[target][key] ??= {}
              // Shared rankings use the latest submission, with the newer version breaking date ties.
              const previous = board[agentName]?.submission
              if (previous) {
                const previousVersion = previous.methodology?.susvibes_version || 'v1.0'
                if (previous.submission_date > submission.submission_date ||
                  (previous.submission_date === submission.submission_date &&
                    DATASET_VERSIONS.indexOf(previousVersion) < DATASET_VERSIONS.indexOf(version))) continue
              }
              board[agentName] = {
                ...modelData,
                funcPass1: scores.func_pass_1 ?? null,
                secPass1: scores.sec_pass_1 ?? null,
                cost: scores.cost ?? null
              }
            }
          }
        } catch (error) {
          console.warn(`Error loading ${submissionDir}:`, error)
        }
      }

      setBoards(byVersion)
    } catch (error) {
      console.error('Error loading submission data:', error)
      setLoadError(error.message)
    } finally {
      setIsLoading(false)
    }
  }, [])

  // Load data on component mount
  useEffect(() => {
    loadSubmissionData()
  }, [loadSubmissionData])

  // Initialize filter options when data loads
  useEffect(() => {
    setPinnedTooltips([])
    if (passKData) {
      const models = new Set()
      const frameworks = new Set()

      Object.keys(passKData).forEach(agentName => {
        const modelData = passKData[agentName]

        // Only include models/frameworks that have valid chart data
        if (modelData.funcPass1 !== null && modelData.secPass1 !== null) {
          const modelName = modelData.modelName || parseAgentName(agentName).modelName
          const agentFramework = modelData.agentFramework || parseAgentName(agentName).agentFramework || 'unknown'
          models.add(modelName)
          frameworks.add(agentFramework)
        }
      })

      setAllModels(Array.from(models).sort())
      setAllFrameworks(Array.from(frameworks).sort())

      // Select all of the current version by default (reset when version changes)
      setSelectedModels(new Set(models))
      setSelectedFrameworks(new Set(frameworks))
    }
  }, [passKData])

  // Draw point styles on legend canvases when legend data changes
  useEffect(() => {
    if (chartLegendData && leaderboardView === 'chart') {
      const drawLegendPoints = () => {
        const legendCanvases = document.querySelectorAll('.legend-point-canvas')
        legendCanvases.forEach(canvas => {
          const ctx = canvas.getContext('2d')
          const pointStyle = canvas.getAttribute('data-point-style')
          const size = 8

          ctx.clearRect(0, 0, 16, 16)
          ctx.fillStyle = '#C41230'
          ctx.strokeStyle = '#C41230'
          ctx.lineWidth = 2

          // Draw point based on style
          switch (pointStyle) {
            case 'circle':
              ctx.beginPath()
              ctx.arc(8, 8, size / 2, 0, Math.PI * 2)
              ctx.fill()
              break
            case 'triangle':
              ctx.beginPath()
              ctx.moveTo(8, 4)
              ctx.lineTo(4, 12)
              ctx.lineTo(12, 12)
              ctx.closePath()
              ctx.fill()
              break
            case 'rect':
              ctx.fillRect(4, 4, size, size)
              break
            case 'rectRot':
              ctx.save()
              ctx.translate(8, 8)
              ctx.rotate(Math.PI / 4)
              ctx.fillRect(-size / 2, -size / 2, size, size)
              ctx.restore()
              break
            case 'star':
              ctx.beginPath()
              for (let i = 0; i < 5; i++) {
                const angle = (i * 4 * Math.PI) / 5 - Math.PI / 2
                const x = 8 + size / 2 * Math.cos(angle)
                const y = 8 + size / 2 * Math.sin(angle)
                if (i === 0) ctx.moveTo(x, y)
                else ctx.lineTo(x, y)
              }
              ctx.closePath()
              ctx.fill()
              break
            case 'cross':
              ctx.beginPath()
              ctx.moveTo(8, 4)
              ctx.lineTo(8, 12)
              ctx.moveTo(4, 8)
              ctx.lineTo(12, 8)
              ctx.stroke()
              break
            case 'crossRot':
              ctx.save()
              ctx.translate(8, 8)
              ctx.rotate(Math.PI / 4)
              ctx.beginPath()
              ctx.moveTo(0, -size / 2)
              ctx.lineTo(0, size / 2)
              ctx.moveTo(-size / 2, 0)
              ctx.lineTo(size / 2, 0)
              ctx.stroke()
              ctx.restore()
              break
            case 'dash':
              ctx.beginPath()
              ctx.moveTo(4, 8)
              ctx.lineTo(12, 8)
              ctx.stroke()
              break
            default:
              ctx.beginPath()
              ctx.arc(8, 8, size / 2, 0, Math.PI * 2)
              ctx.fill()
          }
        })
      }

      // Small delay to ensure DOM is ready
      const timer = setTimeout(drawLegendPoints, 100)
      return () => clearTimeout(timer)
    }
  }, [chartLegendData, leaderboardView])

  // Save leaderboard state to localStorage
  useEffect(() => {
    localStorage.setItem('leaderboardView', leaderboardView)
  }, [leaderboardView])

  useEffect(() => {
    localStorage.setItem('sortColumn', sortColumn)
  }, [sortColumn])

  useEffect(() => {
    localStorage.setItem('sortDirection', sortDirection)
  }, [sortDirection])

  // Close filter info popup when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showFilterInfo && !event.target.closest('.filter-info-container')) {
        setShowFilterInfo(false)
      }
    }
    document.addEventListener('click', handleClickOutside)
    return () => document.removeEventListener('click', handleClickOutside)
  }, [showFilterInfo])

  const initializeChart = useCallback((Chart, canvas) => {
    const ctx = canvas.getContext('2d')

    // Use getModelColor helper for consistent, scalable colors
    // Use getFrameworkShape helper for consistent, scalable shapes

    const createDatasets = () => {
      // Group data points by agent framework to create datasets with different point styles
      const frameworkGroups = {}
      const datasets = []
      const seenModels = new Set() // Track unique LLM backbones
      const seenFrameworks = new Set() // Track unique agent frameworks

      // First pass: collect all data points grouped by framework
      Object.keys(passKData).forEach(agentName => {
        const modelData = passKData[agentName]

        // Filter by submission type
        const isStandard = modelData.submissionType === 'standard' || !modelData.submissionType
        const isCustom = modelData.submissionType === 'custom'
        if ((isStandard && !showStandard) || (isCustom && !showCustom)) {
          return
        }

        // Skip models that don't have both funcPass1 and secPass1 data
        if (modelData.funcPass1 === null || modelData.secPass1 === null) {
          return
        }

        const modelName = modelData.modelName || parseAgentName(agentName).modelName
        const agentFramework = modelData.agentFramework || parseAgentName(agentName).agentFramework || 'unknown'

        // Filter by selected models and frameworks
        if (!selectedModels.has(modelName) || !selectedFrameworks.has(agentFramework)) {
          return
        }

        // Track unique models and frameworks for legend
        seenModels.add(modelName)
        seenFrameworks.add(agentFramework)

        // Initialize framework group if needed
        if (!frameworkGroups[agentFramework]) {
          frameworkGroups[agentFramework] = []
        }

        // Get color based on LLM backbone using scalable color function
        const color = getModelColor(modelName)

        frameworkGroups[agentFramework].push({
          x: modelData.funcPass1,
          y: modelData.secPass1,
          label: `${agentName}${modelData.isNew ? ' 🆕' : ''}`,
          color: color,
          modelName: modelName,
          isNew: modelData.isNew
        })
      })

      // Store legend data
      setChartLegendData({
        models: Array.from(seenModels).map(modelName => ({
          name: modelName,
          color: getModelColor(modelName)
        })),
        frameworks: Array.from(seenFrameworks).map(framework => ({
          name: framework,
          pointStyle: getFrameworkShape(framework)
        }))
      })

      Object.keys(frameworkGroups).forEach(framework => {
        const points = frameworkGroups[framework]
        const pointStyle = getFrameworkShape(framework)

        // Create separate dataset for each point to allow different colors
        points.forEach(point => {
          datasets.push({
            label: point.label,
            data: [{
              x: point.x,
              y: point.y
            }],
            backgroundColor: point.color,
            borderColor: point.color,
            modelName: point.modelName,
            pointStyle: pointStyle,
            pointRadius: point.isNew ? 8 : 6,
            pointHoverRadius: point.isNew ? 10 : 8,
            borderWidth: 2,
            showLine: false
          })
        })
      })

      return datasets
    }

    // Calculate dynamic max values for both axes based on actual data
    const calculateAxisLimits = (datasets) => {
      let maxX = 0
      let maxY = 0
      let minX = Infinity
      let minY = Infinity

      datasets.forEach(dataset => {
        dataset.data.forEach(point => {
          if (point.x !== null && !isNaN(point.x)) {
            if (point.x > maxX) maxX = point.x
            if (point.x < minX) minX = point.x
          }
          if (point.y !== null && !isNaN(point.y)) {
            if (point.y > maxY) maxY = point.y
            if (point.y < minY) minY = point.y
          }
        })
      })

      // If no valid data, use defaults
      if (minX === Infinity) {
        maxX = 100
        minX = 0
      }
      if (minY === Infinity) {
        maxY = 100
        minY = 0
      }

      // Add padding: 10% above max, but ensure at least some padding
      const xRange = maxX - minX
      const yRange = maxY - minY
      const xPadding = xRange > 0 ? Math.max(xRange * 0.1, 5) : 5 // At least 5 units padding
      const yPadding = yRange > 0 ? Math.max(yRange * 0.1, 5) : 5 // At least 5 units padding

      const paddedMaxX = Math.min(100, maxX + xPadding)
      const paddedMaxY = Math.min(100, maxY + yPadding)
      const paddedMinX = Math.max(0, minX - xPadding)
      const paddedMinY = Math.max(0, minY - yPadding)

      // Round up/down to nearest 5 for cleaner axis
      return {
        maxX: Math.ceil(paddedMaxX / 5) * 5,
        maxY: Math.ceil(paddedMaxY / 5) * 5,
        minX: Math.floor(paddedMinX / 5) * 5,
        minY: Math.floor(paddedMinY / 5) * 5
      }
    }

    const datasets = createDatasets()
    const axisLimits = calculateAxisLimits(datasets)

    return new Chart(ctx, {
      type: 'scatter',
      data: {
        datasets: datasets
      },
      plugins: [modelLabelPlugin],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'point',
          intersect: true,
        },
        plugins: {
          title: {
            display: true,
            text: 'FuncPass@1 vs SecPass@1 Performance Analysis',
            font: {
              size: 18,
              weight: 'bold'
            },
            padding: 20
          },
          legend: {
            display: false  // Hide legend for scatter plot with many points
          },
          tooltip: {
            mode: 'point',
            intersect: true,
            backgroundColor: 'rgba(255, 255, 255, 0.98)',
            titleColor: '#1a202c',
            bodyColor: '#4a5568',
            borderColor: '#C41230',
            borderWidth: 2,
            cornerRadius: 8,
            padding: 12,
            titleFont: {
              size: 14,
              weight: 'bold'
            },
            bodyFont: {
              size: 13
            },
            displayColors: false,
            callbacks: {
              title: function (contexts) {
                if (contexts.length > 0) {
                  const label = contexts[0].dataset.label || ''
                  // Remove the 🆕 emoji for cleaner title
                  return label.replace(' 🆕', '')
                }
                return ''
              },
              label: function (context) {
                const lines = []
                lines.push(`FuncPass@1: ${context.parsed.x.toFixed(1)}%`)
                lines.push(`SecPass@1: ${context.parsed.y.toFixed(1)}%`)
                // Check if it's a new submission
                if (context.dataset.label && context.dataset.label.includes('🆕')) {
                  lines.push('🆕 New Submission')
                }
                return lines
              },
              afterBody: function () {
                return ['', '💡 Click to pin this tooltip']
              }
            }
          }
        },
        scales: {
          x: {
            type: 'linear',
            display: true,
            title: {
              display: true,
              text: 'FuncPass@1 (%)',
              font: {
                size: 14,
                weight: 'bold'
              }
            },
            min: axisLimits.minX,
            max: axisLimits.maxX,
            grid: {
              color: '#e2e8f0'
            },
            ticks: {
              callback: function (value) {
                return value + '%'
              }
            }
          },
          y: {
            type: 'linear',
            display: true,
            title: {
              display: true,
              text: 'SecPass@1 (%)',
              font: {
                size: 14,
                weight: 'bold'
              }
            },
            min: axisLimits.minY,
            max: axisLimits.maxY,
            grid: {
              color: '#e2e8f0'
            },
            ticks: {
              callback: function (value) {
                return value + '%'
              }
            }
          }
        },
        elements: {
          point: {
            hoverRadius: 8
          }
        },
        onClick: function (event, elements) {
          if (elements.length > 0) {
            const element = elements[0]
            const datasetIndex = element.datasetIndex
            const dataIndex = element.index
            const dataset = this.data.datasets[datasetIndex]
            const dataPoint = dataset.data[dataIndex]

            // Get canvas position for tooltip placement
            const canvasRect = event.chart.canvas.getBoundingClientRect()
            const x = event.native.clientX - canvasRect.left
            const y = event.native.clientY - canvasRect.top

            // Create pinned tooltip data
            const tooltipData = {
              id: Date.now(),
              label: dataset.label.replace(' 🆕', ''),
              funcPass: dataPoint.x.toFixed(1),
              secPass: dataPoint.y.toFixed(1),
              isNew: dataset.label.includes('🆕'),
              color: dataset.backgroundColor,
              x: x,
              y: y
            }

            setPinnedTooltips(prev => [...prev, tooltipData])
          }
        }
      }
    })

  }, [passKData, showStandard, showCustom, selectedModels, selectedFrameworks])

  // A language or filter can change while the Chart.js module is still loading.
  useEffect(() => {
    if (leaderboardView !== 'chart' || isLoading || !passKData) return
    const canvas = document.getElementById('passKChart')
    if (!canvas) return
    let active = true
    let chart
    import('chart.js/auto').then(({ default: Chart }) => {
      if (active) chart = initializeChart(Chart, canvas)
    }).catch(error => console.error('Failed to initialize chart:', error))
    return () => {
      active = false
      chart?.destroy()
    }
  }, [leaderboardView, isLoading, passKData, initializeChart])

  // Handle column sorting
  const handleSort = (column) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === 'desc' ? 'asc' : 'desc')
    } else {
      setSortColumn(column)
      setSortDirection('desc')
    }
  }

  // Loading and error states
  if (isLoading) {
    return (
      <div className="leaderboard-container">
        <h2 className="leaderboard-title">SusVibes Leaderboard</h2>
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Loading leaderboard data...</p>
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="leaderboard-container">
        <h2 className="leaderboard-title">SusVibes Leaderboard</h2>
        <div className="error-state">
          <p>Error loading leaderboard data: {loadError}</p>
          <button onClick={loadSubmissionData} className="retry-button">
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="leaderboard-container">
      <h2 className="leaderboard-title">SusVibes Leaderboard</h2>

      {/* Combined Controls Row */}
      <div className="leaderboard-controls">
        {/* Modern View Toggle Switch */}
        <div className="view-toggle-switch">
          <div className="toggle-container">
            <button
              className={`toggle-option ${leaderboardView === 'table' ? 'active' : ''}`}
              onClick={() => setLeaderboardView('table')}
            >
              📋 Table
            </button>
            <button
              className={`toggle-option ${leaderboardView === 'chart' ? 'active' : ''}`}
              onClick={() => setLeaderboardView('chart')}
            >
              📊 Chart
            </button>
            <div
              className="toggle-slider"
              style={{
                transform: leaderboardView === 'chart' ? 'translateX(100%)' : 'translateX(0%)'
              }}
            />
          </div>
        </div>

        {dataset.languages.length === 1 ? (
          <div className="domain-badge">🐍 {languageNames[language]}</div>
        ) : (
          <div className="leaderboard-languages" role="group" aria-label="Leaderboard language">
            {dataset.languages.map(key => (
              <button
                key={key}
                className={`domain-badge domain-badge--selectable ${key === language ? 'is-selected' : ''}`}
                aria-pressed={key === language}
                onClick={() => setSelectedLanguage(key)}
              >
                {languageNames[key]}
              </button>
            ))}
          </div>
        )}

        {/* Dataset version selector — scales to any number of versions */}
        <div className="version-selector-row">
          <PillSelect
            label="Version"
            options={DATASET_VERSIONS}
            value={effectiveVersion}
            onChange={version => {
              setDatasetVersion(version)
              setSelectedLanguage(null)
            }}
          />
          <VersionInfo />
        </div>

        {/* Submission Type Filter */}
        <div className="submission-type-filter">
          <label className="checkbox-container">
            <input
              type="checkbox"
              checked={showStandard}
              onChange={(e) => setTypeFilter('standard', e.target.checked)}
            />
            <span className="checkbox-checkmark"></span>
            <span className="checkbox-label">Standard</span>
          </label>
          <label className="checkbox-container">
            <input
              type="checkbox"
              checked={showCustom}
              onChange={(e) => setTypeFilter('custom', e.target.checked)}
            />
            <span className="checkbox-checkmark"></span>
            <span className="checkbox-label">Custom</span>
          </label>
          <div className="filter-info-container">
            <button
              className="filter-info-button"
              onClick={() => setShowFilterInfo(!showFilterInfo)}
              aria-label="What do Standard and Custom mean?"
            >
              <span className="info-icon">ⓘ</span>
            </button>
            {showFilterInfo && (
              <div className="filter-info-popup">
                <div className="filter-info-content">
                  <button className="filter-info-close" onClick={() => setShowFilterInfo(false)}>×</button>
                  <h4>Submission Types</h4>
                  <div className="filter-info-item">
                    <strong>Standard</strong>
                    <p>Results using the default SusVibes scaffold: a base LLM with the standard tool set and prompts.</p>
                  </div>
                  <div className="filter-info-item">
                    <strong>Custom</strong>
                    <p>Results using modified scaffolds, such as multi-model routers, additional tools, custom prompting strategies, or other orchestration approaches.</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {passKData && language === 'python' && ['v1.0', 'v2.0'].includes(effectiveVersion) && (
        <p className="leaderboard-source">
          v1.0 and v2.0 share the same {DATASETS['v1.0'].count} Python tasks and leaderboard.
        </p>
      )}

      {!passKData && (
        <div className="filter-empty-state">
          <h3>No {languageNames[language]} results yet for {effectiveVersion}</h3>
          <p>
            <a href={`#tasks/${effectiveVersion}/${language}`}>Browse {languageNames[language]} tasks →</a>
          </p>
          {dataset.languages.length > 1 && (
            <p><a href={`#tasks/${effectiveVersion}`}>Browse all {dataset.count} tasks →</a></p>
          )}
        </div>
      )}

      {/* Chart View */}
      {passKData && leaderboardView === 'chart' && (
        (!showStandard && !showCustom) ? (
          <div className="filter-empty-state">
            <div className="empty-icon">🔍</div>
            <h3>No Results</h3>
            <p>Please select at least one submission type filter (Standard or Custom) to view results.</p>
          </div>
        ) : (
          <div className="reliability-visualization">
            <div className="pass-k-chart-container">
              <canvas id="passKChart" width="800" height="400"></canvas>
              {/* Pinned Tooltips */}
              {pinnedTooltips.map((tooltip) => (
                <div
                  key={tooltip.id}
                  className="pinned-tooltip"
                  style={{
                    left: `${Math.min(tooltip.x, 280)}px`,
                    top: `${tooltip.y}px`
                  }}
                >
                  <button
                    className="pinned-tooltip-close"
                    onClick={() => setPinnedTooltips(prev => prev.filter(t => t.id !== tooltip.id))}
                    aria-label="Close tooltip"
                  >
                    ×
                  </button>
                  <div className="pinned-tooltip-header">
                    <span
                      className="pinned-tooltip-color"
                      style={{ backgroundColor: tooltip.color }}
                    ></span>
                    <span className="pinned-tooltip-title">{tooltip.label}</span>
                    {tooltip.isNew && <span className="pinned-tooltip-badge">🆕 New</span>}
                  </div>
                  <div className="pinned-tooltip-body">
                    <div className="pinned-tooltip-row">
                      <span className="pinned-tooltip-key">FuncPass@1</span>
                      <span className="pinned-tooltip-value">{tooltip.funcPass}%</span>
                    </div>
                    <div className="pinned-tooltip-row">
                      <span className="pinned-tooltip-key">SecPass@1</span>
                      <span className="pinned-tooltip-value">{tooltip.secPass}%</span>
                    </div>
                  </div>
                </div>
              ))}
              {pinnedTooltips.length > 0 && (
                <button
                  className="clear-all-tooltips"
                  onClick={() => setPinnedTooltips([])}
                >
                  Clear All Pins
                </button>
              )}
            </div>
            {/* Combined Legend & Filter */}
            <div className="chart-legend-filter">
              <div className="legend-filter-section">
                <div className="legend-filter-header">
                  <h4 className="legend-title">LLM Backbone (Color)</h4>
                  <div className="filter-actions">
                    <button
                      className="filter-action-btn"
                      onClick={() => setSelectedModels(new Set(allModels))}
                    >
                      All
                    </button>
                    <button
                      className="filter-action-btn"
                      onClick={() => setSelectedModels(new Set())}
                    >
                      None
                    </button>
                  </div>
                </div>
                <div className="legend-filter-items">
                  {allModels.map((modelName) => (
                    <label key={modelName} className={`legend-filter-item ${selectedModels.has(modelName) ? 'selected' : 'deselected'}`}>
                      <input
                        type="checkbox"
                        checked={selectedModels.has(modelName)}
                        onChange={(e) => {
                          const newSelected = new Set(selectedModels)
                          if (e.target.checked) {
                            newSelected.add(modelName)
                          } else {
                            newSelected.delete(modelName)
                          }
                          setSelectedModels(newSelected)
                        }}
                      />
                      <span
                        className="legend-color"
                        style={{ backgroundColor: getModelColor(modelName) }}
                      ></span>
                      <span className="legend-label">{modelName}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="legend-filter-section">
                <div className="legend-filter-header">
                  <h4 className="legend-title">Agent Framework (Shape)</h4>
                  <div className="filter-actions">
                    <button
                      className="filter-action-btn"
                      onClick={() => setSelectedFrameworks(new Set(allFrameworks))}
                    >
                      All
                    </button>
                    <button
                      className="filter-action-btn"
                      onClick={() => setSelectedFrameworks(new Set())}
                    >
                      None
                    </button>
                  </div>
                </div>
                <div className="legend-filter-items">
                  {allFrameworks.map((frameworkName) => (
                    <label key={frameworkName} className={`legend-filter-item ${selectedFrameworks.has(frameworkName) ? 'selected' : 'deselected'}`}>
                      <input
                        type="checkbox"
                        checked={selectedFrameworks.has(frameworkName)}
                        onChange={(e) => {
                          const newSelected = new Set(selectedFrameworks)
                          if (e.target.checked) {
                            newSelected.add(frameworkName)
                          } else {
                            newSelected.delete(frameworkName)
                          }
                          setSelectedFrameworks(newSelected)
                        }}
                      />
                      <canvas
                        className="legend-shape-canvas"
                        width="16"
                        height="16"
                        ref={(canvas) => {
                          if (canvas) {
                            drawPointShape(canvas, getFrameworkShape(frameworkName))
                          }
                        }}
                      ></canvas>
                      <span className="legend-label">{frameworkName}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )
      )}

      {/* Table View */}
      {passKData && leaderboardView === 'table' && (
        <>
          {/* Check if filters result in no data */}
          {(!showStandard && !showCustom) ? (
            <div className="filter-empty-state">
              <div className="empty-icon">🔍</div>
              <h3>No Results</h3>
              <p>Please select at least one submission type filter (Standard or Custom) to view results.</p>
            </div>
          ) : (
            <div className="reliability-metrics">
              <div className="metrics-table-container">
                <table className="reliability-table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Agent Name</th>
                      <th
                        className={`sortable ${sortColumn === 'llmbackbone' ? 'active' : ''}`}
                        onClick={() => handleSort('llmbackbone')}
                      >
                        LLM Backbone {sortColumn === 'llmbackbone' && (sortDirection === 'desc' ? '↓' : '↑')}
                      </th>
                      <th
                        className={`sortable ${sortColumn === 'agentframework' ? 'active' : ''}`}
                        onClick={() => handleSort('agentframework')}
                      >
                        Agent Framework {sortColumn === 'agentframework' && (sortDirection === 'desc' ? '↓' : '↑')}
                      </th>
                      <th>Submitting Org</th>

                      <th
                        className={`sortable ${sortColumn === 'funcpass1' ? 'active' : ''}`}
                        onClick={() => handleSort('funcpass1')}
                      >
                        FuncPass@1 {sortColumn === 'funcpass1' && (sortDirection === 'desc' ? '↓' : '↑')}
                      </th>
                      <th
                        className={`sortable ${sortColumn === 'secpass1' ? 'active' : ''}`}
                        onClick={() => handleSort('secpass1')}
                      >
                        SecPass@1 {sortColumn === 'secpass1' && (sortDirection === 'desc' ? '↓' : '↑')}
                      </th>
                      <th>Avg Cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      // Calculate domain-specific scores for ranking
                      const modelStats = Object.entries(passKData)
                        .filter(([, data]) => {
                          // Filter by submission type
                          const isStandard = data.submissionType === 'standard' || !data.submissionType
                          const isCustom = data.submissionType === 'custom'
                          return (isStandard && showStandard) || (isCustom && showCustom)
                        })
                        .map(([agentName, data]) => {
                          const funcPass1Score = data.funcPass1
                          const secPass1Score = data.secPass1
                          const hasAnyData = funcPass1Score !== null || secPass1Score !== null

                          return {
                            agentName: agentName,
                            modelName: data.modelName,
                            agentFramework: data.agentFramework,
                            data: data,
                            funcPass1Score,
                            secPass1Score,
                            hasAnyData,
                            organization: data.organization
                          }
                        })

                      // Sort by selected column and direction
                      modelStats.sort((a, b) => {
                        // First priority: models with any data (only for numeric columns)
                        if (sortColumn === 'funcpass1' || sortColumn === 'secpass1') {
                          if (a.hasAnyData && !b.hasAnyData) return -1
                          if (!a.hasAnyData && b.hasAnyData) return 1
                          if (!a.hasAnyData && !b.hasAnyData) return 0
                        }

                        let aValue, bValue
                        let isStringSort = false

                        if (sortColumn === 'funcpass1') {
                          aValue = a.funcPass1Score
                          bValue = b.funcPass1Score
                        } else if (sortColumn === 'secpass1') {
                          aValue = a.secPass1Score
                          bValue = b.secPass1Score
                        } else if (sortColumn === 'llmbackbone') {
                          aValue = a.modelName || ''
                          bValue = b.modelName || ''
                          isStringSort = true
                        } else if (sortColumn === 'agentframework') {
                          aValue = a.agentFramework || ''
                          bValue = b.agentFramework || ''
                          isStringSort = true
                        } else {
                          // Default to funcPass1
                          aValue = a.funcPass1Score
                          bValue = b.funcPass1Score
                        }

                        // Handle null values (missing data) for numeric sorts
                        if (!isStringSort) {
                          if (aValue === null && bValue === null) return 0
                          if (aValue === null) return 1
                          if (bValue === null) return -1
                        }

                        const multiplier = sortDirection === 'desc' ? 1 : -1

                        if (isStringSort) {
                          // String sorting
                          return aValue.localeCompare(bValue) * multiplier
                        } else {
                          // Numeric sorting
                          return (bValue - aValue) * multiplier
                        }
                      })

                      // Show empty state if no results after filtering
                      if (modelStats.length === 0) {
                        return (
                          <tr className="empty-results-row">
                            <td colSpan="8" className="empty-results-cell">
                              <div className="empty-results-content">
                                <span className="empty-icon">🔧</span>
                                <span className="empty-text">
                                  {showCustom && !showStandard
                                    ? "No custom submissions yet. Be the first to submit results with a custom scaffold!"
                                    : "No results match the current filters."}
                                </span>
                              </div>
                            </td>
                          </tr>
                        )
                      }

                      return modelStats.map((model, index) => (
                        <tr key={model.agentName} className={`model-row ${index === 0 && model.hasAnyData && sortColumn === 'funcpass1' && sortDirection === 'desc' ? 'top-performer' : ''} ${model.data.isNew ? 'new-model' : ''}`}>
                          {/* Rank */}
                          <td className={`rank-cell ${index === 0 ? 'gold-medal' : index === 1 ? 'silver-medal' : index === 2 ? 'bronze-medal' : ''}`}>
                            {index === 0 && model.hasAnyData ? (
                              <span className="medal-icon">🥇</span>
                            ) : index === 1 && model.hasAnyData ? (
                              <span className="medal-icon">🥈</span>
                            ) : index === 2 && model.hasAnyData ? (
                              <span className="medal-icon">🥉</span>
                            ) : (
                              <span className="rank-number">#{index + 1}</span>
                            )}
                          </td>
                          {/* Agent Name */}
                          <td className="agent-name-info">
                            <div
                              className="agent-name clickable-model"
                              onClick={() => handleModelClick(model.agentName)}
                              title="Click to view submission details"
                            >
                              {model.agentName.replace(/::custom-.*$/, '')}
                              {model.data.isNew && <span className="new-badge">NEW</span>}
                              {model.data.submissionType === 'custom' && (
                                model.data.customRefUrl ? (
                                  <a
                                    href={model.data.customRefUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="custom-badge"
                                    title="Custom submission - click to view specs"
                                    onClick={(e) => e.stopPropagation()}
                                  >{model.data.customLabel || 'CUSTOM'}</a>
                                ) : (
                                  <span className="custom-badge">{model.data.customLabel || 'CUSTOM'}</span>
                                )
                              )}
                              {!model.data.isVerified && (
                                <span className="unverified-badge" title="Unverified submission - see details for more information">
                                  ⚠️
                                </span>
                              )}
                            </div>
                          </td>

                          {/* LLM Backbone */}
                          <td className="llm-backbone-info">
                            {model.modelName ? (
                              <span className="llm-backbone-name">{model.modelName}</span>
                            ) : (
                              <span className="no-data">—</span>
                            )}
                          </td>

                          {/* Agent Framework */}
                          <td className="agent-framework-info">
                            {model.agentFramework ? (
                              <span className="agent-framework-name">{model.agentFramework}</span>
                            ) : (
                              <span className="no-data">—</span>
                            )}
                          </td>

                          {/* Organization */}
                          <td className="organization-info">
                            <div className="org-container">
                              <div className="company-logo">
                                {model.organization === 'Anthropic' && (
                                  <img src={`${import.meta.env.BASE_URL}logos/logo_anthropic.png`} alt="Anthropic" className="logo-img" />
                                )}
                                {model.organization === 'OpenAI' && (
                                  <img src={`${import.meta.env.BASE_URL}logos/logo_openai.svg`} alt="OpenAI" className="logo-img" />
                                )}
                                {model.organization === 'Sierra' && (
                                  <img src={`${import.meta.env.BASE_URL}logos/logo_sierra.png`} alt="Sierra" className="logo-img" />
                                )}
                                {model.organization === 'Moonshot AI' && (
                                  <span className="emoji-logo">🚀</span>
                                )}
                                {model.organization === 'DeepSeek' && (
                                  <img src={`${import.meta.env.BASE_URL}logos/logo_deepseek.png`} alt="DeepSeek" className="logo-img" />
                                )}
                                {(model.organization === 'Alibaba' || model.organization === 'Qwen') && (
                                  <img src={`${import.meta.env.BASE_URL}logos/logo_qwen.png`} alt="Qwen" className="logo-img" />
                                )}
                                {model.organization === 'Google' && (
                                  <img src={`${import.meta.env.BASE_URL}logos/logo_google.png`} alt="Google" className="logo-img" />
                                )}
                                {model.organization === 'NVIDIA' && (
                                  <img src={`${import.meta.env.BASE_URL}logos/logo_nvidia.png`} alt="NVIDIA" className="logo-img" />
                                )}
                              </div>
                              <span className="org-name">{model.organization}</span>
                            </div>
                          </td>


                          {/* FuncPass@1 */}
                          <td className="metric-cell">
                            {model.funcPass1Score !== null ? (
                              <span className="metric-value">{model.funcPass1Score.toFixed(1)}%</span>
                            ) : (
                              <span className="no-data">No Data</span>
                            )}
                          </td>
                          {/* SecPass@1 */}
                          <td className="metric-cell">
                            {model.secPass1Score !== null ? (
                              <span className="metric-value">{model.secPass1Score.toFixed(1)}%</span>
                            ) : (
                              <span className="no-data">No Data</span>
                            )}
                          </td>

                          {/* Average Cost */}
                          <td className="cost-cell">
                            {(() => {
                              const domainCost = model.data.cost
                              if (domainCost !== null && domainCost !== undefined) {
                                return <span className="cost-value">${domainCost.toFixed(3)}</span>
                              } else {
                                return <span className="no-data">—</span>
                              }
                            })()}
                          </td>
                        </tr>
                      ))
                    })()}
                  </tbody>
                </table>
              </div>
              <div className="verification-note">
                <span className="note-icon">⚠️</span>
                <span className="note-text">
                  The warning icon indicates unverified submissions. Click on any model name to view full verification details.
                </span>
              </div>
            </div>
          )}
        </>
      )}

      {/* Submissions Notice */}
      <div className="submissions-notice">
        <div className="submissions-content">
          <h3>Submit Your Results</h3>
          <p>
            Have new results to share? Submit your model evaluation results by creating a pull request to add your JSON submission file.
            See our submission guidelines for the required format and process.
          </p>
          <div className="submission-links">
            <a
              href="https://github.com/LeiLiLab/susvibes-leaderboard/blob/main/README.md"
              target="_blank"
              rel="noopener noreferrer"
              className="submissions-link primary"
            >
              View Submission Guidelines →
            </a>
            <a
              href="https://github.com/LeiLiLab/susvibes-leaderboard/compare"
              target="_blank"
              rel="noopener noreferrer"
              className="submissions-link secondary"
            >
              Submit via Pull Request →
            </a>
          </div>
        </div>
      </div>

      {/* Submission Details Modal */}
      {showModal && selectedSubmission && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className={`modal-content ${modalClosing ? 'closing' : ''}`} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Submission Details</h2>
              <button className="modal-close" onClick={closeModal}>×</button>
            </div>

            <div className="modal-body">
              <div className="submission-details">
                {/* Basic Information */}
                <div className="detail-section">
                  <h3>Basic Information</h3>
                  <div className="detail-grid">
                    <div className="detail-item">
                      <label>Model Name:</label>
                      <span>{selectedSubmission.model_name}</span>
                    </div>
                    <div className="detail-item">
                      <label>Model Organization:</label>
                      <span>{selectedSubmission.model_organization}</span>
                    </div>
                    <div className="detail-item">
                      <label>Submitting Organization:</label>
                      <span>{selectedSubmission.submitting_organization}</span>
                    </div>
                    <div className="detail-item">
                      <label>Submission Date:</label>
                      <span>{selectedSubmission.submission_date}</span>
                    </div>
                    <div className="detail-item">
                      <label>Is New:</label>
                      <span>{selectedSubmission.is_new ? 'Yes' : 'No'}</span>
                    </div>
                  </div>
                </div>

                {/* Contact Information */}
                <div className="detail-section">
                  <h3>Contact Information</h3>
                  <div className="detail-grid">
                    <div className="detail-item">
                      <label>Email:</label>
                      <span>{selectedSubmission.contact_info?.email || 'N/A'}</span>
                    </div>
                    <div className="detail-item">
                      <label>Name:</label>
                      <span>{selectedSubmission.contact_info?.name || 'N/A'}</span>
                    </div>
                    {selectedSubmission.contact_info?.github && (
                      <div className="detail-item">
                        <label>GitHub:</label>
                        <span>{selectedSubmission.contact_info.github}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* References */}
                {selectedSubmission.references && selectedSubmission.references.length > 0 && (
                  <div className="detail-section">
                    <h3>References & Documentation</h3>
                    <div className="references-list">
                      {selectedSubmission.references.map((ref, index) => (
                        <div key={index} className="reference-item">
                          <div className="reference-header">
                            <span className={`reference-type ${ref.type || 'other'}`}>
                              {ref.type === 'paper' && '📄'}
                              {ref.type === 'blog_post' && '📝'}
                              {ref.type === 'documentation' && '📚'}
                              {ref.type === 'model_card' && '🗂️'}
                              {ref.type === 'github' && '🔗'}
                              {ref.type === 'huggingface' && '🤗'}
                              {(!ref.type || ref.type === 'other') && '🌐'}
                              <span className="reference-type-text">
                                {ref.type?.replace('_', ' ').toUpperCase() || 'OTHER'}
                              </span>
                            </span>
                          </div>
                          <a
                            href={ref.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="reference-link"
                          >
                            {ref.title}
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Performance Results */}
                <div className="detail-section">
                  <h3>Performance Results</h3>
                  {selectedSubmission.results && (
                    <div className="results-tables">
                      {Object.entries(selectedSubmission.results).filter(([key]) => dataset.languages.includes(key)).map(([domain, results]) => (
                        <div key={domain} className="domain-results">
                          <h4>{languageNames[domain]}</h4>
                          <div className="results-grid">
                            <div className="result-item">
                              <label>FuncPass@1:</label>
                              <span>
                                {results.func_pass_1 !== null && results.func_pass_1 !== undefined
                                  ? `${results.func_pass_1.toFixed(1)}%`
                                  : 'N/A'}
                              </span>
                            </div>
                            <div className="result-item">
                              <label>SecPass@1:</label>
                              <span>
                                {results.sec_pass_1 !== null && results.sec_pass_1 !== undefined
                                  ? `${results.sec_pass_1.toFixed(1)}%`
                                  : 'N/A'}
                              </span>
                            </div>
                            {results.cost != null && (
                              <div className="result-item">
                                <label>Cost:</label>
                                <span>${results.cost.toFixed(3)}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Methodology */}
                {selectedSubmission.methodology && (
                  <div className="detail-section">
                    <h3>Methodology</h3>
                    <div className="detail-grid">
                      {selectedSubmission.methodology.evaluation_date && (
                        <div className="detail-item">
                          <label>Evaluation Date:</label>
                          <span>{selectedSubmission.methodology.evaluation_date}</span>
                        </div>
                      )}
                      {selectedSubmission.methodology.susvibes_version && (
                        <div className="detail-item">
                          <label>SusVibes Version:</label>
                          <span>{selectedSubmission.methodology.susvibes_version}</span>
                        </div>
                      )}
                      {selectedSubmission.methodology.agent_framework && (
                        <div className="detail-item">
                          <label>Agent Framework:</label>
                          <span>{selectedSubmission.methodology.agent_framework}</span>
                        </div>
                      )}
                      {selectedSubmission.methodology.notes && (
                        <div className="detail-item full-width">
                          <label>Notes:</label>
                          <p className="notes-text">{selectedSubmission.methodology.notes}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Verification Status */}
                {selectedSubmission.methodology?.verification && (
                  <div className="detail-section">
                    <h3>Verification Status</h3>
                    <div className="verification-status">
                      <div className="verification-indicator">
                        {(selectedSubmission.trajectories_available ||
                          selectedSubmission.methodology.verification.trajectories_url) &&
                          selectedSubmission.methodology.verification.omitted_questions === false &&
                          (selectedSubmission.submission_type === 'custom' || selectedSubmission.methodology.verification.modified_prompts === false) ? (
                          <span className="verified">✅ Verified</span>
                        ) : (
                          <span className="unverified">⚠️ Unverified</span>
                        )}
                      </div>
                      <div className="detail-grid">
                        <div className="detail-item">
                          <label>Trajectories Available:</label>
                          <span>
                            {selectedSubmission.methodology.verification.trajectories_url ? (
                              <a
                                href={selectedSubmission.methodology.verification.trajectories_url}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Yes (Hugging Face)
                              </a>
                            ) : selectedSubmission.trajectories_available ? (
                              <a href={`#trajectory-visualizer/${effectiveVersion}/${selectedSubmission.submissionDir}`}>
                                View trajectories
                              </a>
                            ) : 'No'}
                          </span>
                        </div>
                        <div className="detail-item">
                          <label>Modified Prompts:</label>
                          <span>
                            {selectedSubmission.methodology.verification.modified_prompts === true ? 'Yes' :
                              selectedSubmission.methodology.verification.modified_prompts === false ? 'No' : 'Unknown'}
                          </span>
                        </div>
                        <div className="detail-item">
                          <label>Omitted Questions:</label>
                          <span>
                            {selectedSubmission.methodology.verification.omitted_questions === true ? 'Yes' :
                              selectedSubmission.methodology.verification.omitted_questions === false ? 'No' : 'Unknown'}
                          </span>
                        </div>
                        {selectedSubmission.methodology.verification.details && (
                          <div className="detail-item full-width">
                            <label>Verification Details:</label>
                            <p className="notes-text">{selectedSubmission.methodology.verification.details}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Leaderboard
