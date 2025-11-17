/**
 * 應用程式 Context
 * 提供全域狀態和功能的 React Context，讓所有組件都能存取應用程式的狀態和操作
 */
import { createContext, useContext, useEffect, type ReactNode } from 'react'
import type { AppUser, Article, FollowEntry } from '../types'
import { useDispatch, useSelector } from 'react-redux'
import { type AppDispatch, type RootState } from '../store/store'
import {
  addCommentThunk,
  addFollowerThunk,
  loadInitialData,
  loginThunk,
  logoutThunk,
  postArticleThunk,
  registerThunk,
  removeFollowerThunk,
  updateArticleThunk,
  updateAvatarThunk,
  updateCommentThunk,
  updateEmailThunk,
  updateHeadlineThunk,
  updatePasswordThunk,
  updatePhoneThunk,
  updateProfileAction,
  updateZipcodeThunk,
} from '../store/appSlice'

/**
 * 應用程式 Context 的介面定義
 * 包含所有可用的狀態和功能方法
 */
interface AppContextValue {
  // 狀態資料
  users: AppUser[]                    // 所有用戶列表
  currentUserId: number | null        // 當前登入用戶的 ID
  currentUser: AppUser | null          // 當前登入用戶的完整資料
  articles: Article[]                  // 當前用戶的動態消息（feed）
  allArticles: Article[]              // 所有文章列表
  following: FollowEntry[]             // 當前用戶關注的用戶列表
  loading: boolean                     // 資料載入中狀態
  loginError: string | null            // 登入錯誤訊息
  lastFollowerError: string | null     // 最後一次添加關注時的錯誤訊息
  
  // 認證功能
  login: (username: string, password: string) => Promise<boolean>              // 登入
  register: (accountName: string, email: string, phone: string, dob: string) => Promise<boolean>  // 註冊
  logout: () => void                                                           // 登出
  
  // 用戶資料功能
  updateHeadline: (headline: string) => Promise<boolean>                      // 更新狀態訊息
  updateProfile: (updates: Partial<AppUser>, password?: string) => Promise<boolean>  // 更新個人資料
  updateAvatar: (imageFile: File) => Promise<boolean>                          // 更新頭像
  
  // 文章功能
  addArticle: (content: string, imageFile?: File) => Promise<boolean>          // 發布文章
  updateArticle: (articleId: number, text?: string, imageFile?: File) => Promise<boolean>  // 更新文章
  
  // 評論功能
  addComment: (articleId: number, text: string) => Promise<boolean>           // 添加評論
  updateComment: (articleId: number, commentId: number, text: string) => Promise<boolean>  // 更新評論
  
  // 關注功能
  addFollower: (name: string) => Promise<boolean>                             // 添加關注
  removeFollower: (id: number) => void                                         // 移除關注
}

/**
 * 建立應用程式 Context
 */
const AppContext = createContext<AppContextValue | undefined>(undefined)

/**
 * 應用程式 Context Provider 組件
 * 提供應用程式的全域狀態和功能給所有子組件
 * @param children - 子組件
 */
