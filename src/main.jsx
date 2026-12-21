import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import App from './App.jsx'

const root = document.getElementById('root')
const app = <StrictMode><App /></StrictMode>

// The overview and its leaderboard share the same prerendered HTML.
if (['', '#home', '#leaderboard'].includes(window.location.hash)) {
  hydrateRoot(root, app)
} else {
  createRoot(root).render(app)
}
