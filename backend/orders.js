const router = require('express').Router();
const guard = require('./guard');
const Order = require('./models/Order');
const Driver = require('./models/Driver');
router.use(guard('admin', 'customer', 'driver'));
router.get('/', async (req, res) => {
 const { id, role } = req.session.user;
 let filter = {};
 if (role === 'customer') filter = { customerId: id };
 if (role === 'driver') {
 filter = { driverId: (await Driver.findOne({ userId: id }))?._id };
 }
 res.json(await Order.find(filter).sort({ createdAt: -1 })
 .populate('customerId', 'name phone')
 .populate({ path: 'driverId', select: 'userId',
 populate: { path: 'userId', select: 'name' } }));
});
router.post('/', guard('customer'), async (req, res) => {
 const { pickup, dropoff, receiver, parcels, payment } = req.body;
 const place = p => ({ text: p?.text,
 location: { coordinates: [p?.lng, p?.lat] } });
 res.json(await Order.create({ orderNo: 'LMD-' + String(Date.now()).slice(-6),
 customerId: req.session.user.id, pickup: place(pickup),
 dropoff: place(dropoff), receiver, parcels,
 payment: { method: payment } }));
});
router.post('/:id/status', guard('admin', 'driver'), async (req, res) => {
 const { status } = req.body;
 const { id, role } = req.session.user;
 const next = role === 'admin'
 ? { requested: ['approved', 'declined'] }
 : { assigned: ['picked_up', 'delivered'],
 picked_up: ['in_transit', 'delivered'], in_transit: ['delivered'] };
 const order = await Order.findById(req.params.id);
 const mine = role === 'admin' ||
 String((await Driver.findOne({ userId: id }))?._id) === String(order?.driverId);
 if (!order || !mine || !next[order.status]?.includes(status)) {
 return res.status(400).json({ message: 'Not allowed' });
 }
 order.status = status;
 if (status === 'delivered') order.deliveredAt = new Date();
 await order.save();
 if (status === 'approved') {
 const eligibleDrivers = await Driver.find({
 availability: 'available',
 inService: true,
 currentVehicleId: { $ne: null },
 'licence.expiry': { $gt: new Date() },
 deboardedAt: null
 });
 if (eligibleDrivers.length) {
 await require('./models/DriverOffer').insertMany(
 eligibleDrivers.map(d => ({ orderId: order._id, driverId: d._id })));
 }
 }
 res.json(order);
});
module.exports = router;