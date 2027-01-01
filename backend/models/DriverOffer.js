const mongoose = require('mongoose');
 const { Schema } = mongoose;
 // One row per (order, driver) offer - powers the driver's "New requests" list.
 const driverOfferSchema = new Schema({
 orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
 driverId: { type: Schema.Types.ObjectId, ref: 'Driver', required: true },
 status: { type: String, enum: ['offered', 'accepted', 'declined', 'expired'], default: 'offered' },
 offeredAt: { type: Date, default: Date.now },
 respondedAt: Date,
 });
 driverOfferSchema.index({ driverId: 1, status: 1 });
 driverOfferSchema.index({ orderId: 1 });
 driverOfferSchema.index({ orderId: 1, driverId: 1 }, { unique: true });
 module.exports = mongoose.model('DriverOffer', driverOfferSchema);
