import { useEffect, useMemo, useState } from 'react'
import AppHeader from '../../components/AppHeader'
import { useAppContext } from '../../context/AppContext'
import type { Article } from '../../types'
import './MainPage.css'

// Simplified date formatting
function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export default function MainPage() {
  const { currentUser, currentUserId, users, articles, allArticles, following, updateHeadline, addArticle, updateArticle, addComment, updateComment, addFollower, removeFollower, lastFollowerError } = useAppContext()

  // Simplified state management
  const [formData, setFormData] = useState({
    headline: currentUser?.headline || '',
    article: '',
    search: '',
    newFollower: ''
  })
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null)
  const [selectedImagePreview, setSelectedImagePreview] = useState<string | null>(null)
  const [followerError, setFollowerError] = useState<string | null>(null)
  const [openComments, setOpenComments] = useState<Record<number, boolean>>({})
  const [editingArticle, setEditingArticle] = useState<number | null>(null)
  const [editingComment, setEditingComment] = useState<{ articleId: number; commentId: number } | null>(null)
  const [commentTexts, setCommentTexts] = useState<Record<number, string>>({})
  const [editArticleText, setEditArticleText] = useState<string>('')
  const [editCommentText, setEditCommentText] = useState<string>('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (currentUser) {
      setFormData(prev => ({ ...prev, headline: currentUser.headline }))
    }
  }, [currentUser])

  if (!currentUser || !currentUserId) return null

  // Ensure at least 10 posts from JSON placeholder users (ID 1-10)
  // Use feed articles if available, otherwise supplement with all placeholder user articles
  const displayArticles = useMemo(() => {
    const placeholderUserIds = new Set(users.filter(u => u.id <= 10).map(u => u.id))
    const placeholderArticles = allArticles.filter(a => placeholderUserIds.has(a.userId))
    
    // If feed has fewer than 10 placeholder articles, supplement with more
    const feedPlaceholderArticles = articles.filter(a => placeholderUserIds.has(a.userId))
    if (feedPlaceholderArticles.length < 10) {
      // Combine feed articles with additional placeholder articles to reach at least 10
      const additionalNeeded = 10 - feedPlaceholderArticles.length
      const feedArticleIds = new Set(articles.map(a => a.id))
      const additionalArticles = placeholderArticles
        .filter(a => !feedArticleIds.has(a.id))
        .slice(0, additionalNeeded)
      const combined = [...articles, ...additionalArticles]
      // Sort by creation date, newest first
      return combined.sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1))
    }
    return articles
  }, [articles, allArticles, users])

  // Simplified article filtering logic
  const filteredArticles = useMemo(() => {
    const search = formData.search.toLowerCase()
    return displayArticles.filter(article => {
      const matchesSearch = !search || 
        article.author.toLowerCase().includes(search) ||
        article.body.toLowerCase().includes(search) ||
        article.title.toLowerCase().includes(search)
      return matchesSearch
    })
  }, [displayArticles, formData.search])

  // Simplified event handlers
  const handleHeadlineSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (formData.headline.trim() && !isSubmitting) {
      setIsSubmitting(true)
      try {
        await updateHeadline(formData.headline.trim())
      } catch (error) {
        console.error('Error updating headline:', error)
      } finally {
        setIsSubmitting(false)
      }
    }
  }

  const handleArticleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.article.trim() || isSubmitting) return
    
    setIsSubmitting(true)
    try {
      const success = await addArticle(formData.article.trim(), selectedImageFile || undefined)
      if (success) {
        setFormData(prev => ({ ...prev, article: '' }))
        setSelectedImageFile(null)
        setSelectedImagePreview(null)
      }
    } catch (error) {
      console.error('Error posting article:', error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleEditArticle = (article: Article) => {
    setEditingArticle(article.id)
    setEditArticleText(article.body)
  }

  const handleSaveArticle = async (articleId: number) => {
    if (!editArticleText.trim() || isSubmitting) return
    
    setIsSubmitting(true)
    try {
      await updateArticle(articleId, editArticleText.trim(), selectedImageFile || undefined)
      setEditingArticle(null)
      setEditArticleText('')
      setSelectedImageFile(null)
      setSelectedImagePreview(null)
    } catch (error) {
      console.error('Error updating article:', error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCancelEdit = () => {
    setEditingArticle(null)
    setEditArticleText('')
    setSelectedImageFile(null)
    setSelectedImagePreview(null)
  }

  const handleAddComment = async (articleId: number) => {
    const text = commentTexts[articleId]?.trim()
    if (!text || isSubmitting) return
    
    setIsSubmitting(true)
    try {
      const success = await addComment(articleId, text)
      if (success) {
        setCommentTexts(prev => ({ ...prev, [articleId]: '' }))
      }
    } catch (error) {
      console.error('Error adding comment:', error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleEditComment = (articleId: number, commentId: number, currentText: string) => {
    setEditingComment({ articleId, commentId })
    setEditCommentText(currentText)
  }

  const handleSaveComment = async () => {
    if (!editingComment || !editCommentText.trim() || isSubmitting) return
    
    setIsSubmitting(true)
    try {
      await updateComment(editingComment.articleId, editingComment.commentId, editCommentText.trim())
      setEditingComment(null)
      setEditCommentText('')
    } catch (error) {
      console.error('Error updating comment:', error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleAddFollower = async (e: React.FormEvent) => {
    e.preventDefault()
    if (formData.newFollower.trim()) {
      const name = formData.newFollower.trim()
      setFollowerError(null)
      const success = await addFollower(name)
      if (success) {
        setFormData(prev => ({ ...prev, newFollower: '' }))
      }
      // 錯誤信息會從 API 返回，通過 lastFollowerError 顯示
    }
  }
  
  // 當 lastFollowerError 更新時，同步到本地狀態
  useEffect(() => {
    if (lastFollowerError) {
      setFollowerError(lastFollowerError)
    } else {
      setFollowerError(null)
    }
  }, [lastFollowerError])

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
              {selectedImagePreview && (
                <div className="composer__preview">
                  <img src={selectedImagePreview} alt="Preview" style={{ maxWidth: '200px', maxHeight: '200px' }} />
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedImageFile(null)
                      setSelectedImagePreview(null)
                    }}
                  >
                    Remove
                  </button>
                </div>
              )}
              <div className="composer__actions">
                <label className="upload-button">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) {
                        setSelectedImageFile(file)
                        const reader = new FileReader()
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            setSelectedImagePreview(reader.result)
                          }
                        }
                        reader.readAsDataURL(file)
                      }
                    }}
                  />
                  Upload image
                </label>
                {selectedImageFile && <span className="composer__filename">{selectedImageFile.name}</span>}
                <div className="composer__cta">
                  <button
                    type="button"
                    className="button ghost"
                    onClick={() => {
                      setFormData({...formData, article: ''})
                      setSelectedImageFile(null)
                      setSelectedImagePreview(null)
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="button primary"
                    disabled={!formData.article.trim() || isSubmitting}
                  >
                    {isSubmitting ? 'Posting...' : 'Post'}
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
                        <button
                          type="button"
                          className="button ghost"
                          onClick={() => setOpenComments(prev => ({ ...prev, [article.id]: !prev[article.id] }))}
                        >
                          {openComments[article.id] ? 'Hide comments' : 'Show comments'}
                        </button>
                        {article.author === currentUser?.username && (
                          <button
                            type="button"
                            className="button ghost"
                            onClick={() => handleEditArticle(article)}
                          >
                            Edit
                          </button>
                        )}
                      </div>
                    </header>
                    {editingArticle === article.id ? (
                      <div className="feed-item__edit">
                        <textarea
                          value={editArticleText}
                          onChange={(e) => setEditArticleText(e.target.value)}
                          rows={5}
                        />
                        <label className="upload-button">
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0]
                              if (file) {
                                setSelectedImageFile(file)
                                const reader = new FileReader()
                                reader.onload = () => {
                                  if (typeof reader.result === 'string') {
                                    setSelectedImagePreview(reader.result)
                                  }
                                }
                                reader.readAsDataURL(file)
                              }
                            }}
                          />
                          Change image
                        </label>
                        {selectedImagePreview && (
                          <div>
                            <img src={selectedImagePreview} alt="Preview" style={{ maxWidth: '200px' }} />
                          </div>
                        )}
                        <div className="feed-item__edit-actions">
                          <button
                            type="button"
                            className="button ghost"
                            onClick={handleCancelEdit}
                            disabled={isSubmitting}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            className="button primary"
                            onClick={() => handleSaveArticle(article.id)}
                            disabled={!editArticleText.trim() || isSubmitting}
                          >
                            {isSubmitting ? 'Saving...' : 'Save'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {article.image && (
                          <div className="feed-item__image">
                            <img src={article.image} alt={article.title} loading="lazy" />
                          </div>
                        )}
                        <p className="feed-item__body">{article.body}</p>
                      </>
                    )}
                    {openComments[article.id] && (
                      <div className="feed-item__comments">
                        <div className="feed-item__comments-header">
                          <h4>Comments</h4>
                          {article.comments && article.comments.length > 0 && (
                            <span className="feed-item__comments-count">{article.comments.length}</span>
                          )}
                        </div>
                        <ul className="feed-item__comments-list">
                          {article.comments && article.comments.length > 0 ? (
                            article.comments.map((comment) => (
                              <li key={comment.commentId} className="feed-item__comment">
                                {editingComment?.articleId === article.id && editingComment?.commentId === comment.commentId ? (
                                  <div className="feed-item__comment-edit">
                                    <textarea
                                      value={editCommentText}
                                      onChange={(e) => setEditCommentText(e.target.value)}
                                      rows={3}
                                      placeholder="Edit your comment..."
                                    />
                                    <div className="feed-item__comment-edit-actions">
                                      <button
                                        type="button"
                                        className="button ghost"
                                        onClick={() => {
                                          setEditingComment(null)
                                          setEditCommentText('')
                                        }}
                                        disabled={isSubmitting}
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        className="button primary"
                                        onClick={handleSaveComment}
                                        disabled={!editCommentText.trim() || isSubmitting}
                                      >
                                        {isSubmitting ? 'Saving...' : 'Save'}
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="feed-item__comment-content">
                                    <div className="feed-item__comment-header">
                                      <span className="feed-item__comment-author">{comment.author}</span>
                                      {comment.date && (
                                        <span className="feed-item__comment-date">
                                          {new Date(comment.date).toLocaleString(undefined, {
                                            dateStyle: 'short',
                                            timeStyle: 'short'
                                          })}
                                        </span>
                                      )}
                                    </div>
                                    <p className="feed-item__comment-text">{comment.text}</p>
                                    {comment.author === currentUser?.username && (
                                      <button
                                        type="button"
                                        className="button ghost feed-item__comment-edit-btn"
                                        onClick={() => handleEditComment(article.id, comment.commentId, comment.text)}
                                      >
                                        Edit
                                      </button>
                                    )}
                                  </div>
                                )}
                              </li>
                            ))
                          ) : (
                            <li className="feed-item__comment-empty">No comments yet. Be the first to comment!</li>
                          )}
                        </ul>
                        <div className="feed-item__comment-form">
                          <div className="feed-item__comment-form-header">
                            <span className="feed-item__comment-form-label">Add a comment</span>
                          </div>
                          <textarea
                            placeholder="Write a comment..."
                            value={commentTexts[article.id] || ''}
                            onChange={(e) => setCommentTexts(prev => ({ ...prev, [article.id]: e.target.value }))}
                            rows={3}
                            className="feed-item__comment-form-textarea"
                          />
                          <div className="feed-item__comment-form-actions">
                            <button
                              type="button"
                              className="button primary"
                              onClick={() => handleAddComment(article.id)}
                              disabled={!commentTexts[article.id]?.trim() || isSubmitting}
                            >
                              {isSubmitting ? 'Posting...' : 'Post Comment'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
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
            {followerError && <p className="form-error" role="alert">{followerError}</p>}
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
