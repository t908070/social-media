import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { AppUser, Article, FollowEntry, PlaceholderUser } from '../types'

const USERS_URL = 'https://jsonplaceholder.typicode.com/users'
const POSTS_URL = 'https://jsonplaceholder.typicode.com/posts'
const ARTICLE_IMAGES = [
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=800&q=80',
]

interface AppContextValue {
  users: AppUser[]
  currentUserId: number | null
  currentUser: AppUser | null
  articles: Article[]
  following: FollowEntry[]
  loading: boolean
  loginError: string | null
  login: (username: string, password: string) => Promise<boolean>
  register: (accountName: string) => Promise<boolean>
  logout: () => void
  updateHeadline: (headline: string) => void
  addArticle: (content: string, image?: string) => void
  addFollower: (name: string) => void
  removeFollower: (id: number) => void
  updateProfile: (updates: Partial<AppUser>, password?: string) => void
}

const AppContext = createContext<AppContextValue | undefined>(undefined)

function normalizeUsers(raw: PlaceholderUser[]): AppUser[] {
  return raw.slice(0, 10).map((user, index) => {
    const avatarIndex = ((index % 70) + 1).toString()
    return {
      id: user.id,
      username: user.username,
      displayName: user.name,
      email: user.email,
      phone: '555-010-0000',
      zipcode: user.address.zipcode,
      dob: '1990-01-01',
      password: user.address.street,
      avatar: `https://i.pravatar.cc/150?img=${avatarIndex}`,
      headline: user.company.catchPhrase,
      originalHeadline: user.company.catchPhrase,
    }
  })
}

function createFollowMap(users: AppUser[]): Record<number, FollowEntry[]> {
  const map: Record<number, FollowEntry[]> = {}
  users.forEach((user, index) => {
    const entries: FollowEntry[] = []
    for (let offset = 1; offset <= 3; offset += 1) {
      const target = users[(index + offset) % users.length]
      entries.push({
        id: target.id,
        name: target.displayName,
        headline: target.headline,
        avatar: target.avatar,
        userId: target.id,
      })
    }
    map[user.id] = entries
  })
  return map
}

