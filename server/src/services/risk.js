const asId = value => String(value?._id ?? value);

export function getImpact(serviceId, services) {
  const root = asId(serviceId);
  const visited = new Set([root]);
  const queue = [root];
  const affected = [];

  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];

    for (const service of services) {
      const id = asId(service._id);

      if (!visited.has(id) &&
          service.dependencies.some(dep => asId(dep) === current)) {
        visited.add(id);
        queue.push(id);
        affected.push(service);
      }
    }
  }

  return affected;
}

export function calculateRisk(service, deployment, affected, incidents) {
  const criticalityWeights = {
    low: 5,
    medium: 10,
    high: 15,
    critical: 20
  };

  const severityWeights = {
    low: 3,
    medium: 6,
    high: 10,
    critical: 15
  };

  const total = (deployment.testsPassed ?? 0) +
                (deployment.testsFailed ?? 0);

  const missingTests = deployment.testsPassed == null ||
                       deployment.testsFailed == null ||
                       total === 0;

  const impactedIds = new Set([
    asId(service._id),
    ...affected.map(s => asId(s._id))
  ]);

  const relevantIncidents = incidents.filter(i =>
    i.status === "open" && impactedIds.has(asId(i.service))
  );

  const factors = [
    {
      name: "Service criticality",
      points: criticalityWeights[service.criticality],
      max: 20
    },
    {
      name: "Deployment blast radius",
      points: Math.min(25, affected.length * 5),
      max: 25
    },
    {
      name: missingTests ? "Missing test evidence" : "Failed tests",
      points: missingTests
        ? 15
        : Math.round(deployment.testsFailed / total * 30),
      max: 30
    },
    {
      name: "Open incidents",
      points: Math.min(25, relevantIncidents.reduce(
        (sum, i) => sum + severityWeights[i.severity], 0
      )),
      max: 25
    }
  ];

  const score = factors.reduce((sum, f) => sum + f.points, 0);

  const level = score >= 75 ? "critical"
    : score >= 50 ? "high"
    : score >= 25 ? "medium"
    : "low";

  const recommendations = [];

  if (missingTests) recommendations.push("Provide complete test results.");
  if (deployment.testsFailed > 0) recommendations.push("Resolve failing tests.");
  if (affected.length) recommendations.push("Validate downstream services.");
  if (relevantIncidents.length) recommendations.push("Review open incidents.");
  if (!recommendations.length) recommendations.push("Proceed with standard deployment checks.");

  return {
    score, level, factors,
    affectedServices: affected,
    relevantIncidents,
    recommendations,
    methodology: "Deterministic heuristic, not a statistical prediction."
  };
}
