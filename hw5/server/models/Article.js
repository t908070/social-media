import mongoose from 'mongoose'

const articleSchema = new mongoose.Schema({
  id: { type: Number, required: true, unique: true },
  userId: { type: Number, required: true },
  author: { type: String, required: true },
  title: { type: String, required: true },
  body: { type: String, required: true },
  createdAt: { type: String, required: true },
  image: { type: String },
})

export default mongoose.model('Article', articleSchema)


