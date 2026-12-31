const router = require('express').Router();
const guard = require('./guard');
const Offer = require('./models/DriverOffer');
const Order = require('./models/Order');
const Driver = require('./models/Driver');
const me = req => Driver.findOne({ userId: req.session.user.id });
router.post('/', guard('admin'), async (req, res) => {
 const { orderId, driverId } = req.body;
 const order = await Order.findOne({ _id: orderId, status: 'approved' });
 if (!order) return res.status(400).json({ message: 'Approve the order first' });
 res.json(await Offer.create({ orderId, driverId }));
});
router.get('/', guard('driver'), async (req, res) => {
 res.json(await Offer.find({ driverId: (await me(req))._id, status: 'offered' })
 .populate({ path: 'orderId', populate: { path: 'customerId', select: 'name' } }));
});
router.post('/:id/respond', guard('driver'), async (req, res) => {
 const driver = await me(req);
 if (typeof req.body.accept !== 'boolean') {
 return res.status(400).json({ message: 'Response must be accept or decline' });
 }
 const offer = await Offer.findOne({ _id: req.params.id,
 driverId: driver._id, status: 'offered' });
 if (!offer) return res.status(400).json({ message: 'No such offer' });
 if (req.body.accept) {
 if (!driver.inService || driver.availability !== 'available' || !driver.currentVehicleId) {
 return res.status(409).json({ message: 'Go available with an assigned vehicle before accepting requests' });
 }
 const order = await Order.findOneAndUpdate(
 { _id: offer.orderId, status: 'approved' },
 { status: 'assigned', driverId: driver._id,
 vehicleId: driver.currentVehicleId });
 if (!order) return res.status(400).json({ message: 'Order already taken' });
 }
 offer.status = req.body.accept ? 'accepted' : 'declined';
 offer.respondedAt = new Date();
 await offer.save();
 res.json({ message: offer.status });
});
module.exports = router;
