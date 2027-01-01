import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mongoose = require('mongoose');
const MongoStore = require('connect-mongo').default;
const connectDB = require('../backend/config/db');
const createApp = require('../backend/app');

let appPromise;

async function getApp() {
  if (!appPromise) {
    appPromise = (async () => {
      await connectDB();
      const sessionStore = await MongoStore.create({
        client: mongoose.connection.getClient(),
        collectionName: 'sessions'
      });
      return createApp(sessionStore);
    })().catch(error => {
      appPromise = null;
      throw error;
    });
  }
  return appPromise;
}

export default async function handler(req, res) {
  const app = await getApp();
  return app(req, res);
}
