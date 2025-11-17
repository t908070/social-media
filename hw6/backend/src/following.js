const mongoose = require('mongoose');
const { profileSchema } = require('./schema');
const { isLoggedIn } = require('./auth');

const Profile = mongoose.model('profile', profileSchema);

// GET /following/:user? - get following list
function getFollowing(req, res) {
    (async () => {
        try {
            const username = req.params.user || req.username;
            const profile = await Profile.findOne({ username: username });
            if (profile) {
                res.send({ username: profile.username, following: profile.following });
            } else {
                res.send({ username: username, following: [] });
            }
        } catch (error) {
            res.sendStatus(500);
        }
    })();
}

// PUT /following/:user - add user to following list
function putFollowing(req, res) {
    (async () => {
        try {
            const targetUser = req.params.user;
            if (!targetUser) {
                return res.sendStatus(400);
            }
            
            // 檢查目標用戶是否存在
            const targetProfile = await Profile.findOne({ username: targetUser });
            if (!targetProfile) {
                return res.status(404).send({ error: `User "${targetUser}" does not exist.` });
            }
            
            const profile = await Profile.findOne({ username: req.username });
            if (!profile) {
                return res.sendStatus(404);
            }
            
            // 不能 follow 自己
            if (targetUser === req.username) {
                return res.status(400).send({ error: 'You cannot follow yourself.' });
            }
            
            if (!profile.following.includes(targetUser)) {
                profile.following.push(targetUser);
                await profile.save();
            }
            
            res.send({ username: req.username, following: profile.following });
        } catch (error) {
            console.error('Error in putFollowing:', error);
            res.sendStatus(500);
        }
    })();
}

// DELETE /following/:user - remove user from following list
function deleteFollowing(req, res) {
    (async () => {
        try {
            const targetUser = req.params.user;
            if (!targetUser) {
                return res.sendStatus(400);
            }
            
            const profile = await Profile.findOne({ username: req.username });
            if (!profile) {
                return res.sendStatus(404);
            }
            
            profile.following = profile.following.filter(user => user !== targetUser);
            await profile.save();
            
            res.send({ username: req.username, following: profile.following });
        } catch (error) {
            res.sendStatus(500);
        }
    })();
}

module.exports = (app) => {
    app.get('/following/:user', isLoggedIn, getFollowing);
    app.get('/following', isLoggedIn, getFollowing);
    app.put('/following/:user', isLoggedIn, putFollowing);
    app.delete('/following/:user', isLoggedIn, deleteFollowing);
}

