import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppHeader from '../../components/AppHeader'
import { useAppContext } from '../../context/AppContext'
import './ProfilePage.css'

export default function ProfilePage() {
  const { currentUser, updateProfile, updateAvatar } = useAppContext()
  const navigate = useNavigate()
  
  // Simplified state management
  const [formData, setFormData] = useState({
    displayName: '',
    email: '',
    phone: '',
    zipcode: '',
    password: '',
    confirmPassword: ''
  })
  const [selectedAvatarFile, setSelectedAvatarFile] = useState<File | null>(null)
  const [selectedAvatar, setSelectedAvatar] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false)

  if (!currentUser) return null

  // Simplified validation logic
  const validate = () => {
    const newErrors: Record<string, string> = {}
    
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Enter a valid email address.'
    }
    if (formData.phone && !/^\d{3}-\d{3}-\d{4}$/.test(formData.phone)) {
      newErrors.phone = 'Phone number must match ###-###-####.'
    }
    if (formData.zipcode && !/^\d{5}(?:-\d{4})?$/.test(formData.zipcode)) {
      newErrors.zipcode = 'Zipcode must be 5 digits or #####-####.'
    }
    if (formData.password && formData.password.length < 6) {
      newErrors.password = 'Password should have at least 6 characters.'
    }
    if (formData.password && formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords must match.'
    }
    
    return newErrors
  }

  // Handle avatar upload separately
  const handleAvatarUpload = async () => {
    if (!selectedAvatarFile || isUploadingAvatar) return
    
    setIsUploadingAvatar(true)
    try {
      const success = await updateAvatar(selectedAvatarFile)
      if (success) {
        setMessage('Avatar updated successfully.')
        setSelectedAvatarFile(null)
        // Keep preview to show updated avatar
      } else {
        setMessage('Failed to update avatar. Please try again.')
      }
    } catch (error) {
      console.error('Error updating avatar:', error)
      setMessage('Failed to update avatar. Please try again.')
    } finally {
      setIsUploadingAvatar(false)
    }
  }

  // Simplified submit handling
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const validation = validate()
    setErrors(validation)
    
    if (Object.keys(validation).length) return

    const updates: Record<string, string> = {}
    if (formData.displayName.trim()) updates.displayName = formData.displayName.trim()
    if (formData.email.trim()) updates.email = formData.email.trim()
    if (formData.phone.trim()) updates.phone = formData.phone.trim()
    if (formData.zipcode.trim()) updates.zipcode = formData.zipcode.trim()

    if (Object.keys(updates).length || formData.password.trim()) {
      try {
        const success = await updateProfile(updates, formData.password.trim() || undefined)
        if (success) {
          setMessage('Profile updated successfully.')
          setFormData({
            displayName: '',
            email: '',
            phone: '',
            zipcode: '',
            password: '',
            confirmPassword: ''
          })
        } else {
          setMessage('Failed to update profile. Please try again.')
        }
      } catch (error) {
        console.error('Error updating profile:', error)
        setMessage('Failed to update profile. Please try again.')
      }
    } else {
      setMessage('You did not provide any changes to save.')
    }
  }

  return (
    <div className="app-shell">
      <AppHeader />
      <main className="profile-layout">
        <section className="profile-card card">
          <header className="profile-card__header">
            <div>
              <h2>Profile</h2>
              <p>Your RiceBook identity and contact details.</p>
            </div>
            <button
              type="button"
              className="button ghost"
              onClick={() => navigate('/main')}
            >
              Back to feed
            </button>
          </header>
          <div className="profile-card__grid">
            {/* Current Profile Display */}
            <div className="profile-card__summary">
              <div className="profile-card__avatar">
                <img src={selectedAvatar ?? currentUser.avatar} alt={currentUser.displayName} />
              </div>
              <p className="profile-card__name">{currentUser.displayName}</p>
              <p className="profile-card__username">
                Username: <span>@{currentUser.username}</span>
              </p>
              <ul className="profile-card__details">
                <li><span>Email</span><strong>{currentUser.email}</strong></li>
                <li><span>Phone</span><strong>{currentUser.phone}</strong></li>
                <li><span>Zipcode</span><strong>{currentUser.zipcode}</strong></li>
                <li><span>Password</span><strong>********</strong></li>
              </ul>
            </div>
            {/* Update Form */}
            <form className="profile-form" onSubmit={handleSubmit}>
              <fieldset>
                <legend>Update your details</legend>
                
                <label className="form-label">Display name</label>
                <input
                  type="text"
                  value={formData.displayName}
                  placeholder={currentUser.displayName}
                  onChange={(e) => setFormData({...formData, displayName: e.target.value})}
                />
                {errors.displayName && <p className="form-error">{errors.displayName}</p>}

                <label className="form-label">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  placeholder={currentUser.email}
                  onChange={(e) => setFormData({...formData, email: e.target.value})}
                />
                {errors.email && <p className="form-error">{errors.email}</p>}

                <label className="form-label">Phone</label>
                <input
                  type="text"
                  placeholder={currentUser.phone}
                  value={formData.phone}
                  onChange={(e) => setFormData({...formData, phone: e.target.value})}
                />
                {errors.phone && <p className="form-error">{errors.phone}</p>}

                <label className="form-label">Zipcode</label>
                <input
                  type="text"
                  placeholder={currentUser.zipcode}
                  value={formData.zipcode}
                  onChange={(e) => setFormData({...formData, zipcode: e.target.value})}
                />
                {errors.zipcode && <p className="form-error">{errors.zipcode}</p>}
              </fieldset>

              <fieldset>
                <legend>Security</legend>
                
                <label className="form-label">New password</label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({...formData, password: e.target.value})}
                  placeholder="Update your password"
                />
                {errors.password && <p className="form-error">{errors.password}</p>}

                <label className="form-label">Confirm password</label>
                <input
                  type="password"
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({...formData, confirmPassword: e.target.value})}
                  placeholder="Re-enter new password"
                />
                {errors.confirmPassword && <p className="form-error">{errors.confirmPassword}</p>}
              </fieldset>

              <fieldset>
                <legend>Avatar</legend>
                <label className="upload-button">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (!file) {
                        setSelectedAvatar(null)
                        setSelectedAvatarFile(null)
                        return
                      }
                      setSelectedAvatarFile(file)
                      const reader = new FileReader()
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          setSelectedAvatar(reader.result)
                        }
                      }
                      reader.readAsDataURL(file)
                    }}
                  />
                  Choose a new photo
                </label>
                {selectedAvatarFile && (
                  <div style={{ marginTop: '10px' }}>
                    <button
                      type="button"
                      className="button primary"
                      onClick={handleAvatarUpload}
                      disabled={isUploadingAvatar}
                    >
                      {isUploadingAvatar ? 'Uploading...' : 'Upload Avatar'}
                    </button>
                  </div>
                )}
                <p className="profile-form__hint">
                  Select an image and click "Upload Avatar" to update your profile picture.
                </p>
              </fieldset>

              {message && <p className="profile-form__message">{message}</p>}

              <button type="submit" className="button primary">
                Save changes
              </button>
            </form>
          </div>
        </section>
      </main>
    </div>
  )
}
