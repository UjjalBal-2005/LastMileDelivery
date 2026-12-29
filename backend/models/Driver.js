const mongoose = require('mongoose');
const { Schema } = mongoose;
const pointSchema = require('./_geo');
const driverSchema = new Schema({
driverCode: { type: String, required: true, unique: true }, // "D-104"
userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
age: { type: Number, required: true, min: [18, 'Driver must be at least 18'] },
profileStatus: { type: String, enum: ['none', 'pending', 'verified', 'rejected'], default: 'none' }, 
rejectionReasons: [String],
licence: {
number: { type: String, required: true }, // e.g. OD05 20190012345
expiry: { type: Date, required: true },
},
rcNumber: { type: String },
documents: [{
type: { type: String, enum: ['licence', 'rc', 'idproof', 'insurance'], required: true },
url: { type: String, required: true },
uploadedAt: { type: Date, default: Date.now },
}],
availability: { type: String, enum: ['offline', 'available', 'onroute'], default: 'offline' },
inService: { type: Boolean, default: true }, // driver's "vehicle in service" switch
currentVehicleId: { type: Schema.Types.ObjectId, ref: 'Vehicle', default: null },
currentLocation: pointSchema,
lastLocationAt: Date,
rating: { type: Number, min: 0, max: 5, default: 0 },
activeLoad: { type: Number, default: 0 },
onboardedAt: { type: Date, default: Date.now },
deboardedAt: Date,
}, { timestamps: true });
// Rule: a driver without a valid (unexpired) licence is rejected.
driverSchema.pre('validate', function (next) {
if (!this.licence || !this.licence.expiry || this.licence.expiry <= new Date()) {
this.invalidate('licence.expiry', 'Valid driving licence is mandatory');
}
next();
});
driverSchema.index({ currentLocation: '2dsphere' });
driverSchema.index({ availability: 1, inService: 1 });
module.exports = mongoose.model('Driver', driverSchema);