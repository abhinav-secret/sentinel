import { useState } from "react";
import { X } from "lucide-react";

export default function RecordEditor({ type, record, services, onSave, onClose }) {
  const defaults = {
    services: { name: "", owner: "", description: "", criticality: "medium", dependencies: [] },
    deployments: { service: "", version: "", environment: "production", status: "planned", testsPassed: "", testsFailed: "" },
    incidents: { service: "", title: "", description: "", severity: "medium", status: "open" }
  };

  const [form, setForm] = useState({ ...defaults[type], ...record });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const update = (key, value) => setForm(previous => ({ ...previous, [key]: value }));

  const field = (key, label, inputType = "text", required = true) => (
    <label>
      {label}
      <input type={inputType} min={inputType === "number" ? 0 : undefined}
        required={required} value={form[key] ?? ""}
        onChange={event => update(key, event.target.value)} />
    </label>
  );

  const select = (key, label, options) => (
    <label>
      {label}
      <select required value={form[key]} onChange={event => update(key, event.target.value)}>
        {options.map(value => <option key={value}>{value}</option>)}
      </select>
    </label>
  );

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");

    const payload = { ...form };

    if (type === "deployments") {
      for (const key of ["testsPassed", "testsFailed"]) {
        payload[key] = form[key] === "" || form[key] == null ? null : Number(form[key]);
      }
    }

    try {
      await onSave(payload);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay">
      <form className="modal panel" onSubmit={submit}>
        <div className="panel-heading">
          <h2>{record ? "Edit" : "Create"} {type.slice(0, -1)}</h2>
          <button type="button" className="icon-button" onClick={onClose}><X size={20} /></button>
        </div>

        {type !== "services" && (
          <label>Service
            <select required value={form.service} onChange={e => update("service", e.target.value)}>
              <option value="">Select service</option>
              {services.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </label>
        )}

        {type === "services" && <>
          {field("name", "Service name")}
          {field("owner", "Owning team")}
          {field("description", "Description", "text", false)}
          {select("criticality", "Criticality", ["low", "medium", "high", "critical"])}
          <label>Dependencies</label>
          <div className="checks">
            {services.filter(s => s._id !== record?._id).map(s => (
              <label key={s._id}>
                <input type="checkbox" checked={form.dependencies.includes(s._id)}
                  onChange={e => update("dependencies", e.target.checked
                    ? [...form.dependencies, s._id]
                    : form.dependencies.filter(id => id !== s._id))} />
                {s.name}
              </label>
            ))}
          </div>
        </>}

        {type === "deployments" && <>
          {field("version", "Version")}
          {select("environment", "Environment", ["development", "staging", "production"])}
          {select("status", "Status", ["planned", "successful", "failed"])}
          {field("testsPassed", "Tests passed", "number", false)}
          {field("testsFailed", "Tests failed", "number", false)}
        </>}

        {type === "incidents" && <>
          {field("title", "Incident title")}
          {field("description", "Description", "text", false)}
          {select("severity", "Severity", ["low", "medium", "high", "critical"])}
          {select("status", "Status", ["open", "resolved"])}
        </>}

        {error && <div className="error">{error}</div>}
        <button className="primary" disabled={busy}>{busy ? "Saving..." : "Save record"}</button>
      </form>
    </div>
  );
}
