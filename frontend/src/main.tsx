import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { DesktopWidget } from './components/DesktopWidget'
import { WIDGET_TITLES } from './components/widgetLayout'
import type { WidgetId } from './components/widgetLayout'

// Desktop widget windows load the same page with #widget=<id>
const widgetId = new URLSearchParams(location.hash.slice(1)).get('widget')
const isWidget = widgetId !== null && widgetId in WIDGET_TITLES

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isWidget ? <DesktopWidget id={widgetId as WidgetId} /> : <App />}
  </StrictMode>,
)
