import { useState, useMemo, useCallback, useRef } from "react";

// ── Constants ─────────────────────────────────────────────────────────────────
const METHODS = [
  { id: "GET",    color: "#22c55e", bg: "#22c55e15" },
  { id: "POST",   color: "#f59e0b", bg: "#f59e0b15" },
  { id: "PUT",    color: "#3b82f6", bg: "#3b82f615" },
  { id: "PATCH",  color: "#8b5cf6", bg: "#8b5cf615" },
  { id: "DELETE", color: "#ef4444", bg: "#ef444415" },
];

const STATUS_CODES = [
  { code: 200, label: "OK",                    group: "2xx" },
  { code: 201, label: "Created",               group: "2xx" },
  { code: 204, label: "No Content",            group: "2xx" },
  { code: 301, label: "Moved Permanently",     group: "3xx" },
  { code: 304, label: "Not Modified",          group: "3xx" },
  { code: 400, label: "Bad Request",           group: "4xx" },
  { code: 401, label: "Unauthorized",          group: "4xx" },
  { code: 403, label: "Forbidden",             group: "4xx" },
  { code: 404, label: "Not Found",             group: "4xx" },
  { code: 409, label: "Conflict",              group: "4xx" },
  { code: 422, label: "Unprocessable Entity",  group: "4xx" },
  { code: 429, label: "Too Many Requests",     group: "4xx" },
  { code: 500, label: "Internal Server Error", group: "5xx" },
  { code: 502, label: "Bad Gateway",           group: "5xx" },
  { code: 503, label: "Service Unavailable",   group: "5xx" },
];

