import express from 'express'
import User from '../models/User.js'

const router = express.Router()

// 取得所有使用者
router.get('/', async (req, res) => {
  try {
    const users = await User.find({})
    res.json(users)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// 取得單一使用者
router.get('/:id', async (req, res) => {
  try {
    const user = await User.findOne({ id: parseInt(req.params.id) })
    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }
    res.json(user)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// 建立新使用者
router.post('/', async (req, res) => {
  try {
    // 取得目前最大的 id
    const maxUser = await User.findOne().sort({ id: -1 })
    const newId = maxUser ? maxUser.id + 1 : 1

    const user = new User({
      ...req.body,
      id: newId,
    })
    await user.save()
    res.status(201).json(user)
  } catch (error) {
    res.status(400).json({ error: error.message })
  }
})

// 更新使用者
router.put('/:id', async (req, res) => {
  try {
    const user = await User.findOneAndUpdate(
      { id: parseInt(req.params.id) },
      req.body,
      { new: true, runValidators: true }
    )
    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }
    res.json(user)
  } catch (error) {
    res.status(400).json({ error: error.message })
  }
})

// 刪除使用者
router.delete('/:id', async (req, res) => {
  try {
    const user = await User.findOneAndDelete({ id: parseInt(req.params.id) })
    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }
    res.json({ message: 'User deleted successfully' })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

export default router


