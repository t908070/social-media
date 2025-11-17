import { describe, it, expect, vi, beforeEach } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
import { appReducer, loadInitialData, registerThunk } from '../store/appSlice'

function makeStore(preloaded?: any) {
  return configureStore({ reducer: (state, action) => ({ app: appReducer((state as any)?.app, action) }), preloadedState: preloaded })
}

const baseUsers = [
  { id: 1, username: 'Bret', displayName: 'Leanne Graham', email: 'leanne@example.com', phone: '555-010-0000', zipcode: '77005', dob: '1990-01-01', password: 'Kulas Light', avatar: 'x', headline: 'Hello world', originalHeadline: 'Hello world' },
  { id: 2, username: 'Antonette', displayName: 'Ervin Howell', email: 'ervin@example.com', phone: '555-010-0000', zipcode: '77005', dob: '1990-01-01', password: 'Victor Plains', avatar: 'y', headline: 'Howdy', originalHeadline: 'Howdy' },
]

const baseArticles = [
  { id: 10, userId: 1, author: 'Leanne Graham', title: 't', body: 'alpha', createdAt: new Date().toISOString() },
  { id: 11, userId: 2, author: 'Ervin Howell', title: 't2', body: 'beta', createdAt: new Date(Date.now() - 1000).toISOString() },
]

