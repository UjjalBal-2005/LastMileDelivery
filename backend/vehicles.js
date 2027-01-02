const router = require('express').Router();
const guard = require('./guard');
const Vehicle = require('./models/Vehicle');
const Driver = require('./models/Driver');
const Order = require('./models/Order');
router.use(guard('admin'));
const ACTIVE_ORDER_STATUSES = ['assigned', 'picked_up', 'in_transit'];

function activeOrderForVehicle(vehicle) {
 const assignedDriver = vehicle.driverId ? [{ driverId: vehicle.driverId }] : [];
 return Order.exists({
  status: { $in: ACTIVE_ORDER_STATUSES },
  $or: [{ vehicleId: vehicle._id }, ...assignedDriver]
 });
}

router.get('/', async (req, res) => {
 res.json(await Vehicle.find({ deboardedAt: null }));
});
router.post('/', async (req, res) => {
 const { reg, type, status } = req.body;
 await Vehicle.create({ vehicleCode: 'V-' + String(Date.now()).slice(-6),
 regNo: reg, type, status });
 res.json({ message: 'Saved' });
});
router.post('/:id/allot', async (req, res) => {
 const driver = await Driver.findOne({ _id: req.body.driverId, deboardedAt: null });
 const v = await Vehicle.findOne({ _id: req.params.id, status: 'free',
 deboardedAt: null });
 if (!driver || driver.currentVehicleId || !v) {
 return res.status(400).json({ message: 'Need a free vehicle and driver' });
 }
 v.status = 'inuse'; v.driverId = driver._id; await v.save();
 driver.currentVehicleId = v._id; await driver.save();
 res.json({ message: 'Allotted' });
});
router.post('/:id/status', async (req, res) => {
 const { status } = req.body;
 if (!['free', 'inactive'].includes(status)) return res.sendStatus(400);
 const vehicle = await Vehicle.findById(req.params.id);
 if (!vehicle || vehicle.deboardedAt) return res.sendStatus(404);
 if (await activeOrderForVehicle(vehicle)) {
  return res.status(409).json({ message: 'Complete the active delivery before releasing this vehicle' });
 }
 const updated = await Vehicle.findOneAndUpdate({
  _id: vehicle._id,
  status: vehicle.status,
  driverId: vehicle.driverId,
  deboardedAt: null
 }, { status, driverId: null });
 if (!updated) return res.status(409).json({ message: 'Vehicle assignment changed. Refresh and try again' });
 await Driver.updateMany({ currentVehicleId: vehicle._id },
 { currentVehicleId: null, availability: 'offline' });
 res.json({ message: 'Updated' });
});
router.post('/:id/remove', async (req, res) => {
 const vehicle = await Vehicle.findById(req.params.id);
 if (!vehicle || vehicle.deboardedAt) return res.sendStatus(404);
 if (vehicle.status === 'inuse' || await activeOrderForVehicle(vehicle)) {
  return res.status(409).json({ message: 'Release the vehicle after its active deliveries are complete' });
 }
 const removed = await Vehicle.findOneAndUpdate({
  _id: vehicle._id,
  status: vehicle.status,
  driverId: vehicle.driverId,
  deboardedAt: null
 }, { deboardedAt: new Date(), status: 'inactive', driverId: null });
 if (!removed) return res.status(409).json({ message: 'Vehicle assignment changed. Refresh and try again' });
 await Driver.updateMany({ currentVehicleId: vehicle._id },
 { currentVehicleId: null, availability: 'offline' });
 res.json({ message: 'Removed' });
});
module.exports = router;
