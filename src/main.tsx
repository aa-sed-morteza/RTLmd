import { createRoot } from 'react-dom/client'
import '@fontsource-variable/vazirmatn'
import './styles/app.css'
import './styles/crepe.css'
import App from './App'

// Note: intentionally NOT wrapped in <StrictMode>. Its dev-only double-mount
// re-initialises the ProseMirror editor on the same DOM node, which is flaky.

createRoot(document.getElementById('root')!).render(<App />)
