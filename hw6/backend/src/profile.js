const mongoose = require('mongoose');
const { profileSchema } = require('./schema');
const { isLoggedIn } = require('./auth');
const { uploadImage } = require('./cloudinary');

const Profile = mongoose.model('profile', profileSchema);

// Get headline for logged in user or specified user
function getHeadline(req, res) {
    (async () => {
        try {
            const username = req.params.user || req.username;
            const profile = await Profile.findOne({ username: username });
            if (profile) {
                res.send({ username: profile.username, headline: profile.headline });
            } else {
                res.sendStatus(404);
            }
        } catch (error) {
            res.sendStatus(500);
        }
    })();
}

// Update headline for logged in user
function putHeadline(req, res) {
    (async () => {
        try {
            const headline = req.body.headline;
            if (!headline) {
                return res.sendStatus(400);
            }
            const profile = await Profile.findOneAndUpdate(
                { username: req.username },
                { headline: headline },
                { new: true, upsert: false }
            );
            if (profile) {
                res.send({ username: profile.username, headline: profile.headline });
            } else {
                res.sendStatus(404);
            }
        } catch (error) {
            res.sendStatus(500);
        }
    })();
}

// Stub endpoints for profile
function getDisplay(req, res) {
    (async () => {
        try {
            const username = req.params.user || req.username;
            const profile = await Profile.findOne({ username: username });
            if (profile) {
                res.send({ username: profile.username, display: profile.display });
            } else {
                res.send({ username: username, display: '' });
            }
        } catch (error) {
            res.sendStatus(500);
        }
    })();
}

function putDisplay(req, res) {
    (async () => {
        try {
            const display = req.body.display || '';
            const profile = await Profile.findOneAndUpdate(
                { username: req.username },
                { display: display },
                { new: true, upsert: false }
            );
            if (profile) {
                res.send({ username: profile.username, display: profile.display });
            } else {
                res.sendStatus(404);
            }
        } catch (error) {
            res.sendStatus(500);
        }
    })();
}

function getEmail(req, res) {
    (async () => {
        try {
            const username = req.params.user || req.username;
            const profile = await Profile.findOne({ username: username });
            if (profile) {
                res.send({ username: profile.username, email: profile.email });
            } else {
                res.send({ username: username, email: '' });
            }
        } catch (error) {
            res.sendStatus(500);
        }
    })();
}

function putEmail(req, res) {
    (async () => {
        try {
            const email = req.body.email || '';
            const profile = await Profile.findOneAndUpdate(
                { username: req.username },
                { email: email },
                { new: true, upsert: false }
            );
            if (profile) {
                res.send({ username: profile.username, email: profile.email });
            } else {
                res.sendStatus(404);
            }
        } catch (error) {
            res.sendStatus(500);
        }
    })();
}

function getZipcode(req, res) {
    (async () => {
        try {
            const username = req.params.user || req.username;
            const profile = await Profile.findOne({ username: username });
            if (profile) {
                res.send({ username: profile.username, zipcode: profile.zipcode });
            } else {
                res.send({ username: username, zipcode: '' });
            }
        } catch (error) {
            res.sendStatus(500);
        }
    })();
}

function putZipcode(req, res) {
    (async () => {
        try {
            const zipcode = req.body.zipcode || '';
            const profile = await Profile.findOneAndUpdate(
                { username: req.username },
                { zipcode: zipcode },
                { new: true, upsert: false }
            );
            if (profile) {
                res.send({ username: profile.username, zipcode: profile.zipcode });
            } else {
                res.sendStatus(404);
            }
        } catch (error) {
            res.sendStatus(500);
        }
    })();
}

function getPhone(req, res) {
    (async () => {
        try {
            const username = req.params.user || req.username;
            const profile = await Profile.findOne({ username: username });
            if (profile) {
                res.send({ username: profile.username, phone: profile.phone });
            } else {
                res.send({ username: username, phone: '' });
            }
        } catch (error) {
            res.sendStatus(500);
        }
    })();
}

function putPhone(req, res) {
    (async () => {
        try {
            const phone = req.body.phone || '';
            const profile = await Profile.findOneAndUpdate(
                { username: req.username },
                { phone: phone },
                { new: true, upsert: false }
            );
            if (profile) {
                res.send({ username: profile.username, phone: profile.phone });
            } else {
                res.sendStatus(404);
            }
        } catch (error) {
            res.sendStatus(500);
        }
    })();
}

function getDob(req, res) {
    (async () => {
        try {
            const profile = await Profile.findOne({ username: req.username });
            if (profile) {
                res.send({ username: profile.username, dob: profile.dob });
            } else {
                res.send({ username: req.username, dob: '' });
            }
        } catch (error) {
            res.sendStatus(500);
        }
    })();
}

function getAvatar(req, res) {
    (async () => {
        try {
            const username = req.params.user || req.username;
            const profile = await Profile.findOne({ username: username });
            if (profile) {
                res.send({ username: profile.username, avatar: profile.avatar });
            } else {
                res.send({ username: username, avatar: '' });
            }
        } catch (error) {
            res.sendStatus(500);
        }
    })();
}

function putAvatar(req, res) {
    (async () => {
        try {
            // Get avatar URL from Cloudinary middleware if image was uploaded
            // Otherwise use the body parameter
            const avatar = req.fileurl || req.body.avatar || '';
            
            // Log avatar upload status for debugging
            if (req.fileurl) {
                console.log('✅ Avatar uploaded to Cloudinary:', req.fileurl);
            } else if (req.file) {
                console.warn('⚠️  Avatar file received but upload may have failed');
            }
            
            const profile = await Profile.findOneAndUpdate(
                { username: req.username },
                { avatar: avatar },
                { new: true, upsert: false }
            );
            
            if (profile) {
                console.log('✅ Avatar saved to database:', avatar || 'no avatar');
            }
            if (profile) {
                res.send({ username: profile.username, avatar: profile.avatar });
            } else {
                res.sendStatus(404);
            }
        } catch (error) {
            console.error('Error in putAvatar:', error);
            res.sendStatus(500);
        }
    })();
}

module.exports = (app) => {
    app.get('/headline/:user', isLoggedIn, getHeadline);
    app.get('/headline', isLoggedIn, getHeadline);
    app.put('/headline', isLoggedIn, putHeadline);
    app.get('/display/:user', isLoggedIn, getDisplay);
    app.get('/display', isLoggedIn, getDisplay);
    app.put('/display', isLoggedIn, putDisplay);
    app.get('/email/:user', isLoggedIn, getEmail);
    app.get('/email', isLoggedIn, getEmail);
    app.put('/email', isLoggedIn, putEmail);
    app.get('/zipcode/:user', isLoggedIn, getZipcode);
    app.get('/zipcode', isLoggedIn, getZipcode);
    app.put('/zipcode', isLoggedIn, putZipcode);
    app.get('/phone/:user', isLoggedIn, getPhone);
    app.get('/phone', isLoggedIn, getPhone);
    app.put('/phone', isLoggedIn, putPhone);
    app.get('/dob', isLoggedIn, getDob);
    app.get('/avatar/:user', isLoggedIn, getAvatar);
    app.get('/avatar', isLoggedIn, getAvatar);
    app.put('/avatar', isLoggedIn, uploadImage('avatar'), putAvatar);
}

