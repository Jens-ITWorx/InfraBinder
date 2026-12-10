import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { AuthProvider } from './auth/AuthContext'
import { AuthGate } from './auth/AuthGate'
import { initializeTheme } from './theme/theme'
import { ThemeProvider } from './theme/ThemeProvider'
import { AppErrorBoundary } from './app/AppErrorBoundary'
import { prepareServiceWorkerSecurityUpgrade } from './app/registerServiceWorker'

async function bootstrapApplication() {
  await prepareServiceWorkerSecurityUpgrade()
  initializeTheme()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AppErrorBoundary>
        <ThemeProvider>
          <AuthProvider>
            <AuthGate />
          </AuthProvider>
        </ThemeProvider>
      </AppErrorBoundary>
    </StrictMode>,
  )
}

void bootstrapApplication()
