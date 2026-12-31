const mongoose = require('mongoose');
 const { Schema } = mongoose;
 const pointSchema = require('./_geo');
 // Live-tracking history. Insert about every 5-10 s; the current position also lives on Driver.
 const locationPingSchema = new Schema({
 orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
 driverId: { type: Schema.Types.ObjectId, ref: 'Driver', required: true },
 location: { type: pointSchema, required: true },
 speed: Number,
 heading: Number,
 at: { type: Date, default: Date.now },
 });
 locationPingSchema.index({ orderId: 1, at: -1 });
 locationPingSchema.index({ at: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 }); // TTL: 30 days
 module.exports = mongoose.model('LocationPing', locationPingSchema);