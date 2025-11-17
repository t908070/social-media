import mongoose from 'mongoose'

const followSchema = new mongoose.Schema({
  userId: { type: Number, required: true },
  followId: { type: Number, required: true },
  name: { type: String, required: true },
  headline: { type: String, required: true },
  avatar: { type: String, required: true },
})

// 複合索引，確保同一用戶不會重複追蹤同一人
followSchema.index({ userId: 1, followId: 1 }, { unique: true })

export default mongoose.model('Follow', followSchema)


