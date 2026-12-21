import { StrictMode } from 'react'
import { hydrateRoot } from 'react-dom/client'
import AuraForge from './AuraForge'

hydrateRoot(document.getElementById('root'),
  <StrictMode>
    <AuraForge />
  </StrictMode>,
)
