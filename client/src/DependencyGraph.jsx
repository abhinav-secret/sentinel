import { ReactFlow, Background, Controls, MiniMap, MarkerType } from "@xyflow/react";
import "@xyflow/react/dist/style.css";

export default function DependencyGraph({ services, affected = [], selected, onSelect }) {
  const impacted = new Set(affected.map(s => s._id));

  const nodes = [...services].reverse().map((service, index) => ({
    id: service._id,
    position: {
      x: (index % 3) * 250,
      y: Math.floor(index / 3) * 150
    },
    data: { label: service.name },
    sourcePosition: "right",
    targetPosition: "left",
    style: {
      width: 180,
      padding: 15,
      color: "#e2e8f0",
      borderRadius: 8,
      background: selected === service._id ? "#134e4a" :
        impacted.has(service._id) ? "#451a03" : "#172033",
      border: `1px solid ${selected === service._id ? "#2dd4bf" :
        impacted.has(service._id) ? "#f59e0b" : "#475569"}`
    }
  }));

  const edges = services.flatMap(service =>
    service.dependencies.map(dependency => ({
      id: `${dependency}-${service._id}`,
      source: dependency,
      target: service._id,
      animated: impacted.has(service._id),
      markerEnd: { type: MarkerType.ArrowClosed, color: "#64748b" },
      style: { stroke: impacted.has(service._id) ? "#f59e0b" : "#64748b" }
    }))
  );

  return (
    <div className="graph">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        fitView
        nodesDraggable={false}
        onNodeClick={(_, node) => onSelect?.(node.id)}
        colorMode="dark"
      >
        <Background color="#334155" gap={22} />
        <Controls />
        <MiniMap nodeColor="#475569" />
      </ReactFlow>
    </div>
  );
}
