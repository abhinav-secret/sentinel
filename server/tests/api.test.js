import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import request from "supertest";
import app from "../src/app.js";

before(async () => {
  const dbName = `sentinel_test_${Date.now()}`;
  await mongoose.connect(`mongodb://127.0.0.1:27017/${dbName}`);
  await Promise.all(Object.values(mongoose.models).map(Model => Model.init()));
});

after(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

test("Complete REST API workflow", async t => {
  let service, dependent, deployment, incident;

  await t.test("Health endpoint", async () => {
    const res = await request(app).get("/api/health").expect(200);
    assert.equal(res.body.database, "connected");
  });

  await t.test("Create service", async () => {
    const res = await request(app).post("/api/services").send({
      name: "Authentication",
      owner: "Security",
      criticality: "critical"
    }).expect(201);
    service = res.body;
  });

  await t.test("Reject duplicate service", async () => {
    await request(app).post("/api/services").send({
      name: "Authentication",
      owner: "Security"
    }).expect(409);
  });

  await t.test("Create dependent service", async () => {
    const res = await request(app).post("/api/services").send({
      name: "Payments",
      owner: "Commerce",
      dependencies: [service._id]
    }).expect(201);
    dependent = res.body;
  });

  await t.test("Reject invalid IDs", async () => {
    await request(app).get("/api/services/invalid").expect(400);
  });

  await t.test("Reject self-dependency", async () => {
    await request(app).patch(`/api/services/${service._id}`)
      .send({ dependencies: [service._id] }).expect(400);
  });

  await t.test("Reject missing dependency reference", async () => {
    await request(app).post("/api/services").send({
      name: "Invalid Service",
      owner: "Test",
      dependencies: [new mongoose.Types.ObjectId().toString()]
    }).expect(404);
  });

  await t.test("Calculate downstream impact", async () => {
    const res = await request(app)
      .get(`/api/services/${service._id}/impact`).expect(200);
    assert.equal(res.body.count, 1);
    assert.equal(res.body.affectedServices[0]._id, dependent._id);
  });

  await t.test("Create deployment", async () => {
    const res = await request(app).post("/api/deployments").send({
      service: service._id,
      version: "1.0.0",
      testsPassed: 50,
      testsFailed: 50
    }).expect(201);
    deployment = res.body;
  });

  await t.test("Reject negative test counts", async () => {
    await request(app).post("/api/deployments").send({
      service: service._id,
      version: "1.0.1",
      testsPassed: -1,
      testsFailed: 0
    }).expect(400);
  });

  await t.test("Create incident", async () => {
    const res = await request(app).post("/api/incidents").send({
      service: dependent._id,
      title: "Payment failure",
      severity: "critical"
    }).expect(201);
    incident = res.body;
  });

  await t.test("Risk correctly combines database records", async () => {
    const res = await request(app).post("/api/risk-analysis")
      .send({ deploymentId: deployment._id }).expect(200);
    assert.equal(res.body.score, 55);
    assert.equal(res.body.level, "high");
  });

  await t.test("Resolving incident reduces risk", async () => {
    await request(app).patch(`/api/incidents/${incident._id}`)
      .send({ status: "resolved" }).expect(200);

    const res = await request(app).post("/api/risk-analysis")
      .send({ deploymentId: deployment._id }).expect(200);
    assert.equal(res.body.score, 40);
  });

  await t.test("Dashboard reflects database state", async () => {
    const res = await request(app).get("/api/dashboard").expect(200);
    assert.equal(res.body.totalServices, 2);
    assert.equal(res.body.totalDeployments, 1);
    assert.equal(res.body.openIncidents, 0);
  });

  await t.test("Protect referenced services", async () => {
    await request(app).delete(`/api/services/${service._id}`).expect(409);
  });

  await t.test("Delete incident", async () => {
    await request(app).delete(`/api/incidents/${incident._id}`).expect(200);
    await request(app).get(`/api/incidents/${incident._id}`).expect(404);
  });
});

test("Risk analysis rejects an absent request body", async () => {
  const res = await request(app)
    .post("/api/risk-analysis")
    .expect(400);

  assert.equal(typeof res.body.error, "string");
});

test("Risk analysis rejects a missing deployment ID", async () => {
  const res = await request(app)
    .post("/api/risk-analysis")
    .send({})
    .expect(400);

  assert.equal(typeof res.body.error, "string");
});

