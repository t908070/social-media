const md5 = require('md5');
const mongoose = require('mongoose');
const { userSchema, profileSchema } = require('./schema');

// Helper function to check MongoDB connection
function isMongoConnected() {
    return mongoose.connection.readyState === 1; // 1 = connected
}

// Helper function to wait for MongoDB connection to be ready
async function waitForConnection(maxWaitTime = 20000) {
    if (mongoose.connection.readyState === 1) {
        return true; // Already connected
    }
    
    // Set up event listeners first
    return new Promise((resolve) => {
        let resolved = false;
        let pollInterval = null;
        
        const cleanup = () => {
            if (resolved) return;
            resolved = true;
            if (pollInterval) {
                clearInterval(pollInterval);
                pollInterval = null;
            }
            mongoose.connection.removeListener('connected', connectedHandler);
            mongoose.connection.removeListener('error', errorHandler);
        };
        
        const timeout = setTimeout(() => {
            cleanup();
            resolve(false); // Return false on timeout
        }, maxWaitTime);
        
        // Check if already connected
        if (mongoose.connection.readyState === 1) {
            clearTimeout(timeout);
            cleanup();
            resolve(true);
            return;
        }
        
        // Set up event listeners for connection events
        const connectedHandler = () => {
            clearTimeout(timeout);
            cleanup();
            resolve(true);
        };
        
        const errorHandler = (err) => {
            clearTimeout(timeout);
            cleanup();
            console.error('MongoDB connection error in waitForConnection:', err);
            resolve(false); // Return false on error
        };
        
        mongoose.connection.once('connected', connectedHandler);
        mongoose.connection.once('error', errorHandler);
        
        // Also poll in case events are missed
        let waitTime = 0;
        pollInterval = setInterval(() => {
            if (resolved) {
                clearInterval(pollInterval);
                return;
            }
            waitTime += 200;
            if (mongoose.connection.readyState === 1) {
                clearTimeout(timeout);
                cleanup();
                resolve(true);
            } else if (waitTime >= maxWaitTime) {
                clearTimeout(timeout);
                cleanup();
                resolve(false);
            }
        }, 200);
    });
}

const User = mongoose.model('user', userSchema);
const Profile = mongoose.model('profile', profileSchema);

let sessionUser = {};
let cookieKey = "sid";

// Export for OAuth module
module.exports.sessionUser = sessionUser;
module.exports.cookieKey = cookieKey;

function isLoggedIn(req, res, next) {
    // likely didn't install cookie parser
    if (!req.cookies) {
       return res.status(401).json({ error: 'Unauthorized', message: 'No cookies found' });
    }

    let sid = req.cookies[cookieKey];

    // no sid for cookie key
    if (!sid) {
        return res.status(401).json({ error: 'Unauthorized', message: 'No session ID found' });
    }

    let username = sessionUser[sid];

    // no username mapped to sid
    if (username) {
        req.username = username;
        next();
    }
    else {
        return res.status(401).json({ error: 'Unauthorized', message: 'Invalid session' });
    }
}

