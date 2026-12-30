const mongoose = require('mongoose');
 const { Schema } = mongoose;
 const pointSchema = require('./_geo');
 const placeSchema = new Schema({
 text: { type: String, required: true },
 placeId: String, // Google Place ID
 location: { type: pointSchema, required: true },
 }, { _id: false });
 const orderSchema = new Schema({
 orderNo: { type: String, required: true, unique: true }, // "LMD-8801"
 customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
 driverId: { type: Schema.Types.ObjectId, ref: 'Driver', default: null },
 vehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', default: null },
 status: {
 type: String, default: 'requested',
 enum: ['requested', 'approved', 'assigned', 'picked_up',
 'in_transit', 'delivered', 'declined', 'cancelled'],
 },
 statusHistory: [{
 status: String, at: { type: Date, default: Date.now },
 byUserId: { type: Schema.Types.ObjectId, ref: 'User' }, note: String,
 }],
 pickup: { type: placeSchema, required: true },
 dropoff: { type: placeSchema, required: true },
 receiver: { phone: { type: String, required: true }, email: { type: String, required: true } },
 parcels: [{
 parcelNo: String, // "PKG-8801-1"
 count: { type: Number, min: 1, required: true },
 weightKg: { type: Number, required: true },
 dimensionsCm: String, // "30x20x15"
 }],
 payment: {
 method: { type: String, enum: ['cod', 'upi', 'card', 'wallet'], default: 'cod' },
 status: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending' },
 amount: Number,
 },
 driverPayout: { type: Number, default: 0 },
 deliveryOtp: { hash: { type: String, select: false }, expiresAt: Date, verifiedAt: Date },
 route: { distanceMeters: Number, durationSeconds: Number, polyline: String },
 promisedEta: Date,
 deliveredAt: Date,
 }, { timestamps: true });
 // "Delayed" is derived, not stored.
 orderSchema.virtual('isDelayed').get(function () {
 return ['assigned', 'picked_up', 'in_transit'].includes(this.status) &&
 this.promisedEta && Date.now() > this.promisedEta.getTime();
 });
 orderSchema.index({ customerId: 1, createdAt: -1 });
 orderSchema.index({ driverId: 1, status: 1 });
 orderSchema.index({ status: 1 });
 orderSchema.index({ 'pickup.location': '2dsphere' });
 orderSchema.index({ 'dropoff.location': '2dsphere' });
 module.exports = mongoose.model('Order', orderSchema);