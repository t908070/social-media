import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import type { PayloadAction } from '@reduxjs/toolkit'
import type { AppUser, Article, Comment, FollowEntry, PlaceholderUser } from '../types'

// API 基礎 URL - 可以從環境變數讀取，預設為本地開發伺服器
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

// JSONPlaceholder API 的後備資料來源（當後端 API 無法連接時使用）
const USERS_URL = 'https://jsonplaceholder.typicode.com/users'
const POSTS_URL = 'https://jsonplaceholder.typicode.com/posts'
// 預設文章圖片 URL 陣列
const ARTICLE_IMAGES = [
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=800&q=80',
]

/**
 * 將 JSONPlaceholder 的用戶資料轉換為應用程式使用的用戶格式
 * @param raw - JSONPlaceholder 的原始用戶資料陣列
 * @returns 轉換後的應用程式用戶陣列
 */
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

/**
 * 建立關注關係映射表
 * 將關注資料轉換為以用戶 ID 為鍵的映射結構
 * @param follows - 關注關係陣列
 * @returns 以用戶 ID 為鍵的關注列表映射
 */
function createFollowMap(follows: Array<{ userId: number; followId: number; name: string; headline: string; avatar: string }>): Record<number, FollowEntry[]> {
  const map: Record<number, FollowEntry[]> = {}
  follows.forEach((follow) => {
    if (!map[follow.userId]) {
      map[follow.userId] = []
    }
    map[follow.userId].push({
      id: follow.followId,
      name: follow.name,
      headline: follow.headline,
      avatar: follow.avatar,
      userId: follow.followId,
    })
  })
  return map
}

/**
 * 建立文章陣列
 * 將 JSONPlaceholder 的貼文資料轉換為應用程式使用的文章格式
 * @param posts - JSONPlaceholder 的原始貼文資料
 * @param users - 用戶陣列，用於查找文章作者
 * @returns 轉換後的文章陣列，按建立時間降序排列
 */
