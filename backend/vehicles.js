const router = require('express').Router();
const guard = require('./guard');
const Vehicle = require('./models/Vehicle');
const Driver = require('./models/Driver');
router.use(guard('admin'));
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
 await Vehicle.findByIdAndUpdate(req.params.id, { status, driverId: null });
 await Driver.updateMany({ currentVehicleId: req.params.id },
 { currentVehicleId: null });
 res.json({ message: 'Updated' });
});
router.post('/:id/remove', async (req, res) => {
 await Vehicle.findOneAndUpdate({ _id: req.params.id, status: { $ne: 'inuse' } },
 { deboardedAt: new Date() });
 res.json({ message: 'Removed' });
});
module.exports = router;
