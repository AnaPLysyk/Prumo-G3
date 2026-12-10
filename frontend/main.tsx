import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './compartilhado/App'
import './compartilhado/visual/sistema-de-design.css'
import './compartilhado/visual/identidade-visual.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
