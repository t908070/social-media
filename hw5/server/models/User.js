import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  id: { type: Number, required: true, unique: true },
  username: { type: String, required: true, unique: true },
  displayName: { type: String, required: true },
  email: { type: String, required: true },
  phone: { type: String, required: true },
  zipcode: { type: String, required: true },
  dob: { type: String, required: true },
  password: { type: String, required: true },
  avatar: { type: String, required: true },
  headline: { type: String, required: true },
  originalHeadline: { type: String, required: true },
})

export default mongoose.model('User', userSchema)