function createArticles(
  posts: Array<{ userId: number; id: number; title: string; body: string }>,
  users: AppUser[],
): Article[] {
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

/**
 * 應用程式的全域狀態介面
 */
export interface AppState {
  users: AppUser[]                    // 所有用戶列表
  articles: Article[]                 // 所有文章列表
  feed?: Article[]                    // 當前用戶的動態消息（包含自己與關注用戶的文章）
  followMap: Record<number, FollowEntry[]>  // 關注關係映射表（用戶 ID -> 關注列表）
  currentUserId: number | null        // 當前登入用戶的 ID
  loading: boolean                    // 資料載入中狀態
  loginError: string | null           // 登入錯誤訊息
  lastFollowerError?: string | null    // 最後一次添加關注時的錯誤訊息
}

const initialState: AppState = {
  users: [],
  articles: [],
  followMap: {},
  currentUserId: null,
  loading: true,
  loginError: null,
}

/**
 * 載入初始資料的異步 Thunk
 * 嘗試從後端 API 載入文章、用戶和關注列表
 * 如果 API 無法連接，則使用 JSONPlaceholder 作為後備資料來源
 */
export const loadInitialData = createAsyncThunk('app/loadInitial', async (_, { getState }) => {
  try {
    // 檢查是否有登入狀態（從 localStorage 或 state）
    const state = getState() as { app: AppState }
    const hasLoginState = state.app.currentUserId != null || 
      (typeof localStorage !== 'undefined' && localStorage.getItem('currentUserId') != null)
    
    console.log('📥 loadInitialData called', { 
      hasLoginState, 
      currentUserId: state.app.currentUserId,
      localStorageUserId: typeof localStorage !== 'undefined' ? localStorage.getItem('currentUserId') : 'N/A'
    })
    
    // 嘗試從 API 取得資料（即使沒有登入狀態，也嘗試一下，因為可能剛登入但 state 還沒更新）
    let articlesResponse: Response | null = null
    try {
      articlesResponse = await fetch(`${API_BASE_URL}/articles`, { credentials: 'include' })
      console.log('📥 Articles API response:', { 
        status: articlesResponse.status, 
        ok: articlesResponse.ok 
      })
      
      // 如果是 401，表示 session 已過期，清除登入狀態
      if (articlesResponse.status === 401) {
        console.log('⚠️  Articles API returned 401 - session expired')
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('currentUserId')
        }
        articlesResponse = null
      }
    } catch (fetchError) {
      // 網絡錯誤，靜默處理
      console.warn('⚠️  Failed to fetch articles:', fetchError)
      articlesResponse = null
    }

    // 如果 API 可用且已登入（狀態碼 200），使用 API 資料
    if (articlesResponse && articlesResponse.ok) {
      const articlesData = await articlesResponse.json() as any[]
      console.log('✅ Loaded articles from API:', articlesData.length, 'articles')
      
      // 轉換後端文章格式到前端格式
      const articles: Article[] = articlesData.map((a: any) => ({
        id: a.pid,
        userId: 0, // 後端使用 username，需要映射
        author: a.author,
        title: a.text.split('\n')[0]?.slice(0, 40) || 'New update',
        body: a.text,
        createdAt: a.date,
        // 處理圖片 URL：空字串轉為 undefined，確保有效 URL 才顯示
        image: (a.image && a.image.trim() !== '') ? a.image : undefined,
        comments: a.comments ? a.comments.map((c: any) => ({
          commentId: c.commentId,
          author: c.author,
          text: c.text,
          date: c.date,
        })) : [],
      }))
      
      // 從文章提取所有作者
      const authors = [...new Set(articlesData.map((a: any) => a.author))]
      
      // 為每個作者創建用戶物件（簡化版本）
      let users: AppUser[] = authors.map((author, index) => ({
        id: index + 1,
        username: author,
        displayName: author,
        email: '',
        phone: '',
        zipcode: '',
        dob: '',
        password: '',
        avatar: `https://i.pravatar.cc/150?img=${(index % 70) + 1}`,
        headline: '',
        originalHeadline: '',
      }))
      
      // 檢查是否有保存的 currentUserId，如果有，需要獲取當前用戶信息並更新頭像
      const savedUserId = typeof localStorage !== 'undefined' ? localStorage.getItem('currentUserId') : null
      if (savedUserId) {
        const userId = Number(savedUserId)
        
        try {
          // 獲取當前用戶的 username（通過 headline 或 avatar 端點）
          const headlineResponse = await fetch(`${API_BASE_URL}/headline`, { credentials: 'include' })
          if (headlineResponse.ok) {
            const headlineData = await headlineResponse.json()
            const currentUsername = headlineData.username
            
            // 檢查這個 username 是否已經在 users 中（通過 username 匹配）
            let currentUser = users.find(u => u.username === currentUsername)
            
            // 獲取用戶的完整信息（包括頭像）
            let userAvatar = ''
            let userHeadline = headlineData.headline || ''
            let userEmail = ''
            let userPhone = ''
            let userZipcode = ''
            let userDob = ''
            
            try {
              const avatarResponse = await fetch(`${API_BASE_URL}/avatar`, { credentials: 'include' })
              if (avatarResponse.ok) {
                const avatarData = await avatarResponse.json()
                userAvatar = (avatarData.avatar && avatarData.avatar.trim() !== '') ? avatarData.avatar : ''
                console.log('📸 Loaded avatar from API:', userAvatar || '(empty)')
              }
              
              const emailResponse = await fetch(`${API_BASE_URL}/email`, { credentials: 'include' })
              if (emailResponse.ok) {
                const emailData = await emailResponse.json()
                userEmail = emailData.email || ''
              }
              
              const phoneResponse = await fetch(`${API_BASE_URL}/phone`, { credentials: 'include' })
              if (phoneResponse.ok) {
                const phoneData = await phoneResponse.json()
                userPhone = phoneData.phone || ''
              }
              
              const zipcodeResponse = await fetch(`${API_BASE_URL}/zipcode`, { credentials: 'include' })
              if (zipcodeResponse.ok) {
                const zipcodeData = await zipcodeResponse.json()
                userZipcode = zipcodeData.zipcode || ''
              }
              
              const dobResponse = await fetch(`${API_BASE_URL}/dob`, { credentials: 'include' })
              if (dobResponse.ok) {
                const dobData = await dobResponse.json()
                userDob = dobData.dob || ''
              }
            } catch (error) {
              console.warn('Failed to load some user profile data:', error)
            }
            
            if (!currentUser) {
              // 如果找不到用戶，創建一個新的用戶物件
              currentUser = {
                id: userId,
                username: currentUsername,
                displayName: currentUsername,
                email: userEmail,
                phone: userPhone,
                zipcode: userZipcode,
                dob: userDob,
                password: '',
                avatar: userAvatar || `https://i.pravatar.cc/150?img=${(userId % 70) + 1}`,
                headline: userHeadline,
                originalHeadline: userHeadline,
              }
              
              // 將當前用戶添加到 users 陣列
              users.push(currentUser)
              console.log('✅ Added current user to users list:', currentUsername, 'with avatar:', currentUser.avatar)
            } else {
              // 如果找到了用戶，更新其信息（特別是頭像）
              if (currentUser.id !== userId) {
                currentUser.id = userId
              }
              // 更新頭像（如果從 API 獲取到）
              if (userAvatar && userAvatar.trim() !== '') {
                currentUser.avatar = userAvatar
                console.log('✅ Updated existing user avatar:', currentUsername, '->', userAvatar)
              }
              // 更新其他信息
              if (userHeadline) {
                currentUser.headline = userHeadline
                currentUser.originalHeadline = userHeadline
              }
              if (userEmail) currentUser.email = userEmail
              if (userPhone) currentUser.phone = userPhone
              if (userZipcode) currentUser.zipcode = userZipcode
              if (userDob) currentUser.dob = userDob
            }
          }
        } catch (error) {
          console.warn('Failed to load current user info:', error)
        }
      }
      
      // 取得關注列表（需要登入後才能取得）
      const followMap: Record<number, FollowEntry[]> = {}
      
      // 如果有保存的 currentUserId，嘗試獲取 following 列表並獲取 following 用戶的詳細信息
      const savedUserIdForFollowing = typeof localStorage !== 'undefined' ? localStorage.getItem('currentUserId') : null
      if (savedUserIdForFollowing) {
        try {
          const followingResponse = await fetch(`${API_BASE_URL}/following`, { credentials: 'include' })
          if (followingResponse.ok) {
            const followingData = await followingResponse.json()
            const followingUsernames = followingData.following || []
            const userId = Number(savedUserIdForFollowing)
            
            // 為每個 following 用戶獲取詳細信息（頭像、headline 等）
            const followEntries: FollowEntry[] = []
            const newUsers: AppUser[] = []
            
            for (let index = 0; index < followingUsernames.length; index++) {
              const username = followingUsernames[index]
              
              // 檢查用戶是否已經在 users 陣列中
              let followedUser = users.find(u => u.username === username)
              
              // 從 API 獲取詳細信息（無論用戶是否已存在，都更新信息）
              try {
                const [avatarResponse, headlineResponse] = await Promise.all([
                  fetch(`${API_BASE_URL}/avatar/${username}`, { credentials: 'include' }),
                  fetch(`${API_BASE_URL}/headline/${username}`, { credentials: 'include' })
                ])
                
                let userAvatar = ''
                let userHeadline = ''
                
                if (avatarResponse.ok) {
                  const avatarData = await avatarResponse.json()
                  userAvatar = (avatarData.avatar && avatarData.avatar.trim() !== '') ? avatarData.avatar : ''
                }
                
                if (headlineResponse.ok) {
                  const headlineData = await headlineResponse.json()
                  userHeadline = headlineData.headline || ''
                }
                
                if (!followedUser) {
                  // 如果用戶不在列表中，創建新的用戶物件
                  const newUserId = users.length > 0 ? Math.max(...users.map(u => u.id)) + 1 + index : users.length + 1 + index
                  followedUser = {
                    id: newUserId,
                    username: username,
                    displayName: username,
                    email: '',
                    phone: '',
                    zipcode: '',
                    dob: '',
                    password: '',
                    avatar: userAvatar || `https://i.pravatar.cc/150?img=${(newUserId % 70) + 1}`,
                    headline: userHeadline,
                    originalHeadline: userHeadline,
                  }
                  
                  newUsers.push(followedUser)
                  console.log('✅ Loaded following user from DB:', username, 'avatar:', userAvatar || '(default)')
                } else {
                  // 如果用戶已存在，更新其信息
                  if (userAvatar && userAvatar.trim() !== '') {
                    followedUser.avatar = userAvatar
                  }
                  if (userHeadline) {
                    followedUser.headline = userHeadline
                    followedUser.originalHeadline = userHeadline
                  }
                  console.log('✅ Updated following user info from DB:', username, 'avatar:', userAvatar || '(unchanged)')
                }
              } catch (error) {
                console.warn(`Failed to load profile for following user ${username}:`, error)
                // 如果獲取失敗且用戶不存在，創建一個基本用戶物件
                if (!followedUser) {
                  const newUserId = users.length > 0 ? Math.max(...users.map(u => u.id)) + 1 + index : users.length + 1 + index
                  followedUser = {
                    id: newUserId,
                    username: username,
                    displayName: username,
                    email: '',
                    phone: '',
                    zipcode: '',
                    dob: '',
                    password: '',
                    avatar: `https://i.pravatar.cc/150?img=${(newUserId % 70) + 1}`,
                    headline: '',
                    originalHeadline: '',
                  }
                  newUsers.push(followedUser)
                }
              }
              
              // 添加到 followEntries
              followEntries.push({
                id: index + 1,
                userId: followedUser.id,
                name: username,
                headline: followedUser.headline || '',
                avatar: followedUser.avatar,
              })
            }
            
            // 將新用戶添加到 users 陣列
            users.push(...newUsers)
            
            followMap[userId] = followEntries
            console.log('✅ Loaded following list from DB:', {
              userId,
              followingCount: followEntries.length,
              followingUsernames,
              newUsersAdded: newUsers.length
            })
          }
        } catch (error) {
          console.warn('Failed to load following list:', error)
        }
      }
      
      return { users, followMap, articles }
    } else if (articlesResponse && articlesResponse.status === 401) {
      // 未登入狀態，靜默使用後備資料（不顯示錯誤）
      // 繼續執行後面的後備方案
    } else if (articlesResponse) {
      // 其他錯誤狀態，記錄但不中斷
      console.warn('API 返回錯誤狀態:', articlesResponse.status)
    }
  } catch (error) {
    // 網絡錯誤等，使用後備資料
    console.warn('API 無法連接，使用 JSONPlaceholder 作為後備:', error)
  }

  // 後備方案：使用 JSONPlaceholder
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

  let users = normalizeUsers(rawUsers)
  const followMap = createFollowMap(
    users.flatMap((user, index) => {
      const entries: Array<{ userId: number; followId: number; name: string; headline: string; avatar: string }> = []
      for (let offset = 1; offset <= 3; offset += 1) {
        const target = users[(index + offset) % users.length]
        entries.push({
          userId: user.id,
          followId: target.id,
          name: target.displayName,
          headline: target.headline,
          avatar: target.avatar,
        })
      }
      return entries
    })
  )
  const articles = createArticles(rawPosts, users)

  // apply persisted headlines
  try {
    const persisted = localStorage.getItem('userHeadlines')
    if (persisted) {
      const map = JSON.parse(persisted) as Record<number, string>
      users = users.map(u => (map[u.id] ? { ...u, headline: map[u.id] } : u))
    }
  } catch {}

  return { users, followMap, articles }
})

