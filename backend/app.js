const express = require('express');
const session = require('express-session');

module.exports = function createApp(sessionStore) {
  const sessionSecret = process.env.SESSION_SECRET;
  if (!sessionSecret) throw new Error('SESSION_SECRET is required');

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  app.use(session({
    store: sessionStore,
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production'
    }
  }));
  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api', require('./auth'));
  for (const name of ['drivers', 'vehicles', 'orders', 'offers', 'tracking']) {
    app.use('/api/' + name, require('./' + name));
  }
  app.use('/backend', (req, res) => res.sendStatus(404));
  app.use((err, req, res, next) => {
    console.log(err.message);
    res.status(400).json({ message: err.code === 11000
      ? 'Already registered' : 'Check the details and try again' });
  });
  return app;
};
