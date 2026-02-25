import { useState, useEffect, useCallback, useRef } from "react";

const CHANNELS = {
  discord: { label: "Discord", icon: "💬", color: "#5865F2", bg: "#5865F220" },
  reddit: { label: "Reddit", icon: "🔴", color: "#FF4500", bg: "#FF450020" },
  email: { label: "Email", icon: "✉️", color: "#0EA5E9", bg: "#0EA5E920" },
  instagram: { label: "Instagram", icon: "📸", color: "#E1306C", bg: "#E1306C20" },
};
const ACTIVITY_TYPES = {
  discord: ["Server Post", "Direct Message", "Comment/Reply"],
  reddit: ["Subreddit Post", "Comment", "Direct Message"],
  email: ["Campaign Send", "Follow-Up", "Cold Outreach"],
  instagram: ["Direct Message", "Story Reply", "Comment"],
};
const HAS_SENDING_ACCOUNT = ["discord", "reddit", "email"];
const STATUS_OPTIONS = ["Pending", "Sent", "Replied", "Engaged", "Converted", "No Response"];
const STATUS_COLORS = { Pending: "#94A3B8", Sent: "#3B82F6", Replied: "#F59E0B", Engaged: "#8B5CF6", Converted: "#10B981", "No Response": "#EF4444" };
const STORAGE_KEYS = { activities: "crm-activities", templates: "crm-templates", accounts: "crm-accounts" };
const DEFAULT_TEMPLATES = [
  { id: "t1", channel: "discord", name: "Server Intro Post", content: "Hey everyone! 👋 We're building [Product] — a [brief description]. We'd love to get your feedback. Check it out: [link]" },
  { id: "t2", channel: "discord", name: "DM Outreach", content: "Hey [name]! Saw your post about [topic] — really great insights. We're working on something related and would love to chat if you're open to it." },
  { id: "t3", channel: "reddit", name: "Subreddit Value Post", content: "I've been working on [topic] and wanted to share some learnings that might help others here. [Value content]. Happy to answer any questions!" },
  { id: "t4", channel: "reddit", name: "Comment Engagement", content: "Great point! We actually found something similar when building [product]. [Relevant insight]. Would love to hear more about your experience with this." },
  { id: "t5", channel: "reddit", name: "Reddit DM", content: "Hey [name], saw your comment in r/[subreddit] about [topic]. Would love to chat more — we're building something you might find interesting." },
  { id: "t6", channel: "email", name: "Cold Outreach", content: "Subject: Quick question about [topic]\n\nHi [name],\n\nI came across your work on [context] and was impressed by [specific detail]. We're building [product] to help with [problem], and I think it could be a great fit.\n\nWould you be open to a quick 15-min call this week?\n\nBest,\n[Your name]" },
  { id: "t7", channel: "email", name: "Follow-Up #1", content: "Subject: Re: Quick question about [topic]\n\nHi [name],\n\nJust wanted to follow up on my previous email. I know things get busy!\n\n[One-line value prop or new angle]. Would love to connect when you have a moment.\n\nBest,\n[Your name]" },
  { id: "t8", channel: "email", name: "Follow-Up #2 (Break-Up)", content: "Subject: Re: Quick question about [topic]\n\nHi [name],\n\nI don't want to be a pest — I'll keep this short. If [product/topic] isn't relevant right now, no worries at all. But if timing changes, I'm here.\n\nWishing you the best,\n[Your name]" },
  { id: "t9", channel: "instagram", name: "DM Introduction", content: "Hey [name]! 👋 Love your content on [topic]. We're building something in that space and think you'd dig it. Mind if I share a quick link?" },
  { id: "t10", channel: "instagram", name: "Story Reply Engagement", content: "This is awesome! 🔥 Really resonates with what we've been seeing too. Have you tried [related thing]?" },
];

function generateId() { return Date.now().toString(36) + Math.random().toString(36).substr(2, 5); }
function formatDate(d) { if (!d) return ""; return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
function daysAgo(d) { const diff = Math.floor((new Date() - new Date(d)) / 864e5); return diff === 0 ? "Today" : diff === 1 ? "Yesterday" : `${diff}d ago`; }

function usePersistedState(key, defaultValue) {
  const [state, setState] = useState(defaultValue);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { (async () => { try { const r = await window.storage.get(key); if (r?.value) setState(JSON.parse(r.value)); } catch {} setLoaded(true); })(); }, [key]);
  const set = useCallback((v) => { setState((p) => { const r = typeof v === "function" ? v(p) : v; window.storage.set(key, JSON.stringify(r)).catch(console.error); return r; }); }, [key]);
  return [state, set, loaded];
}

// ─── Primitives ────────────────────────────────────────────────────

function Badge({ children, color, bg }) {
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600, color: color || "#64748B", background: bg || "#F1F5F9", letterSpacing: "0.02em", whiteSpace: "nowrap" }}>{children}</span>;
}
function StatusBadge({ status }) { const c = STATUS_COLORS[status] || "#94A3B8"; return <Badge color={c} bg={c + "18"}>{status}</Badge>; }

