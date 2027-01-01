const mongoose = require('mongoose');
const { Schema } = mongoose;
const pointSchema = require('./_geo');
const userSchema = new Schema({
role: { type: String, enum: ['customer', 'driver', 'admin'], required: true },
name: { type: String, required: true, trim: true },
email: { type: String, lowercase: true, trim: true }, // customers log in with email
phone: { type: String, required: true },
loginId: { type: String, trim: true }, // drivers/admins, e.g. "D-130"
passwordHash: { type: String, required: true, select: false },
defaultAddress: { text: String, location: pointSchema },
isActive: { type: Boolean, default: true },
}, { timestamps: true });
userSchema.index({ email: 1 }, { unique: true, sparse: true });
userSchema.index({ phone: 1 }, { unique: true });
userSchema.index({ loginId: 1 }, { unique: true, sparse: true });
userSchema.index({ role: 1 });
module.exports = mongoose.model('User', userSchema);