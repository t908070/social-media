export interface PlaceholderUser {
  id: number
  name: string
  username: string
  email: string
  phone: string
  website: string
  address: {
    street: string
    suite: string
    city: string
    zipcode: string
  }
  company: {
    name: string
    catchPhrase: string
    bs: string
  }
}

export interface PlaceholderPost {
  userId: number
  id: number
  title: string
  body: string
}

export interface AppUser {
  id: number
  username: string
  displayName: string
  email: string
  phone: string
  zipcode: string
  dob: string
  password: string
  avatar: string
  headline: string
  originalHeadline: string
}

export interface FollowEntry {
  id: number
  name: string
  headline: string
  avatar: string
  userId: number | null
}

export interface Comment {
  commentId: number
  author: string
  text: string
  date: string
}

export interface Article {
  id: number
  userId: number
  author: string
  title: string
  body: string
  createdAt: string
  image?: string
  comments?: Comment[]
}