/**
 * Redux Slice - 定義所有同步的狀態更新操作
 */
const slice = createSlice({
  name: 'app',
  initialState,
  reducers: {
    /**
     * 登入成功 - 設置當前用戶 ID 並清除登入錯誤
     * @param state - 當前狀態
     * @param action - 包含用戶 ID 的 action
     */
    loginSuccess(state, action: PayloadAction<number>) {
      state.currentUserId = action.payload
      state.loginError = null
      try { localStorage.setItem('currentUserId', String(action.payload)) } catch {}
    },
    /**
     * 登入失敗 - 設置錯誤訊息並清除當前用戶 ID
     * @param state - 當前狀態
     * @param action - 包含錯誤訊息的 action
     */
    loginFailure(state, action: PayloadAction<string>) {
      state.loginError = action.payload
      state.currentUserId = null
    },
    /**
     * 登出 - 清除所有用戶相關資料和狀態
     * @param state - 當前狀態
     */
    logout(state) {
      state.currentUserId = null
      state.loginError = null
      try { localStorage.removeItem('currentUserId') } catch {}
      state.feed = []
      // 清除文章和用户数据，避免重新登录时使用旧数据
      state.articles = []
      state.users = []
      state.followMap = {}
    },
    /**
     * 註冊新用戶 - 將新用戶添加到用戶列表並設置為當前用戶
     * @param state - 當前狀態
     * @param action - 包含新用戶資料的 action
     */
    registerUser(state, action: PayloadAction<AppUser>) {
      state.users.push(action.payload)
      state.followMap[action.payload.id] = []
      state.currentUserId = action.payload.id
      state.loginError = null
      try { localStorage.setItem('currentUserId', String(action.payload.id)) } catch {}
      state.feed = []
    },
    /**
     * 更新用戶狀態訊息（headline）
     * @param state - 當前狀態
     * @param action - 包含新狀態訊息的 action
     */
    updateHeadline(state, action: PayloadAction<string>) {
      if (state.currentUserId == null) return
      state.users = state.users.map((u) =>
        u.id === state.currentUserId ? { ...u, headline: action.payload } : u,
      )
      // persist headline per user
      try {
        const persisted = localStorage.getItem('userHeadlines')
        const map = (persisted ? JSON.parse(persisted) : {}) as Record<number, string>
        map[state.currentUserId] = action.payload
        localStorage.setItem('userHeadlines', JSON.stringify(map))
      } catch {}
    },
    /**
     * 添加新文章
     * 支援兩種模式：1. 從 API 返回的完整文章物件 2. 從用戶輸入創建新文章
     * @param state - 當前狀態
     * @param action - 包含文章內容或完整文章物件的 action
     */
    addArticle(state, action: PayloadAction<{ content: string; image?: string; article?: Article }>) {
      if (action.payload.article) {
        // 如果提供了完整的文章物件（從 API 返回），直接使用
        const newArticle: Article = {
          id: action.payload.article.id,
          userId: 0, // 後端使用 username
          author: action.payload.article.author,
          title: action.payload.article.title,
          body: action.payload.article.body,
          createdAt: action.payload.article.createdAt,
          image: action.payload.article.image,
        }
        state.articles = [newArticle, ...state.articles]
        state.feed = [newArticle, ...(state.feed ?? [])]
      } else if (state.currentUserId != null) {
        const currentUser = state.users.find((u) => u.id === state.currentUserId)
        if (!currentUser) return
        const text = action.payload.content.trim()
        if (!text) return
        const newArticle: Article = {
          id: Date.now(),
          userId: state.currentUserId,
          author: currentUser.displayName,
          title: text.split(/\n/)[0]?.slice(0, 40) || 'New update',
          body: text,
          createdAt: new Date().toISOString(),
          image: action.payload.image,
        }
        state.articles = [newArticle, ...state.articles]
        state.feed = [newArticle, ...(state.feed ?? [])]
      }
    },
    /**
     * 添加關注用戶
     * 將新用戶添加到當前用戶的關注列表中，並將其文章添加到動態消息
     * @param state - 當前狀態
     * @param action - 包含要關注的用戶名稱的 action
     */
    addFollower(state, action: PayloadAction<string>) {
      if (state.currentUserId == null) return
      const trimmed = action.payload.trim()
      if (!trimmed) return
      const existing = state.users.find(
        (user) => user.username.toLowerCase() === trimmed.toLowerCase(),
      )
      const prev = state.followMap[state.currentUserId] ?? []
      const alreadyFollowed = prev.some((entry) =>
        existing ? entry.userId === existing.id : entry.name.toLowerCase() === trimmed.toLowerCase(),
      )
      if (alreadyFollowed) return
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
      state.followMap[state.currentUserId] = [...prev, newEntry]
      if (newEntry.userId && existing) {
        // 使用 author (username) 來匹配文章，因為後端使用 username
        const followerUsername = existing.username // 使用 username 而不是 displayName
        const toAdd = state.articles.filter(a => 
          a.author && a.author.toLowerCase() === followerUsername.toLowerCase() && 
          !(state.feed ?? []).some(f => f.id === a.id)
        )
        state.feed = [...toAdd, ...(state.feed ?? [])]
        state.lastFollowerError = null
        console.log('✅ Added follower articles to feed:', {
          followerUsername,
          articlesAdded: toAdd.length,
          newFeedCount: state.feed.length
        })
      } else if (!newEntry.userId) {
        state.lastFollowerError = `User "${trimmed}" does not exist.`
      }
    },
    /**
     * 移除關注用戶
     * 從當前用戶的關注列表中移除指定用戶，並從動態消息中移除其文章
     * @param state - 當前狀態
     * @param action - 包含要取消關注的用戶 ID 和用戶名稱的 action
     */
    removeFollower(state, action: PayloadAction<{ id: number; username?: string }>) {
      if (state.currentUserId == null) return
      const prev = state.followMap[state.currentUserId] ?? []
      const removed = prev.find(e => e.id === action.payload.id)
      state.followMap[state.currentUserId] = prev.filter((e) => e.id !== action.payload.id)
      if (removed?.userId) {
        state.feed = (state.feed ?? []).filter(a => a.userId !== removed.userId)
      }
      // 如果提供了 username，也從 author 過濾（因為後端使用 username）
      if (action.payload.username) {
        state.feed = (state.feed ?? []).filter(a => a.author !== action.payload.username)
      }
    },
    /**
     * 更新用戶個人資料
     * 更新當前用戶的個人資料欄位（如 email、phone、zipcode 等）
     * @param state - 當前狀態
     * @param action - 包含要更新的欄位和可選密碼的 action
     */
    updateProfile(state, action: PayloadAction<{ updates: Partial<AppUser>; password?: string }>) {
      if (state.currentUserId == null) return
      state.users = state.users.map((u) => {
        if (u.id !== state.currentUserId) return u
        const updated = { ...u, ...action.payload.updates }
        if (action.payload.password) updated.password = action.payload.password
        return updated
      })
    },
    /**
     * 設置載入狀態
     * @param state - 當前狀態
     * @param action - 包含載入狀態的 action
     */
    setLoading(state, action: PayloadAction<boolean>) {
      state.loading = action.payload
    },
    /**
     * 重建動態消息
     * 根據當前用戶和關注列表重新構建動態消息
     * @param state - 當前狀態
     */
    rebuildFeed(state) {
      if (state.currentUserId == null) {
        state.feed = []
        return
      }
      const following = state.followMap[state.currentUserId] ?? []
      const includeIds = new Set<number>([
        state.currentUserId,
        ...following.filter(f => f.userId).map(f => f.userId!)
      ])
      state.feed = state.articles.filter(a => includeIds.has(a.userId)).sort((a,b)=> (a.createdAt > b.createdAt ? -1 : 1))
    },
    /**
     * 更新文章
     * 更新指定文章的內容（用於編輯文章後）
     * @param state - 當前狀態
     * @param action - 包含更新後文章物件的 action
     */
    updateArticle(state, action: PayloadAction<{ article: Article }>) {
      const updatedArticle = action.payload.article
      state.articles = state.articles.map(a => a.id === updatedArticle.id ? updatedArticle : a)
      state.feed = (state.feed ?? []).map(a => a.id === updatedArticle.id ? updatedArticle : a)
    },
    /**
     * 添加評論
     * 在指定文章中添加新評論
     * @param state - 當前狀態
     * @param action - 包含文章 ID 和評論物件的 action
     */
    addComment(state, action: PayloadAction<{ articleId: number; comment: Comment }>) {
      const { articleId, comment } = action.payload
      state.articles = state.articles.map(a => {
        if (a.id === articleId) {
          const newComments = [...(a.comments || []), comment] as Comment[]
          return { ...a, comments: newComments }
        }
        return a
      })
      state.feed = (state.feed ?? []).map(a => {
        if (a.id === articleId) {
          const newComments = [...(a.comments || []), comment] as Comment[]
          return { ...a, comments: newComments }
        }
        return a
      })
    },
    /**
     * 更新評論
     * 更新指定文章的指定評論內容（用於編輯評論後）
     * @param state - 當前狀態
     * @param action - 包含文章 ID、評論 ID 和更新後評論物件的 action
     */
    updateComment(state, action: PayloadAction<{ articleId: number; commentId: number; comment: Comment }>) {
      const { articleId, commentId, comment } = action.payload
      state.articles = state.articles.map(a => {
        if (a.id === articleId) {
          const updatedComments = (a.comments || []).map(c => c.commentId === commentId ? comment : c) as Comment[]
          return {
            ...a,
            comments: updatedComments
          }
        }
        return a
      })
      state.feed = (state.feed ?? []).map(a => {
        if (a.id === articleId) {
          const updatedComments = (a.comments || []).map(c => c.commentId === commentId ? comment : c) as Comment[]
          return {
            ...a,
            comments: updatedComments
          }
        }
        return a
      })
    },
    /**
     * 更新用戶頭像
     * 更新當前用戶的頭像 URL
     * @param state - 當前狀態
     * @param action - 包含新頭像 URL 的 action
     */
    updateAvatar(state, action: PayloadAction<{ avatar: string }>) {
      if (state.currentUserId == null) return
      state.users = state.users.map(u => {
        if (u.id === state.currentUserId) {
          return { ...u, avatar: action.payload.avatar }
        }
        return u
      })
    },
  },
  /**
   * Extra Reducers - 處理異步 Thunk 的狀態更新
   */
  extraReducers(builder) {
    builder
      /**
       * 載入初始資料開始 - 設置載入狀態為 true
       */
      .addCase(loadInitialData.pending, (state) => {
        state.loading = true
      })
      /**
       * 載入初始資料完成 - 合併用戶資料、更新文章和關注列表，並構建動態消息
       */
      .addCase(loadInitialData.fulfilled, (state, action) => {
        // 合併用戶資料，保留現有用戶的頭像和個人資料
        const existingUsers = new Map(state.users.map(u => [u.username.toLowerCase(), u]))
        
        // 更新或添加新用戶
        action.payload.users.forEach(newUser => {
          const existingUser = existingUsers.get(newUser.username.toLowerCase())
          if (existingUser) {
            // 保留現有用戶的頭像和 headline（如果新用戶沒有）
            if (!newUser.avatar || newUser.avatar.includes('pravatar.cc')) {
              newUser.avatar = existingUser.avatar
            }
            if (!newUser.headline && existingUser.headline) {
              newUser.headline = existingUser.headline
              newUser.originalHeadline = existingUser.originalHeadline
            }
            // 保留現有用戶的其他資料
            newUser.id = existingUser.id
            newUser.email = existingUser.email || newUser.email
            newUser.phone = existingUser.phone || newUser.phone
            newUser.zipcode = existingUser.zipcode || newUser.zipcode
            newUser.dob = existingUser.dob || newUser.dob
          }
          existingUsers.set(newUser.username.toLowerCase(), newUser)
        })
        
        state.users = Array.from(existingUsers.values())
        state.followMap = action.payload.followMap
        state.articles = action.payload.articles
        state.loading = false
        
        // restore session
        try {
          const id = localStorage.getItem('currentUserId')
          if (id) state.currentUserId = Number(id)
        } catch {}
        
        // build initial feed if logged in
        // 注意：後端使用 username，前端使用 userId，需要根據 author 匹配
        if (state.currentUserId != null) {
          const currentUser = state.users.find(u => u.id === state.currentUserId)
          if (currentUser) {
            const currentUsername = currentUser.username
            const following = state.followMap[state.currentUserId] ?? []
            const followingUsernames = new Set<string>([
              currentUsername,
              ...following.map(f => f.name || '').filter(name => name)
            ])
            
            // 根據 author 過濾文章（因為後端使用 username）
            // 使用不區分大小寫的匹配
            state.feed = state.articles.filter(a => {
              if (!a.author) return false
              const articleAuthorLower = a.author.toLowerCase()
              return Array.from(followingUsernames).some(username => 
                username.toLowerCase() === articleAuthorLower
              )
            })
            
            console.log('✅ Feed built:', {
              currentUsername,
              followingCount: following.length,
              followingUsernames: Array.from(followingUsernames),
              articlesCount: state.articles.length,
              feedCount: state.feed.length,
              articleAuthors: [...new Set(state.articles.map(a => a.author))],
              feedAuthors: [...new Set(state.feed.map(a => a.author))]
            })
            
            // 如果 feed 為空但有用戶自己的文章，至少顯示自己的文章
            if (state.feed.length === 0 && state.articles.length > 0) {
              const ownArticles = state.articles.filter(a => 
                a.author && a.author.toLowerCase() === currentUsername.toLowerCase()
              )
              if (ownArticles.length > 0) {
                state.feed = ownArticles
                console.log('⚠️  Feed was empty, showing own articles:', ownArticles.length)
              } else {
                // 如果連自己的文章都沒有，顯示所有文章
                state.feed = state.articles
                console.log('⚠️  No own articles found, showing all articles')
              }
            }
          } else {
            // 如果找不到用戶，顯示所有文章
            state.feed = state.articles
            console.log('⚠️  Current user not found, showing all articles')
          }
        } else {
          state.feed = []
        }
      })
      /**
       * 載入初始資料失敗 - 設置載入狀態為 false
       */
      .addCase(loadInitialData.rejected, (state) => {
        state.loading = false
      })
      /**
       * 添加關注成功 - 清除關注錯誤訊息
       */
      .addCase(addFollowerThunk.fulfilled, (state) => {
        state.lastFollowerError = null
      })
      /**
       * 添加關注失敗 - 設置關注錯誤訊息
       */
      .addCase(addFollowerThunk.rejected, (state, action) => {
        state.lastFollowerError = action.payload as string || 'Failed to add follower.'
      })
  },
})

