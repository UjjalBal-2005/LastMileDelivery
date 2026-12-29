const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('./config/db');
const User = require('./models/User');
async function run() {
await connectDB();
const passwordHash = await bcrypt.hash('test123', 10);
await User.updateOne({ phone: '9000000001' }, { role: 'admin',
name: 'Test Admin', loginId: 'admin1', passwordHash }, { upsert: true });
await User.updateOne({ phone: '9000000002' }, { role: 'customer',
name: 'Test Customer', email: 'cust@test.com', passwordHash },
{ upsert: true });
await mongoose.disconnect();
}
run();