function createArticles(posts: Array<{ userId: number; id: number; title: string; body: string }>, users: AppUser[]): Article[] {
  const lookup = new Map(users.map((user) => [user.id, user]))
  const imageCounter = new Map<number, number>()
  return posts
    .filter((post) => lookup.has(post.userId))
    .map((post, index) => {
      const author = lookup.get(post.userId)!
      const used = imageCounter.get(post.userId) ?? 0
      imageCounter.set(post.userId, used + 1)
      const image = used < 3 ? `${ARTICLE_IMAGES[used % ARTICLE_IMAGES.length]}&sig=${post.id}` : undefined
      return {
        id: post.id,
        userId: post.userId,
        author: author.displayName,
        title: post.title,
        body: post.body,
        createdAt: new Date(Date.now() - index * 60 * 60 * 1000).toISOString(),
        image,
      }
    })
    .sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1))
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<AppUser[]>([])
  const [articles, setArticles] = useState<Article[]>([])
  const [currentUserId, setCurrentUserId] = useState<number | null>(null)
  const [followMap, setFollowMap] = useState<Record<number, FollowEntry[]>>({})
  const [currentFollowing, setCurrentFollowing] = useState<FollowEntry[]>([])
  const [loginError, setLoginError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const [usersResponse, postsResponse] = await Promise.all([
          fetch(USERS_URL),
          fetch(POSTS_URL),
        ])
        const rawUsers = (await usersResponse.json()) as PlaceholderUser[]
        const rawPosts = (await postsResponse.json()) as Array<{
          userId: number
          id: number
          title: string
          body: string
        }>
        if (cancelled) return
        const normalized = normalizeUsers(rawUsers)
        setUsers(normalized)
        setFollowMap(createFollowMap(normalized))
        setArticles(createArticles(rawPosts, normalized))
      } catch (error) {
        if (!cancelled) {
          console.error(error)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (currentUserId == null) {
      setCurrentFollowing([])
      return
    }
    setCurrentFollowing(followMap[currentUserId] ?? [])
  }, [currentUserId, followMap])

  const currentUser = useMemo(
    () => users.find((user) => user.id === currentUserId) ?? null,
    [users, currentUserId],
  )

  // Simplified login logic
  const login = async (username: string, password: string) => {
    setLoginError(null)
    const user = users.find(u => u.username.toLowerCase() === username.trim().toLowerCase())
    
    if (!user || user.password !== password.trim()) {
      setLoginError('Invalid username or password.')
      return false
    }
    
    setCurrentUserId(user.id)
    return true
  }

  // Simplified registration logic
  const register = async (accountName: string) => {
    const username = accountName.trim()
    if (!username) {
      setLoginError('Please choose an account name to register.')
      return false
    }
    
    const taken = users.some(u => u.username.toLowerCase() === username.toLowerCase())
    if (taken) {
      setLoginError('That account name is already taken.')
      return false
    }
    
    const nextId = Math.max(...users.map(u => u.id), 0) + 1
    const newUser: AppUser = {
      id: nextId,
      username,
      displayName: username,
      email: `${username.toLowerCase()}@ricebook.dev`,
      phone: '555-010-0000',
      zipcode: '77005',
      dob: '1995-01-01',
      password: 'welcome',
      avatar: `https://i.pravatar.cc/150?img=${(nextId % 70) + 1}`,
      headline: 'Getting started with RiceBook!',
      originalHeadline: 'Getting started with RiceBook!',
    }
    
    setUsers(prev => [...prev, newUser])
    setFollowMap(prev => ({ ...prev, [nextId]: [] }))
    setCurrentUserId(nextId)
    setLoginError(null)
    return true
  }

  const logout = () => {
    setCurrentUserId(null)
    setLoginError(null)
  }

  const updateHeadline = (headline: string) => {
    if (currentUserId == null) return
    setUsers((prev) =>
      prev.map((user) =>
        user.id === currentUserId ? { ...user, headline } : user,
      ),
    )
  }

  const addArticle = (content: string, image?: string) => {
    if (currentUserId == null || !currentUser) return
    const text = content.trim()
    if (!text) return
    const newArticle: Article = {
      id: Date.now(),
      userId: currentUserId,
      author: currentUser.displayName,
      title: text.split(/\n/)[0]?.slice(0, 40) || 'New update',
      body: text,
      createdAt: new Date().toISOString(),
      image,
    }
    setArticles((prev) => [newArticle, ...prev])
  }

  const addFollower = (name: string) => {
    if (currentUserId == null) return
    const trimmed = name.trim()
    if (!trimmed) return
    const existing = users.find(
      (user) => user.username.toLowerCase() === trimmed.toLowerCase(),
    )
    setCurrentFollowing((prev) => {
      const alreadyFollowed = prev.some((entry) =>
        existing
          ? entry.userId === existing.id
          : entry.name.toLowerCase() === trimmed.toLowerCase(),
      )
      if (alreadyFollowed) return prev
      const newEntry: FollowEntry = existing
        ? {
            id: existing.id,
            name: existing.displayName,
            headline: existing.headline,
            avatar: existing.avatar,
            userId: existing.id,
          }
        : {
            id: Date.now(),
            name: trimmed,
            headline: 'Happy to connect!',
            avatar: `https://api.dicebear.com/9.x/thumbs/svg?seed=${encodeURIComponent(trimmed)}`,
            userId: null,
          }
      const next = [...prev, newEntry]
      setFollowMap((prevMap) => ({ ...prevMap, [currentUserId]: next }))
      return next
    })
  }

  const removeFollower = (id: number) => {
    if (currentUserId == null) return
    setCurrentFollowing((prev) => {
      const next = prev.filter((entry) => entry.id !== id)
      setFollowMap((prevMap) => ({ ...prevMap, [currentUserId]: next }))
      return next
    })
  }

  const updateProfile = (updates: Partial<AppUser>, password?: string) => {
    if (currentUserId == null) return
    setUsers((prev) =>
      prev.map((user) => {
        if (user.id !== currentUserId) return user
        const updated = { ...user, ...updates }
        if (password) {
          updated.password = password
        }
        return updated
      }),
    )
  }

  const contextValue: AppContextValue = {
    users,
    currentUser,
    currentUserId,
    articles,
    following: currentFollowing,
    loading,
    loginError,
    login,
    register,
    logout,
    updateHeadline,
    addArticle,
    addFollower,
    removeFollower,
    updateProfile,
  }

  return <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) {
    throw new Error('useAppContext must be used within an AppProvider')
  }
  return ctx
}

