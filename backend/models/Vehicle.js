const mongoose = require('mongoose');
const { Schema } = mongoose;
const vehicleSchema = new Schema({
vehicleCode: { type: String, required: true, unique: true }, // "V-01"
type: { type: String, enum: ['Bike', 'Scooter', 'Auto', 'Van', 'Mini truck'], required: true },
regNo: { type: String, required: true, unique: true, uppercase: true }, // OD-05 AB 4410
status: { type: String, enum: ['free', 'inuse', 'inactive'], default: 'free' },
driverId: { type: Schema.Types.ObjectId, ref: 'Driver', default: null },
onboardedAt: { type: Date, default: Date.now },
deboardedAt: Date,
}, { timestamps: true });
// Rules: only a FREE vehicle can be allotted; an in-use vehicle must have a driver,
// and a free/inactive vehicle must not.
vehicleSchema.pre('validate', function () {
if (this.status === 'inuse' && !this.driverId) this.invalidate('driverId', 'In-use vehicle needs a driver');
if (this.status !== 'inuse' && this.driverId) this.invalidate('driverId', 'Only in-use vehicles have a driver');
});
vehicleSchema.index({ status: 1 });
module.exports = mongoose.model('Vehicle', vehicleSchema);