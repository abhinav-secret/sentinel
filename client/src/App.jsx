import { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck, LayoutDashboard, Server, Rocket, AlertTriangle,
  Network, Activity, Plus, RefreshCw, Search, Pencil, Trash2,
  ArrowUpRight
} from "lucide-react";
import { api } from "./api";
import DependencyGraph from "./DependencyGraph";
import RecordEditor from "./RecordEditor";
import "./App.css";

const navigation = [
  ["overview", "Overview", LayoutDashboard],
  ["services", "Services", Server],
  ["deployments", "Deployments", Rocket],
  ["incidents", "Incidents", AlertTriangle],
  ["graph", "Dependency Map", Network],
  ["risk", "Risk Analysis", Activity]
];

function Badge({ value }) {
  return <span className={`badge ${value}`}>{value}</span>;
}

export default function App() {
  const [page, setPage] = useState("overview");
  const [services, setServices] = useState([]);
  const [deployments, setDeployments] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [summary, setSummary] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [editor, setEditor] = useState(null);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  const [risk, setRisk] = useState(null);
  const [impact, setImpact] = useState([]);
  const [graphService, setGraphService] = useState("");
  const [analyzing, setAnalyzing] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [s, d, i, overview] = await Promise.all([
        api("/services"), api("/deployments"),
        api("/incidents"), api("/dashboard")
      ]);
      setServices(s);
      setDeployments(d);
      setIncidents(i);
      setSummary(overview);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(refresh, 0);
    return () => clearTimeout(timer);
  }, [refresh]);

  const serviceName = id => services.find(s => s._id === id)?.name || "Unknown service";

  function navigate(next) {
    setPage(next);
    setSearch("");
    setError("");
  }

  async function saveRecord(payload) {
    const { type, record } = editor;

    await api(`/${type}${record ? `/${record._id}` : ""}`,
      record ? "PATCH" : "POST", payload);

    setRisk(null);
    setImpact([]);
    await refresh();
  }

  async function remove(type, record) {
    if (!window.confirm("Delete this record?")) return;

    try {
      await api(`/${type}/${record._id}`, "DELETE");
      setRisk(null);
      setImpact([]);
      await refresh();
    } catch (err) {
      setError(err.message);
    }
  }

  async function analyze(id) {
    if (!id) return;

    setSelected(id);
    setRisk(null);
    setAnalyzing(true);
    setError("");
    setPage("risk");

    try {
      setRisk(await api("/risk-analysis", "POST", { deploymentId: id }));
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  }

  async function inspectImpact(id) {
    setGraphService(id);
    setImpact([]);
    setError("");

    if (!id) return;

    try {
      const result = await api(`/services/${id}/impact`);
      setImpact(result.affectedServices);
    } catch (err) {
      setError(err.message);
    }
  }

  const actions = (type, item) => (
    <div className="actions">
      {type === "deployments" && <button onClick={() => analyze(item._id)}>Analyze <ArrowUpRight size={13} /></button>}
      <button title="Edit" onClick={() => setEditor({ type, record: item })}><Pencil size={15} /></button>
      <button title="Delete" onClick={() => remove(type, item)}><Trash2 size={15} /></button>
    </div>
  );

  function renderTable(type, items, editable = true) {
    const columns = {
      services: ["Service", "Owner", "Criticality", "Dependencies"],
      deployments: ["Service", "Version", "Environment", "Status", "Tests"],
      incidents: ["Incident", "Service", "Severity", "Status"]
    };

    return (
      <div className="table-wrap">
        <table>
          <thead><tr>{columns[type].map(c => <th key={c}>{c}</th>)}{editable && <th>Actions</th>}</tr></thead>
          <tbody>
            {items.map(item => <tr key={item._id}>
              {type === "services" && <>
                <td><strong>{item.name}</strong><small>{item.description}</small></td>
                <td>{item.owner}</td>
                <td><Badge value={item.criticality} /></td>
                <td>{item.dependencies.length}</td>
              </>}
              {type === "deployments" && <>
                <td><strong>{serviceName(item.service)}</strong></td>
                <td><code>{item.version}</code></td>
                <td>{item.environment}</td>
                <td><Badge value={item.status} /></td>
                <td>{item.testsPassed ?? "-"} passed / {item.testsFailed ?? "-"} failed</td>
              </>}
              {type === "incidents" && <>
                <td><strong>{item.title}</strong></td>
                <td>{serviceName(item.service)}</td>
                <td><Badge value={item.severity} /></td>
                <td><Badge value={item.status} /></td>
              </>}
              {editable && <td>{actions(type, item)}</td>}
            </tr>)}
          </tbody>
        </table>
        {!items.length && <p className="empty">No records found.</p>}
      </div>
    );
  }

  const records = { services, deployments, incidents };
  const currentDeployment = deployments.find(d => d._id === selected);
  const title = navigation.find(entry => entry[0] === page)?.[1];

  const metrics = [
    ["Registered services", summary.totalServices, Server],
    ["Deployments", summary.totalDeployments, Rocket],
    ["Open incidents", summary.openIncidents, AlertTriangle],
    ["Failed deployments", summary.failedDeployments, Activity]
  ];

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand"><ShieldCheck size={32} /><div>SENTINEL<small>Deployment Intelligence</small></div></div>
        <div className="nav-label">WORKSPACE</div>
        {navigation.map(([id, label, Icon]) => (
          <button key={id} className={`nav ${page === id ? "active" : ""}`} onClick={() => navigate(id)}>
            <Icon size={19} /> {label}
          </button>
        ))}
        <div className="sidebar-bottom">Sentinel v1.0<br /><small>Engineering workspace</small></div>
      </aside>

      <main>
        <header>
          <div><span className="eyebrow">ENGINEERING OPERATIONS</span><h1>{title}</h1></div>
          <div className="header-actions">
            <span className="connection"><i />{loading ? "Connecting" : error ? "Review errors" : "Workspace connected"}</span>
            <button onClick={refresh}><RefreshCw size={16} /> Refresh</button>
          </div>
        </header>

        {error && <div className="error">{error}</div>}
        {loading && <p className="muted">Loading workspace...</p>}

        {page === "overview" && <>
          <div className="hero">
            <div><h2>Ship with confidence.</h2><p>Understand deployment risk across your connected engineering services.</p></div>
            <button className="primary" onClick={() => navigate("risk")}>Run risk analysis <ArrowUpRight size={18} /></button>
          </div>
          <div className="metrics">
            {metrics.map(([label, value, Icon]) => <div className="panel metric" key={label}>
              <Icon size={22} />
              <span>{label}</span>
              <b>{value ?? "-"}</b>
            </div>)}
          </div>
          <section className="panel">
            <div className="panel-heading"><h2>Recent deployments</h2><button onClick={() => navigate("deployments")}>View all</button></div>
            {renderTable("deployments", deployments.slice(0, 5))}
          </section>
          <section className="panel">
            <div className="panel-heading"><h2>Recent incidents</h2><button onClick={() => navigate("incidents")}>View all</button></div>
            {renderTable("incidents", incidents.slice(0, 5), false)}
          </section>
        </>}

        {records[page] && <section className="panel">
          <div className="panel-heading">
            <div className="search"><Search size={17} /><input placeholder={`Search ${page}...`} value={search} onChange={e => setSearch(e.target.value)} /></div>
            <button className="primary" onClick={() => setEditor({ type: page })}><Plus size={18} /> New {page.slice(0, -1)}</button>
          </div>
          {renderTable(page, records[page].filter(item =>
            `${Object.values(item).join(" ")} ${serviceName(item.service)}`.toLowerCase().includes(search.toLowerCase())
          ))}
        </section>}

        {page === "graph" && <>
          <section className="panel">
            <div className="panel-heading">
              <h2>Service topology</h2>
              <select value={graphService} onChange={e => inspectImpact(e.target.value)}>
                <option value="">Select a service</option>
                {services.map(s => <option value={s._id} key={s._id}>{s.name}</option>)}
              </select>
            </div>
            <p className="muted">Arrows point from a dependency to its dependent service. Select a node to inspect downstream impact.</p>
            <DependencyGraph services={services} affected={impact} selected={graphService} onSelect={inspectImpact} />
          </section>
          {graphService && <section className="panel">
            <h2>{impact.length} potentially affected services</h2>
            {impact.length ? impact.map(s => <div className="detail-row" key={s._id}>{s.name}<Badge value={s.criticality} /></div>) : <p>No downstream dependents.</p>}
          </section>}
        </>}

        {page === "risk" && <>
          <section className="panel">
            <h2>Evaluate a deployment</h2>
            <p className="muted">Select a deployment to calculate its current risk using connected engineering data.</p>
            <div className="risk-controls">
              <select value={selected} onChange={e => { setSelected(e.target.value); setRisk(null); }}>
                <option value="">Select deployment</option>
                {deployments.map(d => <option value={d._id} key={d._id}>{serviceName(d.service)} - {d.version}</option>)}
              </select>
              <button className="primary" disabled={!selected || analyzing} onClick={() => analyze(selected)}>{analyzing ? "Analyzing..." : "Analyze risk"}</button>
            </div>
          </section>
          {risk && <>
            <div className="risk-grid">
              <section className="panel">
                <h2>Deployment risk</h2>
                <div className={`risk-number ${risk.level}`}>{risk.score}<small>/100</small></div>
                <Badge value={risk.level} />
                <p className="muted">{risk.methodology}</p>
                <h3>Recommended actions</h3>
                {risk.recommendations.map(r => <p className="recommendation" key={r}><AlertTriangle size={16} />{r}</p>)}
              </section>
              <section className="panel">
                <h2>Risk factors</h2>
                {risk.factors.map(f => <div className="factor" key={f.name}>
                  <div>{f.name}<strong>{f.points}/{f.max}</strong></div>
                  <div className="track"><div style={{ width: `${f.points / f.max * 100}%` }} /></div>
                </div>)}
              </section>
            </div>
            <section className="panel">
              <h2>Blast radius: {risk.affectedServices.length} services</h2>
              <DependencyGraph services={services} affected={risk.affectedServices} selected={currentDeployment?.service} />
            </section>
            <section className="panel">
              <h2>Relevant open incidents</h2>
              {renderTable("incidents", risk.relevantIncidents, false)}
            </section>
          </>}
        </>}
      </main>

      {editor && <RecordEditor type={editor.type} record={editor.record}
        services={services} onSave={saveRecord} onClose={() => setEditor(null)} />}
    </div>
  );
}

