// Global setup for Jasmine tests
// This file ensures fetch and expect are available globally

// Make fetch available globally (Node.js 18+ has fetch built-in, but for older versions)
if (typeof fetch === 'undefined') {
    try {
        global.fetch = require('node-fetch');
    } catch (e) {
        // If node-fetch is not available and fetch is not built-in, tests will fail
        // This is expected for Node.js < 18 without node-fetch installed
    }
}

// Jasmine provides expect globally, but we ensure it's available
// This is handled by Jasmine automatically

