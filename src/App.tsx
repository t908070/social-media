import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppProvider, useAppContext } from './context/AppContext'
import './App.css'
import LandingPage from './pages/Landing/LandingPage'
import MainPage from './pages/Main/MainPage'
import ProfilePage from './pages/Profile/ProfilePage'
import Loader from './components/Loader'

function ProtectedRoute({ children }: { children: React.ReactElement }) {
  const { currentUser, loading } = useAppContext()

  if (loading) {
    return <Loader />
  }

  if (!currentUser) {
    return <Navigate to="/" replace />
  }

  return children
}

function AppRoutes() {
  const { loading } = useAppContext()

  if (loading) {
    return <Loader />
  }

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route
        path="/main"
        element={
          <ProtectedRoute>
            <MainPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  )
}

export default App
