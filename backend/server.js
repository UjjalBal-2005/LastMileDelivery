const express = require('express');
const path = require('path');
const session = require('express-session');
const connectDB = require('./config/db');
const app = express();
app.use(express.json());
app.use(session({ secret: process.env.SESSION_SECRET,
resave: false, saveUninitialized: false }));
app.use('/api', require('./auth'));
for (const name of ['drivers', 'vehicles', 'orders', 'offers', 'tracking']) {
app.use('/api/' + name, require('./' + name));
}
app.use('/backend', (req, res) => res.sendStatus(404));
app.use(express.static(path.join(__dirname, '..')));
app.use((err, req, res, next) => {
console.log(err.message);
res.status(400).json({ message: err.code === 11000
? 'Already registered' : 'Check the details and try again' });
});
connectDB().then(() => app.listen(3000));