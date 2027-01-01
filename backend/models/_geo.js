const { Schema } = require('mongoose');
const pointSchema = new Schema({
  type: { type: String, enum: ['Point'], default: 'Point' },
  coordinates: { type: [Number], required: true },
}, { _id: false });
module.exports = pointSchema;