export const {
  loginSuccess,
  loginFailure,
  logout,
  registerUser,
  updateHeadline: updateHeadlineAction,
  addArticle: addArticleAction,
  addFollower: addFollowerAction,
  removeFollower: removeFollowerAction,
  updateProfile: updateProfileAction,
  setLoading,
  updateArticle: updateArticleAction,
  addComment: addCommentAction,
  updateComment: updateCommentAction,
  updateAvatar: updateAvatarAction,
} = slice.actions

export const appReducer = slice.reducer

/**
 * 登入異步 Thunk
 * 嘗試使用後端 API 登入，成功後載入用戶資料和文章
 * @param username - 用戶名稱
 * @param password - 密碼
 */
export const loginThunk = createAsyncThunk(
  'app/login',
  async (
    { username, password }: { username: string; password: string },
    { getState, dispatch },
  ) => {
    try {
      // 嘗試使用 API 登入
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ username: username.trim(), password: password.trim() }),
      })

      if (response.ok) {
        const data = await response.json()
        // 後端返回 {username, message: 'success'}
        
        // 先從後端 API 獲取當前用戶的頭像和個人資料
        let userAvatar = ''
        let userHeadline = ''
        let userEmail = ''
        let userPhone = ''
        let userZipcode = ''
        let userDob = ''
        
        try {
          const [avatarResponse, headlineResponse, emailResponse, phoneResponse, zipcodeResponse, dobResponse] = await Promise.all([
            fetch(`${API_BASE_URL}/avatar`, { credentials: 'include' }),
            fetch(`${API_BASE_URL}/headline`, { credentials: 'include' }),
            fetch(`${API_BASE_URL}/email`, { credentials: 'include' }),
            fetch(`${API_BASE_URL}/phone`, { credentials: 'include' }),
            fetch(`${API_BASE_URL}/zipcode`, { credentials: 'include' }),
            fetch(`${API_BASE_URL}/dob`, { credentials: 'include' }),
          ])
          
          if (avatarResponse.ok) {
            const avatarData = await avatarResponse.json()
            userAvatar = (avatarData.avatar && avatarData.avatar.trim() !== '') ? avatarData.avatar : ''
          }
          
          if (headlineResponse.ok) {
            const headlineData = await headlineResponse.json()
            userHeadline = headlineData.headline || ''
          }
          
          if (emailResponse.ok) {
            const emailData = await emailResponse.json()
            userEmail = emailData.email || ''
          }
          
          if (phoneResponse.ok) {
            const phoneData = await phoneResponse.json()
            userPhone = phoneData.phone || ''
          }
          
          if (zipcodeResponse.ok) {
            const zipcodeData = await zipcodeResponse.json()
            userZipcode = zipcodeData.zipcode || ''
          }
          
          if (dobResponse.ok) {
            const dobData = await dobResponse.json()
            userDob = dobData.dob || ''
          }
        } catch (error) {
          console.warn('Failed to load user profile:', error)
        }
        
        // 根據 username 找到或創建用戶
        const state = getState() as { app: AppState }
        let user = state.app.users.find(
          (u) => u.username.toLowerCase() === data.username.toLowerCase()
        )
        
        let userId: number
        
        if (!user) {
          // 如果找不到用戶，創建一個用戶物件
          userId = state.app.users.length > 0 
            ? Math.max(...state.app.users.map(u => u.id)) + 1 
            : 1
          
          const newUser: AppUser = {
            id: userId,
            username: data.username,
            displayName: data.username,
            email: userEmail,
            phone: userPhone,
            zipcode: userZipcode,
            dob: userDob,
            password: '',
            avatar: userAvatar || `https://i.pravatar.cc/150?img=${(userId % 70) + 1}`,
            headline: userHeadline,
            originalHeadline: userHeadline,
          }
          
          console.log('✅ Creating new user with avatar:', newUser.avatar)
          
          // 先設置 currentUserId，這樣 loadInitialData 才能正確構建 feed
          dispatch(loginSuccess(userId))
          
          // 使用 registerUser action 來添加用戶
          dispatch(registerUser(newUser))
        } else {
          // 更新現有用戶的頭像和 headline（如果從 API 獲取到）
          userId = user.id
          
          console.log('✅ Updating existing user:', {
            userId: user.id,
            oldAvatar: user.avatar,
            newAvatar: userAvatar
          })
          
          // 先設置 currentUserId，這樣 loadInitialData 才能正確構建 feed
          dispatch(loginSuccess(userId))
          
          if (userAvatar && userAvatar.trim() !== '') {
            dispatch(updateAvatarAction({ avatar: userAvatar }))
            console.log('✅ Avatar updated to:', userAvatar)
          }
          if (userHeadline && userHeadline.trim() !== '') {
            dispatch(updateHeadlineAction(userHeadline))
          }
        }
        
        // 在設置 currentUserId 之後重新載入資料以獲取完整的用戶和文章資訊
        await dispatch(loadInitialData())
        
        return true
      } else {
        const error = await response.json().catch(() => ({ error: 'Login failed' }))
        dispatch(loginFailure(error.error || error.message || 'Invalid username or password.'))
        return false
      }
    } catch (error) {
      // 後備方案：使用本地資料
      console.warn('API 無法連接，使用本地驗證:', error)
      const state = getState() as { app: AppState }
      const users = state.app.users
      const user = users.find(
        (u) => u.username.toLowerCase() === username.trim().toLowerCase(),
      )
      if (!user || user.password !== password.trim()) {
        dispatch(loginFailure('Invalid username or password.'))
        return false
      }
      dispatch(loginSuccess(user.id))
      return true
    }
  },
)

