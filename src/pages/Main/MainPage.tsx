import { useEffect, useMemo, useState } from 'react'
import AppHeader from '../../components/AppHeader'
import { useAppContext } from '../../context/AppContext'
import './MainPage.css'

// Simplified date formatting
function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export default function MainPage() {
  const { currentUser, currentUserId, articles, following, updateHeadline, addArticle, addFollower, removeFollower } = useAppContext()

  // Simplified state management
  const [formData, setFormData] = useState({
    headline: currentUser?.headline || '',
    article: '',
    search: '',
    newFollower: ''
  })
  const [selectedImage, setSelectedImage] = useState<string | null>(null)

  useEffect(() => {
    if (currentUser) {
      setFormData(prev => ({ ...prev, headline: currentUser.headline }))
    }
  }, [currentUser])

  if (!currentUser || !currentUserId) return null

  // Simplified article filtering logic
  const filteredArticles = useMemo(() => {
    const search = formData.search.toLowerCase()
    const followingIds = following.filter(f => f.userId).map(f => f.userId as number)
    
    return articles.filter(article => {
      const inNetwork = article.userId === currentUserId || followingIds.includes(article.userId)
      const matchesSearch = !search || 
        article.author.toLowerCase().includes(search) ||
        article.body.toLowerCase().includes(search) ||
        article.title.toLowerCase().includes(search)
      return inNetwork && matchesSearch
    })
  }, [articles, currentUserId, following, formData.search])

  // Simplified event handlers
  const handleHeadlineSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (formData.headline.trim()) {
      updateHeadline(formData.headline.trim())
    }
  }

  const handleArticleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (formData.article.trim()) {
      addArticle(formData.article.trim())
      setFormData(prev => ({ ...prev, article: '' }))
      setSelectedImage(null)
    }
  }

  const handleAddFollower = (e: React.FormEvent) => {
    e.preventDefault()
    if (formData.newFollower.trim()) {
      addFollower(formData.newFollower.trim())
      setFormData(prev => ({ ...prev, newFollower: '' }))
    }
  }

  return (
    <div className="app-shell">
      <AppHeader />
      <main className="main-layout">
        <section className="main-content">
          {/* User Profile Section */}
          <section className="profile-summary card">
            <div className="profile-summary__avatar">
              <img src={currentUser.avatar} alt={currentUser.displayName} />
            </div>
            <div className="profile-summary__info">
              <h2>{currentUser.displayName}</h2>
              <p className="profile-summary__username">@{currentUser.username}</p>
              <p className="profile-summary__headline">{currentUser.headline}</p>
            </div>
            <form className="headline-form" onSubmit={handleHeadlineSubmit}>
              <label className="form-label">Update your status</label>
              <div className="headline-form__controls">
                <input
                  type="text"
                  value={formData.headline}
                  onChange={(e) => setFormData({...formData, headline: e.target.value})}
                  placeholder="What's on your mind today?"
                />
                <button type="submit" className="button primary" disabled={!formData.headline.trim()}>
                  Update
                </button>
              </div>
            </form>
          </section>

          {/* Article Composer Section */}
          <section className="composer card">
            <h3>Share something</h3>
            <form onSubmit={handleArticleSubmit} className="composer__form">
              <textarea
                value={formData.article}
                onChange={(e) => setFormData({...formData, article: e.target.value})}
                placeholder="Start typing your latest update..."
                rows={5}
              />
              <div className="composer__actions">
                <label className="upload-button">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      setSelectedImage(file ? file.name : null)
                    }}
                  />
                  Upload image
                </label>
                {selectedImage && <span className="composer__filename">{selectedImage}</span>}
                <div className="composer__cta">
                  <button
                    type="button"
                    className="button ghost"
                    onClick={() => {
                      setFormData({...formData, article: ''})
                      setSelectedImage(null)
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="button primary"
                    disabled={!formData.article.trim()}
                  >
                    Post
                  </button>
                </div>
              </div>
            </form>
          </section>

          {/* Articles Feed */}
          <section className="feed card">
            <div className="feed__header">
              <h3>Latest updates</h3>
              <div className="search">
                <input
                  type="search"
                  placeholder="Search by author or text..."
                  value={formData.search}
                  onChange={(e) => setFormData({...formData, search: e.target.value})}
                />
              </div>
            </div>
            <div className="feed__grid">
              {filteredArticles.length ? (
                filteredArticles.map((article) => (
                  <article key={article.id} className="feed-item">
                    <header className="feed-item__header">
                      <div>
                        <h4>{article.author}</h4>
                        <p className="feed-item__meta">{formatDate(article.createdAt)}</p>
                      </div>
                      <div className="feed-item__actions">
                        <button type="button" className="button ghost">Comment</button>
                        <button type="button" className="button ghost">Edit</button>
                      </div>
                    </header>
                    {article.image && (
                      <div className="feed-item__image">
                        <img src={article.image} alt={article.title} loading="lazy" />
                      </div>
                    )}
                    <p className="feed-item__body">{article.body}</p>
                  </article>
                ))
              ) : (
                <p className="feed__empty">Nothing here yet. Share your first update!</p>
              )}
            </div>
          </section>
        </section>

        {/* Sidebar */}
        <aside className="sidebar card">
          <h3>Following</h3>
          <form className="sidebar__form" onSubmit={handleAddFollower}>
            <label className="form-label">Add someone new</label>
            <div className="sidebar__add">
              <input
                type="text"
                value={formData.newFollower}
                onChange={(e) => setFormData({...formData, newFollower: e.target.value})}
                placeholder="Enter username"
              />
              <button type="submit" className="button primary">Follow</button>
            </div>
          </form>
          <ul className="followers">
            {following.length ? (
              following.map((entry) => (
                <li key={entry.id} className="followers__item">
                  <img src={entry.avatar} alt={entry.name} />
                  <div>
                    <p className="followers__name">{entry.name}</p>
                    <p className="followers__headline">{entry.headline}</p>
                  </div>
                  <button
                    type="button"
                    className="button ghost"
                    onClick={() => removeFollower(entry.id)}
                  >
                    Unfollow
                  </button>
                </li>
              ))
            ) : (
              <li className="followers__empty">You are not following anyone yet.</li>
            )}
          </ul>
        </aside>
      </main>
    </div>
  )
}
