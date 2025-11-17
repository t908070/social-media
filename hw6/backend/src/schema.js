const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: [true, 'Username is required'],
    unique: true
  },
  salt: {
    type: String,
    default: ''
  },
  hash: {
    type: String,
    default: ''
  },
  auth: {
    type: Map,
    of: String,
    default: {}
  },
  email: {
    type: String,
    default: ''
  },
  created: {
    type: Date,
    default: Date.now
  }
})

const articleSchema = new mongoose.Schema({
  pid: {
    type: Number,
    required: [true, 'Article pid is required']
  },
  author: {
    type: String,
    required: [true, 'Author is required']
  },
  text: {
    type: String,
    required: [true, 'Text is required']
  },
  image: {
    type: String,
    default: ''
  },
  date: {
    type: Date,
    default: Date.now
  },
  comments: {
    type: [{
      commentId: Number,
      author: String,
      text: String,
      date: { type: Date, default: Date.now }
    }],
    default: []
  }
})

const profileSchema = new mongoose.Schema({
  username: {
    type: String,
    required: [true, 'Username is required'],
    unique: true
  },
  headline: {
    type: String,
    default: ''
  },
  display: {
    type: String,
    default: ''
  },
  email: {
    type: String,
    default: ''
  },
  zipcode: {
    type: String,
    default: ''
  },
  phone: {
    type: String,
    default: ''
  },
  dob: {
    type: String,
    default: ''
  },
  avatar: {
    type: String,
    default: ''
  },
  following: {
    type: Array,
    default: []
  }
})

module.exports = { userSchema, articleSchema, profileSchema };