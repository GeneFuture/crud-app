import 'react-toastify/dist/ReactToastify.css'

import { Routes, Route } from 'react-router'
import { ErrorBoundary } from 'react-error-boundary'
import { ToastContainer } from 'react-toastify'
import { TasksPage } from './pages/TasksPage.jsx'
import { APP_NAME } from './lib/constants.js'

const ERROR_FALLBACK_MESSAGE = 'Something went wrong. Please reload the page.'

/**
 * Error boundary fallback component.
 * Displays a degradation message and a Reload button.
 *
 * @param {{ resetErrorBoundary: () => void }} props
 */
function ErrorFallback({ resetErrorBoundary }) {
  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>{APP_NAME}</h1>
      </header>
      <main className="app-main">
        <div className="error-banner">
          <span>{ERROR_FALLBACK_MESSAGE}</span>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={resetErrorBoundary}
          >
            Reload
          </button>
        </div>
      </main>
    </div>
  )
}

/**
 * Root application component.
 * Wraps all routes in an ErrorBoundary and mounts the toast container.
 */
function App() {
  return (
    <ErrorBoundary FallbackComponent={ErrorFallback}>
      <Routes>
        <Route path="/" element={<TasksPage />} />
      </Routes>
      <ToastContainer position="bottom-right" />
    </ErrorBoundary>
  )
}

export default App
