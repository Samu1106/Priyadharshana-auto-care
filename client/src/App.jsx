import { useEffect } from 'react'
import { BrowserRouter } from 'react-router-dom'
import useThemeStore from './store/themeStore';
import AppRouter from './routes/AppRouter'

function App() {
  const { theme } = useThemeStore();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  return (
    <BrowserRouter>
      <AppRouter />
    </BrowserRouter>
  )
}

export default App
