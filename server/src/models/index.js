import mongoose from "mongoose";

const { Schema, model } = mongoose;
const ref = (name) => ({
  type: Schema.Types.ObjectId,
  ref: name,
  required: true
});

export const Service = model("Service", new Schema({
  name: { type: String, required: true, unique: true, trim: true, maxlength: 100 },
  description: { type: String, default: "", maxlength: 1000 },
  owner: { type: String, required: true, trim: true },
  criticality: {
    type: String,
    enum: ["low", "medium", "high", "critical"],
    default: "medium"
  },
  dependencies: [{ type: Schema.Types.ObjectId, ref: "Service" }]
}, { timestamps: true }));

const testCount = {
  type: Number,
  min: 0,
  default: null,
  validate: v => v === null || Number.isInteger(v)
};

export const Deployment = model("Deployment", new Schema({
  service: ref("Service"),
  version: { type: String, required: true, trim: true },
  environment: {
    type: String,
    enum: ["development", "staging", "production"],
    default: "production"
  },
  status: {
    type: String,
    enum: ["planned", "successful", "failed"],
    default: "planned"
  },
  testsPassed: testCount,
  testsFailed: testCount
}, { timestamps: true }));

export const Incident = model("Incident", new Schema({
  service: ref("Service"),
  title: { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  severity: {
    type: String,
    enum: ["low", "medium", "high", "critical"],
    required: true
  },
  status: {
    type: String,
    enum: ["open", "resolved"],
    default: "open"
  }
}, { timestamps: true }));
