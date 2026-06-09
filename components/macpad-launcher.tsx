"use client";

import { useState, useEffect, useCallback } from "react";

const APPS = [
  { id: "finder", name: "Finder", icon: "🗂️", cmd: "Finder" },
  { id: "vscode", name: "VS Code", icon: "💻", cmd: "Visual Studio Code" },
  { id: "arc", name: "Arc", icon: "🌊", cmd: "Arc" },
  { id: "terminal", name: "Terminal", icon: "⌨️", cmd: "Terminal" },
];

const toBase = (val) => val.startsWith('http') ? val.replace(/\/$/, '') : `http://${val}:7878`;

const STATUS = { IDLE: "idle", OK: "ok", ERROR: "error", LAUNCHING: "launching" };

const DEFAULT_ENABLED = APPS.map(a => a.id);

export default function MacPadLauncher() {
  const [macIP, setMacIP] = useState("");
  const [inputIP, setInputIP] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [connected, setConnected] = useState(false);
  const [enabledApps, setEnabledApps] = useState(DEFAULT_ENABLED);

  // Hydrate persisted state from localStorage after mount (SSR-safe).
  useEffect(() => {
    const savedIP = localStorage.getItem("macpad_ip");
    if (savedIP) setMacIP(savedIP);
    try {
      const savedEnabled = JSON.parse(localStorage.getItem("macpad_enabled") || "null");
      if (savedEnabled) setEnabledApps(savedEnabled);
    } catch {
      /* ignore malformed value */
    }
  }, []);
  const [pingMs, setPingMs] = useState(null);
  const [pressed, setPressed] = useState(null);
  const [toast, setToast] = useState(null);
  const [launching, setLaunching] = useState(null);

  const showToast = (msg, type = "info") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2500);
  };

  const ping = useCallback(async (ip) => {
    if (!ip) return;
    const t = Date.now();
    try {
      const r = await fetch(`${toBase(ip)}/ping`, { headers: { "ngrok-skip-browser-warning": "true" }, signal: AbortSignal.timeout(2000) });
      if (r.ok) {
        setPingMs(Date.now() - t);
        setConnected(true);
      } else throw new Error();
    } catch {
      setConnected(false);
      setPingMs(null);
    }
  }, []);

  useEffect(() => {
    if (macIP) ping(macIP);
    const id = setInterval(() => ping(macIP), 5000);
    return () => clearInterval(id);
  }, [macIP, ping]);

  const launch = async (app) => {
    if (!macIP) { showToast("Set your Mac IP first", "warn"); setShowSettings(true); return; }
    if (!connected) { showToast("Mac not reachable", "error"); return; }
    setLaunching(app.id);
    try {
      const r = await fetch(`${toBase(macIP)}/launch`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "true" },
        body: JSON.stringify({ app: app.cmd }),
        signal: AbortSignal.timeout(4000),
      });
      if (r.ok) showToast(`Opening ${app.name}…`, "ok");
      else showToast(`Failed to open ${app.name}`, "error");
    } catch {
      showToast("Connection lost", "error");
      setConnected(false);
    }
    setTimeout(() => setLaunching(null), 600);
  };

  const saveIP = () => {
    const ip = inputIP.trim();
    if (!ip) return;
    setMacIP(ip);
    localStorage.setItem("macpad_ip", ip);
    setShowSettings(false);
    ping(ip);
    showToast("Connecting…", "info");
  };

  const toggleApp = (id) => {
    setEnabledApps(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      localStorage.setItem("macpad_enabled", JSON.stringify(next));
      return next;
    });
  };

  // Filter + chunk into rows of 6 for landscape
  const visible = APPS.filter(a => enabledApps.includes(a.id));
  const rows = [];
  for (let i = 0; i < visible.length; i += 6) rows.push(visible.slice(i, i + 6));

  return (
    <div style={styles.root}>
      {/* Ambient BG blobs */}
      <div style={styles.blob1} />
      <div style={styles.blob2} />
      <div style={styles.blob3} />

      {/* Grain overlay */}
      <div style={styles.grain} />

      {/* Top bar */}
      <div style={styles.topBar}>
        <div style={styles.topLeft}>
          <div style={{ ...styles.dot, background: connected ? "#34d399" : "#64748b" }} />
          <span style={styles.statusText}>
            {connected ? `MacPad  ·  ${pingMs}ms` : macIP ? "Searching…" : "Not configured"}
          </span>
        </div>
        <div style={styles.topCenter}>
          <span style={styles.brandText}>MacPad</span>
        </div>
        <button style={styles.settingsBtn} onClick={() => { setInputIP(macIP); setShowSettings(true); }}>
          <span style={{ fontSize: 18 }}>⚙</span>
        </button>
      </div>

      {/* App Grid */}
      <div style={styles.grid}>
        {rows.map((row, ri) => (
          <div key={ri} style={styles.row}>
            {row.map((app) => {
              const isLaunching = launching === app.id;
              const isPressed = pressed === app.id;
              return (
                <button
                  key={app.id}
                  style={{
                    ...styles.appBtn,
                    ...(isPressed || isLaunching ? styles.appBtnPressed : {}),
                  }}
                  onPointerDown={() => setPressed(app.id)}
                  onPointerUp={() => { setPressed(null); launch(app); }}
                  onPointerLeave={() => setPressed(null)}
                >
                  <div style={{
                    ...styles.iconWrap,
                    ...(isLaunching ? styles.iconLaunching : {}),
                  }}>
                    <span style={styles.iconEmoji}>{app.icon}</span>
                  </div>
                  <span style={styles.appLabel}>{app.name}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Bottom bar */}
      <div style={styles.bottomBar}>
        <div style={styles.connPill}>
          <div style={{ ...styles.pulsingDot, background: connected ? "#34d399" : "#475569" }} />
          <span style={styles.connLabel}>
            {connected ? `Connected · ${macIP}` : "Not connected"}
          </span>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div style={{
          ...styles.toast,
          background: toast.type === "ok" ? "rgba(52,211,153,0.15)" :
            toast.type === "error" ? "rgba(239,68,68,0.15)" :
              toast.type === "warn" ? "rgba(251,191,36,0.15)" :
                "rgba(255,255,255,0.08)",
          borderColor: toast.type === "ok" ? "rgba(52,211,153,0.3)" :
            toast.type === "error" ? "rgba(239,68,68,0.3)" :
              toast.type === "warn" ? "rgba(251,191,36,0.3)" :
                "rgba(255,255,255,0.12)",
        }}>
          {toast.msg}
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <div style={styles.modalOverlay} onClick={() => setShowSettings(false)}>
          <div style={styles.modal} onClick={e => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <span style={styles.modalTitle}>Setup</span>
              <button style={styles.closeBtn} onClick={() => setShowSettings(false)}>✕</button>
            </div>

            <div style={styles.modalBody}>
              <p style={styles.modalHint}>
                Run the MacPad server on your Mac, then enter its local IP below.
              </p>

              <label style={styles.inputLabel}>Mac Local IP</label>
              <input
                style={styles.ipInput}
                placeholder="192.168.1.42 or https://xxx.ngrok-free.app"
                value={inputIP}
                onChange={e => setInputIP(e.target.value)}
                onKeyDown={e => e.key === "Enter" && saveIP()}
                autoComplete="off"
              />

              <button style={styles.connectBtn} onClick={saveIP}>
                Connect
              </button>

              <div style={styles.divider} />

              <p style={styles.serverHint}>
                <span style={styles.hintBadge}>Mac server setup</span>
              </p>
              <code style={styles.codeBlock}>
                {`# Run once on your Mac\nnpx macpad-server`}
              </code>
              <p style={{ ...styles.modalHint, marginTop: 8 }}>
                Find your Mac IP in System Settings → Wi-Fi → Details
              </p>

              <div style={styles.divider} />

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={styles.hintBadge}>Apps in launcher</span>
                <span style={{ ...styles.modalHint, fontSize: 11 }}>{enabledApps.length} / {APPS.length}</span>
              </div>

              <div style={styles.appPickerGrid}>
                {APPS.map(app => {
                  const on = enabledApps.includes(app.id);
                  return (
                    <button key={app.id} onClick={() => toggleApp(app.id)} style={{
                      ...styles.appPickerChip,
                      background: on ? "rgba(99,102,241,0.18)" : "rgba(255,255,255,0.04)",
                      border: `1px solid ${on ? "rgba(99,102,241,0.5)" : "rgba(255,255,255,0.07)"}`,
                      color: on ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.3)",
                    }}>
                      <span style={{ fontSize: 14 }}>{app.icon}</span>
                      <span style={{ fontSize: 10, fontWeight: 600 }}>{app.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = {
  root: {
    width: "100vw",
    height: "100vh",
    background: "#060813",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    fontFamily: "'SF Pro Display', -apple-system, 'Helvetica Neue', sans-serif",
    position: "relative",
    userSelect: "none",
  },
  blob1: {
    position: "absolute",
    width: 340,
    height: 340,
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(99,102,241,0.25) 0%, transparent 70%)",
    top: -80,
    left: -60,
    pointerEvents: "none",
    filter: "blur(1px)",
  },
  blob2: {
    position: "absolute",
    width: 280,
    height: 280,
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(14,165,233,0.2) 0%, transparent 70%)",
    bottom: -60,
    right: 100,
    pointerEvents: "none",
  },
  blob3: {
    position: "absolute",
    width: 200,
    height: 200,
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(168,85,247,0.15) 0%, transparent 70%)",
    top: "50%",
    left: "55%",
    pointerEvents: "none",
  },
  grain: {
    position: "absolute",
    inset: 0,
    backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.04'/%3E%3C/svg%3E")`,
    backgroundSize: "150px",
    pointerEvents: "none",
    opacity: 0.6,
    zIndex: 0,
  },
  topBar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "8px 16px 4px",
    position: "relative",
    zIndex: 10,
    flexShrink: 0,
  },
  topLeft: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: "50%",
    flexShrink: 0,
    boxShadow: "0 0 6px currentColor",
  },
  statusText: {
    fontSize: 11,
    color: "rgba(255,255,255,0.4)",
    letterSpacing: "0.04em",
    fontWeight: 500,
  },
  topCenter: {
    position: "absolute",
    left: "50%",
    transform: "translateX(-50%)",
  },
  brandText: {
    fontSize: 13,
    fontWeight: 700,
    color: "rgba(255,255,255,0.85)",
    letterSpacing: "0.12em",
    textTransform: "uppercase",
  },
  settingsBtn: {
    background: "rgba(255,255,255,0.06)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 8,
    color: "rgba(255,255,255,0.5)",
    cursor: "pointer",
    width: 32,
    height: 26,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    flex: "0 0 auto",
    marginLeft: "auto",
    transition: "all 0.15s",
  },
  grid: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    gap: 6,
    padding: "4px 20px 0",
    position: "relative",
    zIndex: 10,
  },
  row: {
    display: "flex",
    justifyContent: "center",
    gap: 8,
  },
  appBtn: {
    background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.07)",
    borderRadius: 16,
    cursor: "pointer",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: "10px 6px 8px",
    width: 80,
    gap: 5,
    transition: "transform 0.1s ease, background 0.1s ease, box-shadow 0.1s ease",
    backdropFilter: "blur(12px)",
    WebkitBackdropFilter: "blur(12px)",
    boxShadow: "0 2px 12px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.05)",
    position: "relative",
    overflow: "hidden",
  },
  appBtnPressed: {
    transform: "scale(0.92)",
    background: "rgba(255,255,255,0.09)",
    boxShadow: "0 1px 6px rgba(0,0,0,0.5)",
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    background: "rgba(255,255,255,0.06)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transition: "all 0.2s",
    border: "1px solid rgba(255,255,255,0.06)",
  },
  iconLaunching: {
    background: "rgba(99,102,241,0.3)",
    border: "1px solid rgba(99,102,241,0.5)",
    boxShadow: "0 0 16px rgba(99,102,241,0.4)",
    transform: "scale(1.08)",
  },
  iconEmoji: {
    fontSize: 24,
    lineHeight: 1,
  },
  appLabel: {
    fontSize: 10,
    color: "rgba(255,255,255,0.55)",
    fontWeight: 500,
    letterSpacing: "0.02em",
    textAlign: "center",
    lineHeight: 1.2,
    width: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  bottomBar: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    padding: "6px 16px 10px",
    position: "relative",
    zIndex: 10,
    flexShrink: 0,
  },
  connPill: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.06)",
    borderRadius: 20,
    padding: "4px 12px",
    backdropFilter: "blur(8px)",
  },
  pulsingDot: {
    width: 6,
    height: 6,
    borderRadius: "50%",
  },
  connLabel: {
    fontSize: 10,
    color: "rgba(255,255,255,0.35)",
    letterSpacing: "0.04em",
  },
  toast: {
    position: "fixed",
    top: 44,
    left: "50%",
    transform: "translateX(-50%)",
    padding: "8px 18px",
    borderRadius: 20,
    border: "1px solid",
    fontSize: 12,
    color: "rgba(255,255,255,0.85)",
    fontWeight: 500,
    letterSpacing: "0.03em",
    zIndex: 100,
    backdropFilter: "blur(16px)",
    whiteSpace: "nowrap",
    boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
    animation: "fadeIn 0.2s ease",
  },
  modalOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.6)",
    backdropFilter: "blur(8px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 200,
  },
  modal: {
    background: "rgba(15,17,32,0.95)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: 20,
    width: 320,
    overflow: "hidden",
    boxShadow: "0 20px 60px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.08)",
  },
  modalHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "16px 20px 12px",
    borderBottom: "1px solid rgba(255,255,255,0.06)",
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: 700,
    color: "rgba(255,255,255,0.9)",
    letterSpacing: "0.08em",
    textTransform: "uppercase",
  },
  closeBtn: {
    background: "rgba(255,255,255,0.07)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 8,
    color: "rgba(255,255,255,0.4)",
    cursor: "pointer",
    width: 28,
    height: 28,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 12,
    fontWeight: 600,
    padding: 0,
  },
  modalBody: {
    padding: "16px 20px 20px",
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  modalHint: {
    fontSize: 12,
    color: "rgba(255,255,255,0.35)",
    lineHeight: 1.5,
    margin: 0,
  },
  inputLabel: {
    fontSize: 11,
    color: "rgba(255,255,255,0.4)",
    fontWeight: 600,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
  },
  ipInput: {
    background: "rgba(255,255,255,0.05)",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: 10,
    color: "rgba(255,255,255,0.85)",
    fontSize: 15,
    fontFamily: "'SF Mono', 'Fira Code', monospace",
    padding: "10px 14px",
    outline: "none",
    width: "100%",
    boxSizing: "border-box",
    letterSpacing: "0.05em",
  },
  connectBtn: {
    background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
    border: "none",
    borderRadius: 10,
    color: "#fff",
    fontSize: 14,
    fontWeight: 700,
    padding: "10px",
    cursor: "pointer",
    letterSpacing: "0.04em",
    boxShadow: "0 4px 16px rgba(99,102,241,0.4)",
  },
  divider: {
    height: 1,
    background: "rgba(255,255,255,0.06)",
  },
  serverHint: {
    margin: 0,
    display: "flex",
    alignItems: "center",
  },
  hintBadge: {
    fontSize: 10,
    color: "rgba(255,255,255,0.35)",
    fontWeight: 600,
    letterSpacing: "0.1em",
    textTransform: "uppercase",
    background: "rgba(255,255,255,0.05)",
    padding: "3px 8px",
    borderRadius: 6,
  },
  appPickerGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: 6,
  },
  appPickerChip: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    padding: "6px 8px",
    borderRadius: 8,
    cursor: "pointer",
    transition: "all 0.12s",
    background: "transparent",
    textAlign: "left",
  },
  codeBlock: {
    display: "block",
    background: "rgba(0,0,0,0.4)",
    border: "1px solid rgba(255,255,255,0.06)",
    borderRadius: 10,
    padding: "10px 14px",
    fontSize: 12,
    color: "#34d399",
    fontFamily: "'SF Mono', 'Fira Code', monospace",
    lineHeight: 1.7,
    whiteSpace: "pre",
    margin: 0,
  },
};
