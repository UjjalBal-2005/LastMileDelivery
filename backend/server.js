const express = require('express');
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const MongoStore = require('connect-mongo').default;
const connectDB = require('./config/db');
const createApp = require('./app');

async function createServer() {
  await connectDB();
  const sessionStore = await MongoStore.create({
    client: mongoose.connection.getClient(),
    collectionName: 'sessions'
  });
  const app = createApp(sessionStore);
  const builtFrontend = path.join(__dirname, '..', 'dist');
  const staticRoot = fs.existsSync(builtFrontend) ? builtFrontend : path.join(__dirname, '..');
  app.use(express.static(staticRoot));
  return app;
}

if (require.main === module) {
  createServer().then(app => app.listen(process.env.PORT || 3000)).catch(err => {
    console.error('Unable to start the delivery server:', err.message);
    process.exitCode = 1;
  });
}

module.exports = createServer;