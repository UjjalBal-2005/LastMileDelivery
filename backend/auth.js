const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('./models/User');
router.post('/login', async (req, res) => {
const { role, id, password } = req.body;
const who = role === 'customer'
? { email: String(id).toLowerCase() } : { loginId: String(id) };
const user = await User.findOne({ ...who, role: String(role), isActive: true })
.select('+passwordHash');
const ok = user && await bcrypt.compare(String(password), user.passwordHash);
if (ok) req.session.user = { id: String(user._id), role: user.role };
res.json({ success: Boolean(ok) });
});
router.get('/me', async (req, res) => {
if (!req.session.user) return res.sendStatus(401);
const u = await User.findById(req.session.user.id);
const d = await require('./models/Driver').findOne({ userId: u._id });
const v = d?.currentVehicleId &&
await require('./models/Vehicle').findById(d.currentVehicleId);
res.json({ _id: u._id, name: u.name, phone: u.phone,
address: u.defaultAddress?.text, driver: d, vehicle: v });
});
router.post('/me/availability', async (req, res) => {
await require('./models/Driver').findOneAndUpdate(
{ userId: req.session.user?.id || null },
{ availability: req.body.available ? 'available' : 'offline' });
res.json({});
});
router.post('/logout', (req, res) => req.session.destroy(() => res.json({})));
module.exports = router;