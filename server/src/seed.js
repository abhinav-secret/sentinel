const base = "http://localhost:5000/api";

async function request(path, body) {
  const res = await fetch(base + path, body ? {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  } : {});

  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

const existing = await request("/services");

if (existing.length) {
  console.log("Database already contains services. Skipping seed.");
  process.exit(0);
}

async function service(name, owner, criticality, dependencies = []) {
  return request("/services", {
    name, owner, criticality, dependencies,
    description: `${name} microservice`
  });
}

const db = await service("Database", "Platform", "critical");
const auth = await service("Authentication API", "Security", "critical", [db._id]);
const payment = await service("Payment API", "Payments", "critical", [auth._id, db._id]);
const orders = await service("Order Service", "Commerce", "high", [payment._id]);
const notify = await service("Notification Service", "Platform", "medium", [orders._id]);
const gateway = await service("API Gateway", "Infrastructure", "high", [auth._id, orders._id]);
await service("Analytics Worker", "Data", "low", [db._id]);

async function deploy(service, version, status, testsPassed, testsFailed) {
  return request("/deployments", {
    service: service._id, version, status,
    environment: "production", testsPassed, testsFailed
  });
}

await deploy(auth, "2.4.0", "planned", 85, 15);
await deploy(payment, "1.8.2", "failed", 72, 28);
await deploy(orders, "3.1.0", "successful", 100, 0);
await deploy(notify, "1.2.0", "successful", 48, 0);
await deploy(gateway, "2.0.1", "planned", 96, 4);

await request("/incidents", {
  service: auth._id,
  title: "Authentication timeout",
  description: "Elevated request latency during peak traffic.",
  severity: "high",
  status: "open"
});

await request("/incidents", {
  service: payment._id,
  title: "Payment processing failures",
  description: "Intermittent transaction failures.",
  severity: "critical",
  status: "open"
});

await request("/incidents", {
  service: orders._id,
  title: "Order queue backlog",
  severity: "medium",
  status: "resolved"
});

console.log("Seed completed: 7 services, 5 deployments, 3 incidents.");
