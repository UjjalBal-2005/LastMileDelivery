const router = require('express').Router();
const guard = require('./guard');
const Ping = require('./models/LocationPing');
const Order = require('./models/Order');
const Driver = require('./models/Driver');
router.post('/', guard('driver'), async (req, res) => {
 const { orderId, lat, lng, speed } = req.body;
 const driver = await Driver.findOne({ userId: req.session.user.id });
 const order = await Order.findOne({ _id: orderId, driverId: driver._id });
 if (!order) return res.status(400).json({ message: 'Not your order' });
 const location = { type: 'Point', coordinates: [lng, lat] };
 await Ping.create({ orderId, driverId: driver._id, location, speed });
 driver.currentLocation = location;
 await driver.save();
 res.json({ message: 'Saved' });
});
router.get('/:orderId', guard('admin', 'customer'), async (req, res) => {
 const { id, role } = req.session.user;
 const filter = { _id: req.params.orderId };
 if (role === 'customer') filter.customerId = id;
 if (!await Order.exists(filter)) return res.sendStatus(404);
 res.json(await Ping.findOne({ orderId: req.params.orderId }).sort({ at: -1 }));
});
module.exports = router;
