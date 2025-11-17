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
  const [regForm, setRegForm] = useState({ username: '' })
  const [errors, setErrors] = useState({ login: '', register: '' })
  const [isRegistering, setIsRegistering] = useState(false)

  if (loading) return <Loader />
  if (currentUser) return <Navigate to="/main" replace />


  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrors({ ...errors, login: '' })
    
    const { username, password } = loginForm
    if (!username || !password) {
      setErrors({ ...errors, login: 'Username or password cannot be empty.' })
      return
    }

    const user = users.find(u => u.username.toLowerCase() === username.toLowerCase())
    if (!user || user.password !== password) {
      setErrors({ ...errors, login: 'Invalid username or password.' })
      return
    }

    const success = await login(username, password)
    if (success) navigate('/main')
  }

  // Simplified registration handling
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrors({ ...errors, register: '' })
    
    const username = regForm.username.trim()
    if (!username) {
      setErrors({ ...errors, register: 'Username is required for registration.' })
      return
    }

    const taken = users.some(u => u.username.toLowerCase() === username.toLowerCase())
    if (taken) {
      setErrors({ ...errors, register: 'That account name is already taken.' })
      return
    }

    setIsRegistering(true)
    const success = await register(username)
    setIsRegistering(false)
    
    if (success) {
      navigate('/main')
    } else {
      setErrors({ ...errors, register: 'Unable to register with that username.' })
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
                      />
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
