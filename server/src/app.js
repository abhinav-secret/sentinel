import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import { Service, Deployment, Incident } from "./models/index.js";
import { getImpact, calculateRisk } from "./services/risk.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json({ limit: "100kb" }));

const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};

const validateId = id => {
  if (!mongoose.isObjectIdOrHexString(id)) fail(400, "Invalid ID");
};

async function find(Model, id) {
  validateId(id);
  const item = await Model.findById(id);
  if (!item) fail(404, "Record not found");
  return item;
}

async function validateReferences(Model, data, id) {
  if (Model === Service) {
    if (!Array.isArray(data.dependencies ?? [])) {
      fail(400, "Dependencies must be an array");
    }

    const deps = (data.dependencies ?? []).map(String);

    if (new Set(deps).size !== deps.length) {
      fail(400, "Duplicate dependencies");
    }

    for (const dep of deps) {
      if (dep === String(id)) fail(400, "Self-dependency is not allowed");
      await find(Service, dep);
    }
  } else {
    await find(Service, data.service);
  }

  if (Model === Deployment) {
    const { testsPassed, testsFailed } = data;

    if ((testsPassed == null) !== (testsFailed == null)) {
      fail(400, "Provide both test counts or neither");
    }
  }
}

function registerCrud(path, Model, fields) {
  const allowed = body => {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      fail(400, "Expected a JSON object");
    }
    return Object.fromEntries(
      fields.filter(key => Object.hasOwn(body, key))
        .map(key => [key, body[key]])
    );
  };

  app.get(path, async (req, res) => {
    res.json(await Model.find().sort({ createdAt: -1 }));
  });

  app.get(path + "/:id", async (req, res) => {
    res.json(await find(Model, req.params.id));
  });

  app.post(path, async (req, res) => {
    const data = allowed(req.body);
    await validateReferences(Model, data);
    res.status(201).json(await Model.create(data));
  });

  app.patch(path + "/:id", async (req, res) => {
    const item = await find(Model, req.params.id);
    const changes = allowed(req.body);

    await validateReferences(
      Model, { ...item.toObject(), ...changes }, item._id
    );

    item.set(changes);
    res.json(await item.save());
  });

  app.delete(path + "/:id", async (req, res) => {
    const item = await find(Model, req.params.id);

    if (Model === Service) {
      const id = item._id;

      if (await Service.exists({ dependencies: id }) ||
          await Deployment.exists({ service: id }) ||
          await Incident.exists({ service: id })) {
        fail(409, "Service is referenced by other records");
      }
    }

    await item.deleteOne();
    res.json({ message: "Record deleted" });
  });
}

app.get("/api/health", (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    status: connected ? "healthy" : "unavailable",
    database: connected ? "connected" : "disconnected"
  });
});

registerCrud("/api/services", Service,
  ["name", "description", "owner", "criticality", "dependencies"]);

registerCrud("/api/deployments", Deployment,
  ["service", "version", "environment", "status", "testsPassed", "testsFailed"]);

registerCrud("/api/incidents", Incident,
  ["service", "title", "description", "severity", "status"]);

app.get("/api/services/:id/impact", async (req, res) => {
  await find(Service, req.params.id);

  const services = await Service.find().lean();
  const affected = getImpact(req.params.id, services);

  res.json({ affectedServices: affected, count: affected.length });
});

app.post("/api/risk-analysis", async (req, res) => {
  if (!req.body ||
      typeof req.body !== "object" ||
      Array.isArray(req.body) ||
      !req.body.deploymentId) {
    fail(400, "deploymentId is required");
  }

  const deployment = await find(Deployment, req.body.deploymentId);
  const service = await find(Service, deployment.service);

  const [services, incidents] = await Promise.all([
    Service.find().lean(),
    Incident.find({ status: "open" }).lean()
  ]);

  const affected = getImpact(service._id, services);

  res.json(calculateRisk(service, deployment, affected, incidents));
});

app.get("/api/dashboard", async (req, res) => {
  const [services, deployments, incidents] = await Promise.all([
    Service.find().lean(),
    Deployment.find().sort({ createdAt: -1 }).lean(),
    Incident.find().sort({ createdAt: -1 }).lean()
  ]);

  res.json({
    totalServices: services.length,
    totalDeployments: deployments.length,
    openIncidents: incidents.filter(i => i.status === "open").length,
    failedDeployments: deployments.filter(d => d.status === "failed").length,
    recentDeployments: deployments.slice(0, 5),
    recentIncidents: incidents.slice(0, 5)
  });
});

app.use((req, res) => res.status(404).json({ error: "Route not found" }));

app.use((err, req, res, next) => {
  let status = err.status || 500;
  if (["ValidationError", "CastError"].includes(err.name)) status = 400;
  if (err.code === 11000) status = 409;
  if (status >= 500) console.error(err);

  res.status(status).json({
    error: status >= 500 ? "Internal server error" : err.message
  });
});

export default app;

