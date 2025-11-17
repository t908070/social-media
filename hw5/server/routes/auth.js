import express from 'express'
import User from '../models/User.js'
import Follow from '../models/Follow.js'

const router = express.Router()

// 登入
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body
    const user = await User.findOne({ username, password })
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' })
    }
    
    res.json({ userId: user.id, user })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// 註冊
router.post('/register', async (req, res) => {
  try {
    const { accountName, email, phone, dob } = req.body
    
    // 檢查使用者名稱是否已存在
    const existingUser = await User.findOne({ username: accountName })
    if (existingUser) {
      return res.status(400).json({ error: 'Username already exists' })
    }
    
    // 取得目前最大的 id
    const maxUser = await User.findOne().sort({ id: -1 })
    const newId = maxUser ? maxUser.id + 1 : 1
    
    // 建立新使用者（密碼預設為空或隨機生成）
    const password = req.body.password || 'defaultPassword'
    const avatarIndex = ((newId % 70) + 1).toString()
    
    const user = new User({
      id: newId,
      username: accountName,
      displayName: accountName,
      email,
      phone,
      zipcode: '00000',
      dob,
      password,
      avatar: `https://i.pravatar.cc/150?img=${avatarIndex}`,
      headline: 'Welcome to RiceBook!',
      originalHeadline: 'Welcome to RiceBook!',
    })
    
    await user.save()
    res.status(201).json({ userId: user.id, user })
  } catch (error) {
    res.status(400).json({ error: error.message })
  }
})

// 取得追蹤列表
router.get('/follows/:userId', async (req, res) => {
  try {
    const follows = await Follow.find({ userId: parseInt(req.params.userId) })
    res.json(follows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// 新增追蹤
router.post('/follows', async (req, res) => {
  try {
    const { userId, followId, name, headline, avatar } = req.body
    
    // 檢查是否已經追蹤
    const existing = await Follow.findOne({ userId, followId })
    if (existing) {
      return res.status(400).json({ error: 'Already following this user' })
    }
    
    const follow = new Follow({
      userId,
      followId,
      name,
      headline,
      avatar,
    })
    
    await follow.save()
    res.status(201).json(follow)
  } catch (error) {
    res.status(400).json({ error: error.message })
  }
})

// 取消追蹤
router.delete('/follows/:userId/:followId', async (req, res) => {
  try {
    const follow = await Follow.findOneAndDelete({
      userId: parseInt(req.params.userId),
      followId: parseInt(req.params.followId),
    })
    
    if (!follow) {
      return res.status(404).json({ error: 'Follow relationship not found' })
    }
    
    res.json({ message: 'Unfollowed successfully' })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

export default router


