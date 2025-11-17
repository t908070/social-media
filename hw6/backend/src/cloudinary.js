////////////////////////////////
// Upload files to Cloudinary //
////////////////////////////////
const multer = require('multer')
const stream = require('stream')
const cloudinary = require('cloudinary')

if (!process.env.CLOUDINARY_URL) {
    console.error('*******************************************************************************')
    console.error('*******************************************************************************\n')
    console.error('You must set the CLOUDINARY_URL environment variable for Cloudinary to function\n')
    console.error('\texport CLOUDINARY_URL="cloudinary:// get value from heroku"\n')
    console.error('*******************************************************************************')
    console.error('*******************************************************************************')
    process.exit(1)
}

const doUpload = (publicId, req, res, next) => {
	// Check if file exists
	if (!req.file) {
		// No file uploaded, continue without error
		return next()
	}

	const uploadStream = cloudinary.uploader.upload_stream(
		(result) => {    	
			// capture the url and public_id and add to the request
			req.fileurl = result.url
			req.fileid = result.public_id
			console.log('✅ Image uploaded to Cloudinary:', result.url)
			next()
		},
		(error) => {
			// Handle upload error
			console.error('❌ Cloudinary upload error:', error)
			// Continue without image if upload fails
			req.fileurl = ''
			next()
		},
		{ public_id: req.body[publicId] }
	)

	// multer can save the file locally if we want
	// instead of saving locally, we keep the file in memory
	// multer provides req.file and within that is the byte buffer

	// we create a passthrough stream to pipe the buffer
	// to the uploadStream function for cloudinary.
	const s = new stream.PassThrough()
	s.end(req.file.buffer)
	s.pipe(uploadStream)
	s.on('end', uploadStream.end)
	// and the end of the buffer we tell cloudinary to end the upload.
}

// multer parses multipart form data.  Here we tell
// it to expect a single file upload named 'image'
// Read this function carefully so you understand
// what it is doing!
const uploadImage = (publicId) => (req, res, next) => {
    // Configure multer to store files in memory (not on disk)
    const storage = multer.memoryStorage();
    const upload = multer({ storage: storage });
    
    upload.single('image')(req, res, (err) => {
        if (err) {
            console.error('❌ Multer error:', err);
            return res.status(400).json({ error: 'File upload error', message: err.message });
        }
        // Log file info for debugging
        if (req.file) {
            console.log('📎 File received:', {
                fieldname: req.file.fieldname,
                originalname: req.file.originalname,
                mimetype: req.file.mimetype,
                size: req.file.size,
                buffer: req.file.buffer ? `Buffer (${req.file.buffer.length} bytes)` : 'No buffer'
            });
        }
        doUpload(publicId, req, res, next);
    });
}

///////////////////////////////////////////////////////////////////////////////
// These three functions are examples to validate that uploading works
// You do not want them in your final application
// 
function postImage(req, res) {
   // create an image tag from the cloudinary upload
   const image = cloudinary.image(req.fileid, {
       format: "png", width: 100, height: 130, crop: "fill" 
   })
   // create a response to the user's upload
   res.send(`Uploaded: ${req.fileurl}<br/><a href="${req.fileurl}">${image}</a>`);
}

function getImage(req, res) {
	// This form has two parts: image and title
	// the title is used as the name of the uploaded file
	//   if not supplied, then we get some default name from Cloudinary
	// the image is the file to upload
	//   the name "image" must be the same as what we expect in the formData
	//   in the multer().single() middleware
	res.send('<form method="post" enctype="multipart/form-data">'
		+ '<p>Public ID: <input type="text" name="title"/></p>'
		+ '<p>Image: <input type="file" name="image"/></p>'
		+ '<p><input type="submit" value="Upload"/></p>'
		+ '</form>'
	);
}

function setup(app) {
	
	// this provides a form.  This is uneeded because
	// we have the upload on the frontend already.
    // but I provide it here for the inclass exercise example
	app.get('/image', getImage)

	// body-parser provides us the textual formData
	// which is just title in this case
	app.post('/image', uploadImage('title'), postImage)
}
// remove the above three functions and change the last line below to
//     module.exports = uploadImage
// 
// then to use in profile.js do (see comment in getImage about the string 'avatar')
//     const uploadImage = require('./uploadCloudinary')
//     app.put('/avatar', uploadImage('avatar'), uploadAvatar)
//
///////////////////////////////////////////////////////////////////////////////

module.exports = { uploadImage }