/**
 * 註冊新用戶異步 Thunk
 * 嘗試使用後端 API 註冊新用戶
 * @param accountName - 帳號名稱（用戶名稱）
 * @param email - 電子郵件
 * @param phone - 電話號碼
 * @param dob - 出生日期
 */
export const registerThunk = createAsyncThunk(
  'app/register',
  async ({ accountName, email, phone, dob }: { accountName: string; email: string; phone: string; dob: string }, { getState, dispatch }) => {
    const username = accountName.trim()
    if (!username) {
      dispatch(loginFailure('Please choose an account name to register.'))
      return false
    }
    
    try {
      // 嘗試使用 API 註冊
      const response = await fetch(`${API_BASE_URL}/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ username: username, password: 'welcome', email: email.trim(), phone: phone.trim(), dob: dob.trim() }),
      })

      if (response.ok) {
        const data = await response.json()
        // 後端返回 {username, message: 'success'}
        // 創建本地用戶物件
        const state = getState() as { app: AppState }
        const nextId = Math.max(0, ...state.app.users.map((u) => u.id)) + 1
        const newUser: AppUser = {
          id: nextId,
          username: data.username,
          displayName: data.username,
          email: email.trim(),
          phone: phone.trim(),
          zipcode: '77005',
          dob: dob.trim(),
          password: 'welcome',
          avatar: `https://i.pravatar.cc/150?img=${(nextId % 70) + 1}`,
          headline: 'Getting started with RiceBook!',
          originalHeadline: 'Getting started with RiceBook!',
        }
        dispatch(registerUser(newUser))
        return true
      } else {
        const error = await response.json().catch(() => ({ error: 'Registration failed' }))
        dispatch(loginFailure(error.error || error.message || 'Registration failed.'))
        return false
      }
    } catch (error) {
      // 後備方案：使用本地註冊
      console.warn('API 無法連接，使用本地註冊:', error)
      const state = getState() as { app: AppState }
      const taken = state.app.users.some(
        (u) => u.username.toLowerCase() === username.toLowerCase(),
      )
      if (taken) {
        dispatch(loginFailure('That account name is already taken.'))
        return false
      }
      const nextId = Math.max(0, ...state.app.users.map((u) => u.id)) + 1
      const newUser: AppUser = {
        id: nextId,
        username,
        displayName: username,
        email: email.trim(),
        phone: phone.trim(),
        zipcode: '77005',
        dob: dob.trim(),
        password: 'welcome',
        avatar: `https://i.pravatar.cc/150?img=${(nextId % 70) + 1}`,
        headline: 'Getting started with RiceBook!',
        originalHeadline: 'Getting started with RiceBook!',
      }
      dispatch(registerUser(newUser))
      return true
    }
  },
)

