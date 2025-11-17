import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Container, Row, Col, Form, Button, Card, Alert } from 'react-bootstrap'
import Loader from '../../components/Loader'
import { useAppContext } from '../../context/AppContext'
import './LandingPage.css'

export default function LandingPage() {
  const { login, register, currentUser, loading, users } = useAppContext()
  const navigate = useNavigate()
  
  
  const [loginForm, setLoginForm] = useState({ username: '', password: '' })
  const [regForm, setRegForm] = useState({ 
    username: '', 
    email: '', 
    phone: '', 
    dob: '' 
  })
  const [errors, setErrors] = useState({ 
    login: '', 
    register: '',
    email: '',
    phone: '',
    dob: ''
  })
  const [isRegistering, setIsRegistering] = useState(false)

  if (loading) return <Loader />
  if (currentUser) return <Navigate to="/main" replace />

  // Validation functions
  const validateEmail = (email: string): string => {
    if (!email.trim()) {
      return 'Email is required.'
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return 'Please enter a valid email address.'
    }
    return ''
  }

  const validatePhone = (phone: string): string => {
    if (!phone.trim()) {
      return 'Phone number is required.'
    }
    // Accept formats: xxx-xxx-xxxx, (xxx) xxx-xxxx, xxx.xxx.xxxx, xxxxxxxxxx
    const phoneRegex = /^[\d\s\-\(\)\.]+$/
    if (!phoneRegex.test(phone)) {
      return 'Please enter a valid phone number.'
    }
    // Remove all non-digit characters for length check
    const digitsOnly = phone.replace(/\D/g, '')
    if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      return 'Phone number must be between 10 and 15 digits.'
    }
    return ''
  }

  const validateDateOfBirth = (dob: string): string => {
    if (!dob.trim()) {
      return 'Date of birth is required.'
    }
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/
    if (!dateRegex.test(dob)) {
      return 'Please enter date in YYYY-MM-DD format.'
    }
    const birthDate = new Date(dob)
    const today = new Date()
    const age = today.getFullYear() - birthDate.getFullYear()
    const monthDiff = today.getMonth() - birthDate.getMonth()
    const dayDiff = today.getDate() - birthDate.getDate()
    const actualAge = monthDiff < 0 || (monthDiff === 0 && dayDiff < 0) ? age - 1 : age
    
    if (isNaN(birthDate.getTime())) {
      return 'Please enter a valid date.'
    }
    if (birthDate > today) {
      return 'Date of birth cannot be in the future.'
    }
    if (actualAge < 18) {
      return 'You must be at least 18 years old to register.'
    }
    if (actualAge > 120) {
      return 'Please enter a valid date of birth.'
    }
    return ''
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrors({ ...errors, login: '' })
    
    const { username, password } = loginForm
    if (!username || !password) {
      setErrors({ ...errors, login: 'Username or password cannot be empty.' })
      return
    }

    // 直接調用 API 登入，不檢查本地 users（因為用戶可能在資料庫中但不在本地）
    const success = await login(username.trim(), password.trim())
    if (success) {
      navigate('/main')
    } else {
      // 如果 API 登入失敗，顯示錯誤訊息
      setErrors({ ...errors, login: 'Invalid username or password.' })
    }
  }

  // Registration handling with validation
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Reset all errors
    const newErrors = { 
      login: errors.login, 
      register: '', 
      email: '', 
      phone: '', 
      dob: '' 
    }
    
    // Validate all fields
    const username = regForm.username.trim()
    if (!username) {
      setErrors({ ...newErrors, register: 'Username is required for registration.' })
      return
    }

    const taken = users.some(u => u.username.toLowerCase() === username.toLowerCase())
    if (taken) {
      setErrors({ ...newErrors, register: 'That account name is already taken.' })
      return
    }

    const emailError = validateEmail(regForm.email)
    const phoneError = validatePhone(regForm.phone)
    const dobError = validateDateOfBirth(regForm.dob)

    if (emailError || phoneError || dobError) {
      setErrors({
        ...newErrors,
        email: emailError,
        phone: phoneError,
        dob: dobError
      })
      return
    }

    setIsRegistering(true)
    const success = await register(username, regForm.email.trim(), regForm.phone.trim(), regForm.dob.trim())
    setIsRegistering(false)
    
    if (success) {
      navigate('/main')
    } else {
      setErrors({ ...newErrors, register: 'Unable to register with that username.' })
    }
  }

  return (
    <Container className="landing-page mt-5">
      <Row className="justify-content-md-center">
        <Col md={8}>
          <h1 className="text-center mb-4">Welcome to RiceBook</h1>
          
          <Row>
            {/* Login Form */}
            <Col md={6}>
              <Card>
                <Card.Body>
                  <Card.Title>Login</Card.Title>
                  {errors.login && <Alert variant="danger">{errors.login}</Alert>}
                  <Form onSubmit={handleLogin}>
                    <Form.Group className="mb-3">
                      <Form.Label>Account Name</Form.Label>
                      <Form.Control
                        type="text"
                        placeholder="e.g., Bret"
                        value={loginForm.username}
                        onChange={(e) => setLoginForm({...loginForm, username: e.target.value})}
                      />
                    </Form.Group>
                    <Form.Group className="mb-3">
                      <Form.Label>Password (Street Name)</Form.Label>
                      <Form.Control
                        type="password"
                        placeholder="e.g., Kulas Light"
                        value={loginForm.password}
                        onChange={(e) => setLoginForm({...loginForm, password: e.target.value})}
                      />
                    </Form.Group>
                    <Button variant="primary" type="submit">Log In</Button>
                  </Form>
                  <div style={{ marginTop: '15px', textAlign: 'center' }}>
                    <p style={{ marginBottom: '10px' }}>Or</p>
                    <Button
                      variant="outline-primary"
                      onClick={() => {
                        const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'
                        window.location.href = `${API_BASE_URL}/auth/google`
                      }}
                    >
                      Login with Google
                    </Button>
                  </div>
                </Card.Body>
              </Card>
            </Col>

            {/* Registration Form */}
            <Col md={6}>
              <Card>
                <Card.Body>
                  <Card.Title>Register</Card.Title>
                  {errors.register && <Alert variant="warning">{errors.register}</Alert>}
                  <Form onSubmit={handleRegister}>
                    <Form.Group className="mb-3">
                      <Form.Label>Account Name</Form.Label>
                      <Form.Control
                        type="text"
                        placeholder="Choose a username"
                        value={regForm.username}
                        onChange={(e) => setRegForm({...regForm, username: e.target.value})}
                        isInvalid={!!errors.register && !errors.email && !errors.phone && !errors.dob}
                      />
                      {errors.register && !errors.email && !errors.phone && !errors.dob && (
                        <Form.Control.Feedback type="invalid">{errors.register}</Form.Control.Feedback>
                      )}
                    </Form.Group>
                    <Form.Group className="mb-3">
                      <Form.Label>Email</Form.Label>
                      <Form.Control
                        type="email"
                        placeholder="Enter your email"
                        value={regForm.email}
                        onChange={(e) => {
                          setRegForm({...regForm, email: e.target.value})
                          if (errors.email) {
                            setErrors({...errors, email: ''})
                          }
                        }}
                        isInvalid={!!errors.email}
                      />
                      {errors.email && (
                        <Form.Control.Feedback type="invalid">{errors.email}</Form.Control.Feedback>
                      )}
                    </Form.Group>
                    <Form.Group className="mb-3">
                      <Form.Label>Phone Number</Form.Label>
                      <Form.Control
                        type="tel"
                        placeholder="e.g., 555-123-4567"
                        value={regForm.phone}
                        onChange={(e) => {
                          setRegForm({...regForm, phone: e.target.value})
                          if (errors.phone) {
                            setErrors({...errors, phone: ''})
                          }
                        }}
                        isInvalid={!!errors.phone}
                      />
                      {errors.phone && (
                        <Form.Control.Feedback type="invalid">{errors.phone}</Form.Control.Feedback>
                      )}
                    </Form.Group>
                    <Form.Group className="mb-3">
                      <Form.Label>Date of Birth</Form.Label>
                      <Form.Control
                        type="date"
                        placeholder="YYYY-MM-DD"
                        value={regForm.dob}
                        onChange={(e) => {
                          setRegForm({...regForm, dob: e.target.value})
                          if (errors.dob) {
                            setErrors({...errors, dob: ''})
                          }
                        }}
                        isInvalid={!!errors.dob}
                        max={new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().split('T')[0]}
                      />
                      {errors.dob && (
                        <Form.Control.Feedback type="invalid">{errors.dob}</Form.Control.Feedback>
                      )}
                      <Form.Text className="text-muted">
                        You must be at least 18 years old to register.
                      </Form.Text>
                    </Form.Group>
                    <Button variant="success" type="submit" disabled={isRegistering}>
                      {isRegistering ? 'Registering...' : 'Register'}
                    </Button>
                  </Form>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Col>
      </Row>
    </Container>
  )
}