function Button({ children, onClick, variant = "primary", size = "md", style = {}, disabled }) {
  const base = { border: "none", cursor: disabled ? "not-allowed" : "pointer", fontWeight: 600, borderRadius: 8, fontFamily: "inherit", transition: "all 0.15s", display: "inline-flex", alignItems: "center", gap: 6, opacity: disabled ? 0.5 : 1 };
  const sizes = { sm: { padding: "6px 12px", fontSize: 12 }, md: { padding: "8px 18px", fontSize: 13 } };
  const variants = { primary: { background: "#1E293B", color: "#fff" }, secondary: { background: "#F1F5F9", color: "#334155" }, ghost: { background: "transparent", color: "#64748B" }, danger: { background: "#FEE2E2", color: "#DC2626" }, accent: { background: "#EEF2FF", color: "#4F46E5" } };
  return <button onClick={onClick} disabled={disabled} style={{ ...base, ...sizes[size], ...variants[variant], ...style }} onMouseEnter={e => { if (!disabled) e.target.style.transform = "translateY(-1px)"; }} onMouseLeave={e => { e.target.style.transform = "none"; }}>{children}</button>;
}
function Input({ label, ...props }) {
  return (<div style={{ display: "flex", flexDirection: "column", gap: 4 }}>{label && <label style={{ fontSize: 12, fontWeight: 600, color: "#64748B", letterSpacing: "0.03em" }}>{label}</label>}<input {...props} style={{ padding: "8px 12px", border: "1.5px solid #E2E8F0", borderRadius: 8, fontSize: 13, fontFamily: "inherit", outline: "none", transition: "border 0.15s", background: "#FAFBFC", ...(props.style || {}) }} onFocus={e => e.target.style.borderColor = "#94A3B8"} onBlur={e => e.target.style.borderColor = "#E2E8F0"} /></div>);
}
function Select({ label, options, ...props }) {
  return (<div style={{ display: "flex", flexDirection: "column", gap: 4 }}>{label && <label style={{ fontSize: 12, fontWeight: 600, color: "#64748B", letterSpacing: "0.03em" }}>{label}</label>}<select {...props} style={{ padding: "8px 12px", border: "1.5px solid #E2E8F0", borderRadius: 8, fontSize: 13, fontFamily: "inherit", outline: "none", background: "#FAFBFC", cursor: "pointer", ...(props.style || {}) }}>{options.map(o => typeof o === "string" ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>);
}
function TextArea({ label, ...props }) {
  return (<div style={{ display: "flex", flexDirection: "column", gap: 4 }}>{label && <label style={{ fontSize: 12, fontWeight: 600, color: "#64748B", letterSpacing: "0.03em" }}>{label}</label>}<textarea {...props} style={{ padding: "10px 12px", border: "1.5px solid #E2E8F0", borderRadius: 8, fontSize: 13, fontFamily: "inherit", outline: "none", resize: "vertical", minHeight: 80, background: "#FAFBFC", lineHeight: 1.5, ...(props.style || {}) }} onFocus={e => e.target.style.borderColor = "#94A3B8"} onBlur={e => e.target.style.borderColor = "#E2E8F0"} /></div>);
}
function Modal({ open, onClose, title, children, width = 520 }) {
  if (!open) return null;
  return (<div style={{ position: "fixed", inset: 0, zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }} onClick={onClose}><div style={{ position: "absolute", inset: 0, background: "rgba(15,23,42,0.4)", backdropFilter: "blur(4px)" }} /><div onClick={e => e.stopPropagation()} style={{ position: "relative", background: "#fff", borderRadius: 16, width: "90%", maxWidth: width, maxHeight: "85vh", overflow: "auto", boxShadow: "0 24px 80px rgba(0,0,0,0.15)", padding: 28, animation: "modalIn 0.2s ease-out" }}><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}><h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "#0F172A" }}>{title}</h3><button onClick={onClose} style={{ border: "none", background: "#F1F5F9", width: 32, height: 32, borderRadius: 8, cursor: "pointer", fontSize: 16, color: "#64748B", display: "flex", alignItems: "center", justifyContent: "center" }}>×</button></div>{children}</div></div>);
}
function EmptyState({ icon, title, subtitle, action }) {
  return (<div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "60px 20px", color: "#94A3B8" }}><div style={{ fontSize: 40, marginBottom: 12, opacity: 0.5 }}>{icon}</div><div style={{ fontSize: 15, fontWeight: 600, color: "#64748B", marginBottom: 4 }}>{title}</div><div style={{ fontSize: 13, marginBottom: 16 }}>{subtitle}</div>{action}</div>);
}
function ChannelTab({ channel, active, onClick, count }) {
  const ch = CHANNELS[channel];
  return (<button onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", border: "none", borderRadius: 10, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: active ? 700 : 500, transition: "all 0.15s", background: active ? ch.color : "transparent", color: active ? "#fff" : "#64748B" }}><span style={{ fontSize: 16 }}>{ch.icon}</span><span>{ch.label}</span>{count > 0 && <span style={{ background: active ? "rgba(255,255,255,0.25)" : "#F1F5F9", color: active ? "#fff" : "#94A3B8", padding: "1px 8px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>{count}</span>}</button>);
}

function ContextMenu({ x, y, onClose, items }) {
  const ref = useRef(null);
  useEffect(() => { const h = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); }; document.addEventListener("mousedown", h); return () => document.removeEventListener("mousedown", h); }, [onClose]);
  return (<div ref={ref} style={{ position: "fixed", left: x, top: y, zIndex: 2000, background: "#fff", borderRadius: 10, border: "1px solid #E2E8F0", boxShadow: "0 12px 40px rgba(0,0,0,0.12)", padding: 4, minWidth: 180, animation: "modalIn 0.12s ease-out" }}>
    {items.map((item, i) => item.divider ? <div key={i} style={{ height: 1, background: "#F1F5F9", margin: "4px 0" }} /> : (
      <button key={i} onClick={() => { item.action(); onClose(); }} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "8px 12px", border: "none", background: "transparent", borderRadius: 6, cursor: "pointer", fontFamily: "inherit", fontSize: 13, color: item.danger ? "#DC2626" : "#334155", fontWeight: 500, textAlign: "left", transition: "background 0.1s" }}
        onMouseEnter={e => e.target.style.background = item.danger ? "#FEF2F2" : "#F8FAFC"} onMouseLeave={e => e.target.style.background = "transparent"}>
        <span style={{ fontSize: 14, width: 20, textAlign: "center" }}>{item.icon}</span>{item.label}
      </button>
    ))}
  </div>);
}

// ─── Main App ──────────────────────────────────────────────────────

