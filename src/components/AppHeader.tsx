import { NavLink, useNavigate } from 'react-router-dom'
import { useAppContext } from '../context/AppContext'
import './AppHeader.css'

export default function AppHeader() {
  const { currentUser, logout } = useAppContext()
  const navigate = useNavigate()

  if (!currentUser) {
    return null
  }

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  return (
    <header className="app-header">
      <div
        className="app-header__brand"
        role="button"
        tabIndex={0}
        onClick={() => navigate('/main')}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            navigate('/main')
          }
        }}
      >
        <span className="app-header__logo">RiceBook</span>
        <span className="app-header__tagline">Connect. Share. Grow.</span>
      </div>
      <nav className="app-header__nav">
        <NavLink to="/main" className="app-header__link">
          Feed
        </NavLink>
        <NavLink to="/profile" className="app-header__link">
          Profile
        </NavLink>
      </nav>
      <div className="app-header__account">
        <img
          src={currentUser.avatar}
          alt={`${currentUser.displayName} avatar`}
          className="app-header__avatar"
        />
        <div className="app-header__info">
          <span className="app-header__name">{currentUser.displayName}</span>
          <button
            type="button"
            className="app-header__logout"
            onClick={handleLogout}
          >
            Log out
          </button>
        </div>
      </div>
    </header>
  )
}