/**
 * 發布文章異步 Thunk
 * 使用後端 API 發布新文章，可選包含圖片
 * @param text - 文章內容
 * @param imageFile - 可選的圖片檔案
 */
export const postArticleThunk = createAsyncThunk(
  'app/postArticle',
  async ({ text, imageFile }: { text: string; imageFile?: File }, { dispatch }) => {
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
      const formData = new FormData()
      formData.append('text', text)
      if (imageFile) {
        formData.append('image', imageFile)
      }

      const response = await fetch(`${API_BASE_URL}/article`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      })

      if (response.ok) {
        const articles = await response.json()
        if (articles && articles.length > 0) {
          const article = articles[0]
          const newArticle: Article = {
            id: article.pid,
            userId: 0,
            author: article.author,
            title: article.text.split('\n')[0]?.slice(0, 40) || 'New update',
            body: article.text,
            createdAt: article.date,
            // 處理圖片 URL：空字串轉為 undefined
            image: (article.image && article.image.trim() !== '') ? article.image : undefined,
            comments: [],
          }
          dispatch(addArticleAction({ content: '', article: newArticle }))
          return true
        }
      }
      return false
    } catch (error) {
      console.error('Error posting article:', error)
      return false
    }
  },
)

/**
 * 更新文章異步 Thunk
 * 使用後端 API 更新現有文章的內容和/或圖片
 * @param articleId - 要更新的文章 ID
 * @param text - 可選的新文章內容
 * @param imageFile - 可選的新圖片檔案
 */
