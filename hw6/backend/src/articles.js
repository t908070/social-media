const mongoose = require('mongoose');
const { articleSchema } = require('./schema');
const { isLoggedIn } = require('./auth');
const { uploadImage } = require('./cloudinary');

const Article = mongoose.model('article', articleSchema);

// GET /articles/:id? - returns all articles or specific article for logged in user
function getArticles(req, res) {
    (async () => {
        try {
            // If id is provided, return specific article
            if (req.params.id) {
                const pid = parseInt(req.params.id);
                const article = await Article.findOne({ pid: pid });
                if (article) {
                    res.send(article);
                } else {
                    res.sendStatus(404);
                }
            } else {
                // Get user's following list
                const Profile = mongoose.model('profile', require('./schema').profileSchema);
                const profile = await Profile.findOne({ username: req.username });
                const following = profile ? profile.following : [];
                
                // Create array of authors to query (user + following)
                const authorsToQuery = [req.username, ...following];
                
                // Get pagination parameters
                const page = parseInt(req.query.page) || 0;
                const pageSize = parseInt(req.query.pageSize) || 10;
                const skip = page * pageSize;
                
                // Efficient query: single MongoDB query with $in operator
                // Sort by date descending (most recent first)
                const articles = await Article.find({ author: { $in: authorsToQuery } })
                    .sort({ date: -1 })
                    .skip(skip)
                    .limit(pageSize);
                
                res.send(articles);
            }
        } catch (error) {
            console.error('Error in getArticles:', error);
            res.sendStatus(500);
        }
    })();
}

// POST /article - add new article for logged in user
function postArticle(req, res) {
    (async () => {
        try {
            console.log('📝 POST /article - Creating new article');
            console.log('   - Username:', req.username);
            console.log('   - Text length:', req.body.text ? req.body.text.length : 0);
            console.log('   - req.file exists:', !!req.file);
            console.log('   - req.fileurl exists:', !!req.fileurl);
            console.log('   - req.fileurl value:', req.fileurl || '(not set)');
            
            const text = req.body.text;
            if (!text) {
                return res.sendStatus(400);
            }

            // Get image URL from request (set by Cloudinary middleware if image was uploaded)
            // 重要：req.fileurl 由 Cloudinary 中間件設置，如果上傳成功會有值
            const image = req.fileurl || req.body.image || '';
            
            // Log image upload status for debugging
            if (req.fileurl) {
                console.log('✅ Article image uploaded to Cloudinary:', req.fileurl);
                console.log('✅ Image URL will be saved to database');
            } else if (req.file) {
                console.warn('⚠️  Image file received but req.fileurl is not set - upload may have failed');
                console.warn('⚠️  File info:', { 
                    originalname: req.file.originalname, 
                    mimetype: req.file.mimetype,
                    size: req.file.size 
                });
            } else {
                console.log('ℹ️  No image file in request');
            }

            // Find the maximum pid to generate the next pid
            const maxArticle = await Article.findOne({}).sort({ pid: -1 });
            const nextPid = maxArticle ? maxArticle.pid + 1 : 0;
            
            const article = new Article({
                pid: nextPid,
                author: req.username,
                text: text,
                image: image,
                date: new Date(),
                comments: []
            });
            
            await article.save();
            
            // 驗證保存的圖片 URL
            const savedArticle = await Article.findOne({ pid: nextPid });
            console.log('✅ Article saved to database');
            console.log('   - PID:', savedArticle.pid);
            console.log('   - Author:', savedArticle.author);
            console.log('   - Image URL:', savedArticle.image || '(empty)');
            console.log('   - Image URL length:', (savedArticle.image || '').length);
            
            // Return array with the newly added article
            res.send([article]);
        } catch (error) {
            console.error('Error in postArticle:', error);
            res.sendStatus(500);
        }
    })();
}

// PUT /articles/:id - update article
function putArticle(req, res) {
    (async () => {
        try {
            const pid = parseInt(req.params.id);
            const article = await Article.findOne({ pid: pid, author: req.username });
            if (!article) {
                return res.sendStatus(404);
            }
            
            // Update text if provided
            if (req.body.text !== undefined) {
                article.text = req.body.text;
            }
            
            // Update image if provided (from Cloudinary or body)
            if (req.fileurl) {
                article.image = req.fileurl;
            } else if (req.body.image !== undefined) {
                article.image = req.body.image;
            }
            
            await article.save();
            res.send(article);
        } catch (error) {
            console.error('Error in putArticle:', error);
            res.sendStatus(500);
        }
    })();
}

// POST /articles/:id/comment - add comment to article
function postComment(req, res) {
    (async () => {
        try {
            const pid = parseInt(req.params.id);
            const text = req.body.text;
            
            if (!text) {
                return res.sendStatus(400);
            }
            
            const article = await Article.findOne({ pid: pid });
            if (!article) {
                return res.sendStatus(404);
            }
            
            // Find max commentId
            const maxCommentId = article.comments.length > 0
                ? Math.max(...article.comments.map(c => c.commentId || 0))
                : 0;
            
            const newComment = {
                commentId: maxCommentId + 1,
                author: req.username,
                text: text,
                date: new Date()
            };
            
            article.comments.push(newComment);
            await article.save();
            
            res.send(newComment);
        } catch (error) {
            console.error('Error in postComment:', error);
            res.sendStatus(500);
        }
    })();
}

// PUT /articles/:id/comment/:commentId - update comment
function putComment(req, res) {
    (async () => {
        try {
            const pid = parseInt(req.params.id);
            const commentId = parseInt(req.params.commentId);
            const text = req.body.text;
            
            if (!text) {
                return res.sendStatus(400);
            }
            
            const article = await Article.findOne({ pid: pid });
            if (!article) {
                return res.sendStatus(404);
            }
            
            const comment = article.comments.find(c => c.commentId === commentId && c.author === req.username);
            if (!comment) {
                return res.sendStatus(404);
            }
            
            comment.text = text;
            await article.save();
            
            res.send(comment);
        } catch (error) {
            console.error('Error in putComment:', error);
            res.sendStatus(500);
        }
    })();
}

module.exports = (app) => {
    // Single endpoint for GET /articles and GET /articles/:id
    // Register /articles/:id first, then /articles to handle both cases
    app.get('/articles/:id', isLoggedIn, getArticles);
    app.get('/articles', isLoggedIn, getArticles);
    app.post('/article', isLoggedIn, uploadImage('image'), postArticle);
    app.put('/articles/:id', isLoggedIn, uploadImage('image'), putArticle);
    app.post('/articles/:id/comment', isLoggedIn, postComment);
    app.put('/articles/:id/comment/:commentId', isLoggedIn, putComment);
}

