const express = require('express');
const path = require('path');
const fs = require('fs');
const session = require('express-session');
const connectDB = require('./config/db');
const app = express();
app.use(express.json());
const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) throw new Error('SESSION_SECRET is required');
app.use(session({
secret: sessionSecret,
resave: false,
saveUninitialized: false,
cookie: { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' }
}));
app.use('/api', require('./auth'));
for (const name of ['drivers', 'vehicles', 'orders', 'offers', 'tracking']) {
app.use('/api/' + name, require('./' + name));
}
app.use('/backend', (req, res) => res.sendStatus(404));
const builtFrontend = path.join(__dirname, '..', 'dist');
const staticRoot = fs.existsSync(builtFrontend) ? builtFrontend : path.join(__dirname, '..');
app.use(express.static(staticRoot));
app.use((err, req, res, next) => {
console.log(err.message);
res.status(400).json({ message: err.code === 11000
? 'Already registered' : 'Check the details and try again' });
});
connectDB().then(() => app.listen(process.env.PORT || 3000)).catch(err => {
console.error('Unable to start the delivery server:', err.message);
process.exitCode = 1;
});