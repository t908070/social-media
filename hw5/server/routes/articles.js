import express from 'express'
import Article from '../models/Article.js'

const router = express.Router()

// 取得所有文章
router.get('/', async (req, res) => {
  try {
    const articles = await Article.find({}).sort({ createdAt: -1 })
    res.json(articles)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// 取得單一文章
router.get('/:id', async (req, res) => {
  try {
    const article = await Article.findOne({ id: parseInt(req.params.id) })
    if (!article) {
      return res.status(404).json({ error: 'Article not found' })
    }
    res.json(article)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// 取得特定使用者的文章
router.get('/user/:userId', async (req, res) => {
  try {
    const articles = await Article.find({ userId: parseInt(req.params.userId) }).sort({ createdAt: -1 })
    res.json(articles)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// 建立新文章
router.post('/', async (req, res) => {
  try {
    // 取得目前最大的 id
    const maxArticle = await Article.findOne().sort({ id: -1 })
    const newId = maxArticle ? maxArticle.id + 1 : 1

    const article = new Article({
      ...req.body,
      id: newId,
      createdAt: req.body.createdAt || new Date().toISOString(),
    })
    await article.save()
    res.status(201).json(article)
  } catch (error) {
    res.status(400).json({ error: error.message })
  }
})

// 更新文章
router.put('/:id', async (req, res) => {
  try {
    const article = await Article.findOneAndUpdate(
      { id: parseInt(req.params.id) },
      req.body,
      { new: true, runValidators: true }
    )
    if (!article) {
      return res.status(404).json({ error: 'Article not found' })
    }
    res.json(article)
  } catch (error) {
    res.status(400).json({ error: error.message })
  }
})

// 刪除文章
router.delete('/:id', async (req, res) => {
  try {
    const article = await Article.findOneAndDelete({ id: parseInt(req.params.id) })
    if (!article) {
      return res.status(404).json({ error: 'Article not found' })
    }
    res.json({ message: 'Article deleted successfully' })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

export default router


