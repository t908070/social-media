require('dotenv').config();
const mongoose = require('mongoose');
const md5 = require('md5');
const { userSchema, profileSchema } = require('../src/schema');

const User = mongoose.model('user', userSchema);
const Profile = mongoose.model('profile', profileSchema);

async function createTestUser() {
    try {
        const connectionString = process.env.MONGODB_URI || 'mongodb://localhost:27017/test';
        
        console.log('Connecting to MongoDB...');
        await mongoose.connect(connectionString);
        console.log('✅ MongoDB connected');

        const username = 'joey';
        const password = 'pass';
        
        // Check if user already exists
        const existingUser = await User.findOne({ username: username });
        if (existingUser) {
            console.log(`⚠️  User "${username}" already exists. Deleting and recreating...`);
            await User.deleteOne({ username: username });
            await Profile.deleteOne({ username: username });
        }

        // Create salt and hash
        const salt = username + new Date().getTime();
        const hash = md5(salt + password);

        // Create user
        const user = new User({
            username: username,
            salt: salt,
            hash: hash
        });
        await user.save();
        console.log(`✅ User "${username}" created`);

        // Create profile
        const profile = new Profile({
            username: username,
            headline: 'Test user headline',
            following: []
        });
        await profile.save();
        console.log(`✅ Profile for "${username}" created`);

        console.log('\n🎉 Test user created successfully!');
        console.log(`Username: ${username}`);
        console.log(`Password: ${password}`);

        await mongoose.disconnect();
        process.exit(0);
    } catch (error) {
        console.error('❌ Error:', error);
        await mongoose.disconnect();
        process.exit(1);
    }
}

createTestUser();