function login(req, res) {
    (async () => {
        let username = req.body.username;
        let password = req.body.password;

        // supply username and password
        if (!username || !password) {
            return res.sendStatus(400);
        }

        try {
            // Ensure MongoDB is connected before querying
            const isConnected = await waitForConnection(30000);
            if (!isConnected) {
                console.error('Login: MongoDB connection not available');
                return res.status(503).json({ error: 'Database connection error', message: 'Please try again later' });
            }
            
            let user;
            try {
                user = await User.findOne({ username: username })
                    .maxTimeMS(30000)
                    .lean();
            } catch (dbError) {
                console.error('Login: Database query error:', dbError.message);
                return res.status(503).json({ error: 'Database connection error', message: 'Please try again later' });
            }

            if (!user) {
                return res.status(401).json({ error: 'Unauthorized', message: 'Invalid username or password' });
            }
            
            // Create hash using md5, user salt and request password, check if hash matches user hash
            let hash = md5(user.salt + password);

            if (hash === user.hash) {
                // create session id, map sid to username
                let sid = `${username}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
                sessionUser[sid] = username;

                // Adding cookie for session id
                // In development (localhost), use secure: false, in production use secure: true
                const isProduction = process.env.NODE_ENV === 'production';
                res.cookie(cookieKey, sid, { 
                    maxAge: 3600 * 1000, 
                    httpOnly: true, 
                    sameSite: isProduction ? 'None' : 'Lax', 
                    secure: isProduction 
                });
                let msg = {username: username, message: 'success'};
                res.send(msg);
            }
            else {
                return res.status(401).json({ error: 'Unauthorized', message: 'Invalid username or password' });
            }
        } catch (error) {
            console.error('Login error:', error);
            console.error('Error stack:', error.stack);
            console.error('MongoDB readyState:', mongoose.connection.readyState);
            console.error('Error name:', error.name);
            console.error('Error message:', error.message);
            res.status(500).json({ error: 'Internal server error', message: error.message });
        }
    })();
}

function register(req, res) {
    (async () => {
        let username = req.body.username;
        let password = req.body.password;

        // supply username and password
        if (!username || !password) {
            return res.status(400).json({ error: 'Bad Request', message: 'Username and password are required' });
        }

        try {
            // Ensure MongoDB is connected before querying
            const isConnected = await waitForConnection(30000);
            if (!isConnected) {
                console.error('Register: MongoDB connection not available');
                return res.status(503).json({ error: 'Database connection error', message: 'Please try again later' });
            }
            
            // Check if user already exists
            let existingUser;
            try {
                existingUser = await User.findOne({ username: username })
                    .maxTimeMS(30000)
                    .lean();
            } catch (dbError) {
                console.error('Register: Database query error:', dbError.message);
                return res.status(503).json({ error: 'Database connection error', message: 'Please try again later' });
            }
            
            if (existingUser) {
                return res.status(400).json({ error: 'User already exists' });
            }

            let salt = username + new Date().getTime();
            let hash = md5(salt + password);
            
            const user = new User({
                username: username,
                salt: salt,
                hash: hash
            });
            
            try {
                await user.save({ maxTimeMS: 30000 }); // 增加保存超時時間
            } catch (saveError) {
                console.error('User save error:', saveError.message);
                console.error('Error name:', saveError.name);
                return res.status(503).json({ error: 'Database save error', message: 'Please try again later' });
            }

            // Create profile for new user
            const profile = new Profile({
                username: username,
                headline: '',
                following: []
            });
            try {
                await profile.save({ maxTimeMS: 30000 }); // 增加保存超時時間
            } catch (saveError) {
                console.error('Profile save error:', saveError.message);
                // User already saved, so we continue
            }

            let msg = {username: username, message: 'success'};
            res.send(msg);
        } catch (error) {
            console.error('Login error:', error);
            res.status(500).json({ error: 'Internal server error', message: error.message });
        }
    })();
}

function logout(req, res) {
    (async () => {
        try {
            let sid = req.cookies[cookieKey];
            if (sid && sessionUser[sid]) {
                delete sessionUser[sid];
            }
            res.clearCookie(cookieKey);
            res.send({message: 'success'});
        } catch (error) {
            console.error('Login error:', error);
            res.status(500).json({ error: 'Internal server error', message: error.message });
        }
    })();
}

function putPassword(req, res) {
    // Stub endpoint
    res.send({username: req.username, message: 'success'});
}

module.exports = (app) => {
    app.post('/login', login);
    app.post('/register', register);
    app.put('/logout', isLoggedIn, logout);
    app.put('/password', isLoggedIn, putPassword);
    app.use(isLoggedIn);
}

module.exports.isLoggedIn = isLoggedIn;