export default function OutreachCRM() {
  const [activities, setActivities, aLoaded] = usePersistedState(STORAGE_KEYS.activities, []);
  const [templates, setTemplates, tLoaded] = usePersistedState(STORAGE_KEYS.templates, DEFAULT_TEMPLATES);
  const [accounts, setAccounts, accLoaded] = usePersistedState(STORAGE_KEYS.accounts, { discord: [], reddit: [], email: [] });
  const [activeChannel, setActiveChannel] = useState("discord");
  const [view, setView] = useState("activity");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  const [showAccountsModal, setShowAccountsModal] = useState(false);
  const [editingActivity, setEditingActivity] = useState(null);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [followUpParent, setFollowUpParent] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("All");
  const [filterType, setFilterType] = useState("All");
  const [expandedThreads, setExpandedThreads] = useState({});
  const [logSortField, setLogSortField] = useState("date");
  const [logSortDir, setLogSortDir] = useState("desc");
  const [ctxMenu, setCtxMenu] = useState(null);
  const loaded = aLoaded && tLoaded && accLoaded;

  function getLastUsedAccount(chan) {
    const ca = activities.filter(a => a.channel === chan && a.sendingAccount).sort((a, b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date));
    return ca.length > 0 ? ca[0].sendingAccount : ((accounts[chan] || [])[0] || "");
  }

  // Get ordered children of a parent (recursive, depth-first)
  function getDescendants(parentId) {
    const kids = activities.filter(a => a.followUpTo === parentId).sort((a, b) => new Date(a.date) - new Date(b.date));
    const result = [];
    kids.forEach(k => { result.push(k); result.push(...getDescendants(k.id)); });
    return result;
  }

  // Build threaded groups for the activity log
  function getThreadedActivities() {
    const chanActs = activities.filter(a => a.channel === activeChannel);
    const matchesFilter = (a) => {
      if (filterStatus !== "All" && a.status !== filterStatus) return false;
      if (filterType !== "All" && a.type !== filterType) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        if (!(a.target || "").toLowerCase().includes(q) && !(a.notes || "").toLowerCase().includes(q) && !(a.content || "").toLowerCase().includes(q) && !(a.sendingAccount || "").toLowerCase().includes(q)) return false;
      }
      return true;
    };

    // Find root activities (no followUpTo, or followUpTo points to non-existent/other-channel activity)
    const roots = chanActs.filter(a => !a.followUpTo || !chanActs.find(p => p.id === a.followUpTo));

    const threads = roots.map(root => {
      const descendants = getDescendants(root.id).filter(d => d.channel === activeChannel);
      const allInThread = [root, ...descendants];
      // A thread matches if any activity in it matches the filter
      const anyMatch = allInThread.some(matchesFilter);
      if (!anyMatch) return null;
      return { root, children: descendants, all: allInThread };
    }).filter(Boolean);

    // Sort threads by most recent activity in the thread
    threads.sort((a, b) => {
      const aLatest = Math.max(...a.all.map(x => new Date(x.date).getTime()));
      const bLatest = Math.max(...b.all.map(x => new Date(x.date).getTime()));
      return bLatest - aLatest;
    });

    return threads;
  }

  function toggleThread(rootId) {
    setExpandedThreads(prev => ({ ...prev, [rootId]: !prev[rootId] }));
  }

  const channelTemplates = templates.filter(t => t.channel === activeChannel);
  const threadedActivities = loaded ? getThreadedActivities() : [];
  const totalFiltered = threadedActivities.reduce((s, t) => s + t.all.length, 0);

  function saveActivity(data) {
    if (data.id) setActivities(prev => prev.map(a => a.id === data.id ? { ...a, ...data } : a));
    else setActivities(prev => [{ ...data, id: generateId(), createdAt: new Date().toISOString() }, ...prev]);
    setShowAddModal(false); setShowFollowUpModal(false); setEditingActivity(null); setFollowUpParent(null);
  }
  function deleteActivity(id) { setActivities(prev => prev.filter(a => a.id !== id)); }
  function saveTemplate(data) {
    if (data.id && templates.find(t => t.id === data.id)) setTemplates(prev => prev.map(t => t.id === data.id ? { ...t, ...data } : t));
    else setTemplates(prev => [...prev, { ...data, id: generateId() }]);
    setShowTemplateModal(false); setEditingTemplate(null);
  }
  function deleteTemplate(id) { setTemplates(prev => prev.filter(t => t.id !== id)); }
  function useTemplate(template) {
    setEditingActivity({ channel: activeChannel, content: template.content, type: ACTIVITY_TYPES[activeChannel][0], templateUsed: template.name });
    setShowAddModal(true); setView("activity");
  }
  function openFollowUp(activity) { setFollowUpParent(activity); setShowFollowUpModal(true); }

  function handleContextMenu(e, activity) {
    e.preventDefault(); e.stopPropagation();
    setCtxMenu({
      x: Math.min(e.clientX, window.innerWidth - 200), y: Math.min(e.clientY, window.innerHeight - 200),
      items: [
        { icon: "🔗", label: "Add Follow-Up", action: () => openFollowUp(activity) },
        { icon: "✏️", label: "Edit", action: () => { setEditingActivity(activity); setShowAddModal(true); } },
        { divider: true },
        { icon: "📋", label: "Duplicate", action: () => { const { id, createdAt, followUpTo, ...rest } = activity; saveActivity({ ...rest, date: new Date().toISOString().split("T")[0] }); } },
        { divider: true },
        { icon: "🗑️", label: "Delete", danger: true, action: () => deleteActivity(activity.id) },
      ],
    });
  }

  function getStats() {
    const ch = activities.filter(a => a.channel === activeChannel);
    const thisWeek = ch.filter(a => new Date(a.date) >= new Date(Date.now() - 7 * 864e5));
    const statuses = {}, types = {}, targets = {};
    ch.forEach(a => { statuses[a.status] = (statuses[a.status] || 0) + 1; types[a.type] = (types[a.type] || 0) + 1; if (a.target) targets[a.target] = (targets[a.target] || 0) + 1; });
    return { total: ch.length, thisWeek: thisWeek.length, statuses, types, topTargets: Object.entries(targets).sort((a, b) => b[1] - a[1]).slice(0, 8) };
  }
  function getSortedLog() {
    return [...activities.filter(a => a.channel === activeChannel)].sort((a, b) => {
      let va, vb;
      if (logSortField === "date") { va = new Date(a.date); vb = new Date(b.date); }
      else if (logSortField === "account") { va = (a.sendingAccount || ""); vb = (b.sendingAccount || ""); }
      else { va = (a[logSortField] || ""); vb = (b[logSortField] || ""); }
      if (va < vb) return logSortDir === "asc" ? -1 : 1;
      if (va > vb) return logSortDir === "asc" ? 1 : -1;
      return 0;
    });
  }
  function toggleSort(f) { if (logSortField === f) setLogSortDir(d => d === "asc" ? "desc" : "asc"); else { setLogSortField(f); setLogSortDir("desc"); } }
  function SortArrow({ field }) { return logSortField !== field ? <span style={{ opacity: 0.3, fontSize: 10, marginLeft: 2 }}>↕</span> : <span style={{ fontSize: 10, marginLeft: 2 }}>{logSortDir === "asc" ? "↑" : "↓"}</span>; }

  if (!loaded) return <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", fontFamily: "'DM Sans', sans-serif" }}><div style={{ color: "#94A3B8" }}>Loading...</div></div>;

  const ch = CHANNELS[activeChannel];
  const stats = getStats();
  const sortedLog = getSortedLog();
  const showAccountCol = HAS_SENDING_ACCOUNT.includes(activeChannel);
  const thStyle = { padding: "10px 12px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#94A3B8", letterSpacing: "0.04em", textTransform: "uppercase", borderBottom: "2px solid #E2E8F0", cursor: "pointer", userSelect: "none", whiteSpace: "nowrap", background: "#FAFBFC" };
  const tdStyle = { padding: "10px 12px", fontSize: 12, borderBottom: "1px solid #F1F5F9", color: "#334155", verticalAlign: "top" };

  // ─── Activity Card (reused for root and children) ───
  function ActivityCard({ a, isChild, isLast, onCtx }) {
    return (
      <div style={{
        background: isChild ? "#FAFBFC" : "#fff",
        borderRadius: isChild ? 8 : 12,
        border: `1px solid ${isChild ? "#EEF0F4" : "#E2E8F0"}`,
        padding: isChild ? "10px 14px" : "14px 18px",
        display: "flex", gap: 12, alignItems: "flex-start",
        transition: "border-color 0.15s, background 0.15s", cursor: "pointer",
      }}
        onClick={(e) => { e.stopPropagation(); setEditingActivity(a); setShowAddModal(true); }}
        onContextMenu={(e) => { onCtx(e, a); }}
        onMouseEnter={e => { e.currentTarget.style.borderColor = ch.color + "50"; e.currentTarget.style.background = isChild ? "#F5F7FA" : "#FAFBFC"; }}
        onMouseLeave={e => { e.currentTarget.style.borderColor = isChild ? "#EEF0F4" : "#E2E8F0"; e.currentTarget.style.background = isChild ? "#FAFBFC" : "#fff"; }}
      >
        <div style={{ width: 8, height: 8, borderRadius: 4, marginTop: 5, flexShrink: 0, background: STATUS_COLORS[a.status] || "#94A3B8" }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3, flexWrap: "wrap" }}>
            {isChild && <span style={{ fontSize: 10, color: ch.color, fontWeight: 700, letterSpacing: "0.04em" }}>↳ FOLLOW-UP</span>}
            <span style={{ fontSize: isChild ? 13 : 14, fontWeight: 600, color: "#0F172A" }}>{a.target || "Untitled"}</span>
            <Badge color={ch.color} bg={ch.bg}>{a.type}</Badge>
            <StatusBadge status={a.status} />
            {a.sendingAccount && <Badge color="#6366F1" bg="#EEF2FF">🔑 {a.sendingAccount}</Badge>}
          </div>
          {a.content && <div style={{ fontSize: 12, color: "#64748B", lineHeight: 1.5, overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: isChild ? 1 : 2, WebkitBoxOrient: "vertical" }}>{a.content}</div>}
          {a.notes && <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 3, fontStyle: "italic" }}>📌 {a.notes}</div>}
          <div style={{ fontSize: 11, color: "#CBD5E1", marginTop: 4 }}>{formatDate(a.date)} · {daysAgo(a.date)}</div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "'DM Sans', -apple-system, sans-serif", background: "#F8FAFC", minHeight: "100vh", color: "#0F172A" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&family=JetBrains+Mono:wght@400;500&display=swap');
        @keyframes modalIn { from { opacity:0; transform: translateY(12px) scale(0.97); } to { opacity:1; transform:none; } }
        @keyframes fadeIn { from { opacity:0; transform: translateY(6px); } to { opacity:1; transform:none; } }
        @keyframes slideDown { from { opacity:0; max-height:0; } to { opacity:1; max-height:2000px; } }
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #CBD5E1; border-radius: 3px; }
      `}</style>

      {ctxMenu && <div style={{ position: "fixed", inset: 0, zIndex: 1999 }} onClick={() => setCtxMenu(null)} onContextMenu={e => { e.preventDefault(); setCtxMenu(null); }} />}
      {ctxMenu && <ContextMenu x={ctxMenu.x} y={ctxMenu.y} items={ctxMenu.items} onClose={() => setCtxMenu(null)} />}

      {/* Header */}
      <div style={{ background: "#fff", borderBottom: "1px solid #E2E8F0", padding: "16px 28px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: "#0F172A", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>📡</div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: "-0.02em" }}>Outreach CRM</div>
            <div style={{ fontSize: 11, color: "#94A3B8", fontWeight: 500 }}>{activities.length} total across {Object.keys(CHANNELS).length} channels</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {showAccountCol && <Button variant="ghost" size="sm" onClick={() => setShowAccountsModal(true)}>⚙️ Accounts</Button>}
          <Button variant="secondary" size="sm" onClick={() => { setEditingActivity({ channel: activeChannel }); setShowAddModal(true); }}>+ Log Activity</Button>
        </div>
      </div>

      <div style={{ display: "flex", minHeight: "calc(100vh - 69px)" }}>
        {/* Sidebar */}
        <div style={{ width: 220, background: "#fff", borderRight: "1px solid #E2E8F0", padding: "16px 10px", display: "flex", flexDirection: "column", gap: 4, flexShrink: 0 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: "#94A3B8", padding: "8px 12px", letterSpacing: "0.08em", textTransform: "uppercase" }}>Channels</div>
          {Object.keys(CHANNELS).map(key => <ChannelTab key={key} channel={key} active={activeChannel === key} onClick={() => { setActiveChannel(key); setFilterStatus("All"); setFilterType("All"); setSearchQuery(""); setExpandedThreads({}); }} count={activities.filter(a => a.channel === key).length} />)}
          <div style={{ height: 1, background: "#F1F5F9", margin: "12px 8px" }} />
          <div style={{ fontSize: 10, fontWeight: 700, color: "#94A3B8", padding: "8px 12px", letterSpacing: "0.08em", textTransform: "uppercase" }}>Views</div>
          {[{ key: "activity", label: "Activity Log", icon: "📋" }, { key: "templates", label: "Templates", icon: "📝" }, { key: "stats", label: "Analytics", icon: "📊" }].map(v => (
            <button key={v.key} onClick={() => setView(v.key)} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", border: "none", borderRadius: 10, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: view === v.key ? 700 : 500, background: view === v.key ? "#F1F5F9" : "transparent", color: view === v.key ? "#0F172A" : "#64748B", transition: "all 0.15s" }}><span>{v.icon}</span> {v.label}</button>
          ))}
        </div>

        {/* Main */}
        <div style={{ flex: 1, padding: "20px 28px", overflow: "auto" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ width: 42, height: 42, borderRadius: 12, background: ch.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>{ch.icon}</div>
              <div>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, letterSpacing: "-0.02em" }}>{ch.label}</h2>
                <div style={{ fontSize: 12, color: "#94A3B8", marginTop: 2 }}>
                  {view === "activity" && `${totalFiltered} entries · ${threadedActivities.length} threads`}
                  {view === "templates" && `${channelTemplates.length} templates`}
                  {view === "stats" && `${stats.total} total · ${stats.thisWeek} this week`}
                </div>
              </div>
            </div>
            {view === "activity" && <div style={{ fontSize: 11, color: "#94A3B8", background: "#F1F5F9", padding: "6px 12px", borderRadius: 8 }}>💡 Right-click for options</div>}
          </div>

          {/* ═══ ACTIVITY LOG — THREADED ═══ */}
          {view === "activity" && (
            <div style={{ animation: "fadeIn 0.2s ease-out" }}>
              <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
                <Input placeholder="Search targets, accounts, notes..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} style={{ width: 240, fontSize: 12 }} />
                <Select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} options={["All", ...STATUS_OPTIONS].map(s => ({ value: s, label: s === "All" ? "All Statuses" : s }))} style={{ fontSize: 12 }} />
                <Select value={filterType} onChange={e => setFilterType(e.target.value)} options={["All", ...ACTIVITY_TYPES[activeChannel]].map(s => ({ value: s, label: s === "All" ? "All Types" : s }))} style={{ fontSize: 12 }} />
                {threadedActivities.some(t => t.children.length > 0) && (
                  <Button variant="ghost" size="sm" onClick={() => {
                    const allExpanded = threadedActivities.every(t => t.children.length === 0 || expandedThreads[t.root.id]);
                    const next = {};
                    threadedActivities.forEach(t => { if (t.children.length > 0) next[t.root.id] = !allExpanded; });
                    setExpandedThreads(next);
                  }}>{threadedActivities.every(t => t.children.length === 0 || expandedThreads[t.root.id]) ? "Collapse All" : "Expand All"}</Button>
                )}
              </div>

              {threadedActivities.length === 0 ? (
                <EmptyState icon={ch.icon} title={`No ${ch.label} activities yet`} subtitle="Start logging your outreach to track engagement"
                  action={<Button onClick={() => { setEditingActivity({ channel: activeChannel }); setShowAddModal(true); }}>+ Log First Activity</Button>} />
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {threadedActivities.map(({ root, children }) => {
                    const isExpanded = expandedThreads[root.id];
                    const hasChildren = children.length > 0;
                    const latestStatus = hasChildren ? children[children.length - 1].status : root.status;

                    return (
                      <div key={root.id} style={{ borderRadius: 14, border: hasChildren ? `1.5px solid ${ch.color}22` : "none" }}>
                        {/* Root activity card */}
                        <div style={{ position: "relative" }}>
                          <ActivityCard a={root} isChild={false} isLast={false} onCtx={handleContextMenu} />
                          {/* Thread toggle bar */}
                          {hasChildren && (
                            <button onClick={(e) => { e.stopPropagation(); toggleThread(root.id); }}
                              style={{
                                position: "absolute", bottom: -1, left: 24, right: 24,
                                background: ch.color, color: "#fff", border: "none",
                                borderRadius: "0 0 8px 8px", padding: "3px 12px",
                                fontSize: 11, fontWeight: 600, cursor: "pointer",
                                fontFamily: "inherit", display: "flex", alignItems: "center",
                                gap: 6, justifyContent: "center",
                                transition: "opacity 0.15s",
                              }}>
                              <span style={{ transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s", display: "inline-block" }}>▾</span>
                              {isExpanded ? "Collapse" : `${children.length} follow-up${children.length > 1 ? "s" : ""}`}
                              {!isExpanded && <span style={{ opacity: 0.7 }}>· Latest: {latestStatus}</span>}
                            </button>
                          )}
                        </div>

                        {/* Collapsible children */}
                        {hasChildren && isExpanded && (
                          <div style={{
                            marginTop: 2, paddingLeft: 20, paddingRight: 4, paddingBottom: 8, paddingTop: 4,
                            position: "relative",
                            animation: "slideDown 0.25s ease-out",
                            overflow: "hidden",
                          }}>
                            {/* Vertical thread line */}
                            <div style={{
                              position: "absolute", left: 14, top: 0, bottom: 8,
                              width: 2, background: `linear-gradient(to bottom, ${ch.color}40, ${ch.color}15)`,
                              borderRadius: 1,
                            }} />
                            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                              {children.map((child, ci) => (
                                <div key={child.id} style={{ position: "relative", paddingLeft: 12 }}>
                                  {/* Horizontal connector */}
                                  <div style={{
                                    position: "absolute", left: -6, top: 14,
                                    width: 14, height: 2, background: ch.color + "30",
                                  }} />
                                  <ActivityCard a={child} isChild={true} isLast={ci === children.length - 1} onCtx={handleContextMenu} />
                                </div>
                              ))}
                            </div>
                            {/* Add follow-up to thread button */}
                            <div style={{ paddingLeft: 12, marginTop: 6 }}>
                              <Button variant="ghost" size="sm"
                                style={{ color: ch.color, fontSize: 11 }}
                                onClick={(e) => { e.stopPropagation(); openFollowUp(children[children.length - 1]); }}>
                                + Add follow-up to this thread
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ═══ TEMPLATES ═══ */}
          {view === "templates" && (
            <div style={{ animation: "fadeIn 0.2s ease-out" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <div style={{ fontSize: 13, color: "#64748B" }}>Click a template to use it, or create custom ones.</div>
                <Button variant="secondary" size="sm" onClick={() => { setEditingTemplate({ channel: activeChannel }); setShowTemplateModal(true); }}>+ New Template</Button>
              </div>
              {channelTemplates.length === 0 ? (
                <EmptyState icon="📝" title={`No ${ch.label} templates`} subtitle="Create templates your team can reuse"
                  action={<Button onClick={() => { setEditingTemplate({ channel: activeChannel }); setShowTemplateModal(true); }}>+ Create Template</Button>} />
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 12 }}>
                  {channelTemplates.map(t => (
                    <div key={t.id} style={{ background: "#fff", borderRadius: 12, border: "1px solid #E2E8F0", padding: 18, display: "flex", flexDirection: "column", transition: "all 0.15s" }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = ch.color + "60"; e.currentTarget.style.transform = "translateY(-1px)"; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = "#E2E8F0"; e.currentTarget.style.transform = "none"; }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                        <span style={{ fontSize: 14, fontWeight: 700 }}>{t.name}</span>
                        <div style={{ display: "flex", gap: 4 }}>
                          <Button variant="ghost" size="sm" onClick={() => { setEditingTemplate(t); setShowTemplateModal(true); }}>✏️</Button>
                          <Button variant="ghost" size="sm" onClick={() => deleteTemplate(t.id)}>🗑️</Button>
                        </div>
                      </div>
                      <div style={{ fontSize: 12, color: "#64748B", lineHeight: 1.6, flex: 1, fontFamily: "'JetBrains Mono', monospace", background: "#F8FAFC", borderRadius: 8, padding: 12, whiteSpace: "pre-wrap", overflow: "hidden", maxHeight: 140 }}>{t.content}</div>
                      <div style={{ marginTop: 12 }}><Button size="sm" onClick={() => useTemplate(t)} style={{ background: ch.color, width: "100%", justifyContent: "center" }}>Use Template →</Button></div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ═══ ANALYTICS ═══ */}
          {view === "stats" && (
            <div style={{ animation: "fadeIn 0.2s ease-out" }}>
              {stats.total === 0 ? <EmptyState icon="📊" title="No data yet" subtitle="Log some activities to see analytics" /> : (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 12, marginBottom: 24 }}>
                    {[{ label: "TOTAL", val: stats.total, color: "#0F172A" }, { label: "THIS WEEK", val: stats.thisWeek, color: ch.color },
                      { label: "REPLY RATE", val: `${stats.total > 0 ? Math.round(((stats.statuses["Replied"]||0)+(stats.statuses["Engaged"]||0)+(stats.statuses["Converted"]||0))/stats.total*100) : 0}%`, color: "#10B981" },
                      { label: "CONVERTED", val: stats.statuses["Converted"]||0, color: "#8B5CF6" }
                    ].map(c => (
                      <div key={c.label} style={{ background: "#fff", borderRadius: 12, border: "1px solid #E2E8F0", padding: 18 }}>
                        <div style={{ fontSize: 11, color: "#94A3B8", fontWeight: 600, marginBottom: 4 }}>{c.label}</div>
                        <div style={{ fontSize: 28, fontWeight: 700, color: c.color }}>{c.val}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
                    <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #E2E8F0", padding: 18 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 14 }}>By Status</div>
                      {Object.entries(stats.statuses).sort((a,b) => b[1]-a[1]).map(([s,c]) => (
                        <div key={s} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                          <div style={{ width: 10, height: 10, borderRadius: 3, background: STATUS_COLORS[s] }} />
                          <span style={{ fontSize: 12, flex: 1 }}>{s}</span><span style={{ fontSize: 12, fontWeight: 700 }}>{c}</span>
                          <div style={{ width: 80, height: 6, background: "#F1F5F9", borderRadius: 3, overflow: "hidden" }}><div style={{ width: `${(c/stats.total)*100}%`, height: "100%", background: STATUS_COLORS[s], borderRadius: 3 }} /></div>
                        </div>
                      ))}
                    </div>
                    <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #E2E8F0", padding: 18 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 14 }}>By Type</div>
                      {Object.entries(stats.types).sort((a,b) => b[1]-a[1]).map(([t,c]) => (
                        <div key={t} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}><Badge color={ch.color} bg={ch.bg}>{t}</Badge><span style={{ fontSize: 12, fontWeight: 700, marginLeft: "auto" }}>{c}</span></div>
                      ))}
                    </div>
                  </div>
                  {stats.topTargets.length > 0 && (
                    <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #E2E8F0", padding: 18, marginBottom: 24 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 14 }}>Top Targets</div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 8 }}>
                        {stats.topTargets.map(([t,c]) => (<div key={t} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px", background: "#F8FAFC", borderRadius: 8 }}><span style={{ fontSize: 13, fontWeight: 500 }}>{t}</span><span style={{ fontSize: 12, fontWeight: 700, color: ch.color }}>{c}</span></div>))}
                      </div>
                    </div>
                  )}
                  {/* Comms Log Table */}
                  <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #E2E8F0", overflow: "hidden" }}>
                    <div style={{ padding: "16px 18px", borderBottom: "1px solid #E2E8F0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div style={{ fontSize: 14, fontWeight: 700 }}>Communications Log</div>
                      <div style={{ fontSize: 11, color: "#94A3B8" }}>{sortedLog.length} records</div>
                    </div>
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", minWidth: showAccountCol ? 900 : 750 }}>
                        <thead><tr>
                          <th style={thStyle} onClick={() => toggleSort("date")}>Date <SortArrow field="date" /></th>
                          <th style={thStyle} onClick={() => toggleSort("target")}>Target <SortArrow field="target" /></th>
                          {showAccountCol && <th style={thStyle} onClick={() => toggleSort("account")}>Sending Acct <SortArrow field="account" /></th>}
                          <th style={thStyle} onClick={() => toggleSort("type")}>Type <SortArrow field="type" /></th>
                          <th style={thStyle} onClick={() => toggleSort("status")}>Status <SortArrow field="status" /></th>
                          <th style={{ ...thStyle, cursor: "default" }}>Content</th>
                          <th style={{ ...thStyle, cursor: "default" }}>Notes</th>
                          <th style={{ ...thStyle, textAlign: "center", cursor: "default" }}>Actions</th>
                        </tr></thead>
                        <tbody>
                          {sortedLog.map(a => (
                            <tr key={a.id} style={{ transition: "background 0.1s" }} onMouseEnter={e => e.currentTarget.style.background = "#FAFBFC"} onMouseLeave={e => e.currentTarget.style.background = "transparent"} onContextMenu={e => handleContextMenu(e, a)}>
                              <td style={{ ...tdStyle, whiteSpace: "nowrap", fontWeight: 500 }}>
                                {a.followUpTo && <div style={{ fontSize: 9, color: ch.color, fontWeight: 700, marginBottom: 2 }}>↳ FOLLOW-UP</div>}
                                {formatDate(a.date)}<div style={{ fontSize: 10, color: "#94A3B8" }}>{daysAgo(a.date)}</div>
                              </td>
                              <td style={{ ...tdStyle, fontWeight: 600, maxWidth: 140 }}>{a.target || "—"}</td>
                              {showAccountCol && <td style={tdStyle}>{a.sendingAccount ? <Badge color="#6366F1" bg="#EEF2FF">{a.sendingAccount}</Badge> : <span style={{ color: "#CBD5E1" }}>—</span>}</td>}
                              <td style={tdStyle}><Badge color={ch.color} bg={ch.bg}>{a.type}</Badge></td>
                              <td style={tdStyle}><StatusBadge status={a.status} /></td>
                              <td style={{ ...tdStyle, maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.content ? a.content.substring(0,60) + (a.content.length > 60 ? "…" : "") : "—"}</td>
                              <td style={{ ...tdStyle, maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 11, color: "#94A3B8", fontStyle: "italic" }}>{a.notes || "—"}</td>
                              <td style={{ ...tdStyle, textAlign: "center", whiteSpace: "nowrap" }}>
                                <div style={{ display: "flex", gap: 4, justifyContent: "center" }}>
                                  <Button variant="accent" size="sm" onClick={() => openFollowUp(a)}>+ Follow Up</Button>
                                  <Button variant="ghost" size="sm" onClick={() => { setEditingActivity(a); setShowAddModal(true); }}>✏️</Button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <Modal open={showAddModal} onClose={() => { setShowAddModal(false); setEditingActivity(null); }} title={editingActivity?.id ? "Edit Activity" : "Log Activity"} width={560}>
        <ActivityForm channel={activeChannel} initial={editingActivity} onSave={saveActivity}
          onDelete={editingActivity?.id ? () => { deleteActivity(editingActivity.id); setShowAddModal(false); setEditingActivity(null); } : null}
          templates={channelTemplates} accounts={accounts} setAccounts={setAccounts} lastUsedAccount={getLastUsedAccount(activeChannel)} />
      </Modal>

      <Modal open={showFollowUpModal} onClose={() => { setShowFollowUpModal(false); setFollowUpParent(null); }} title="Add Follow-Up" width={560}>
        {followUpParent && (
          <div>
            <div style={{ background: "#F8FAFC", borderRadius: 10, padding: 14, marginBottom: 18, border: "1px solid #E2E8F0" }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: "#94A3B8", marginBottom: 6 }}>FOLLOWING UP ON</div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{followUpParent.target}</span>
                <Badge color={ch.color} bg={ch.bg}>{followUpParent.type}</Badge>
                <StatusBadge status={followUpParent.status} />
                <span style={{ fontSize: 11, color: "#94A3B8" }}>{formatDate(followUpParent.date)}</span>
              </div>
              {followUpParent.content && <div style={{ fontSize: 11, color: "#64748B", marginTop: 6, lineHeight: 1.4 }}>{followUpParent.content.substring(0,120)}{followUpParent.content.length > 120 ? "…" : ""}</div>}
            </div>
            <ActivityForm channel={activeChannel}
              initial={{ channel: activeChannel, target: followUpParent.target, sendingAccount: followUpParent.sendingAccount || "", type: activeChannel === "email" ? "Follow-Up" : ACTIVITY_TYPES[activeChannel][0], followUpTo: followUpParent.id }}
              onSave={saveActivity} onDelete={null} templates={channelTemplates}
              accounts={accounts} setAccounts={setAccounts} lastUsedAccount={followUpParent.sendingAccount || getLastUsedAccount(activeChannel)} />
          </div>
        )}
      </Modal>

      <Modal open={showAccountsModal} onClose={() => setShowAccountsModal(false)} title={`Manage ${ch.label} Accounts`} width={480}>
        <AccountsManager channel={activeChannel} accounts={accounts} setAccounts={setAccounts} channelColor={ch.color} channelBg={ch.bg} />
      </Modal>

      <Modal open={showTemplateModal} onClose={() => { setShowTemplateModal(false); setEditingTemplate(null); }} title={editingTemplate?.id ? "Edit Template" : "New Template"}>
        <TemplateForm channel={activeChannel} initial={editingTemplate} onSave={saveTemplate} />
      </Modal>
    </div>
  );
}

// ─── Accounts Manager ──────────────────────────────────────────────

function AccountsManager({ channel, accounts, setAccounts, channelColor, channelBg }) {
  const [newAccount, setNewAccount] = useState("");
  const [editIdx, setEditIdx] = useState(-1);
  const [editVal, setEditVal] = useState("");
  const list = accounts[channel] || [];
  const labels = { discord: "Discord username", reddit: "Reddit username", email: "Email address" };
  function addAccount() { if (!newAccount.trim()) return; setAccounts(prev => ({ ...prev, [channel]: [...(prev[channel] || []), newAccount.trim()] })); setNewAccount(""); }
  function removeAccount(idx) { setAccounts(prev => ({ ...prev, [channel]: (prev[channel] || []).filter((_, i) => i !== idx) })); }
  function startEdit(idx) { setEditIdx(idx); setEditVal(list[idx]); }
  function saveEdit() { if (!editVal.trim()) return; setAccounts(prev => ({ ...prev, [channel]: (prev[channel] || []).map((a, i) => i === editIdx ? editVal.trim() : a) })); setEditIdx(-1); }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ fontSize: 13, color: "#64748B" }}>Manage your {labels[channel]}s. These appear in the dropdown when logging activities.</div>
      <div style={{ display: "flex", gap: 8 }}><div style={{ flex: 1 }}><Input placeholder={`Add new ${labels[channel]}...`} value={newAccount} onChange={e => setNewAccount(e.target.value)} onKeyDown={e => { if (e.key === "Enter") addAccount(); }} /></div><Button onClick={addAccount} disabled={!newAccount.trim()} style={{ alignSelf: "flex-end" }}>Add</Button></div>
      {list.length === 0 ? <div style={{ textAlign: "center", padding: 24, color: "#94A3B8", fontSize: 13 }}>No accounts added yet</div> : (
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {list.map((acc, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", background: "#FAFBFC", borderRadius: 8, border: "1px solid #E2E8F0" }}>
              {editIdx === i ? (<><input value={editVal} onChange={e => setEditVal(e.target.value)} onKeyDown={e => { if (e.key === "Enter") saveEdit(); }} style={{ flex: 1, padding: "4px 8px", border: "1.5px solid " + channelColor, borderRadius: 6, fontSize: 13, fontFamily: "inherit", outline: "none" }} autoFocus /><Button variant="primary" size="sm" onClick={saveEdit}>Save</Button><Button variant="ghost" size="sm" onClick={() => setEditIdx(-1)}>Cancel</Button></>) : (<><Badge color={channelColor} bg={channelBg}>{acc}</Badge><div style={{ marginLeft: "auto", display: "flex", gap: 4 }}><Button variant="ghost" size="sm" onClick={() => startEdit(i)}>✏️</Button><Button variant="ghost" size="sm" onClick={() => removeAccount(i)} style={{ color: "#EF4444" }}>✕</Button></div></>)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Activity Form ─────────────────────────────────────────────────

function ActivityForm({ channel, initial, onSave, onDelete, templates, accounts, setAccounts, lastUsedAccount }) {
  const showAccount = HAS_SENDING_ACCOUNT.includes(channel);
  const accountList = accounts[channel] || [];
  const defaultAccount = initial?.sendingAccount || lastUsedAccount || "";
  const [type, setType] = useState(initial?.type || ACTIVITY_TYPES[channel][0]);
  const [target, setTarget] = useState(initial?.target || "");
  const [sendingAccount, setSendingAccount] = useState(defaultAccount);
  const [content, setContent] = useState(initial?.content || "");
  const [notes, setNotes] = useState(initial?.notes || "");
  const [status, setStatus] = useState(initial?.status || "Sent");
  const [date, setDate] = useState(initial?.date || new Date().toISOString().split("T")[0]);
  const [templateUsed, setTemplateUsed] = useState(initial?.templateUsed || "");
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [newAccountVal, setNewAccountVal] = useState("");
  const accountLabel = { discord: "Sending Discord Account", reddit: "Sending Reddit Account", email: "Sending Email Address" }[channel];
  const accountPlaceholder = { discord: "e.g. RuckusBot#1234", reddit: "e.g. u/ruckusparty", email: "e.g. outreach@ruckusparty.io" }[channel];
  function addNewAccount() { if (!newAccountVal.trim()) return; setAccounts(prev => ({ ...prev, [channel]: [...(prev[channel] || []), newAccountVal.trim()] })); setSendingAccount(newAccountVal.trim()); setNewAccountVal(""); setShowAddAccount(false); }
  function applyTemplate(tpl) { setContent(tpl.content); setTemplateUsed(tpl.name); }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Select label="Type" value={type} onChange={e => setType(e.target.value)} options={ACTIVITY_TYPES[channel]} />
        <Select label="Status" value={status} onChange={e => setStatus(e.target.value)} options={STATUS_OPTIONS} />
      </div>
      <Input label={{ discord: "Server / User", reddit: "Subreddit / User", email: "Recipient", instagram: "Account / User" }[channel]}
        placeholder={`e.g. ${channel === "discord" ? "#general in GameDev" : channel === "reddit" ? "r/indiegaming" : channel === "email" ? "john@example.com" : "@username"}`}
        value={target} onChange={e => setTarget(e.target.value)} />
      {showAccount && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: "#64748B", letterSpacing: "0.03em" }}>{accountLabel}</label>
          {accountList.length > 0 || showAddAccount ? (
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {!showAddAccount ? (
                <select value={sendingAccount} onChange={e => { if (e.target.value === "__add__") setShowAddAccount(true); else setSendingAccount(e.target.value); }}
                  style={{ flex: 1, padding: "8px 12px", border: "1.5px solid #E2E8F0", borderRadius: 8, fontSize: 13, fontFamily: "inherit", outline: "none", background: "#FAFBFC", cursor: "pointer" }}>
                  <option value="">Select account...</option>
                  {accountList.map(a => <option key={a} value={a}>{a}</option>)}
                  <option value="__add__">+ Add new account...</option>
                </select>
              ) : (
                <div style={{ display: "flex", gap: 6, flex: 1 }}>
                  <input value={newAccountVal} onChange={e => setNewAccountVal(e.target.value)} onKeyDown={e => { if (e.key === "Enter") addNewAccount(); if (e.key === "Escape") setShowAddAccount(false); }} placeholder={accountPlaceholder} autoFocus
                    style={{ flex: 1, padding: "8px 12px", border: "1.5px solid #6366F1", borderRadius: 8, fontSize: 13, fontFamily: "inherit", outline: "none" }} />
                  <Button size="sm" onClick={addNewAccount} disabled={!newAccountVal.trim()}>Add</Button>
                  <Button variant="ghost" size="sm" onClick={() => setShowAddAccount(false)}>Cancel</Button>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: "flex", gap: 6 }}>
              <input value={newAccountVal} onChange={e => setNewAccountVal(e.target.value)} onKeyDown={e => { if (e.key === "Enter") addNewAccount(); }}
                placeholder={`${accountPlaceholder} — type to add your first account`}
                style={{ flex: 1, padding: "8px 12px", border: "1.5px solid #E2E8F0", borderRadius: 8, fontSize: 13, fontFamily: "inherit", outline: "none", background: "#FAFBFC" }} />
              <Button size="sm" onClick={addNewAccount} disabled={!newAccountVal.trim()}>Add</Button>
            </div>
          )}
        </div>
      )}
      <Input label="Date" type="date" value={date} onChange={e => setDate(e.target.value)} />
      {templates.length > 0 && (
        <div>
          <label style={{ fontSize: 12, fontWeight: 600, color: "#64748B", letterSpacing: "0.03em" }}>Quick-fill from Template</label>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
            {templates.map(t => (
              <button key={t.id} onClick={() => applyTemplate(t)} style={{ padding: "4px 10px", borderRadius: 6, border: "1px solid #E2E8F0", background: "#FAFBFC", fontSize: 11, cursor: "pointer", fontFamily: "inherit", color: "#64748B", transition: "all 0.15s" }}
                onMouseEnter={e => { e.target.style.background = CHANNELS[channel].bg; e.target.style.borderColor = CHANNELS[channel].color + "40"; }}
                onMouseLeave={e => { e.target.style.background = "#FAFBFC"; e.target.style.borderColor = "#E2E8F0"; }}>{t.name}</button>
            ))}
          </div>
        </div>
      )}
      <TextArea label="Content / Message" placeholder="What was sent or posted..." value={content} onChange={e => setContent(e.target.value)} style={{ minHeight: 100 }} />
      <TextArea label="Notes" placeholder="Any internal notes, responses received, context..." value={notes} onChange={e => setNotes(e.target.value)} style={{ minHeight: 60 }} />
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
        {onDelete ? <Button variant="danger" size="sm" onClick={onDelete}>Delete</Button> : <div />}
        <Button onClick={() => onSave({ ...(initial?.id ? { id: initial.id } : {}), channel, type, target, sendingAccount: showAccount ? sendingAccount : "", content, notes, status, date, templateUsed, ...(initial?.followUpTo ? { followUpTo: initial.followUpTo } : {}) })} disabled={!target && !content}>
          {initial?.id ? "Save Changes" : "Log Activity"}
        </Button>
      </div>
    </div>
  );
}

// ─── Template Form ─────────────────────────────────────────────────

function TemplateForm({ channel, initial, onSave }) {
  const [name, setName] = useState(initial?.name || "");
  const [content, setContent] = useState(initial?.content || "");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Input label="Template Name" placeholder="e.g. Cold DM - Game Devs" value={name} onChange={e => setName(e.target.value)} />
      <TextArea label="Template Content" placeholder="Use [brackets] for placeholders..." value={content} onChange={e => setContent(e.target.value)} style={{ minHeight: 160, fontFamily: "'JetBrains Mono', monospace" }} />
      <div style={{ fontSize: 11, color: "#94A3B8" }}>💡 Use [name], [topic], [link] as placeholders.</div>
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 4 }}>
        <Button onClick={() => onSave({ ...(initial?.id ? { id: initial.id } : {}), channel, name, content })} disabled={!name || !content}>{initial?.id ? "Save Template" : "Create Template"}</Button>
      </div>
    </div>
  );
}
