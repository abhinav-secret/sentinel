import test from "node:test";
import assert from "node:assert/strict";
import { getImpact, calculateRisk } from "../src/services/risk.js";

const services = [
  { _id: "A", criticality: "critical", dependencies: [] },
  { _id: "B", criticality: "high", dependencies: ["A"] },
  { _id: "C", criticality: "medium", dependencies: ["B"] },
  { _id: "D", criticality: "low", dependencies: [] }
];

test("Detects transitive downstream dependencies", () => {
  assert.deepEqual(getImpact("A", services).map(s => s._id), ["B", "C"]);
});

test("Returns empty impact for isolated services", () => {
  assert.deepEqual(getImpact("D", services), []);
});

test("Handles circular dependencies without infinite loops", () => {
  const cyclic = [
    { _id: "A", dependencies: ["B"] },
    { _id: "B", dependencies: ["A"] }
  ];
  assert.deepEqual(getImpact("A", cyclic).map(s => s._id), ["B"]);
});

test("Does not count shared dependents twice", () => {
  const graph = [
    ...services,
    { _id: "E", dependencies: ["B", "C"] }
  ];
  assert.equal(getImpact("A", graph).length, 3);
});

test("Calculates expected risk score", () => {
  const result = calculateRisk(
    services[0],
    { testsPassed: 50, testsFailed: 50 },
    [services[1], services[2]],
    [{ service: "B", severity: "critical", status: "open" }]
  );
  assert.equal(result.score, 60);
  assert.equal(result.level, "high");
});

test("Handles missing test results", () => {
  const result = calculateRisk(services[0], {}, [], []);
  assert.equal(result.score, 35);
});

test("Ignores resolved and unrelated incidents", () => {
  const result = calculateRisk(
    services[0],
    { testsPassed: 100, testsFailed: 0 },
    [],
    [
      { service: "A", severity: "critical", status: "resolved" },
      { service: "D", severity: "critical", status: "open" }
    ]
  );
  assert.equal(result.score, 20);
});

test("Risk score never exceeds 100", () => {
  const result = calculateRisk(
    services[0],
    { testsPassed: 0, testsFailed: 100 },
    Array.from({ length: 20 }, (_, i) => ({ _id: String(i) })),
    Array.from({ length: 10 }, () => ({
      service: "A", severity: "critical", status: "open"
    }))
  );
  assert.equal(result.score, 100);
});

test("Handles duplicate dependency entries", () => {
  const graph = [
    { _id: "A", dependencies: [] },
    { _id: "B", dependencies: ["A", "A"] }
  ];

  const affected = getImpact("A", graph);

  assert.equal(affected.length, 1);
  assert.equal(affected[0]._id, "B");
});
