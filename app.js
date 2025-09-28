#!/usr/bin/env node

/**
 * Application Entry Point
 * Starts the Carrom Enhancement Server
 */

const CarromServer = require('./src/index');

// Configuration
const PORT = process.env.PORT || 3000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Create and start server
const server = new CarromServer(PORT);

// Graceful shutdown handling
process.on('SIGINT', () => {
    console.log('\n📴 Shutting down Carrom Enhancement Server...');
    server.stop();
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n📴 Shutting down Carrom Enhancement Server...');
    server.stop();
    process.exit(0);
});

// Start the server
server.start();