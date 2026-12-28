const express = require('express');
const app = express();

app.get('/', function (req, res) {
  res.send('My backend is working!');
});
const path = require('path');

app.use('/backend', function (req, res) {
  res.sendStatus(404);
});

app.use(express.static(path.join(__dirname, '..')));
app.use(express.json());

const users = [
  { role: 'admin', id: 'admin1', password: 'test123' },
  { role: 'driver', id: 'driver1', password: 'test123' },
  { role: 'customer', id: 'cust@test.com', password: 'test123' }
];

app.post('/api/login', function (req, res) {
  const ok = users.some(function (user) {
    return user.role === req.body.role &&
           user.id === req.body.id &&
           user.password === req.body.password;
  });
  res.json({ success: ok });
});
app.listen(3000);