export const updateArticleThunk = createAsyncThunk(
  'app/updateArticle',
  async ({ articleId, text, imageFile }: { articleId: number; text?: string; imageFile?: File }, { dispatch }) => {
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
      const formData = new FormData()
      if (text !== undefined) {
        formData.append('text', text)
      }
      if (imageFile) {
        formData.append('image', imageFile)
      }

      const response = await fetch(`${API_BASE_URL}/articles/${articleId}`, {
        method: 'PUT',
        credentials: 'include',
        body: formData,
      })

      if (response.ok) {
        const article = await response.json()
        const updatedArticle: Article = {
          id: article.pid,
          userId: 0,
          author: article.author,
          title: article.text.split('\n')[0]?.slice(0, 40) || 'New update',
          body: article.text,
            createdAt: article.date,
            // 處理圖片 URL：空字串轉為 undefined
            image: (article.image && article.image.trim() !== '') ? article.image : undefined,
            comments: article.comments ? article.comments.map((c: any) => ({
            commentId: c.commentId,
            author: c.author,
            text: c.text,
            date: c.date,
          })) : [],
        }
        dispatch(updateArticleAction({ article: updatedArticle }))
        return true
      }
      return false
    } catch (error) {
      console.error('Error updating article:', error)
      return false
    }
  },
)

/**
 * 添加評論異步 Thunk
 * 使用後端 API 在指定文章中添加新評論
 * @param articleId - 文章 ID
 * @param text - 評論內容
 */
export const addCommentThunk = createAsyncThunk(
  'app/addComment',
  async ({ articleId, text }: { articleId: number; text: string }, { dispatch }) => {
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
      const response = await fetch(`${API_BASE_URL}/articles/${articleId}/comment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ text }),
      })

      if (response.ok) {
        const comment = await response.json()
        const newComment: Comment = {
          commentId: comment.commentId,
          author: comment.author,
          text: comment.text,
          date: comment.date,
        }
        dispatch(addCommentAction({ articleId, comment: newComment }))
        return true
      }
      return false
    } catch (error) {
      console.error('Error adding comment:', error)
      return false
    }
  },
)

/**
 * 更新評論異步 Thunk
 * 使用後端 API 更新指定文章的指定評論
 * @param articleId - 文章 ID
 * @param commentId - 評論 ID
 * @param text - 新的評論內容
 */
export const updateCommentThunk = createAsyncThunk(
  'app/updateComment',
  async ({ articleId, commentId, text }: { articleId: number; commentId: number; text: string }, { dispatch }) => {
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
      const response = await fetch(`${API_BASE_URL}/articles/${articleId}/comment/${commentId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ text }),
      })

      if (response.ok) {
        const comment = await response.json()
        const updatedComment: Comment = {
          commentId: comment.commentId,
          author: comment.author,
          text: comment.text,
          date: comment.date,
        }
        dispatch(updateCommentAction({ articleId, commentId, comment: updatedComment }))
        return true
      }
      return false
    } catch (error) {
      console.error('Error updating comment:', error)
      return false
    }
  },
)

/**
 * 更新頭像異步 Thunk
 * 使用後端 API 上傳並更新當前用戶的頭像
 * @param imageFile - 頭像圖片檔案
 */
export const updateAvatarThunk = createAsyncThunk(
  'app/updateAvatar',
  async (imageFile: File, { dispatch }) => {
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
      const formData = new FormData()
      formData.append('image', imageFile)

      const response = await fetch(`${API_BASE_URL}/avatar`, {
        method: 'PUT',
        credentials: 'include',
        body: formData,
      })

      if (response.ok) {
        const data = await response.json()
        dispatch(updateAvatarAction({ avatar: data.avatar }))
        return true
      }
      return false
    } catch (error) {
      console.error('Error updating avatar:', error)
      return false
    }
  },
)

