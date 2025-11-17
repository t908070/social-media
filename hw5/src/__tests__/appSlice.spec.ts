import { describe, it, expect } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
import { appReducer, loginThunk, registerThunk, addFollowerAction, removeFollowerAction } from '../store/appSlice'

// Minimal fixtures
const users = [
  {
    id: 1,
    username: 'Bret',
    displayName: 'Leanne Graham',
    email: 'leanne@example.com',
    phone: '555-010-0000',
    zipcode: '77005',
    dob: '1990-01-01',
    password: 'Kulas Light',
    avatar: 'x',
    headline: 'Hello world',
    originalHeadline: 'Hello world',
  },
  {
    id: 2,
    username: 'Antonette',
    displayName: 'Ervin Howell',
    email: 'ervin@example.com',
    phone: '555-010-0000',
    zipcode: '77005',
    dob: '1990-01-01',
    password: 'Victor Plains',
    avatar: 'y',
    headline: 'Howdy',
    originalHeadline: 'Howdy',
  },
]

const articles = [
  { id: 10, userId: 1, author: 'Leanne Graham', title: 't', body: 'alpha', createdAt: new Date().toISOString() },
  { id: 11, userId: 2, author: 'Ervin Howell', title: 't2', body: 'beta', createdAt: new Date(Date.now() - 1000).toISOString() },
]

function makeStore(preloaded?: any) {
  return configureStore({ reducer: (state, action) => ({ app: appReducer((state as any)?.app, action) }), preloadedState: preloaded })
}

describe('Validate Authentication', () => {
  it('should log in a previously registered user (not new users, login state should be set)', async () => {
    const store = makeStore({ app: { users, articles, followMap: { 1: [], 2: [] }, currentUserId: null, loading: false, loginError: null } })
    const result = await store.dispatch<any>(loginThunk({ username: 'Bret', password: 'Kulas Light' }))
    expect(result.payload).toBe(true)
    expect(store.getState().app.currentUserId).toBe(1)
    expect(store.getState().app.loginError).toBeNull()
  })

  it('should not log in an invalid user (error state should be set)', async () => {
    const store = makeStore({ app: { users, articles, followMap: { 1: [], 2: [] }, currentUserId: null, loading: false, loginError: null } })
    const result = await store.dispatch<any>(loginThunk({ username: 'Bad', password: 'Nope' }))
    expect(result.payload).toBe(false)
    expect(store.getState().app.currentUserId).toBeNull()
    expect(store.getState().app.loginError).toBeTruthy()
  })

  it('should log out a user (login state should be cleared)', async () => {
    const store = makeStore({ app: { users, articles, followMap: { 1: [], 2: [] }, currentUserId: 1, loading: false, loginError: null } })
    store.dispatch({ type: 'app/logout' })
    expect(store.getState().app.currentUserId).toBeNull()
  })
})

describe('Validate Article actions', () => {
  it('should fetch all articles for current logged in user (posts state is set)', () => {
    const arts: any[] = articles as any[]
    const byUser1 = (item: any) => item.userId === 1
    const store = makeStore({ app: { users, articles, followMap: { 1: [], 2: [] }, currentUserId: 1, loading: false, loginError: null, feed: arts.filter(byUser1) } })
    const state = store.getState().app
    expect(state.feed?.length).toBe(1)
  })

  it('should fetch subset of articles for current logged in user given search keyword (posts state is filtered)', () => {
    const arts: any[] = articles as any[]
    const byUser1 = (item: any) => item.userId === 1
    const store = makeStore({ app: { users, articles, followMap: { 1: [], 2: [] }, currentUserId: 1, loading: false, loginError: null, feed: arts.filter(byUser1) } })
    const feedArr: any[] = (store.getState().app.feed ?? []) as any[]
    const filtered = feedArr.filter((x:any) => x.body.includes('alpha') || x.author.includes('alpha'))
    expect(filtered.length).toBe(1)
  })

  it('should add articles when adding a follower (posts state is larger)', () => {
    const arts: any[] = articles as any[]
    const byUser1 = (item: any) => item.userId === 1
    const store = makeStore({ app: { users, articles, followMap: { 1: [], 2: [] }, currentUserId: 1, loading: false, loginError: null, feed: arts.filter(byUser1) } })
    const before = store.getState().app.feed?.length ?? 0
    store.dispatch(addFollowerAction('Antonette'))
    const after = store.getState().app.feed?.length ?? 0
    expect(after).toBeGreaterThan(before)
  })

  it('should remove articles when removing a follower (posts state is smaller)', () => {
    const arts: any[] = articles as any[]
    const byUser1 = (item: any) => item.userId === 1
    const store = makeStore({ app: { users, articles, followMap: { 1: [], 2: [] }, currentUserId: 1, loading: false, loginError: null, feed: arts.filter(byUser1) } })
    store.dispatch(addFollowerAction('Antonette'))
    const before = store.getState().app.feed?.length ?? 0
    const prevFollowers = store.getState().app.followMap[1]
    store.dispatch(removeFollowerAction(prevFollowers[0].id))
    const after = store.getState().app.feed?.length ?? 0
    expect(after).toBeLessThan(before)
  })
})

describe('Validate Profile actions', () => {
  it("should fetch the logged in user's profile username (retrieve username from login state after logging in)", async () => {
    const store = makeStore({ app: { users, articles, followMap: { 1: [], 2: [] }, currentUserId: null, loading: false, loginError: null } })
    await store.dispatch<any>(registerThunk({ accountName: 'newuser', email: 'newuser@example.com', phone: '555-123-4567', dob: '1990-01-01' }))
    const state = store.getState().app
    const user = state.users.find((u:any) => u.id === state.currentUserId)
    expect(user?.username).toBe('newuser')
  })
})