const PRESET_TEMPLATES = [
  {
    label: "User List",
    icon: "👥",
    method: "GET",
    path: "/api/users",
    status: 200,
    delay: 300,
    headers: [{ key: "Content-Type", val: "application/json" }, { key: "X-Total-Count", val: "2" }],
    body: `{
  "data": [
    { "id": 1, "name": "Alice Johnson", "email": "alice@example.com", "role": "admin" },
    { "id": 2, "name": "Bob Smith",     "email": "bob@example.com",   "role": "user"  }
  ],
  "total": 2,
  "page": 1
}`,
  },
  {
    label: "Create User",
    icon: "➕",
    method: "POST",
    path: "/api/users",
    status: 201,
    delay: 450,
    headers: [{ key: "Content-Type", val: "application/json" }, { key: "Location", val: "/api/users/3" }],
    body: `{
  "id": 3,
  "name": "Carol White",
  "email": "carol@example.com",
  "role": "user",
  "createdAt": "2024-03-15T10:30:00Z"
}`,
  },
  {
    label: "Not Found",
    icon: "🔍",
    method: "GET",
    path: "/api/users/999",
    status: 404,
    delay: 200,
    headers: [{ key: "Content-Type", val: "application/json" }],
    body: `{
  "error": "Not Found",
  "message": "User with id 999 does not exist",
  "statusCode": 404,
  "timestamp": "2024-03-15T10:30:00Z"
}`,
  },
  {
    label: "Auth Error",
    icon: "🔒",
    method: "GET",
    path: "/api/admin/dashboard",
    status: 401,
    delay: 150,
    headers: [{ key: "Content-Type", val: "application/json" }, { key: "WWW-Authenticate", val: "Bearer" }],
    body: `{
  "error": "Unauthorized",
  "message": "Authentication token is missing or invalid",
  "statusCode": 401
}`,
  },
  {
    label: "Server Error",
    icon: "💥",
    method: "POST",
    path: "/api/data/process",
    status: 500,
    delay: 800,
    headers: [{ key: "Content-Type", val: "application/json" }],
    body: `{
  "error": "Internal Server Error",
  "message": "An unexpected error occurred while processing your request",
  "statusCode": 500,
  "requestId": "req_abc123xyz"
}`,
  },
  {
    label: "Delete Success",
    icon: "🗑️",
    method: "DELETE",
    path: "/api/users/1",
    status: 204,
    delay: 250,
    headers: [],
    body: "",
  },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
const methodStyle = (id) => METHODS.find(m => m.id === id) || METHODS[0];

const statusColor = (code) => {
  if (code < 300) return "#22c55e";
  if (code < 400) return "#3b82f6";
  if (code < 500) return "#f59e0b";
  return "#ef4444";
};

const statusLabel = (code) => STATUS_CODES.find(s => s.code === code)?.label || "";

function syntaxHighlight(json) {
  if (!json.trim()) return '<span style="color:#334155">// empty body</span>';
  try {
    JSON.parse(json);
  } catch {
    return `<span style="color:#ef4444">${json.replace(/</g, "&lt;")}</span>`;
  }
  return json
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(
      /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g,
      (m) => {
        const cls = /^"/.test(m) ? (/:$/.test(m) ? "color:#f59e0b" : "color:#86efac") : /true|false/.test(m) ? "color:#fb923c" : /null/.test(m) ? "color:#f87171" : "color:#fbbf24";
        return `<span style="${cls}">${m}</span>`;
      }
    );
}

function uid() { return Math.random().toString(36).slice(2, 8); }

// ── Header Row ────────────────────────────────────────────────────────────────
function HeaderRow({ header, onChange, onDelete }) {
  return (
    <div style={{ display: "flex", gap: 6, marginBottom: 6 }}>
      <input value={header.key} onChange={e => onChange({ ...header, key: e.target.value })}
        placeholder="Header-Name"
        style={{ flex: 1, padding: "6px 10px", borderRadius: 7, border: "1px solid #1e293b", background: "#0a0e1a", color: "#94a3b8", fontSize: 12, outline: "none", fontFamily: "'Fira Code', monospace" }}
        onFocus={e => e.target.style.borderColor = "#6366f140"}
        onBlur={e => e.target.style.borderColor = "#1e293b"}
      />
      <input value={header.val} onChange={e => onChange({ ...header, val: e.target.value })}
        placeholder="value"
        style={{ flex: 2, padding: "6px 10px", borderRadius: 7, border: "1px solid #1e293b", background: "#0a0e1a", color: "#e2e8f0", fontSize: 12, outline: "none", fontFamily: "'Fira Code', monospace" }}
        onFocus={e => e.target.style.borderColor = "#6366f140"}
        onBlur={e => e.target.style.borderColor = "#1e293b"}
      />
      <button onClick={onDelete} style={{ width: 28, height: 28, borderRadius: 7, border: "1px solid #1e293b", background: "transparent", color: "#334155", cursor: "pointer", fontSize: 14, transition: "all 0.15s", display: "flex", alignItems: "center", justifyContent: "center" }}
        onMouseEnter={e => { e.currentTarget.style.borderColor = "#ef444440"; e.currentTarget.style.color = "#ef4444"; }}
        onMouseLeave={e => { e.currentTarget.style.borderColor = "#1e293b"; e.currentTarget.style.color = "#334155"; }}
      >✕</button>
    </div>
  );
}

// ── Response Panel ────────────────────────────────────────────────────────────
function ResponsePanel({ response }) {
  const [tab, setTab] = useState("body");
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(response.body);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!response) return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", color: "#1e293b", textAlign: "center", gap: 12 }}>
      <div style={{ fontSize: 48, opacity: 0.3 }}>📡</div>
      <div style={{ fontSize: 14, fontWeight: 700 }}>Hit "Send" to fire the mock request</div>
      <div style={{ fontSize: 12, color: "#0f172a" }}>Configure your endpoint and see the simulated response here</div>
    </div>
  );

  const sc = statusColor(response.status);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      {/* Status bar */}
      <div style={{ padding: "12px 16px", borderBottom: "1px solid #1e293b", display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 12px", borderRadius: 20, background: sc + "15", border: `1px solid ${sc}30` }}>
          <div style={{ width: 7, height: 7, borderRadius: "50%", background: sc, boxShadow: `0 0 6px ${sc}` }} />
          <span style={{ fontSize: 13, fontWeight: 800, color: sc, fontFamily: "'Fira Code', monospace" }}>{response.status} {statusLabel(response.status)}</span>
        </div>
        <span style={{ fontSize: 11, color: "#334155", fontFamily: "monospace" }}>⏱ {response.duration}ms</span>
        <span style={{ fontSize: 11, color: "#334155", fontFamily: "monospace" }}>📦 {new Blob([response.body]).size} B</span>
        <div style={{ marginLeft: "auto" }}>
          <button onClick={copy} style={{ padding: "5px 12px", borderRadius: 8, border: "1px solid #1e293b", background: copied ? "#22c55e" : "transparent", color: copied ? "#0a0e1a" : "#475569", fontSize: 11, fontWeight: 700, cursor: "pointer", transition: "all 0.2s", fontFamily: "'Fira Code', monospace" }}>
            {copied ? "✓ Copied" : "↗ Copy"}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ padding: "0 16px", borderBottom: "1px solid #1e293b", display: "flex", gap: 0, flexShrink: 0 }}>
        {[["body", "Body"], ["headers", `Headers (${Object.keys(response.headers).length})`]].map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: "10px 16px", border: "none", background: "transparent",
            borderBottom: `2px solid ${tab === t ? "#6366f1" : "transparent"}`,
            color: tab === t ? "#818cf8" : "#475569",
            fontSize: 12, fontWeight: 700, cursor: "pointer", transition: "all 0.15s",
          }}>{label}</button>
        ))}
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflowY: "auto", padding: "16px" }}>
        {tab === "body" && (
          <pre style={{ fontSize: 12, fontFamily: "'Fira Code', monospace", lineHeight: 1.8, margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-word" }}
            dangerouslySetInnerHTML={{ __html: syntaxHighlight(response.body) }}
          />
        )}
        {tab === "headers" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {Object.entries(response.headers).map(([k, v]) => (
              <div key={k} style={{ display: "flex", gap: 12, padding: "8px 12px", borderRadius: 8, background: "#0e1118", border: "1px solid #1e293b" }}>
                <span style={{ fontSize: 12, color: "#f59e0b", fontFamily: "'Fira Code', monospace", fontWeight: 600, minWidth: 180, flexShrink: 0 }}>{k}</span>
                <span style={{ fontSize: 12, color: "#86efac", fontFamily: "'Fira Code', monospace" }}>{v}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function APIMocker() {
  const [method,   setMethod]   = useState("GET");
  const [path,     setPath]     = useState("/api/users");
  const [status,   setStatus]   = useState(200);
  const [delay,    setDelay]    = useState(300);
  const [body,     setBody]     = useState(PRESET_TEMPLATES[0].body);
  const [headers,  setHeaders]  = useState(PRESET_TEMPLATES[0].headers.map(h => ({ ...h, id: uid() })));
  const [response, setResponse] = useState(null);
  const [loading,  setLoading]  = useState(false);
  const [history,  setHistory]  = useState([]);
  const [bodyTab,  setBodyTab]  = useState("body"); // body | headers
  const timerRef = useRef(null);

  const loadTemplate = useCallback((tpl) => {
    setMethod(tpl.method);
    setPath(tpl.path);
    setStatus(tpl.status);
    setDelay(tpl.delay);
    setBody(tpl.body);
    setHeaders(tpl.headers.map(h => ({ ...h, id: uid() })));
    setResponse(null);
  }, []);

  const addHeader = () => setHeaders(h => [...h, { id: uid(), key: "", val: "" }]);
  const updateHeader = (id, updated) => setHeaders(h => h.map(hh => hh.id === id ? { ...updated, id } : hh));
  const deleteHeader = (id) => setHeaders(h => h.filter(hh => hh.id !== id));

  const sendRequest = useCallback(() => {
    if (loading) return;
    setLoading(true);
    setResponse(null);
    const start = Date.now();

    timerRef.current = setTimeout(() => {
      const duration = Date.now() - start;
      const responseHeaders = {
        "Content-Type": "application/json",
        "X-Mock-Response": "true",
        "X-Response-Time": `${duration}ms`,
        ...Object.fromEntries(headers.filter(h => h.key).map(h => [h.key, h.val])),
      };
      const res = { status, body: body || "", headers: responseHeaders, duration, method, path, timestamp: new Date().toLocaleTimeString() };
      setResponse(res);
      setHistory(h => [res, ...h].slice(0, 10));
      setLoading(false);
    }, delay);
  }, [loading, status, body, headers, delay, method, path]);

  const m = methodStyle(method);
  const statusInfo = STATUS_CODES.find(s => s.code === status);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600;700&family=Urbanist:wght@400;500;600;700;800;900&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { margin: 0; background: #080b14; }
        button, input, textarea, select { font-family: inherit; cursor: pointer; }
        textarea { resize: none; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 2px; }
        input::placeholder, textarea::placeholder { color: #1e293b; }
        select option { background: #0e1118; color: #e2e8f0; }
        @keyframes fadeUp  { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
        @keyframes spin    { to{transform:rotate(360deg)} }
        @keyframes pulse   { 0%,100%{opacity:1} 50%{opacity:0.4} }
        .fade-up { animation: fadeUp 0.25s ease forwards; }
        .spin    { animation: spin 0.8s linear infinite; }
        .pulse   { animation: pulse 1.2s ease infinite; }
      `}</style>

      <div style={{ minHeight: "100vh", background: "#080b14", fontFamily: "'Urbanist', sans-serif", color: "#e2e8f0", display: "flex", flexDirection: "column" }}>

        {/* ── Nav ── */}
        <nav style={{ background: "#080b14", borderBottom: "1px solid #1a1f2e", padding: "0 24px", height: 54, display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 30, height: 30, borderRadius: 8, background: "linear-gradient(135deg, #1e3a5f, #6366f1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15 }}>🔌</div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: "#f1f5f9", letterSpacing: "-0.3px" }}>MockAPI</div>
              <div style={{ fontSize: 9, color: "#6366f1", letterSpacing: "2.5px", textTransform: "uppercase", marginTop: -2 }}>Response Mocker</div>
            </div>
            <span style={{ fontSize: 10, color: "#6366f1", background: "#6366f112", border: "1px solid #6366f125", padding: "2px 8px", borderRadius: 20, fontWeight: 700, letterSpacing: "1px" }}>DAY 17</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {history.length > 0 && (
              <span style={{ fontSize: 11, color: "#334155", fontFamily: "monospace" }}>{history.length} request{history.length !== 1 ? "s" : ""} sent</span>
            )}
          </div>
        </nav>

        {/* ── Templates ── */}
        <div style={{ background: "#0a0e1a", borderBottom: "1px solid #1a1f2e", padding: "10px 24px", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ fontSize: 10, fontWeight: 700, color: "#334155", letterSpacing: "1.5px", textTransform: "uppercase", flexShrink: 0 }}>Templates:</span>
          {PRESET_TEMPLATES.map(t => (
            <button key={t.label} onClick={() => loadTemplate(t)} style={{
              padding: "4px 12px", borderRadius: 20, fontSize: 11, fontWeight: 700, cursor: "pointer", transition: "all 0.15s",
              border: `1px solid ${path === t.path && method === t.method ? methodStyle(t.method).color + "50" : "#1e293b"}`,
              background: path === t.path && method === t.method ? methodStyle(t.method).bg : "transparent",
              color: path === t.path && method === t.method ? methodStyle(t.method).color : "#475569",
              display: "flex", alignItems: "center", gap: 5,
            }}>
              <span>{t.icon}</span>{t.label}
              <span style={{ fontSize: 9, opacity: 0.7, fontFamily: "monospace" }}>{t.status}</span>
            </button>
          ))}
        </div>

        <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", height: "calc(100vh - 96px)", overflow: "hidden" }}>

          {/* ── LEFT: Request Builder ── */}
          <div style={{ display: "flex", flexDirection: "column", borderRight: "1px solid #1a1f2e", overflowY: "auto" }}>

            {/* URL bar */}
            <div style={{ padding: "16px 20px", borderBottom: "1px solid #1a1f2e", flexShrink: 0 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: "#334155", letterSpacing: "2px", textTransform: "uppercase", marginBottom: 10 }}>Request</div>
              <div style={{ display: "flex", gap: 8 }}>
                {/* Method selector */}
                <select value={method} onChange={e => setMethod(e.target.value)} style={{
                  padding: "9px 12px", borderRadius: 10,
                  border: `1.5px solid ${m.color}40`,
                  background: m.bg, color: m.color,
                  fontSize: 12, fontWeight: 800, outline: "none",
                  fontFamily: "'Fira Code', monospace", cursor: "pointer",
                  minWidth: 90,
                }}>
                  {METHODS.map(mm => <option key={mm.id} value={mm.id}>{mm.id}</option>)}
                </select>

                {/* Path input */}
                <input value={path} onChange={e => setPath(e.target.value)} placeholder="/api/endpoint"
                  style={{
                    flex: 1, padding: "9px 14px", borderRadius: 10,
                    border: "1.5px solid #1e293b", background: "#0e1118",
                    color: "#e2e8f0", fontSize: 13, outline: "none",
                    fontFamily: "'Fira Code', monospace",
                  }}
                  onFocus={e => e.target.style.borderColor = "#6366f140"}
                  onBlur={e => e.target.style.borderColor = "#1e293b"}
                />

                {/* Send button */}
                <button onClick={sendRequest} disabled={loading} style={{
                  padding: "9px 20px", borderRadius: 10, border: "none",
                  background: loading ? "#1e293b" : "linear-gradient(135deg, #4f46e5, #6366f1)",
                  color: loading ? "#334155" : "#fff",
                  fontSize: 13, fontWeight: 800, cursor: loading ? "not-allowed" : "pointer",
                  transition: "all 0.2s", boxShadow: loading ? "none" : "0 4px 16px #6366f140",
                  display: "flex", alignItems: "center", gap: 7, whiteSpace: "nowrap",
                  minWidth: 90, justifyContent: "center",
                }}>
                  {loading
                    ? <span className="pulse">⏳ {delay}ms</span>
                    : "▶ Send"
                  }
                </button>
              </div>
            </div>

            {/* Response config */}
            <div style={{ padding: "16px 20px", borderBottom: "1px solid #1a1f2e", flexShrink: 0 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: "#334155", letterSpacing: "2px", textTransform: "uppercase", marginBottom: 10 }}>Mock Response Config</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                {/* Status code */}
                <div>
                  <div style={{ fontSize: 10, color: "#475569", fontWeight: 700, marginBottom: 5, letterSpacing: "1px", textTransform: "uppercase" }}>Status Code</div>
                  <select value={status} onChange={e => setStatus(Number(e.target.value))} style={{
                    width: "100%", padding: "8px 12px", borderRadius: 10,
                    border: `1.5px solid ${statusColor(status)}30`,
                    background: "#0e1118", color: statusColor(status),
                    fontSize: 12, fontWeight: 700, outline: "none",
                    fontFamily: "'Fira Code', monospace", cursor: "pointer",
                  }}>
                    {STATUS_CODES.map(s => <option key={s.code} value={s.code}>{s.code} {s.label}</option>)}
                  </select>
                </div>

                {/* Delay */}
                <div>
                  <div style={{ fontSize: 10, color: "#475569", fontWeight: 700, marginBottom: 5, letterSpacing: "1px", textTransform: "uppercase" }}>Simulated Delay</div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {[0, 100, 300, 500, 1000, 2000].map(d => (
                      <button key={d} onClick={() => setDelay(d)} style={{
                        padding: "5px 10px", borderRadius: 8, border: `1px solid ${delay === d ? "#6366f140" : "#1e293b"}`,
                        background: delay === d ? "#6366f115" : "transparent",
                        color: delay === d ? "#818cf8" : "#334155",
                        fontSize: 11, fontWeight: 700, cursor: "pointer", transition: "all 0.15s",
                        fontFamily: "monospace",
                      }}>{d === 0 ? "0ms" : d >= 1000 ? `${d / 1000}s` : `${d}ms`}</button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Body + Headers tabs */}
            <div style={{ display: "flex", borderBottom: "1px solid #1a1f2e", flexShrink: 0 }}>
              {[["body", "Body"], ["headers", `Headers (${headers.length})`]].map(([t, label]) => (
                <button key={t} onClick={() => setBodyTab(t)} style={{
                  padding: "10px 20px", border: "none", background: "transparent",
                  borderBottom: `2px solid ${bodyTab === t ? "#6366f1" : "transparent"}`,
                  color: bodyTab === t ? "#818cf8" : "#475569",
                  fontSize: 12, fontWeight: 700, cursor: "pointer", transition: "all 0.15s",
                }}>{label}</button>
              ))}
            </div>

            <div style={{ flex: 1, padding: "16px 20px", overflow: "auto" }}>
              {bodyTab === "body" && (
                <div>
                  <div style={{ fontSize: 10, color: "#334155", fontWeight: 700, marginBottom: 8, letterSpacing: "1px", textTransform: "uppercase" }}>Response Body (JSON)</div>
                  <textarea
                    value={body}
                    onChange={e => setBody(e.target.value)}
                    placeholder={'{\n  "key": "value"\n}'}
                    rows={14}
                    spellCheck={false}
                    style={{
                      width: "100%", padding: "14px", borderRadius: 12,
                      border: "1px solid #1e293b", background: "#0a0e1a",
                      color: "#e2e8f0", fontSize: 12, outline: "none",
                      fontFamily: "'Fira Code', monospace", lineHeight: 1.8,
                    }}
                    onFocus={e => e.target.style.borderColor = "#6366f130"}
                    onBlur={e => e.target.style.borderColor = "#1e293b"}
                  />
                </div>
              )}
              {bodyTab === "headers" && (
                <div>
                  <div style={{ fontSize: 10, color: "#334155", fontWeight: 700, marginBottom: 10, letterSpacing: "1px", textTransform: "uppercase" }}>Response Headers</div>
                  {headers.map(h => (
                    <HeaderRow key={h.id} header={h} onChange={(u) => updateHeader(h.id, u)} onDelete={() => deleteHeader(h.id)} />
                  ))}
                  <button onClick={addHeader} style={{
                    padding: "6px 14px", borderRadius: 8, border: "1px dashed #1e293b",
                    background: "transparent", color: "#334155", fontSize: 12, fontWeight: 600,
                    cursor: "pointer", marginTop: 6, transition: "all 0.15s",
                  }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = "#6366f140"; e.currentTarget.style.color = "#818cf8"; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = "#1e293b"; e.currentTarget.style.color = "#334155"; }}
                  >+ Add Header</button>
                </div>
              )}
            </div>
          </div>

          {/* ── RIGHT: Response ── */}
          <div style={{ display: "flex", flexDirection: "column", overflow: "hidden" }}>
            {/* Pane header */}
            <div style={{ padding: "10px 16px", borderBottom: "1px solid #1a1f2e", background: "#0a0e1a", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
              <div style={{ display: "flex", gap: 5 }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#ff5f57" }} />
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#febc2e" }} />
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#28c840" }} />
                <span style={{ fontSize: 11, color: "#1e293b", marginLeft: 8, fontFamily: "monospace" }}>response</span>
              </div>
              {history.length > 0 && (
                <div style={{ display: "flex", gap: 6 }}>
                  {history.slice(0, 5).map((h, i) => (
                    <div key={i} style={{
                      width: 22, height: 22, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 9, fontWeight: 800, fontFamily: "monospace", cursor: "pointer",
                      background: statusColor(h.status) + "15", color: statusColor(h.status),
                      border: `1px solid ${statusColor(h.status)}30`,
                    }} title={`${h.method} ${h.path} → ${h.status}`}>{h.status}</div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ flex: 1, overflow: "hidden" }}>
              {loading ? (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 16 }}>
                  <div style={{ width: 40, height: 40, borderRadius: "50%", border: "3px solid #1e293b", borderTopColor: "#6366f1", animation: "spin 0.8s linear infinite" }} />
                  <div style={{ fontSize: 13, color: "#475569", fontFamily: "monospace" }}>Simulating {delay}ms delay...</div>
                  <div style={{ fontSize: 11, color: "#1e293b" }}>{m.id} {path}</div>
                </div>
              ) : (
                <ResponsePanel response={response} />
              )}
            </div>
          </div>
        </div>

        <div style={{ textAlign: "center", padding: "10px", fontSize: 10, color: "#0f172a", letterSpacing: "2px", textTransform: "uppercase", fontFamily: "monospace", borderTop: "1px solid #1a1f2e" }}>
          MockAPI · Day 17 of 30 · #VibeCoding
        </div>
      </div>
    </>
  );
}