/**
 * 添加關注異步 Thunk
 * 使用後端 API 將指定用戶添加到當前用戶的關注列表
 * @param username - 要關注的用戶名稱
 */
export const addFollowerThunk = createAsyncThunk(
  'app/addFollower',
  async (username: string, { dispatch, rejectWithValue }) => {
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
      const response = await fetch(`${API_BASE_URL}/following/${username}`, {
        method: 'PUT',
        credentials: 'include',
      })
      
      if (response.ok) {
        await response.json() // 確認響應成功
        // 調用同步 action 更新前端狀態
        dispatch(addFollowerAction(username))
        // 重新載入資料以獲取新 follower 的文章
        dispatch(loadInitialData())
        console.log('✅ Added follower via API:', username)
        return true
      } else {
        // 嘗試解析錯誤訊息
        let errorMessage = `Failed to add follower: ${response.status}`
        try {
          const errorData = await response.json()
          if (errorData.error) {
            errorMessage = errorData.error
          }
        } catch (e) {
          // 如果無法解析 JSON，使用默認錯誤訊息
        }
        console.error('Failed to add follower:', errorMessage)
        return rejectWithValue(errorMessage)
      }
    } catch (error) {
      console.error('Error adding follower:', error)
      return rejectWithValue('Network error: Failed to add follower.')
    }
  }
)

/**
 * 移除關注異步 Thunk
 * 使用後端 API 從當前用戶的關注列表中移除指定用戶
 * @param id - 要取消關注的用戶 ID（前端使用）
 * @param username - 要取消關注的用戶名稱（後端使用）
 */
export const removeFollowerThunk = createAsyncThunk(
  'app/removeFollower',
  async ({ id, username }: { id: number; username: string }, { dispatch }) => {
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
      const response = await fetch(`${API_BASE_URL}/following/${username}`, {
        method: 'DELETE',
        credentials: 'include',
      })
      
      if (response.ok) {
        await response.json() // 確認響應成功
        // 調用同步 action 更新前端狀態
        dispatch(removeFollowerAction({ id, username }))
        console.log('✅ Removed follower via API:', username)
        return true
      } else {
        console.error('Failed to remove follower:', response.status)
        return false
      }
    } catch (error) {
      console.error('Error removing follower:', error)
      return false
    }
  }
)

/**
 * 登出異步 Thunk
 * 使用後端 API 登出當前用戶，並清除所有本地狀態
 */
export const logoutThunk = createAsyncThunk(
  'app/logout',
  async (_, { dispatch }) => {
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
      await fetch(`${API_BASE_URL}/logout`, {
        method: 'PUT',
        credentials: 'include',
      })
      dispatch(logout())
      return true
    } catch (error) {
      console.error('Error logging out:', error)
      dispatch(logout())
      return false
    }
  },
)

/**
 * 更新狀態訊息異步 Thunk
 * 使用後端 API 更新當前用戶的狀態訊息（headline）
 * @param headline - 新的狀態訊息
 */
export const updateHeadlineThunk = createAsyncThunk(
  'app/updateHeadline',
  async (headline: string, { dispatch }) => {
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
      const response = await fetch(`${API_BASE_URL}/headline`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ headline }),
      })

      if (response.ok) {
        const data = await response.json()
        dispatch(updateHeadlineAction(data.headline))
        return true
      }
      return false
    } catch (error) {
      console.error('Error updating headline:', error)
      return false
    }
  },
)

/**
 * 更新電子郵件異步 Thunk
 * 使用後端 API 更新當前用戶的電子郵件地址
 * @param email - 新的電子郵件地址
 */
export const updateEmailThunk = createAsyncThunk(
  'app/updateEmail',
  async (email: string, { dispatch, getState }) => {
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
      const response = await fetch(`${API_BASE_URL}/email`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ email }),
      })

      if (response.ok) {
        const data = await response.json()
        const state = getState() as { app: AppState }
        if (state.app.currentUserId) {
          dispatch(updateProfileAction({ updates: { email: data.email } }))
        }
        return true
      }
      return false
    } catch (error) {
      console.error('Error updating email:', error)
      return false
    }
  },
)

/**
 * 更新電話號碼異步 Thunk
 * 使用後端 API 更新當前用戶的電話號碼
 * @param phone - 新的電話號碼
 */
export const updatePhoneThunk = createAsyncThunk(
  'app/updatePhone',
  async (phone: string, { dispatch, getState }) => {
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
      const response = await fetch(`${API_BASE_URL}/phone`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ phone }),
      })

      if (response.ok) {
        const data = await response.json()
        const state = getState() as { app: AppState }
        if (state.app.currentUserId) {
          dispatch(updateProfileAction({ updates: { phone: data.phone } }))
        }
        return true
      }
      return false
    } catch (error) {
      console.error('Error updating phone:', error)
      return false
    }
  },
)

/**
 * 更新郵遞區號異步 Thunk
 * 使用後端 API 更新當前用戶的郵遞區號
 * @param zipcode - 新的郵遞區號
 */
export const updateZipcodeThunk = createAsyncThunk(
  'app/updateZipcode',
  async (zipcode: string, { dispatch, getState }) => {
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
      const response = await fetch(`${API_BASE_URL}/zipcode`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ zipcode }),
      })

      if (response.ok) {
        const data = await response.json()
        const state = getState() as { app: AppState }
        if (state.app.currentUserId) {
          dispatch(updateProfileAction({ updates: { zipcode: data.zipcode } }))
        }
        return true
      }
      return false
    } catch (error) {
      console.error('Error updating zipcode:', error)
      return false
    }
  },
)

/**
 * 更新密碼異步 Thunk
 * 使用後端 API 更新當前用戶的密碼
 * @param password - 新密碼
 */
export const updatePasswordThunk = createAsyncThunk(
  'app/updatePassword',
  async (password: string, { dispatch }) => {
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
      const response = await fetch(`${API_BASE_URL}/password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ password }),
      })

      if (response.ok) {
        // Password update is handled by backend, just update local state
        dispatch(updateProfileAction({ updates: {}, password }))
        return true
      }
      return false
    } catch (error) {
      console.error('Error updating password:', error)
      return false
    }
  },
)


