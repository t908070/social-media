import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import mongoose from 'mongoose'
import usersRouter from './routes/users.js'
import articlesRouter from './routes/articles.js'
import authRouter from './routes/auth.js'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3001

// Middleware
app.use(cors())
app.use(express.json())

// MongoDB 連接
const MONGODB_URI = process.env.MONGODB_URI

if (!MONGODB_URI) {
  console.error('錯誤: MONGODB_URI 環境變數未設定')
  process.exit(1)
}

mongoose
  .connect(MONGODB_URI)
  .then(() => {
    console.log('✅ MongoDB 連接成功')
  })
  .catch((error) => {
    console.error('❌ MongoDB 連接失敗:', error)
    process.exit(1)
  })

// API 路由
app.use('/api/users', usersRouter)
app.use('/api/articles', articlesRouter)
app.use('/api/auth', authRouter)

// 健康檢查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' })
})

app.listen(PORT, () => {
  console.log(`🚀 伺服器運行在 http://localhost:${PORT}`)
})


