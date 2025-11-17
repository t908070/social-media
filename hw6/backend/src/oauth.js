const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const mongoose = require('mongoose');
const { userSchema, profileSchema } = require('./schema');
const md5 = require('md5');

const User = mongoose.model('user', userSchema);
const Profile = mongoose.model('profile', profileSchema);

// Import sessionUser from auth module
const authModule = require('./auth');
let sessionUser = authModule.sessionUser || {};
let cookieKey = authModule.cookieKey || "sid";

// Configure Google OAuth Strategy (only if credentials are provided)
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    passport.use(new GoogleStrategy({
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: process.env.GOOGLE_CALLBACK_URL || "/auth/google/callback"
    }, async (accessToken, refreshToken, profile, done) => {
    try {
        const email = profile.emails && profile.emails[0] ? profile.emails[0].value : '';
        const googleId = profile.id;
        const username = profile.displayName || profile.username || `google_${googleId}`;
        
        // Try to find user by email or by Google auth
        let user = await User.findOne({ 
            $or: [
                { email: email },
                { 'auth.google': googleId }
            ]
        });
        
        if (!user) {
            // Create new user for Google OAuth
            user = new User({
                username: username,
                salt: '',
                hash: '',
                email: email,
                auth: { google: googleId }
            });
            await user.save();
            
            // Create profile
            const profileDoc = new Profile({
                username: username,
                headline: '',
                following: []
            });
            await profileDoc.save();
        } else {
            // Update auth if not already linked
            if (!user.auth || !user.auth.get('google')) {
                if (!user.auth) {
                    user.auth = new Map();
                }
                user.auth.set('google', googleId);
                if (email && !user.email) {
                    user.email = email;
                }
                await user.save();
            }
        }
        
        return done(null, user);
    } catch (error) {
        console.error('Google OAuth error:', error);
        return done(error, null);
    }
    }));
} else {
    console.log('⚠️  Google OAuth not configured (GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET not set)');
}

passport.serializeUser((user, done) => {
    done(null, user.username);
});

passport.deserializeUser(async (username, done) => {
    try {
        const user = await User.findOne({ username: username });
        done(null, user);
    } catch (error) {
        done(error, null);
    }
});

// Google OAuth login route
function googleAuth(req, res, next) {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
        return res.status(501).json({ error: 'Google OAuth not configured' });
    }
    passport.authenticate('google', { scope: ['profile', 'email'] })(req, res, next);
}

// Google OAuth callback
function googleCallback(req, res, next) {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
        return res.status(501).json({ error: 'Google OAuth not configured' });
    }
    passport.authenticate('google', { failureRedirect: '/login' }, (err, user) => {
        if (err || !user) {
            return res.redirect('/login?error=oauth_failed');
        }
        
        // Create session
        const sid = `${user.username}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        sessionUser[sid] = user.username;
        
        // Set cookie
        // In development (localhost), use secure: false, in production use secure: true
        const isProduction = process.env.NODE_ENV === 'production';
        res.cookie(cookieKey, sid, { 
            maxAge: 3600 * 1000, 
            httpOnly: true, 
            sameSite: isProduction ? 'None' : 'Lax', 
            secure: isProduction 
        });
        
        // Redirect to frontend
        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
        res.redirect(`${frontendUrl}/main`);
    })(req, res, next);
}

// Link account - login with password when logged in via OAuth
async function linkAccount(req, res) {
    try {
        const username = req.body.username;
        const password = req.body.password;
        
        if (!username || !password) {
            return res.sendStatus(400);
        }
        
        const currentUser = await User.findOne({ username: req.username });
        if (!currentUser) {
            return res.sendStatus(404);
        }
        
        // Find the account to link
        const accountToLink = await User.findOne({ username: username });
        if (!accountToLink) {
            return res.status(404).json({ error: 'Account not found' });
        }
        
        // Verify password
        const hash = md5(accountToLink.salt + password);
        if (hash !== accountToLink.hash) {
            return res.status(401).json({ error: 'Invalid password' });
        }
        
        // Merge accounts
        // Combine following lists
        const Profile = mongoose.model('profile', require('./schema').profileSchema);
        const currentProfile = await Profile.findOne({ username: req.username });
        const linkProfile = await Profile.findOne({ username: username });
        
        if (currentProfile && linkProfile) {
            const combinedFollowing = [...new Set([...currentProfile.following, ...linkProfile.following])];
            currentProfile.following = combinedFollowing.filter(f => f !== req.username && f !== username);
            await currentProfile.save();
        }
        
        // Merge auth info
        if (!currentUser.auth) {
            currentUser.auth = new Map();
        }
        if (accountToLink.auth) {
            accountToLink.auth.forEach((value, key) => {
                currentUser.auth.set(key, value);
            });
        }
        if (accountToLink.email && !currentUser.email) {
            currentUser.email = accountToLink.email;
        }
        if (accountToLink.salt && accountToLink.hash) {
            currentUser.salt = accountToLink.salt;
            currentUser.hash = accountToLink.hash;
        }
        
        await currentUser.save();
        
        // Delete the linked account
        await User.deleteOne({ username: username });
        if (linkProfile) {
            await Profile.deleteOne({ username: username });
        }
        
        res.send({ username: currentUser.username, message: 'Account linked successfully' });
    } catch (error) {
        console.error('Error in linkAccount:', error);
        res.sendStatus(500);
    }
}

// Unlink account - remove OAuth provider
async function unlinkAccount(req, res) {
    try {
        const provider = req.body.provider; // e.g., 'google'
        
        if (!provider) {
            return res.sendStatus(400);
        }
        
        const user = await User.findOne({ username: req.username });
        if (!user) {
            return res.sendStatus(404);
        }
        
        if (user.auth && user.auth.get(provider)) {
            user.auth.delete(provider);
            await user.save();
        }
        
        res.send({ username: user.username, message: 'Account unlinked successfully' });
    } catch (error) {
        console.error('Error in unlinkAccount:', error);
        res.sendStatus(500);
    }
}

module.exports = {
    googleAuth,
    googleCallback,
    linkAccount,
    unlinkAccount,
    sessionUser,
    cookieKey
};

