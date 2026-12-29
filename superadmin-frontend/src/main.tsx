import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/sofia-sans'
import '@fontsource-variable/sofia-sans-extra-condensed'
import { localeReady } from './i18n'
import './styles/base.css'
import './styles/admin.css'
import './styles/audit.css'
import './theme/theme.css'
import './styles/palette.css'
import './styles/panel.css'
import './styles/security.css'
import './styles/scripts.css'
import './styles/login.css'
import { startTheme } from './theme/theme'
import App from './App'

startTheme()

void localeReady.then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
