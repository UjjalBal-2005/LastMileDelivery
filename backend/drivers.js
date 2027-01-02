const router = require('express').Router();
const guard = require('./guard');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Driver = require('./models/Driver');
const Vehicle = require('./models/Vehicle');
const Order = require('./models/Order');
router.use(guard('admin'));
const ACTIVE_ORDER_STATUSES = ['assigned', 'picked_up', 'in_transit'];
router.get('/', async (req, res) => {
const list = await Driver.find({ deboardedAt: null }).populate('userId');
res.json(list.map(d => ({ _id: d._id, age: d.age, license: d.licence.number,
currentVehicleId: d.currentVehicleId, name: d.userId.name + ' [' + d.driverCode + ']', mobile: d.userId.phone })));
});
router.post('/', async (req, res) => {
const { name, age, mobile, license, expiry, password } = req.body;
if (String(password || '').length < 6) {
return res.status(400).json({ message: 'Password needs 6 characters' });
}
const code = 'D-' + String(Date.now()).slice(-6);
const user = await User.create({ role: 'driver', name, phone: mobile,
loginId: code, passwordHash: await bcrypt.hash(password, 10) });
try {
await Driver.create({ driverCode: code, userId: user._id, age,
licence: { number: license, expiry }, availability: 'offline' });
} catch (err) {
await user.deleteOne();
throw err;
}
res.json({ message: 'Saved' });
});
router.post('/:id/remove', async (req, res) => {
const driver = await Driver.findOne({ _id: req.params.id, deboardedAt: null });
if (!driver) return res.sendStatus(404);
if (await Order.exists({ driverId: driver._id, status: { $in: ACTIVE_ORDER_STATUSES } })) {
return res.status(409).json({ message: "Complete the driver's active deliveries before removing their account" });
}
const d = await Driver.findOneAndUpdate({ _id: driver._id, deboardedAt: null },
{ deboardedAt: new Date(), availability: 'offline', currentVehicleId: null });
if (!d) return res.status(409).json({ message: 'Driver account changed. Refresh and try again' });
await User.findByIdAndUpdate(d.userId, { isActive: false });
await Vehicle.updateMany({ driverId: req.params.id },
{ status: 'free', driverId: null });
res.json({ message: 'Removed' });
});
module.exports = router;