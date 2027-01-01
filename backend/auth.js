const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Driver = require('./models/Driver');
const Vehicle = require('./models/Vehicle');
const Order = require('./models/Order');
const guard = require('./guard');
router.post('/login', async (req, res) => {
const { role, id, password } = req.body;
if (!['customer', 'driver', 'admin'].includes(role) ||
typeof id !== 'string' || typeof password !== 'string') {
return res.status(400).json({ success: false, message: 'Enter valid login details' });
}
const who = role === 'customer'
? { email: id.trim().toLowerCase() } : { loginId: id.trim() };
const user = await User.findOne({ ...who, role, isActive: true })
.select('+passwordHash');
const ok = user && await bcrypt.compare(password, user.passwordHash);
if (ok) req.session.user = { id: String(user._id), role: user.role };
res.json({ success: Boolean(ok) });
});
router.get('/me', guard('customer', 'driver', 'admin'), async (req, res) => {
const u = await User.findById(req.session.user.id);
if (!u || !u.isActive) {
req.session.destroy(() => {});
return res.sendStatus(401);
}
const d = await Driver.findOne({ userId: u._id });
const v = d?.currentVehicleId && await Vehicle.findById(d.currentVehicleId);
res.json({ _id: u._id, role: u.role, name: u.name, email: u.email, phone: u.phone,
address: u.defaultAddress?.text, driver: d, vehicle: v });
});
router.post('/me/availability', guard('driver'), async (req, res) => {
if (typeof req.body.available !== 'boolean') {
return res.status(400).json({ message: 'Availability must be true or false' });
}
const driver = await Driver.findOne({ userId: req.session.user.id, deboardedAt: null });
if (!driver) return res.sendStatus(404);
if (req.body.available && (!driver.inService || !driver.currentVehicleId)) {
return res.status(409).json({ message: 'An in-service vehicle must be assigned before you can go available' });
}
driver.availability = req.body.available ? 'available' : 'offline';
await driver.save();
res.json({});
});
router.post('/me/service', guard('driver'), async (req, res) => {
if (typeof req.body.inService !== 'boolean') {
return res.status(400).json({ message: 'Service status must be true or false' });
}
const driver = await Driver.findOne({ userId: req.session.user.id, deboardedAt: null });
if (!driver) return res.sendStatus(404);
if (!req.body.inService) {
const activeOrder = await Order.exists({
driverId: driver._id,
status: { $in: ['assigned', 'picked_up', 'in_transit'] }
});
if (activeOrder) return res.status(409).json({ message: 'Complete your active deliveries before going out of service' });
driver.availability = 'offline';
}
driver.inService = req.body.inService;
await driver.save();
res.json({});
});
router.post('/logout', (req, res, next) => {
req.session.destroy(err => {
res.clearCookie('connect.sid', {
path: '/',
httpOnly: true,
sameSite: 'lax',
secure: process.env.NODE_ENV === 'production'
});
if (err) return next(err);
res.sendStatus(204);
});
});
module.exports = router;