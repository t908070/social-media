import dotenv from 'dotenv'
import mongoose from 'mongoose'
import User from '../models/User.js'
import Article from '../models/Article.js'
import Follow from '../models/Follow.js'

dotenv.config()

const USERS_URL = 'https://jsonplaceholder.typicode.com/users'
const POSTS_URL = 'https://jsonplaceholder.typicode.com/posts'
const ARTICLE_IMAGES = [
  'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=800&q=80',
]

function normalizeUsers(raw) {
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

function createFollowMap(users) {
  const map = {}
  users.forEach((user, index) => {
    const entries = []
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
    map[user.id] = entries
  })
  return map
}

function createArticles(posts, users) {
  const lookup = new Map(users.map((user) => [user.id, user]))
  const imageCounter = new Map()
  return posts
    .filter((post) => lookup.has(post.userId))
    .map((post, index) => {
      const author = lookup.get(post.userId)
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

async function initDatabase() {
  try {
    const MONGODB_URI = process.env.MONGODB_URI
    if (!MONGODB_URI) {
      console.error('❌ 錯誤: MONGODB_URI 環境變數未設定')
      console.log('請建立 .env 檔案並設定 MONGODB_URI')
      process.exit(1)
    }

    console.log('🔌 連接 MongoDB...')
    await mongoose.connect(MONGODB_URI)
    console.log('✅ MongoDB 連接成功')

    // 清除現有資料（可選）
    console.log('🗑️  清除現有資料...')
    await User.deleteMany({})
    await Article.deleteMany({})
    await Follow.deleteMany({})

    // 從 JSONPlaceholder 取得資料
    console.log('📥 從 JSONPlaceholder 載入資料...')
    const [usersResponse, postsResponse] = await Promise.all([
      fetch(USERS_URL),
      fetch(POSTS_URL),
    ])

    const rawUsers = await usersResponse.json()
    const rawPosts = await postsResponse.json()

    // 轉換資料
    const users = normalizeUsers(rawUsers)
    const followMap = createFollowMap(users)
    const articles = createArticles(rawPosts, users)

    // 儲存到 MongoDB
    console.log('💾 儲存使用者資料...')
    await User.insertMany(users)
    console.log(`✅ 已儲存 ${users.length} 位使用者`)

    console.log('💾 儲存文章資料...')
    await Article.insertMany(articles)
    console.log(`✅ 已儲存 ${articles.length} 篇文章`)

    console.log('💾 儲存追蹤關係...')
    const followEntries = []
    Object.values(followMap).forEach((follows) => {
      followEntries.push(...follows)
    })
    await Follow.insertMany(followEntries)
    console.log(`✅ 已儲存 ${followEntries.length} 個追蹤關係`)

    console.log('🎉 資料庫初始化完成！')
    await mongoose.disconnect()
    process.exit(0)
  } catch (error) {
    console.error('❌ 初始化失敗:', error)
    await mongoose.disconnect()
    process.exit(1)
  }
}

initDatabase()