export function AppProvider({ children }: { children: ReactNode }) {
  const dispatch = useDispatch<AppDispatch>()
  const users = useSelector((s: RootState) => s.app.users)
  const allArticles = useSelector((s: RootState) => s.app.articles)
  const articles = useSelector((s: RootState) => (s.app.feed ?? s.app.articles))
  const currentUserId = useSelector((s: RootState) => s.app.currentUserId)
  const followMap = useSelector((s: RootState) => s.app.followMap)
  const loading = useSelector((s: RootState) => s.app.loading)
  const loginError = useSelector((s: RootState) => s.app.loginError)
  const lastFollowerError = useSelector((s: RootState) => s.app.lastFollowerError)
  const following = (currentUserId ? followMap[currentUserId] : []) ?? []
  const currentUser = currentUserId ? users.find((u) => u.id === currentUserId) ?? null : null

  // 組件掛載時載入初始資料
  useEffect(() => {
    dispatch(loadInitialData())
  }, [dispatch])

  /**
   * 登入功能
   * @param username - 用戶名稱
   * @param password - 密碼
   * @returns 登入是否成功
   */
  const login = async (username: string, password: string) => {
    const result = await dispatch(loginThunk({ username, password }))
    return (result.payload as boolean) === true
  }

  /**
   * 註冊新用戶功能
   * @param accountName - 帳號名稱
   * @param email - 電子郵件
   * @param phone - 電話號碼
   * @param dob - 出生日期
   * @returns 註冊是否成功
   */
  const register = async (accountName: string, email: string, phone: string, dob: string) => {
    const result = await dispatch(registerThunk({ accountName, email, phone, dob }))
    return (result.payload as boolean) === true
  }

  /**
   * 登出功能
   */
  const logout = async () => {
    await dispatch(logoutThunk())
  }

  /**
   * 更新狀態訊息功能
   * @param headline - 新的狀態訊息
   * @returns 更新是否成功
   */
  const updateHeadline = async (headline: string) => {
    const result = await dispatch(updateHeadlineThunk(headline))
    return (result.payload as boolean) === true
  }

  /**
   * 發布文章功能
   * @param content - 文章內容
   * @param imageFile - 可選的圖片檔案
   * @returns 發布是否成功
   */
  const addArticle = async (content: string, imageFile?: File) => {
    const result = await dispatch(postArticleThunk({ text: content, imageFile }))
    return (result.payload as boolean) === true
  }

  /**
   * 更新文章功能
   * @param articleId - 文章 ID
   * @param text - 可選的新文章內容
   * @param imageFile - 可選的新圖片檔案
   * @returns 更新是否成功
   */
  const updateArticle = async (articleId: number, text?: string, imageFile?: File) => {
    const result = await dispatch(updateArticleThunk({ articleId, text, imageFile }))
    return (result.payload as boolean) === true
  }

  /**
   * 添加評論功能
   * @param articleId - 文章 ID
   * @param text - 評論內容
   * @returns 添加是否成功
   */
  const addComment = async (articleId: number, text: string) => {
    const result = await dispatch(addCommentThunk({ articleId, text }))
    return (result.payload as boolean) === true
  }

  /**
   * 更新評論功能
   * @param articleId - 文章 ID
   * @param commentId - 評論 ID
   * @param text - 新的評論內容
   * @returns 更新是否成功
   */
  const updateComment = async (articleId: number, commentId: number, text: string) => {
    const result = await dispatch(updateCommentThunk({ articleId, commentId, text }))
    return (result.payload as boolean) === true
  }

  /**
   * 添加關注功能
   * @param name - 要關注的用戶名稱
   * @returns 添加是否成功
   */
  const addFollower = async (name: string) => {
    const result = await dispatch(addFollowerThunk(name))
    return (result.payload as boolean) === true
  }

  /**
   * 移除關注功能
   * @param id - 要取消關注的用戶 ID
   */
  const removeFollower = async (id: number) => {
    // 需要從 followMap 中找到對應的 username
    if (currentUserId == null) return
    
    const followEntry = followMap[currentUserId]?.find(e => e.id === id)
    if (followEntry) {
      const username = followEntry.name // 使用 name 作為 username
      const result = await dispatch(removeFollowerThunk({ id, username }))
      return (result.payload as boolean) === true
    }
  }

  /**
   * 更新個人資料功能
   * 支援同時更新多個欄位（email、phone、zipcode、password）
   * @param updates - 要更新的欄位
   * @param password - 可選的新密碼
   * @returns 更新是否成功
   */
  const updateProfile = async (updates: Partial<AppUser>, password?: string) => {
    // 透過 API 更新多個欄位
    const promises: Promise<any>[] = []
    
    if (updates.email !== undefined) {
      promises.push(dispatch(updateEmailThunk(updates.email)))
    }
    if (updates.phone !== undefined) {
      promises.push(dispatch(updatePhoneThunk(updates.phone)))
    }
    if (updates.zipcode !== undefined) {
      promises.push(dispatch(updateZipcodeThunk(updates.zipcode)))
    }
    if (password) {
      promises.push(dispatch(updatePasswordThunk(password)))
    }
    
    // 等待所有更新完成
    if (promises.length > 0) {
      const results = await Promise.all(promises)
      // 同時更新本地狀態中的 displayName（後端不儲存此欄位）
      if (updates.displayName !== undefined) {
        dispatch(updateProfileAction({ updates: { displayName: updates.displayName } }))
      }
      return results.every(r => (r.payload as boolean) === true)
    } else if (updates.displayName !== undefined) {
      // 僅更新 displayName，不需要 API 呼叫
      dispatch(updateProfileAction({ updates: { displayName: updates.displayName } }))
      return true
    }
    
    return false
  }

  /**
   * 更新頭像功能
   * @param imageFile - 頭像圖片檔案
   * @returns 更新是否成功
   */
  const updateAvatar = async (imageFile: File) => {
    const result = await dispatch(updateAvatarThunk(imageFile))
    return (result.payload as boolean) === true
  }

  const contextValue: AppContextValue = {
    users,
    currentUser,
    currentUserId,
    articles,
    allArticles,
    following,
    loading,
    loginError,
    lastFollowerError: lastFollowerError || null,
    login,
    register,
    logout,
    updateHeadline,
    addArticle,
    updateArticle,
    addComment,
    updateComment,
    addFollower,
    removeFollower,
    updateProfile,
    updateAvatar,
  }

  return <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>
}

/**
 * 使用應用程式 Context 的 Hook
 * 在組件中呼叫此 Hook 以存取應用程式的狀態和功能
 * @returns 應用程式 Context 的值
 * @throws 如果不在 AppProvider 內使用會拋出錯誤
 */
export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) {
    throw new Error('useAppContext must be used within an AppProvider')
  }
  return ctx
}

