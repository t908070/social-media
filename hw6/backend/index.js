require('dotenv').config();
const auth = require('./src/auth');
const articles = require('./src/articles');
const profile = require('./src/profile');
const following = require('./src/following');
const express = require('express');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const session = require('express-session');
const passport = require('passport');

const connectionString = process.env.MONGODB_URI || 'mongodb://localhost:27017/test';

// MongoDB connection options
const mongooseOptions = {
    serverSelectionTimeoutMS: 30000, // Timeout after 30s (increased for Atlas)
    socketTimeoutMS: 45000, // Close sockets after 45s of inactivity
    connectTimeoutMS: 30000, // Connection timeout
    maxPoolSize: 10, // Maintain up to 10 socket connections
    minPoolSize: 1, // Maintain at least 1 socket connection
};

// Helper function to check if MongoDB is connected
function isMongoConnected() {
    return mongoose.connection.readyState === 1; // 1 = connected
}

// Wait for MongoDB connection before starting server
let mongoConnected = false;

mongoose.connect(connectionString, mongooseOptions)
    .then(() => {
        console.log('MongoDB connected successfully');
        console.log('Connection state:', mongoose.connection.readyState === 1 ? 'Connected' : 'Not connected');
        mongoConnected = true;
    })
    .catch(err => {
        console.error('MongoDB connection error:', err.message);
        console.log('Server will continue but database operations may fail');
        console.log('If using MongoDB Atlas, check:');
        console.log('1. IP address is whitelisted (0.0.0.0/0 for all IPs)');
        console.log('2. Username and password are correct');
        console.log('3. Connection string format is correct');
    });

// Handle connection events
mongoose.connection.on('error', (err) => {
    console.error('MongoDB connection error:', err);
});

mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected');
});

mongoose.connection.on('reconnected', () => {
    console.log('MongoDB reconnected');
});

const hello = (req, res) => res.send({ hello: 'world' });

const app = express();

// CORS middleware - allow cross-origin requests
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', req.headers.origin || '*');
    res.header('Access-Control-Allow-Credentials', 'true');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Cookie');
    
    // Handle preflight requests
    if (req.method === 'OPTIONS') {
        return res.sendStatus(200);
    }
    next();
});

app.use(bodyParser.json());
app.use(cookieParser());
app.use(session({
    secret: process.env.SESSION_SECRET || 'your-secret-key',
    resave: false,
    saveUninitialized: false
}));
app.use(passport.initialize());
app.use(passport.session());
app.get('/', hello);

// OAuth routes (must be before auth)
const oauth = require('./src/oauth');
app.get('/auth/google', oauth.googleAuth);
app.get('/auth/google/callback', oauth.googleCallback);
app.post('/auth/link', require('./src/auth').isLoggedIn, oauth.linkAccount);
app.post('/auth/unlink', require('./src/auth').isLoggedIn, oauth.unlinkAccount);

// Auth routes (login, register, logout) - must be first
auth(app);

// Profile routes - register before articles to avoid route conflicts
profile(app);

// Article routes
articles(app);

// Following routes
following(app);

// Get the port from the environment, i.e., Heroku sets it
const port = process.env.PORT || 3000;

// Wait for MongoDB connection before starting server (with timeout)
const startServer = async () => {
    // Wait up to 30 seconds for MongoDB connection
    let waitTime = 0;
    while (!mongoConnected && mongoose.connection.readyState !== 1 && waitTime < 30000) {
        await new Promise(resolve => setTimeout(resolve, 500));
        waitTime += 500;
        if (mongoose.connection.readyState === 1) {
            mongoConnected = true;
            break;
        }
    }
    
    if (mongoose.connection.readyState === 1) {
        console.log('MongoDB is ready, starting server...');
    } else {
        console.warn('MongoDB connection not ready, starting server anyway...');
        console.warn('Database operations may fail until connection is established');
    }
    
    const server = app.listen(port, () => {
        console.log(`Server listening on port ${port}`);
    });
};

startServer();