describe('appSlice extra coverage', () => {
  beforeEach(() => {
    // reset localStorage
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => null),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
      key: vi.fn(),
      length: 0,
    })
  })

  it('updateHeadline persists and mutates the correct user', () => {
    const store = makeStore({ app: { users: baseUsers, articles: baseArticles, followMap: { 1: [], 2: [] }, currentUserId: 1, loading: false, loginError: null } })
    store.dispatch({ type: 'app/updateHeadline', payload: 'New Headline' })
    const user = store.getState().app.users.find((u:any) => u.id === 1)
    expect(user?.headline).toBe('New Headline')
  })

  it('addArticle adds to articles and feed (authored by current user)', () => {
    const store = makeStore({ app: { users: baseUsers, articles: baseArticles, followMap: { 1: [], 2: [] }, currentUserId: 1, loading: false, loginError: null, feed: baseArticles.filter((a:any)=>a.userId===1) } })
    const beforeArticles = store.getState().app.articles.length
    const beforeFeed = store.getState().app.feed?.length ?? 0
    store.dispatch({ type: 'app/addArticle', payload: { content: 'hello world' } })
    const afterArticles = store.getState().app.articles.length
    const afterFeed = store.getState().app.feed?.length ?? 0
    expect(afterArticles).toBeGreaterThan(beforeArticles)
    expect(afterFeed).toBeGreaterThan(beforeFeed)
  })

  it('addArticle with empty content does nothing', () => {
    const store = makeStore({ app: { users: baseUsers, articles: baseArticles, followMap: { 1: [], 2: [] }, currentUserId: 1, loading: false, loginError: null, feed: baseArticles.filter((a:any)=>a.userId===1) } })
    const before = store.getState().app.articles.length
    store.dispatch({ type: 'app/addArticle', payload: { content: '   ' } })
    const after = store.getState().app.articles.length
    expect(after).toBe(before)
  })

  it('addFollower with non-existent user sets lastFollowerError and does not change feed', () => {
    const store = makeStore({ app: { users: baseUsers, articles: baseArticles, followMap: { 1: [], 2: [] }, currentUserId: 1, loading: false, loginError: null, feed: baseArticles.filter((a:any)=>a.userId===1) } })
    const before = store.getState().app.feed?.length ?? 0
    store.dispatch({ type: 'app/addFollower', payload: 'NoSuchUser' })
    const state = store.getState().app as any
    expect(state.lastFollowerError).toBeTruthy()
    expect((state.feed ?? []).length).toBe(before)
  })

  it('removeFollower removes only removed user articles from feed', () => {
    const store = makeStore({ app: { users: baseUsers, articles: baseArticles, followMap: { 1: [], 2: [] }, currentUserId: 1, loading: false, loginError: null, feed: baseArticles.filter((a:any)=>[1,2].includes(a.userId)) } })
    store.dispatch({ type: 'app/addFollower', payload: 'Antonette' })
    const follower = store.getState().app.followMap[1][0]
    const before = store.getState().app.feed?.length ?? 0
    store.dispatch({ type: 'app/removeFollower', payload: follower.id })
    const after = store.getState().app.feed?.length ?? 0
    expect(after).toBeLessThan(before)
    // ensure current user's posts remain
    const remainsUser1 = (store.getState().app.feed ?? []).some((a:any)=> a.userId === 1)
    expect(remainsUser1).toBe(true)
  })

  it('rebuildFeed reconstructs feed based on followMap and session', () => {
    const store = makeStore({ app: { users: baseUsers, articles: baseArticles, followMap: { 1: [{ id: 2, name: 'Ervin Howell', headline: 'Howdy', avatar: 'y', userId: 2 }] }, currentUserId: 1, loading: false, loginError: null } })
    store.dispatch({ type: 'app/rebuildFeed' })
    const feed = store.getState().app.feed ?? []
    const ids = new Set(feed.map((a:any)=>a.userId))
    expect(ids.has(1)).toBe(true)
    expect(ids.has(2)).toBe(true)
  })

  it('logout clears currentUser and feed', () => {
    const store = makeStore({ app: { users: baseUsers, articles: baseArticles, followMap: { 1: [], 2: [] }, currentUserId: 1, loading: false, loginError: null, feed: baseArticles } })
    store.dispatch({ type: 'app/logout' })
    expect(store.getState().app.currentUserId).toBeNull()
    expect((store.getState().app.feed ?? []).length).toBe(0)
  })

  it('setLoading toggles loading state', () => {
    const store = makeStore({ app: { users: [], articles: [], followMap: {}, currentUserId: null, loading: false, loginError: null } })
    store.dispatch({ type: 'app/setLoading', payload: true })
    expect(store.getState().app.loading).toBe(true)
  })

  it('updateProfile updates email and password for current user', () => {
    const store = makeStore({ app: { users: baseUsers, articles: baseArticles, followMap: { 1: [], 2: [] }, currentUserId: 1, loading: false, loginError: null } })
    store.dispatch({ type: 'app/updateProfile', payload: { updates: { email: 'new@email.com' }, password: 'newpass' } })
    const user = store.getState().app.users.find((u:any)=>u.id===1)
    expect(user?.email).toBe('new@email.com')
    expect(user?.password).toBe('newpass')
  })

  it('loadInitialData fulfilled builds users/articles/followMap and feed with session + headline overrides', async () => {
    const rawUsers = [
      { id: 3, name: 'Clementine Bauch', username: 'Samantha', email: 'sam@example.com', phone: '1-463-123', website: 'x', address: { street: 'Douglas Extension', suite: 'Suite 847', city: 'McKenziehaven', zipcode: '59590-4157' }, company: { name: 'Romaguera-Jacobson', catchPhrase: 'Proactive didactic contingency', bs: 'synergize scalable supply-chains' } },
      { id: 4, name: 'Patricia Lebsack', username: 'Karianne', email: 'kari@example.com', phone: '493-170-9623', website: 'y', address: { street: 'Hoeger Mall', suite: 'Apt. 692', city: 'South Elvis', zipcode: '53919-4257' }, company: { name: 'Robel-Corkery', catchPhrase: 'Multi-tiered zero tolerance productivity', bs: 'transition cutting-edge web services' } },
    ]
    const rawPosts = [
      { userId: 3, id: 31, title: 'p1', body: 'hello from 3' },
      { userId: 4, id: 41, title: 'p2', body: 'hello from 4' },
    ]
    // headline override
    ;(localStorage.setItem as any).mockClear?.()
    ;(localStorage.getItem as any).mockImplementation((key: string) => {
      if (key === 'userHeadlines') return JSON.stringify({ 3: 'Persisted headline' })
      if (key === 'currentUserId') return '3'
      return null
    })
    // mock fetch
    const json1 = vi.fn().mockResolvedValue(rawUsers)
    const json2 = vi.fn().mockResolvedValue(rawPosts)
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ json: json1 })
      .mockResolvedValueOnce({ json: json2 })
    vi.stubGlobal('fetch', fetchMock as any)

    const store = makeStore({ app: { users: [], articles: [], followMap: {}, currentUserId: null, loading: false, loginError: null } })
    await store.dispatch<any>(loadInitialData())
    const state: any = store.getState().app
    expect(state.users.length).toBeGreaterThan(0)
    expect(state.articles.length).toBe(2)
    expect(state.followMap[state.users[0].id]?.length).toBe(3)
    // restored session currentUserId
    expect(state.currentUserId).toBe(3)
    // headline persisted applied
    const u3 = state.users.find((u:any)=>u.id===3)
    expect(u3.headline).toBe('Persisted headline')
    // feed contains current user posts
    expect((state.feed ?? []).some((a:any)=>a.userId===3)).toBe(true)
  })

  it('loadInitialData pending/rejected toggles loading', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('fail'))
    vi.stubGlobal('fetch', fetchMock as any)
    const store = makeStore({ app: { users: [], articles: [], followMap: {}, currentUserId: null, loading: false, loginError: null } })
    // pending
    store.dispatch({ type: 'app/loadInitial/pending' })
    expect(store.getState().app.loading).toBe(true)
    // rejected
    store.dispatch({ type: 'app/loadInitial/rejected' })
    expect(store.getState().app.loading).toBe(false)
  })

  it('registerThunk failure on empty and duplicate usernames', async () => {
    const store = makeStore({ app: { users: baseUsers, articles: baseArticles, followMap: { 1: [], 2: [] }, currentUserId: null, loading: false, loginError: null } })
    const res1 = await store.dispatch<any>(registerThunk({ accountName: '   ', email: 'test@example.com', phone: '555-123-4567', dob: '1990-01-01' }))
    expect(res1.payload).toBe(false)
    const res2 = await store.dispatch<any>(registerThunk({ accountName: 'Bret', email: 'test@example.com', phone: '555-123-4567', dob: '1990-01-01' }))
    expect(res2.payload).toBe(false)
  })
})


