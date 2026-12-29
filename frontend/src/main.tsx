import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/sofia-sans'
import '@fontsource-variable/sofia-sans-extra-condensed'
import { localeReady } from './i18n'
import './styles/globals.css'
import './styles/account.css'
import './styles/profile.css'
import './styles/dictionary.css'
import './styles/reviews.css'
import './styles/activity.css'
import './theme/theme.css'
import './styles/atlas.css'
import './styles/pages.css'
import './styles/palette.css'
import './styles/scripts.css'
import { startTheme } from './theme/theme'
import { startInstall } from './lib/install'
import App from './App'

startTheme()
startInstall()

void localeReady.then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
