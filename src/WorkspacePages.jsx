// src/WorkspacePages.jsx
// Rebuilt from App.jsx's usage and styled with the class names in redesign.css.
import { Component, useEffect, useMemo, useRef, useState } from "react";
import { ProductivityHeatmap } from "./ProductivityHeatmap.jsx";
import { NaturalLanguageQuickAdd } from "./NaturalLanguageQuickAdd.jsx";
import { soundEngine } from "./SoundEngine.js";
import { triggerConfetti } from "./Gamification.jsx";
import { MarkdownViewer } from "./MarkdownViewer.jsx";
import { AppIcon } from "./Icons.jsx";

/* ------------------------------------------------------------------ */
/* Constants and helpers                                               */
/* ------------------------------------------------------------------ */

const STATUSES = [["todo", "To do"], ["in-progress", "In progress"], ["waiting", "Waiting"], ["done", "Done"]];
const PRIORITIES = [["low", "Low"], ["medium", "Medium"], ["high", "High"]];
const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
const RECURRENCES = [["", "Does not repeat"], ["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"]];
const OVERVIEW_PANELS = [
  { id: "hero", label: "Welcome banner" },
  { id: "tasks", label: "Next steps" },
  { id: "insights", label: "Progress and priorities" },
  { id: "activity", label: "Recent activity" },
  { id: "stats", label: "Workspace summary" },
  { id: "focus", label: "Focus suggestion" }
];
const OVERVIEW_GROUPS = { main: ["hero", "tasks", "insights", "activity"], side: ["stats", "focus"] };
const EMPTY_FILTERS = { query: "", status: "all", priority: "", projectId: "", tag: "" };
const PROJECT_TONES = ["lilac", "mint", "peach", "blue"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const pad = n => String(n).padStart(2, "0");

export function makeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function todayKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function splitTags(value) {
  const list = Array.isArray(value) ? value : String(value || "").split(",");
  return [...new Set(list.map(tag => String(tag).trim()).filter(Boolean))];
}

function parseKey(key) {
  const [y, m, d] = String(key).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
function addDays(key, n) {
  const date = parseKey(key);
  date.setDate(date.getDate() + n);
  return todayKey(date);
}
function toLocalInput(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : `${todayKey(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
function fromLocalInput(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}
function formatDate(key) {
  return key ? parseKey(key).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "No date";
}
function formatLongDate(key) {
  return parseKey(key).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}
function formatDateTime(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
function formatTime(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}
function byUrgency(a, b) {
  return (a.dueDate || "9999").localeCompare(b.dueDate || "9999") || (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1);
}
function isOverdue(task) {
  return task.status !== "done" && Boolean(task.dueDate) && task.dueDate < todayKey();
}
function projectName(projects, id) {
  return projects.find(project => project.id === id)?.name || "";
}
function statusLabel(status) {
  return STATUSES.find(([value]) => value === status)?.[1] || "To do";
}
function priorityLabel(priority) {
  return PRIORITIES.find(([value]) => value === priority)?.[1] || "Medium";
}

export function nextRecurringTask(task) {
  if (!task?.recurrence) return null;
  const base = task.dueDate ? parseKey(task.dueDate) : new Date();
  const next = new Date(base);
  if (task.recurrence === "daily") next.setDate(next.getDate() + 1);
  else if (task.recurrence === "weekly") next.setDate(next.getDate() + 7);
  else if (task.recurrence === "monthly") next.setMonth(next.getMonth() + 1);
  else return null;
  const shift = next.getTime() - base.getTime();
  const shifted = value => (value ? new Date(new Date(value).getTime() + shift).toISOString() : "");
  return {
    ...task,
    id: makeId(),
    status: "todo",
    inbox: false,
    sampleData: undefined,
    createdAt: new Date().toISOString(),
    dueDate: todayKey(next),
    reminderAt: shifted(task.reminderAt),
    scheduledAt: shifted(task.scheduledAt),
    followUpDate: "",
    dependencyIds: [],
    subtasks: (task.subtasks || []).map(subtask => ({ ...subtask, id: makeId(), done: false }))
  };
}

function downloadFile(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ------------------------------------------------------------------ */
/* Shared building blocks                                              */
/* ------------------------------------------------------------------ */

export class WorkspaceErrorBoundary extends Component {
  state = { hasError: false, message: "" };

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || "" };
  }

  componentDidCatch(error, info) {
    console.error("NexaFlow workspace error:", error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="error-boundary" role="alert">
        <div className="error-card card-surface">
          <p className="eyebrow">Something went wrong</p>
          <h2>NexaFlow hit an unexpected error</h2>
          <p>Your data is saved on this device. Reload the page to continue.</p>
          {this.state.message && <p><small>{this.state.message}</small></p>}
          <button className="button button-primary" onClick={() => window.location.reload()}>Reload NexaFlow</button>
        </div>
      </div>
    );
  }
}

export function ConnectionStatus({ online }) {
  return (
    <span className={`network-status ${online ? "online" : "offline"}`} role="status" title={online ? "Connected to the internet" : "No internet connection"}>
      <span className="network-dot" />{online ? "Online" : "Offline"}
    </span>
  );
}

function PageIntro({ eyebrow, title, description, children }) {
  return (
    <div className="page-intro">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </div>
  );
}

function SectionHeading({ title, count, children }) {
  return (
    <div className="section-heading">
      <h2>{title}{count !== undefined && <span className="heading-count">{count}</span>}</h2>
      {children}
    </div>
  );
}

function Empty({ title, children }) {
  return (
    <div className="empty-state">
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

function PriorityBadge({ priority, onClick, title }) {
  const level = PRIORITY_RANK[priority] === undefined ? "medium" : priority;
  if (onClick) {
    return (
      <button
        type="button"
        className={`priority-badge priority-${level} priority-clickable`}
        onClick={onClick}
        title={title || "Click to cycle priority"}
      >
        <i className="priority-dot" />{priorityLabel(level)}
      </button>
    );
  }
  return <span className={`priority-badge priority-${level}`}><i className="priority-dot" />{priorityLabel(level)}</span>;
}

function TaskRow({ task, projects, taskActions, selected, onSelect, extra, onTagClick }) {
  const [addingSubtask, setAddingSubtask] = useState(false);
  const [subtaskInput, setSubtaskInput] = useState("");
  const done = task.status === "done";
  const subtasks = task.subtasks || [];
  const meta = [
    projectName(projects, task.projectId),
    task.dueDate && `${isOverdue(task) ? "Overdue" : "Due"} ${formatDate(task.dueDate)}`,
    task.estimatedMinutes ? `${task.estimatedMinutes} min` : "",
    task.recurrence && `Repeats ${task.recurrence}`
  ].filter(Boolean).join(" · ");

  function handleAddSubtask(e) {
    e.preventDefault();
    if (!subtaskInput.trim() || !taskActions.onAddSubtask) return;
    taskActions.onAddSubtask(task.id, subtaskInput.trim());
    setSubtaskInput("");
    setAddingSubtask(false);
  }

  return (
    <div className="task-row-wrap">
      <article className={`task-row ${done ? "task-done" : ""} ${isOverdue(task) ? "task-overdue" : ""}`}>
        {onSelect && <input type="checkbox" checked={Boolean(selected)} onChange={() => onSelect(task.id)} title="Select for bulk actions" aria-label={`Select ${task.title}`} />}
        <button type="button" className={`task-check ${done ? "checked" : ""}`} aria-pressed={done} aria-label={`Mark ${task.title} as ${done ? "not done" : "done"}`} onClick={() => taskActions.onToggle(task.id)}>{done ? <AppIcon name="check" size={12} strokeWidth={3} /> : ""}</button>
        <div className="task-copy">
          <strong>{task.title}</strong>
          {meta && <small>{meta}</small>}
          {task.status === "waiting" && <small className="task-waiting-note">Waiting{task.followUpDate ? ` · follow up ${formatDate(task.followUpDate)}` : ""}</small>}
        </div>
        <div className="task-badges">
          <PriorityBadge
            priority={task.priority}
            onClick={taskActions.onCyclePriority ? () => taskActions.onCyclePriority(task.id) : undefined}
            title="Click to cycle priority (Low ➔ Medium ➔ High)"
          />
          {(task.tags || []).map(tag => (
            <span
              className={`tag-chip ${onTagClick ? "tag-chip-clickable" : ""}`}
              key={tag}
              onClick={onTagClick ? () => onTagClick(tag) : undefined}
            >
              {tag}
            </span>
          ))}
        </div>
        <select className={`task-status status-${task.status}`} value={task.status} onChange={event => taskActions.onStatus(task.id, event.target.value)} aria-label={`Status for ${task.title}`}>
          {STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <div className="task-row-actions">
          {extra}
          {task.status !== "done" && (
            <button
              type="button"
              className="row-reschedule"
              title="Postpone +1 day"
              onClick={() => taskActions.onReschedule(task.id, addDays(task.dueDate || todayKey(), 1))}
            >
              +1d
            </button>
          )}
          <button type="button" className="row-subtask-trigger" title="Add subtask" onClick={() => setAddingSubtask(prev => !prev)}>+ Subtask</button>
          <button className="row-edit" onClick={() => taskActions.onEdit(task)}>Edit</button>
          <button className="row-duplicate" onClick={() => taskActions.onDuplicate(task)}>Duplicate</button>
          <button className="row-delete" onClick={() => taskActions.onDelete(task.id)}>Delete</button>
        </div>
      </article>
      {addingSubtask && (
        <form onSubmit={handleAddSubtask} className="subtask-quick-add-form">
          <input
            type="text"
            value={subtaskInput}
            onChange={e => setSubtaskInput(e.target.value)}
            placeholder="Type subtask and press Enter…"
            autoFocus
          />
          <button type="submit" className="button button-small button-primary">Add</button>
          <button type="button" className="button button-small button-secondary" onClick={() => setAddingSubtask(false)}>Cancel</button>
        </form>
      )}
      {subtasks.length > 0 && (
        <ul className="task-subtasks">
          {subtasks.map(subtask => (
            <li key={subtask.id}>
              <label><input type="checkbox" checked={Boolean(subtask.done)} onChange={() => taskActions.onToggleSubtask(task.id, subtask.id)} /> {subtask.title}</label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Modal({ label, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return undefined;
    if (!dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }
    return () => { try { dialog.close(); } catch { /* already closed */ } };
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-label={label}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === ref.current) onClose(); }}
    >
      <div className="modal-content">
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close"><AppIcon name="x" size={16} /></button>
        {children}
      </div>
    </dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

export function SearchResults({ query, state, onChoose }) {
  const q = (query || "").trim().toLowerCase();
  const results = useMemo(() => {
    if (!q) return [];
    const has = value => String(value || "").toLowerCase().includes(q);
    return [
      ...state.tasks.filter(t => has(t.title) || has(t.details) || (t.tags || []).some(has)).map(t => ({ type: "task", id: t.id, title: t.title, hint: statusLabel(t.status) })),
      ...state.projects.filter(p => has(p.name) || has(p.description)).map(p => ({ type: "project", id: p.id, title: p.name, hint: "Project" })),
      ...state.notes.filter(n => has(n.title) || has(n.body)).map(n => ({ type: "note", id: n.id, title: n.title, hint: "Note" })),
      ...(state.messages || []).filter(m => has(m.content)).map(m => ({ type: "message", id: m.id, title: m.content.slice(0, 80), hint: "Assistant chat" }))
    ].slice(0, 12);
  }, [q, state]);
  if (!q) return null;
  return (
    <div className="global-search-results" role="listbox" aria-label="Search results">
      {results.length === 0
        ? <p className="empty-state">No matches for “{query}”.</p>
        : results.map(item => (
          <button key={`${item.type}-${item.id}`} role="option" onClick={() => onChoose(item)}>
            <strong>{item.title}</strong>
            <small>{item.hint}</small>
          </button>
        ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */

export function Overview({ state, openCreate, navigate, taskActions, preferences, onOpenProject }) {
  const [quickTitle, setQuickTitle] = useState("");
  const [quickPriority, setQuickPriority] = useState("medium");
  const [quickProjectId, setQuickProjectId] = useState("");
  const [nextStepFilter, setNextStepFilter] = useState("all");

  const today = todayKey();
  const open = state.tasks.filter(task => task.status !== "done");
  const overdue = open.filter(task => task.dueDate && task.dueDate < today);
  const dueToday = open.filter(task => task.dueDate === today);
  const nextSteps = [...open].sort(byUrgency).slice(0, 8);
  const doneCount = state.tasks.length - open.length;
  const percent = state.tasks.length ? Math.round((doneCount / state.tasks.length) * 100) : 0;
  const totalEstimatedMinutes = open.reduce((acc, t) => acc + (Number(t.estimatedMinutes) || 0), 0);
  const workloadText = totalEstimatedMinutes >= 60
    ? `${Math.floor(totalEstimatedMinutes / 60)}h ${totalEstimatedMinutes % 60}m`
    : `${totalEstimatedMinutes}m`;
  const highPriority = open.filter(task => task.priority === "high").slice(0, 4);
  const suggestion = nextSteps[0];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const filteredNextSteps = useMemo(() => {
    if (nextStepFilter === "high") return nextSteps.filter(t => t.priority === "high");
    if (nextStepFilter === "today") return nextSteps.filter(t => t.dueDate === today);
    return nextSteps;
  }, [nextSteps, nextStepFilter, today]);

  function handleQuickCapture(e) {
    e.preventDefault();
    if (!quickTitle.trim() || !taskActions.onCreate) return;
    taskActions.onCreate({
      title: quickTitle.trim(),
      priority: quickPriority,
      projectId: quickProjectId,
      status: "todo"
    });
    setQuickTitle("");
  }

  const visible = new Set(preferences.visible);

  return (
    <div className="overview-studio">
      <div className="welcome-row">
        <div>
          <p className="eyebrow"><span className="eyebrow-line" /> Workspace Overview</p>
          <h1>{greeting}. <span className="headline-accent">Stay in flow.</span></h1>
          <p className="welcome-copy">
            {open.length} open {open.length === 1 ? "task" : "tasks"} across {state.projects.length} {state.projects.length === 1 ? "project" : "projects"}
            {overdue.length > 0 ? ` · ${overdue.length} overdue` : ""}.
          </p>
        </div>
        <div className="welcome-right-col">
          <div className="date-pill">
            <span className="date-icon" aria-hidden="true"><AppIcon name="calendar" size={15} /></span>
            <span><small>Today</small>{new Date().toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</span>
          </div>
          <button className="button button-secondary" onClick={() => navigate("dayPlan")}>
            <AppIcon name="sunrise" size={15} /> Plan day
          </button>
          <button className="button button-primary" onClick={() => openCreate("task")}>
            <AppIcon name="plus" size={15} /> New task
          </button>
        </div>
      </div>

      {(visible.has("stats") || visible.has("hero")) && (
        <div className="overview-kpi-bento">
          <div className="kpi-bento-card card-surface">
            <div className="kpi-bento-top">
              <span>Open Tasks</span>
              <span className="kpi-bento-icon tone-indigo"><AppIcon name="check-square" size={16} /></span>
            </div>
            <strong>{open.length}</strong>
            <small>{highPriority.length} high priority</small>
          </div>
          <div className="kpi-bento-card card-surface">
            <div className="kpi-bento-top">
              <span>Due Today</span>
              <span className={`kpi-bento-icon ${overdue.length > 0 ? "tone-rose" : "tone-amber"}`}><AppIcon name="clock" size={16} /></span>
            </div>
            <strong>{dueToday.length}</strong>
            <small>{overdue.length > 0 ? `${overdue.length} overdue need attention` : "Schedule on track"}</small>
          </div>
          <div className="kpi-bento-card card-surface">
            <div className="kpi-bento-top">
              <span>Focus Workload</span>
              <span className="kpi-bento-icon tone-cyan"><AppIcon name="timer" size={16} /></span>
            </div>
            <strong>{workloadText}</strong>
            <small>{state.projects.length} active {state.projects.length === 1 ? "project" : "projects"}</small>
          </div>
          <div className="kpi-bento-card card-surface">
            <div className="kpi-bento-top">
              <span>Completion</span>
              <span className="kpi-bento-icon tone-emerald"><AppIcon name="check-circle" size={16} /></span>
            </div>
            <strong>{percent}%</strong>
            <div className="progress-track kpi-mini-progress" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Tasks completed">
              <div style={{ width: `${percent}%` }} />
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleQuickCapture} className="overview-inline-capture card-surface">
        <span className="capture-icon" aria-hidden="true"><AppIcon name="zap" size={16} /></span>
        <input
          type="text"
          value={quickTitle}
          onChange={e => setQuickTitle(e.target.value)}
          placeholder="Quick capture a task (press Enter to save)…"
          aria-label="Quick capture task"
        />
        <select value={quickPriority} onChange={e => setQuickPriority(e.target.value)} aria-label="Priority">
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
        {state.projects.length > 0 && (
          <select value={quickProjectId} onChange={e => setQuickProjectId(e.target.value)} aria-label="Project">
            <option value="">No project</option>
            {state.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        )}
        <button type="submit" className="button button-primary">Add Task</button>
      </form>

      <div className="overview-grid">
        <div className="overview-main">
          {visible.has("tasks") && (
            <section className="section-block">
              <SectionHeading title="Next steps" count={open.length}>
                <div className="overview-task-filters">
                  {[["all", "All"], ["today", "Due today"], ["high", "High"]].map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      className={`filter-tab ${nextStepFilter === val ? "active" : ""}`}
                      onClick={() => setNextStepFilter(val)}
                    >
                      {val === "high" && <AppIcon name="zap" size={12} />} {lbl}
                    </button>
                  ))}
                  <button className="link-button" onClick={() => navigate("tasks")}>View all →</button>
                </div>
              </SectionHeading>
              {filteredNextSteps.length === 0
                ? <div className="card-surface"><Empty title="No tasks match this filter">Try selecting a different filter or add a task above.</Empty></div>
                : <div className="task-list card-surface">{filteredNextSteps.map(task => <TaskRow key={task.id} task={task} projects={state.projects} taskActions={taskActions} />)}</div>}
            </section>
          )}

          <ProductivityHeatmap tasks={state.tasks} activity={state.activity || []} />

          {visible.has("activity") && (
            <section className="section-block">
              <SectionHeading title="Recent activity"><button className="link-button" onClick={() => navigate("activity")}>View all</button></SectionHeading>
              {(state.activity || []).length === 0
                ? <div className="card-surface"><Empty title="No activity yet">Changes you make will show up here.</Empty></div>
                : <ul className="activity-list card-surface">{state.activity.slice(0, 5).map(item => <li className="activity-item" key={item.id}><span>{item.label}</span><small>{formatDateTime(item.createdAt)}</small></li>)}</ul>}
            </section>
          )}
        </div>

        <div className="overview-side">
          {visible.has("focus") && (
            <section className="focus-card card-surface">
              <div className="focus-card-header">
                <span className="focus-card-badge"><AppIcon name="timer" size={15} /> Ready to focus</span>
              </div>
              {suggestion ? (
                <>
                  <h3>{suggestion.title}</h3>
                  <p>Lock in for a dedicated 25-minute deep work session with ambient focus sound.</p>
                  <button className="button button-primary" onClick={() => navigate("focus")}>
                    Start focus session <AppIcon name="arrow-right" size={14} />
                  </button>
                </>
              ) : (
                <>
                  <h3>Clear runway</h3>
                  <p>Add a task to start a focused work sprint.</p>
                  <button className="button button-secondary" onClick={() => navigate("focus")}>Open focus timer</button>
                </>
              )}
            </section>
          )}

          <section className="stats-card card-surface">
            <SectionHeading title="Projects">
              <button className="link-button" onClick={() => openCreate("project")}>+ New</button>
            </SectionHeading>
            {state.projects.length === 0 ? (
              <p className="overview-muted-copy">No projects yet. Group related tasks and notes together.</p>
            ) : (
              <div className="overview-projects-mini">
                {state.projects.slice(0, 5).map(p => {
                  const own = state.tasks.filter(t => t.projectId === p.id);
                  const done = own.filter(t => t.status === "done").length;
                  const pct = own.length ? Math.round((done / own.length) * 100) : 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className="overview-project-row"
                      onClick={() => onOpenProject ? onOpenProject(p.id) : navigate("projects")}
                    >
                      <div className="overview-project-row-top">
                        <strong>{p.name}</strong>
                        <span>{done}/{own.length}</span>
                      </div>
                      <div className="progress-track"><div style={{ width: `${pct}%` }} /></div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {visible.has("insights") && highPriority.length > 0 && (
            <section className="insights-card card-surface">
              <SectionHeading title="High priority" count={highPriority.length} />
              <div className="overview-priority-list">
                {highPriority.map(task => (
                  <button key={task.id} type="button" className="overview-priority-item" onClick={() => taskActions.onEdit(task)}>
                    <span className="priority-dot-indicator" />
                    <span>{task.title}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Eisenhower Priority Matrix                                          */
/* ------------------------------------------------------------------ */

function EisenhowerMatrix({ tasks, projects, taskActions, openCreate }) {
  const today = todayKey();
  const twoDaysOut = addDays(today, 2);
  const [quickInputs, setQuickInputs] = useState({});
  const [dragOverQuad, setDragOverQuad] = useState(null);

  const quadrants = useMemo(() => {
    const openTasks = tasks.filter(t => t.status !== "done");

    const q1 = [];
    const q2 = [];
    const q3 = [];
    const q4 = [];

    openTasks.forEach(task => {
      const isUrgent = Boolean(task.dueDate && task.dueDate <= twoDaysOut) || isOverdue(task);
      const isImportant = task.priority === "high";

      if (isUrgent && isImportant) {
        q1.push(task);
      } else if (!isUrgent && isImportant) {
        q2.push(task);
      } else if (isUrgent && !isImportant) {
        q3.push(task);
      } else {
        q4.push(task);
      }
    });

    return [
      {
        id: "q1",
        num: "Q1",
        name: "Do First",
        subtitle: "Urgent & Important",
        desc: "Critical deadlines, urgent blockers & high impact",
        badgeClass: "matrix-badge-q1",
        icon: "flame",
        priority: "high",
        dueDate: today,
        tasks: q1
      },
      {
        id: "q2",
        num: "Q2",
        name: "Schedule",
        subtitle: "Not Urgent & Important",
        desc: "Strategic growth, deep work & proactive planning",
        badgeClass: "matrix-badge-q2",
        icon: "target",
        priority: "high",
        dueDate: addDays(today, 5),
        tasks: q2
      },
      {
        id: "q3",
        num: "Q3",
        name: "Delegate / Quick",
        subtitle: "Urgent & Not Important",
        desc: "Time-sensitive requests, routine tasks & errands",
        badgeClass: "matrix-badge-q3",
        icon: "zap",
        priority: "medium",
        dueDate: today,
        tasks: q3
      },
      {
        id: "q4",
        num: "Q4",
        name: "Don't Do / Backlog",
        subtitle: "Not Urgent & Not Important",
        desc: "Low-impact distractions & long-term backlog",
        badgeClass: "matrix-badge-q4",
        icon: "archive",
        priority: "low",
        dueDate: "",
        tasks: q4
      }
    ];
  }, [tasks, today, twoDaysOut]);

  function handleQuickAdd(quadrant, e) {
    e.preventDefault();
    const title = (quickInputs[quadrant.id] || "").trim();
    if (!title) return;

    if (taskActions.onCreate) {
      taskActions.onCreate({
        title,
        priority: quadrant.priority,
        dueDate: quadrant.dueDate,
        status: "todo"
      });
      triggerConfetti();
    } else if (openCreate) {
      openCreate("task", "", {
        title,
        priority: quadrant.priority,
        dueDate: quadrant.dueDate
      });
    }

    setQuickInputs(prev => ({ ...prev, [quadrant.id]: "" }));
  }

  function handleMoveToQuadrant(task, targetQuad) {
    if (!taskActions.onEdit) return;
    const updates = {
      ...task,
      priority: targetQuad.priority,
      dueDate: targetQuad.dueDate
    };
    taskActions.onEdit(updates);
  }

  function handleDragStart(e, taskId) {
    e.dataTransfer.setData("text/plain", taskId);
  }

  function handleDrop(e, targetQuad) {
    e.preventDefault();
    setDragOverQuad(null);
    const taskId = e.dataTransfer.getData("text/plain");
    if (!taskId) return;
    const task = tasks.find(t => t.id === taskId);
    if (task) {
      handleMoveToQuadrant(task, targetQuad);
    }
  }

  return (
    <div className="eisenhower-matrix-container">
      <div className="matrix-explainer card-surface">
        <div className="explainer-text">
          <strong>Eisenhower Decision Matrix</strong>
          <span>Categorize your workflow by urgency and importance to eliminate distraction and prioritize high-value outcomes.</span>
        </div>
        <div className="matrix-stats-pills">
          {quadrants.map(q => (
            <span key={q.id} className={`matrix-stat-pill ${q.badgeClass}`}>
              <AppIcon name={q.icon} size={13} /> {q.num}: {q.tasks.length}
            </span>
          ))}
        </div>
      </div>

      <div className="eisenhower-grid">
        {quadrants.map(q => (
          <div
            key={q.id}
            className={`matrix-quadrant card-surface ${q.id} ${dragOverQuad === q.id ? "drag-over" : ""}`}
            onDragOver={e => { e.preventDefault(); setDragOverQuad(q.id); }}
            onDragLeave={() => setDragOverQuad(null)}
            onDrop={e => handleDrop(e, q)}
          >
            <div className="quadrant-header">
              <div className="quadrant-title-group">
                <span className={`quadrant-icon quadrant-icon-${q.id}`}><AppIcon name={q.icon} size={18} /></span>
                <div>
                  <div className="quadrant-name-row">
                    <h3>{q.name}</h3>
                    <span className={`quadrant-badge ${q.badgeClass}`}>{q.num}</span>
                  </div>
                  <p className="quadrant-subtitle">{q.subtitle}</p>
                </div>
              </div>
              <span className="quadrant-count">{q.tasks.length}</span>
            </div>
            <p className="quadrant-desc">{q.desc}</p>

            <form onSubmit={e => handleQuickAdd(q, e)} className="matrix-inline-add">
              <input
                type="text"
                placeholder={`+ Add task to ${q.name}...`}
                value={quickInputs[q.id] || ""}
                onChange={e => setQuickInputs({ ...quickInputs, [q.id]: e.target.value })}
                className="matrix-add-input"
              />
              {Boolean(quickInputs[q.id]?.trim()) && (
                <button type="submit" className="button button-small button-primary">
                  Add
                </button>
              )}
            </form>

            <div className="matrix-tasks-list">
              {q.tasks.length === 0 ? (
                <div className="matrix-empty-slot">
                  <span>No tasks in this quadrant</span>
                </div>
              ) : (
                q.tasks.map(task => {
                  const done = task.status === "done";
                  return (
                    <div
                      key={task.id}
                      className="matrix-task-card"
                      draggable
                      onDragStart={e => handleDragStart(e, task.id)}
                    >
                      <div className="matrix-task-main">
                        <button
                          type="button"
                          className={`task-check ${done ? "checked" : ""}`}
                          onClick={() => {
                            taskActions.onToggle(task.id);
                            if (!done) triggerConfetti();
                          }}
                          aria-label={`Mark ${task.title} as done`}
                        >
                          {done ? <AppIcon name="check" size={12} strokeWidth={3} /> : ""}
                        </button>
                        <div className="matrix-task-copy">
                          <strong className={done ? "task-title-done" : ""}>{task.title}</strong>
                          <div className="matrix-task-meta">
                            {task.dueDate && (
                              <span className={`meta-due ${isOverdue(task) ? "overdue" : ""}`}>
                                <AppIcon name="calendar" size={11} /> {formatDate(task.dueDate)}
                              </span>
                            )}
                            {task.projectId && (
                              <span className="meta-project">
                                <AppIcon name="folder" size={11} /> {projectName(projects, task.projectId)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="matrix-task-actions">
                        <select
                          className="matrix-move-select"
                          value=""
                          onChange={e => {
                            const target = quadrants.find(item => item.id === e.target.value);
                            if (target) handleMoveToQuadrant(task, target);
                          }}
                          title="Move to another quadrant"
                        >
                          <option value="" disabled>Move ▾</option>
                          {quadrants.filter(item => item.id !== q.id).map(item => (
                            <option key={item.id} value={item.id}>
                              {item.num}: {item.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tasks                                                               */
/* ------------------------------------------------------------------ */

export function TasksPage({ tasks, projects, openCreate, taskActions, savedViews, onSaveView, onBulkUpdate, onBulkDelete }) {
  const [viewMode, setViewMode] = useState("list");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [sort, setSort] = useState("due");
  const [selected, setSelected] = useState(() => new Set());
  const allTags = useMemo(() => [...new Set(tasks.flatMap(task => task.tags || []))].sort(), [tasks]);

  const visible = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    const list = tasks.filter(task => {
      if (q && !`${task.title} ${task.details || ""} ${(task.tags || []).join(" ")}`.toLowerCase().includes(q)) return false;
      if (filters.status === "open" && task.status === "done") return false;
      if (!["all", "open"].includes(filters.status) && task.status !== filters.status) return false;
      if (filters.priority && task.priority !== filters.priority) return false;
      if (filters.projectId === "__unassigned__" && task.projectId) return false;
      if (filters.projectId && filters.projectId !== "__unassigned__" && task.projectId !== filters.projectId) return false;
      if (filters.tag && !(task.tags || []).includes(filters.tag)) return false;
      return true;
    });
    if (sort === "priority") return list.sort((a, b) => (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1) || byUrgency(a, b));
    if (sort === "created") return list.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    if (sort === "title") return list.sort((a, b) => a.title.localeCompare(b.title));
    return list.sort(byUrgency);
  }, [tasks, filters, sort]);

  const selectedIds = visible.filter(task => selected.has(task.id)).map(task => task.id);
  const setFilter = key => event => setFilters(current => ({ ...current, [key]: event.target.value }));
  const toggleSelect = id => setSelected(current => { const next = new Set(current); next.has(id) ? next.delete(id) : next.add(id); return next; });

  function bulk(changes) {
    if (!selectedIds.length) return;
    onBulkUpdate(selectedIds, changes);
    setSelected(new Set());
  }
  function saveCurrentView() {
    const name = window.prompt("Name this view");
    if (name && name.trim()) onSaveView([...savedViews, { id: makeId(), name: name.trim(), filters }]);
  }

  return (
    <>
      <PageIntro eyebrow="Tasks" title="My tasks" description={`${visible.length} of ${tasks.length} tasks shown.`}>
        <div className="task-view-switcher">
          <button
            type="button"
            className={`view-toggle-btn ${viewMode === "list" ? "active" : ""}`}
            onClick={() => setViewMode("list")}
          >
            <AppIcon name="list" size={14} /> List
          </button>
          <button
            type="button"
            className={`view-toggle-btn ${viewMode === "matrix" ? "active" : ""}`}
            onClick={() => setViewMode("matrix")}
          >
            <AppIcon name="layout-grid" size={14} /> Eisenhower Matrix
          </button>
        </div>
        <button className="button button-primary" onClick={() => openCreate("task")}>New task</button>
      </PageIntro>

      {viewMode === "matrix" ? (
        <EisenhowerMatrix
          tasks={visible}
          projects={projects}
          taskActions={taskActions}
          openCreate={openCreate}
        />
      ) : (
        <>
          <NaturalLanguageQuickAdd projects={projects} onAddTask={taskActions.onCreate || (taskData => openCreate("task", "", taskData))} />

          <div className="toolbar card-surface">
            <label className="search-field"><AppIcon name="search" size={16} className="search-svg-icon" /><input type="search" value={filters.query} onChange={setFilter("query")} placeholder="Filter tasks…" aria-label="Filter tasks" /></label>
            {[["all", "All"], ["open", "Open"], ...STATUSES].map(([value, label]) => (
              <button key={value} className={`filter-tab ${filters.status === value ? "active" : ""}`} onClick={() => setFilters(current => ({ ...current, status: value }))}>{label}</button>
            ))}
            <label className="sort-field">
              <select value={sort} onChange={event => setSort(event.target.value)} aria-label="Sort by">
                <option value="due">Sort: due date</option>
                <option value="priority">Sort: priority</option>
                <option value="created">Sort: newest</option>
                <option value="title">Sort: title</option>
              </select>
            </label>
          </div>
          <div className="toolbar-extra">
            <label className="sort-field">
              <select value={filters.projectId} onChange={setFilter("projectId")} aria-label="Project">
                <option value="">All projects</option>
                <option value="__unassigned__">No project</option>
                {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
              </select>
            </label>
            <label className="sort-field">
              <select value={filters.priority} onChange={setFilter("priority")} aria-label="Priority">
                <option value="">Any priority</option>
                {PRIORITIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            {allTags.length > 0 && (
              <label className="sort-field">
                <select value={filters.tag} onChange={setFilter("tag")} aria-label="Tag">
                  <option value="">Any tag</option>
                  {allTags.map(tag => <option key={tag} value={tag}>{tag}</option>)}
                </select>
              </label>
            )}
            <button className="link-button" onClick={() => setFilters(EMPTY_FILTERS)}>Clear filters</button>
            <button className="link-button" onClick={saveCurrentView}>Save this view</button>
            {savedViews.map(view => (
              <span className="saved-view" key={view.id}>
                <button className="filter-tab" onClick={() => setFilters({ ...EMPTY_FILTERS, ...view.filters })}>{view.name}</button>
                <button className="link-button" aria-label={`Delete view ${view.name}`} onClick={() => onSaveView(savedViews.filter(item => item.id !== view.id))}>×</button>
              </span>
            ))}
          </div>

          {selectedIds.length > 0 && (
            <div className="bulk-toolbar card-surface" role="region" aria-label="Bulk actions">
              <strong>{selectedIds.length} selected</strong>
              <select value="" onChange={event => event.target.value && bulk({ status: event.target.value })} aria-label="Set status">
                <option value="">Set status…</option>
                {STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <select value="" onChange={event => event.target.value && bulk({ priority: event.target.value })} aria-label="Set priority">
                <option value="">Set priority…</option>
                {PRIORITIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <select value="" onChange={event => event.target.value && bulk({ projectId: event.target.value })} aria-label="Move to project">
                <option value="">Move to project…</option>
                <option value="__unassigned__">No project</option>
                {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
              </select>
              <button className="button button-secondary" onClick={() => { onBulkDelete(selectedIds); setSelected(new Set()); }}>Delete selected</button>
              <button className="link-button" onClick={() => setSelected(new Set())}>Clear selection</button>
            </div>
          )}

          {visible.length === 0
            ? <div className="card-surface"><Empty title={tasks.length ? "No tasks match these filters" : "No tasks yet"}>{tasks.length ? "Try clearing a filter." : "Create your first task to get started."}</Empty></div>
            : <div className="task-list card-surface">{visible.map(task => <TaskRow key={task.id} task={task} projects={projects} taskActions={taskActions} selected={selected.has(task.id)} onSelect={toggleSelect} />)}</div>}
        </>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Kanban board                                                        */
/* ------------------------------------------------------------------ */

export function BoardPage({ tasks, projects, taskActions, openCreate }) {
  const [overColumn, setOverColumn] = useState("");
  const [draggingTaskId, setDraggingTaskId] = useState(null);
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [boardQuery, setBoardQuery] = useState("");
  const [addingColumn, setAddingColumn] = useState(null);
  const [newCardTitle, setNewCardTitle] = useState("");
  const [expandedCardId, setExpandedCardId] = useState(null);

  const filteredTasks = useMemo(() => {
    let list = tasks;
    if (priorityFilter !== "all") list = list.filter(t => t.priority === priorityFilter);
    if (boardQuery.trim()) {
      const q = boardQuery.trim().toLowerCase();
      list = list.filter(t => t.title.toLowerCase().includes(q) || (t.tags || []).some(tag => tag.toLowerCase().includes(q)));
    }
    return list;
  }, [tasks, priorityFilter, boardQuery]);

  function handleInlineCardSubmit(e, status) {
    e.preventDefault();
    if (!newCardTitle.trim()) {
      setAddingColumn(null);
      return;
    }
    if (taskActions.onCreate) {
      taskActions.onCreate({
        title: newCardTitle.trim(),
        status,
        priority: "medium"
      });
    }
    setNewCardTitle("");
    setAddingColumn(null);
  }

  return (
    <>
      <PageIntro eyebrow="Board" title="Kanban board" description="Drag cards between columns, or use the arrows.">
        <div className="board-top-actions">
          <div className="board-search-wrap">
            <input
              type="search"
              className="board-search-input"
              value={boardQuery}
              onChange={e => setBoardQuery(e.target.value)}
              placeholder="Search board cards…"
              aria-label="Search board cards"
            />
          </div>
          <div className="board-filter-group" role="group" aria-label="Filter board by priority">
            {[["all", "All"], ["high", "High"], ["medium", "Medium"], ["low", "Low"]].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                className={`filter-tab ${priorityFilter === val ? "active" : ""}`}
                onClick={() => setPriorityFilter(val)}
              >
                {val === "high" && <AppIcon name="zap" size={12} />} {lbl}
              </button>
            ))}
          </div>
          <button className="button button-primary" onClick={() => openCreate("task")}>New task</button>
        </div>
      </PageIntro>
      <div className="kanban-board">
        {STATUSES.map(([status, label], columnIndex) => {
          const column = filteredTasks.filter(task => task.status === status).sort(byUrgency);
          return (
            <section
              key={status}
              className={`kanban-column column-${status} ${overColumn === status ? "kanban-column-drop-target" : ""}`}
              aria-label={label}
              onDragOver={event => { event.preventDefault(); setOverColumn(status); }}
              onDragLeave={() => setOverColumn("")}
              onDrop={event => {
                event.preventDefault();
                setOverColumn("");
                const id = event.dataTransfer.getData("text/plain");
                if (id) {
                  taskActions.onStatus(id, status);
                  if (status === "done") {
                    triggerConfetti();
                  }
                }
              }}
            >
              <div className="kanban-column-heading">
                <div className="kanban-column-title-wrap">
                  <span className={`kanban-status-dot dot-${status}`} />
                  <h2>{label}</h2>
                  <span className="kanban-count-badge">{column.length}</span>
                </div>
                <button
                  className="kanban-add-button"
                  aria-label={`Add task to ${label}`}
                  title={`Add card to ${label}`}
                  onClick={() => {
                    setAddingColumn(current => current === status ? null : status);
                    setNewCardTitle("");
                  }}
                >
                  <AppIcon name="plus" size={15} />
                </button>
              </div>

              {addingColumn === status && (
                <form onSubmit={e => handleInlineCardSubmit(e, status)} className="kanban-inline-add-card">
                  <input
                    type="text"
                    value={newCardTitle}
                    onChange={e => setNewCardTitle(e.target.value)}
                    placeholder={`New task in ${label}…`}
                    autoFocus
                  />
                  <div className="inline-add-actions">
                    <button type="submit" className="button button-small button-primary">Add</button>
                    <button type="button" className="button button-small button-secondary" onClick={() => setAddingColumn(null)}>Cancel</button>
                  </div>
                </form>
              )}

              <div className="kanban-column-body">
                {column.length === 0 && (
                  <div className="kanban-empty-column"><span className="kanban-empty-icon" aria-hidden="true"><AppIcon name="columns" size={20} /></span><p>Nothing in {label.toLowerCase()}.</p></div>
                )}
                {column.map(task => {
                  const subtasks = task.subtasks || [];
                  const doneSubtasks = subtasks.filter(subtask => subtask.done).length;
                  const project = projectName(projects, task.projectId);
                  const level = PRIORITY_RANK[task.priority] === undefined ? "medium" : task.priority;
                  return (
                    <article
                      key={task.id}
                      className={`kanban-task priority-edge-${level} ${draggingTaskId === task.id ? "dragging" : ""}`}
                      draggable
                      onDragStart={event => {
                        event.dataTransfer.setData("text/plain", task.id);
                        setDraggingTaskId(task.id);
                      }}
                      onDragEnd={() => setDraggingTaskId(null)}
                    >
                      <div className="kanban-task-top">
                        <PriorityBadge
                          priority={task.priority}
                          onClick={taskActions.onCyclePriority ? () => taskActions.onCyclePriority(task.id) : undefined}
                          title="Click to cycle priority"
                        />
                        {task.dueDate && <small className={isOverdue(task) ? "task-waiting-note" : ""}>{formatDate(task.dueDate)}</small>}
                      </div>
                      <span className="kanban-task-title">{task.title}</span>
                      {project && <span className="kanban-task-project"><i className="task-project-dot" />{project}</span>}
                      {subtasks.length > 0 && (
                        <div className="kanban-subtask-progress">
                          <button
                            type="button"
                            className="kanban-subtask-toggle-btn"
                            onClick={() => setExpandedCardId(id => id === task.id ? null : task.id)}
                            title="Expand subtasks"
                          >
                            <span className="subtask-fraction">{doneSubtasks}/{subtasks.length} subtasks</span>
                            <span className="subtask-chevron"><AppIcon name={expandedCardId === task.id ? "chevron-up" : "chevron-down"} size={13} /></span>
                          </button>
                          <div className="kanban-subtask-bar"><div className="kanban-subtask-fill" style={{ width: `${(doneSubtasks / subtasks.length) * 100}%` }} /></div>
                          {expandedCardId === task.id && (
                            <ul className="kanban-card-subtask-list">
                              {subtasks.map(s => (
                                <li key={s.id}>
                                  <label>
                                    <input
                                      type="checkbox"
                                      checked={Boolean(s.done)}
                                      onChange={() => taskActions.onToggleSubtask(task.id, s.id)}
                                    />
                                    <span className={s.done ? "card-subtask-done" : ""}>{s.title}</span>
                                  </label>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                      {(task.tags || []).length > 0 && <div className="kanban-task-tags">{task.tags.map(tag => <span className="tag-chip" key={tag}>{tag}</span>)}</div>}
                      <div className="kanban-task-actions">
                        <button aria-label="Move left" disabled={columnIndex === 0} onClick={() => taskActions.onStatus(task.id, STATUSES[columnIndex - 1][0])}><AppIcon name="arrow-left" size={13} /></button>
                        {task.status !== "done" && (
                          <button
                            type="button"
                            className="kanban-btn-complete"
                            title="Mark done"
                            onClick={() => {
                              taskActions.onStatus(task.id, "done");
                              triggerConfetti();
                            }}
                          >
                            <AppIcon name="check" size={13} strokeWidth={2.5} />
                          </button>
                        )}
                        <button onClick={() => taskActions.onEdit(task)}>Edit</button>
                        <button aria-label="Move right" disabled={columnIndex === STATUSES.length - 1} onClick={() => taskActions.onStatus(task.id, STATUSES[columnIndex + 1][0])}><AppIcon name="arrow-right" size={13} /></button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Calendar                                                            */
/* ------------------------------------------------------------------ */

export function CalendarPage({ tasks, projects, onExportCalendar, openCreate, taskActions, onQuickCreate }) {
  const [cursor, setCursor] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1); });
  const [selected, setSelected] = useState(todayKey());
  const [filters, setFilters] = useState({ projectId: "", priority: "", status: "all" });
  const [quickTitle, setQuickTitle] = useState("");
  const [quickPriority, setQuickPriority] = useState("medium");
  const today = todayKey();

  const filtered = useMemo(() => tasks.filter(task => {
    if (filters.projectId && task.projectId !== filters.projectId) return false;
    if (filters.priority && task.priority !== filters.priority) return false;
    if (filters.status === "open" && task.status === "done") return false;
    if (filters.status === "done" && task.status !== "done") return false;
    return true;
  }), [tasks, filters]);

  const byDate = useMemo(() => {
    const map = new Map();
    filtered.forEach(task => { if (task.dueDate) map.set(task.dueDate, [...(map.get(task.dueDate) || []), task]); });
    return map;
  }, [filtered]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const offset = cursor.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((offset + daysInMonth) / 7) * 7 }, (_, index) => {
    const day = index - offset + 1;
    return day >= 1 && day <= daysInMonth ? todayKey(new Date(year, month, day)) : null;
  });

  const selectedTasks = (byDate.get(selected) || []).slice().sort(byUrgency);
  const selectedDone = selectedTasks.filter(task => task.status === "done").length;
  const selectedOverdue = selected < today ? selectedTasks.filter(task => task.status !== "done").length : 0;
  const hasFilters = Boolean(filters.projectId || filters.priority || filters.status !== "all");

  function selectDay(key) {
    setSelected(key);
    const date = parseKey(key);
    setCursor(new Date(date.getFullYear(), date.getMonth(), 1));
  }
  function submitQuick(event) {
    event.preventDefault();
    if (!quickTitle.trim()) return;
    onQuickCreate({ title: quickTitle, dueDate: selected, priority: quickPriority, projectId: filters.projectId });
    setQuickTitle("");
  }
  const onDropOn = key => event => {
    event.preventDefault();
    const id = event.dataTransfer.getData("text/plain");
    if (id) taskActions.onReschedule(id, key);
  };

  return (
    <>
      <PageIntro eyebrow="Calendar" title="Calendar" description="Drag a task onto a day to reschedule it.">
        <button className="button button-secondary" onClick={onExportCalendar}>Export .ics</button>
        <button className="button button-primary" onClick={() => openCreate("task", "", { dueDate: selected })}>New task</button>
      </PageIntro>

      <div className="calendar-filter-bar">
        <div className="calendar-filter-group">
          <label>Project
            <select value={filters.projectId} onChange={event => setFilters({ ...filters, projectId: event.target.value })}>
              <option value="">All</option>
              {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
            </select>
          </label>
          <label>Priority
            <select value={filters.priority} onChange={event => setFilters({ ...filters, priority: event.target.value })}>
              <option value="">Any</option>
              {PRIORITIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>Show
            <select value={filters.status} onChange={event => setFilters({ ...filters, status: event.target.value })}>
              <option value="all">All tasks</option>
              <option value="open">Open</option>
              <option value="done">Done</option>
            </select>
          </label>
        </div>
        {hasFilters && <button className="button button-secondary calendar-clear-filters" onClick={() => setFilters({ projectId: "", priority: "", status: "all" })}>Clear filters</button>}
      </div>

      <section className="calendar-card">
        <div className="calendar-heading">
          <button className="icon-button" aria-label="Previous month" onClick={() => setCursor(new Date(year, month - 1, 1))}><AppIcon name="chevron-left" size={16} /></button>
          <h2>{cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
          <button className="icon-button" aria-label="Next month" onClick={() => setCursor(new Date(year, month + 1, 1))}><AppIcon name="chevron-right" size={16} /></button>
          <button className="button calendar-today-button" onClick={() => selectDay(today)}>Today</button>
        </div>
        <div className="calendar-grid" role="grid">
          {WEEKDAYS.map(name => <div key={name} className="calendar-weekday" role="columnheader">{name}</div>)}
          {cells.map((key, index) => {
            if (key === null) {
              return <div key={`blank-${index}`} className="calendar-day calendar-blank"><div className="calendar-day-header"><button className="calendar-date-button" disabled aria-hidden="true" tabIndex={-1}>0</button></div></div>;
            }
            const items = byDate.get(key) || [];
            const open = items.filter(task => task.status !== "done");
            const hasOverdue = key < today && open.length > 0;
            const dots = [
              hasOverdue && "overdue",
              open.some(task => task.priority === "high") && "priority",
              open.some(task => task.scheduledAt) && "focus",
              items.length > 0 && open.length === 0 && "done"
            ].filter(Boolean);
            return (
              <div
                key={key}
                className={`calendar-day ${key === today ? "calendar-today" : ""} ${key === selected ? "calendar-day-selected" : ""} ${hasOverdue ? "calendar-day-has-overdue" : ""}`}
                onDragOver={event => event.preventDefault()}
                onDrop={onDropOn(key)}
              >
                <div className="calendar-day-header">
                  <button className="calendar-date-button" onClick={() => setSelected(key)} aria-label={`${formatDate(key)}, ${items.length} tasks`} aria-pressed={key === selected}>{Number(key.slice(8))}</button>
                  <span className="calendar-day-dots">{dots.map(dot => <i key={dot} className={`calendar-dot dot-${dot}`} />)}</span>
                </div>
                {items.slice(0, 3).map(task => (
                  <button
                    key={task.id}
                    className={`calendar-task ${task.scheduledAt ? "calendar-time-block" : ""} ${task.status === "done" ? "calendar-task-done" : ""}`}
                    draggable
                    onDragStart={event => event.dataTransfer.setData("text/plain", task.id)}
                    onClick={() => taskActions.onEdit(task)}
                    title={task.title}
                  >{task.scheduledAt ? `${formatTime(task.scheduledAt)} ` : ""}{task.title}</button>
                ))}
                {items.length > 3 && <span className="calendar-more-count">+{items.length - 3} more</span>}
              </div>
            );
          })}
        </div>
      </section>

      <section className="calendar-selected-day">
        <div className="calendar-day-heading">
          <div>
            <p className="eyebrow">{selected === today ? "Today" : "Selected day"}</p>
            <div className="calendar-day-title-row">
              <h2>{formatLongDate(selected)}</h2>
              <div className="calendar-day-nav-buttons">
                <button className="button button-small button-secondary" onClick={() => selectDay(today)}>Today</button>
                <button className="button button-small button-secondary" onClick={() => selectDay(addDays(selected, -1))}>‹ Prev day</button>
                <button className="button button-small button-secondary" onClick={() => selectDay(addDays(selected, 1))}>Next day ›</button>
                <button className="button button-small button-secondary" onClick={() => selectDay(addDays(selected, 7))}>+1 Week</button>
              </div>
            </div>
          </div>
        </div>

        <div className="calendar-day-metrics">
          <div className="calendar-metric"><span className="metric-label">Tasks</span><span className="metric-val">{selectedTasks.length}</span></div>
          <div className="calendar-metric">
            <span className="metric-label">Done</span>
            <div className="metric-progress-wrap">
              <div className="progress-bar-container"><div className="progress-bar-fill" style={{ width: `${selectedTasks.length ? (selectedDone / selectedTasks.length) * 100 : 0}%` }} /></div>
              <span className="metric-val">{selectedDone}/{selectedTasks.length}</span>
            </div>
          </div>
          {selectedOverdue > 0 && <div className="calendar-metric calendar-metric-overdue"><span className="metric-label">Overdue</span><span className="metric-val">{selectedOverdue}</span></div>}
        </div>

        <form className="calendar-quick-add" onSubmit={submitQuick}>
          <input value={quickTitle} onChange={event => setQuickTitle(event.target.value)} placeholder={`Add a task for ${formatDate(selected)}…`} aria-label="Quick add a task" />
          <select value={quickPriority} onChange={event => setQuickPriority(event.target.value)} aria-label="Priority">
            {PRIORITIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <button className="button button-primary" type="submit">Add task</button>
        </form>

        {selectedTasks.length === 0
          ? <div className="calendar-day-empty"><Empty title="Nothing scheduled">Add a task above, or drag one onto this day.</Empty></div>
          : (
            <div className="calendar-selected-tasks">
              {selectedTasks.map(task => (
                <TaskRow
                  key={task.id}
                  task={task}
                  projects={projects}
                  taskActions={taskActions}
                  extra={task.status !== "done" && <button className="row-reschedule" onClick={() => taskActions.onReschedule(task.id, addDays(task.dueDate || selected, 1))} title="Move to the next day">+1d</button>}
                />
              ))}
            </div>
          )}
      </section>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Focus timer                                                         */
/* ------------------------------------------------------------------ */

export function FocusPage({ tasks, timer, onStart, onPause, onReset, onTaskChange, onCompleteTask }) {
  const [ambientSound, setAmbientSound] = useState("off");
  const [soundVolume, setSoundVolume] = useState(0.4);
  const [zenMode, setZenMode] = useState(false);
  const [sessionCount, setSessionCount] = useState(() => Number(localStorage.getItem("nexaflow-focus-sessions-count") || 0));

  useEffect(() => {
    return () => {
      soundEngine.stop();
    };
  }, []);

  function handleSoundSelect(type) {
    setAmbientSound(type);
    soundEngine.start(type);
  }

  function handleVolumeChange(e) {
    const val = parseFloat(e.target.value);
    setSoundVolume(val);
    soundEngine.setVolume(val);
  }

  const open = tasks.filter(task => task.status !== "done");
  const total = Math.max(1, timer.duration * 60);
  const remaining = Math.max(0, timer.remaining);
  const percent = Math.round(((total - remaining) / total) * 100);
  const clock = `${pad(Math.floor(remaining / 60))}:${pad(remaining % 60)}`;
  const task = tasks.find(item => item.id === timer.taskId);
  const state = timer.running ? "FOCUSING" : remaining === 0 ? "COMPLETE" : remaining < total ? "PAUSED" : "READY";

  function handleCompleteAndNext() {
    if (!task) return;
    onCompleteTask(task.id);
    triggerConfetti();
    const nextTask = open.find(item => item.id !== task.id);
    if (nextTask) {
      onTaskChange(nextTask.id);
    } else {
      onTaskChange("");
    }
    const newCount = sessionCount + 1;
    setSessionCount(newCount);
    localStorage.setItem("nexaflow-focus-sessions-count", String(newCount));
  }

  return (
    <>
      <PageIntro eyebrow="Focus" title="Focus timer" description="One task, one block of time.">
        <button
          type="button"
          className="button button-secondary zen-mode-btn"
          onClick={() => setZenMode(z => !z)}
          title="Toggle distraction-free zen mode"
        >
          <AppIcon name={zenMode ? "x" : "maximize"} size={14} />
          {zenMode ? "Exit Zen Mode" : "Zen Mode"}
        </button>
      </PageIntro>

      <div className="focus-session-stats">
        <span className="stats-pill"><AppIcon name="flame" size={14} /> <strong>{sessionCount}</strong> sessions completed today</span>
        {task && <span className="stats-pill stats-task-pill"><AppIcon name="target" size={14} /> Focus target: <strong>{task.title}</strong></span>}
      </div>

      <section className={`focus-timer-card ${zenMode ? "zen-mode-active" : ""}`}>
        {zenMode && (
          <button
            type="button"
            className="zen-close-button"
            onClick={() => setZenMode(false)}
            aria-label="Exit Zen Mode"
          >
            <AppIcon name="x" size={14} /> Exit Zen
          </button>
        )}
        <div className={`timer-ring ${timer.running ? "timer-running" : ""}`} style={{ "--timer-progress": `${percent}%` }} role="timer" aria-label={`${clock} remaining`}>
          <div className="timer-ring-inner">
            <span className="timer-digits">{clock}</span>
            <span className="timer-status-text">{state}</span>
          </div>
        </div>
        <h2 className="focus-heading">{task ? task.title : "Pick a task, or just start"}</h2>
        {task && (
          <div className="focus-task-details-ribbon">
            {task.dueDate && <span className="focus-due-badge">Due {formatDate(task.dueDate)}</span>}
            <PriorityBadge priority={task.priority} />
            {task.status !== "done" && (
              <button
                className="button button-primary focus-complete-btn"
                onClick={handleCompleteAndNext}
                title="Mark this task done and focus on next"
              >
                <AppIcon name="check" size={14} /> Mark done &amp; next
              </button>
            )}
          </div>
        )}
        <label className="focus-task-select">
          <select value={timer.taskId || ""} onChange={event => onTaskChange(event.target.value)} aria-label="Task to focus on">
            <option value="">No specific task</option>
            {open.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            {task && task.status === "done" && <option value={task.id}>{task.title} (done)</option>}
          </select>
        </label>
        <div className="focus-duration" role="group" aria-label="Session length">
          {[15, 25, 45, 60].map(minutes => (
            <button key={minutes} className={timer.duration === minutes ? "active" : ""} aria-pressed={timer.duration === minutes} onClick={() => onReset(minutes)}>{minutes} min</button>
          ))}
          <button className={`break-button ${timer.duration === 5 ? "active" : ""}`} aria-pressed={timer.duration === 5} onClick={() => onReset(5)}>5 min break</button>
          <button className={`break-button ${timer.duration === 15 ? "active" : ""}`} aria-pressed={timer.duration === 15} onClick={() => onReset(15)}>15 min break</button>
        </div>
        <div className="focus-ambient-section">
          <div className="ambient-header">
            <span className="ambient-title"><AppIcon name="headphones" size={15} /> Ambient Focus Sound</span>
            {ambientSound !== "off" && (
              <label className="ambient-vol-label">
                <span>Vol</span>
                <input type="range" min="0" max="1" step="0.05" value={soundVolume} onChange={handleVolumeChange} aria-label="Ambient volume" />
              </label>
            )}
          </div>
          <div className="ambient-buttons">
            {[
              ["off", "volume-x", "Off"],
              ["rain", "cloud-rain", "Rain"],
              ["brown", "coffee", "Brown Noise"],
              ["drone", "wind", "Zen Drone"],
              ["campfire", "flame", "Campfire"],
              ["stream", "waves", "Stream"],
              ["forest", "trees", "Forest Birds"]
            ].map(([type, icon, label]) => (
              <button
                key={type}
                className={`ambient-btn ${ambientSound === type ? "active" : ""}`}
                onClick={() => handleSoundSelect(type)}
                type="button"
              >
                <AppIcon name={icon} size={14} /> {label}
              </button>
            ))}
          </div>
        </div>
        <div className="focus-controls">
          {timer.running
            ? <button className="button button-secondary" onClick={onPause}>Pause</button>
            : <button className="button button-primary focus-main-btn" onClick={onStart} disabled={remaining === 0}>{remaining < total ? "Resume" : "Start focus"}</button>}
          <button className="button button-secondary" onClick={() => onReset()}>Reset</button>
        </div>
      </section>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Activity                                                            */
/* ------------------------------------------------------------------ */

export function ActivityPage({ items }) {
  return (
    <>
      <PageIntro eyebrow="Activity" title="Activity history" description="The latest changes in this workspace." />
      {items.length === 0
        ? <div className="card-surface"><Empty title="No activity yet">Create or complete something and it will appear here.</Empty></div>
        : (
          <ActivityListInteractive items={items} />
        )}
    </>
  );
}

function ActivityListInteractive({ items }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    let list = items;
    if (filter !== "all") {
      list = list.filter(item => {
        const text = (item.label || "").toLowerCase();
        if (filter === "tasks") return text.includes("task");
        if (filter === "projects") return text.includes("project");
        if (filter === "notes") return text.includes("note");
        if (filter === "goals") return text.includes("goal");
        return true;
      });
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(item => (item.label || "").toLowerCase().includes(q));
    }
    return list;
  }, [items, filter, search]);

  return (
    <>
      <div className="toolbar card-surface">
        <label className="search-field">
          <AppIcon name="search" size={16} className="search-svg-icon" />
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search activity log…"
            aria-label="Search activity"
          />
        </label>
        <div className="board-filter-group" role="group" aria-label="Filter activity by type">
          {[["all", "All"], ["tasks", "Tasks"], ["projects", "Projects"], ["notes", "Notes"], ["goals", "Goals"]].map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              className={`filter-tab ${filter === val ? "active" : ""}`}
              onClick={() => setFilter(val)}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>
      {filtered.length === 0
        ? <div className="card-surface"><Empty title="No activity matches your search" /></div>
        : <ul className="activity-list card-surface">{filtered.map(item => <li className="activity-item" key={item.id}><span>{item.label}</span><small>{formatDateTime(item.createdAt)}</small></li>)}</ul>}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

export function ProjectsPage({ projects, tasks, openCreate, onDelete, onEdit, onOpen }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const filtered = useMemo(() => {
    let list = projects;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(p => (p.name || "").toLowerCase().includes(q) || (p.description || "").toLowerCase().includes(q) || (p.folder || "").toLowerCase().includes(q));
    }
    if (filter === "active") {
      list = list.filter(p => tasks.some(t => t.projectId === p.id && t.status !== "done"));
    } else if (filter === "overdue") {
      list = list.filter(p => tasks.some(t => t.projectId === p.id && isOverdue(t)));
    } else if (filter === "completed") {
      list = list.filter(p => {
        const own = tasks.filter(t => t.projectId === p.id);
        return own.length > 0 && own.every(t => t.status === "done");
      });
    }
    return list;
  }, [projects, tasks, search, filter]);

  return (
    <>
      <PageIntro eyebrow="Projects" title="Projects" description={`${projects.length} ${projects.length === 1 ? "project" : "projects"} in this workspace.`}>
        <button className="button button-primary" onClick={() => openCreate("project")}>New project</button>
      </PageIntro>
      <div className="toolbar card-surface">
        <label className="search-field">
          <AppIcon name="search" size={16} className="search-svg-icon" />
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search projects…"
            aria-label="Search projects"
          />
        </label>
        <div className="board-filter-group" role="group" aria-label="Filter projects">
          {[["all", "All"], ["active", "Active"], ["overdue", "Has Overdue"], ["completed", "Completed"]].map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              className={`filter-tab ${filter === val ? "active" : ""}`}
              onClick={() => setFilter(val)}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>
      {filtered.length === 0
        ? <div className="card-surface"><Empty title={projects.length ? "No projects match your filter" : "No projects yet"}>{projects.length ? "" : "Projects group related tasks, notes and goals."}</Empty></div>
        : (
          <div className="project-grid">
            {filtered.map((project, index) => {
              const own = tasks.filter(task => task.projectId === project.id);
              const done = own.filter(task => task.status === "done").length;
              const late = own.filter(isOverdue).length;
              const percent = own.length ? Math.round((done / own.length) * 100) : 0;
              return (
                <article key={project.id} className={`project-card project-${PROJECT_TONES[index % PROJECT_TONES.length]}`}>
                  <span className="project-symbol" aria-hidden="true"><AppIcon name="folder" size={18} /></span>
                  <h2><button className="link-button" onClick={() => onOpen(project.id)}>{project.name}</button></h2>
                  {project.folder && <small>{project.folder}</small>}
                  {project.description && <p>{project.description}</p>}
                  <div className="progress-track" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={`${project.name} progress`}><div style={{ width: `${percent}%` }} /></div>
                  <span className={`project-health ${late ? "project-health-risk" : ""}`}>{late ? `${late} overdue` : "On track"}<small>{done} of {own.length} tasks done ({percent}%)</small></span>
                  {(project.tags || []).length > 0 && <div className="task-badges">{project.tags.map(tag => <span className="tag-chip" key={tag}>{tag}</span>)}</div>}
                  <div className="task-row-actions">
                    <button className="row-subtask-trigger" title="Add task to this project" onClick={() => openCreate("task", project.id)}>+ Task</button>
                    <button className="row-edit" onClick={() => onOpen(project.id)}>Open</button>
                    <button className="row-edit" onClick={() => onEdit(project)}>Edit</button>
                    <button className="row-delete" onClick={() => onDelete(project.id)}>Delete</button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
    </>
  );
}

export function ProjectDetailPage({ project, tasks, notes, activity, openCreate, onEdit, onBack, taskActions, noteActions }) {
  const [inlineTaskTitle, setInlineTaskTitle] = useState("");
  const [taskFilter, setTaskFilter] = useState("all");

  if (!project) {
    return <div className="card-surface"><Empty title="Project not found">It may have been deleted. <button className="link-button" onClick={onBack}>Back to projects</button></Empty></div>;
  }
  const ownTasks = tasks.filter(task => task.projectId === project.id).sort(byUrgency);
  const ownNotes = notes.filter(note => note.projectId === project.id);
  const ownActivity = activity.filter(item => item.projectId === project.id).slice(0, 8);

  const filteredTasks = useMemo(() => {
    if (taskFilter === "open") return ownTasks.filter(t => t.status !== "done");
    if (taskFilter === "done") return ownTasks.filter(t => t.status === "done");
    return ownTasks;
  }, [ownTasks, taskFilter]);

  function handleAddInlineTask(e) {
    e.preventDefault();
    if (!inlineTaskTitle.trim() || !taskActions.onCreate) return;
    taskActions.onCreate({
      title: inlineTaskTitle.trim(),
      projectId: project.id,
      status: "todo",
      priority: "medium"
    });
    setInlineTaskTitle("");
  }

  return (
    <>
      <PageIntro eyebrow={project.folder || "Project"} title={project.name} description={project.description || "No description yet."}>
        <button className="button button-secondary" onClick={onBack}>All projects</button>
        <button className="button button-secondary" onClick={() => onEdit(project)}>Edit project</button>
      </PageIntro>

      <form onSubmit={handleAddInlineTask} className="overview-inline-capture card-surface">
        <span className="capture-icon" aria-hidden="true"><AppIcon name="plus" size={16} /></span>
        <input
          type="text"
          value={inlineTaskTitle}
          onChange={e => setInlineTaskTitle(e.target.value)}
          placeholder={`Quick add a task to ${project.name} (press Enter)…`}
          aria-label="Quick add task"
        />
        <button type="submit" className="button button-primary">Add Task</button>
      </form>

      <section className="section-block">
        <SectionHeading title="Tasks" count={ownTasks.length}>
          <div className="board-filter-group" role="group" aria-label="Filter project tasks">
            {[["all", `All (${ownTasks.length})`], ["open", `Open (${ownTasks.filter(t => t.status !== "done").length})`], ["done", `Done (${ownTasks.filter(t => t.status === "done").length})`]].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                className={`filter-tab ${taskFilter === val ? "active" : ""}`}
                onClick={() => setTaskFilter(val)}
              >
                {lbl}
              </button>
            ))}
          </div>
          <button className="button button-primary" onClick={() => openCreate("task", project.id)}>Add task</button>
        </SectionHeading>
        {filteredTasks.length === 0
          ? <div className="card-surface"><Empty title="No tasks match this filter" /></div>
          : <div className="task-list card-surface">{filteredTasks.map(task => <TaskRow key={task.id} task={task} projects={[project]} taskActions={taskActions} />)}</div>}
      </section>
      <section className="section-block">
        <SectionHeading title="Notes" count={ownNotes.length}>
          <button className="button button-secondary" onClick={() => openCreate("note", project.id)}>Add note</button>
        </SectionHeading>
        {ownNotes.length === 0
          ? <div className="card-surface"><Empty title="No notes in this project" /></div>
          : (
            <div className="note-grid">
              {ownNotes.map(note => (
                <article key={note.id} className="note-card">
                  <span className="note-symbol" aria-hidden="true"><AppIcon name="file-text" size={16} /></span>
                  <h2>{note.title}</h2>
                  <p>{note.body}</p>
                  <div className="task-row-actions">
                    <button className="row-edit" onClick={() => noteActions.onEdit(note)}>Edit</button>
                    <button className="row-delete" onClick={() => noteActions.onDelete(note.id)}>Delete</button>
                  </div>
                </article>
              ))}
            </div>
          )}
      </section>
      {ownActivity.length > 0 && (
        <section className="section-block">
          <SectionHeading title="Recent activity" />
          <ul className="activity-list card-surface">{ownActivity.map(item => <li className="activity-item" key={item.id}><span>{item.label}</span><small>{formatDateTime(item.createdAt)}</small></li>)}</ul>
        </section>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Assistant                                                           */
/* ------------------------------------------------------------------ */

const SUGGESTED_PROMPTS = [
  ["plan", "Plan my day around what is due and high priority."],
  ["chat", "What should I work on first?"],
  ["summarize", "Summarize what I got done this week."]
];

export function AssistantPage({ messages, aiConfigured, syncMode, onSend, onClear, navigate, focusMessageId }) {
  const [draft, setDraft] = useState("");
  const [mode, setMode] = useState("chat");
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    if (focusMessageId) document.getElementById(`message-${focusMessageId}`)?.scrollIntoView({ block: "center" });
    else endRef.current?.scrollIntoView?.({ block: "end" });
  }, [messages.length, focusMessageId]);

  async function send(prompt, sendMode) {
    const text = prompt.trim();
    if (!text || sending) return;
    setSending(true);
    setDraft("");
    try { await onSend(text, sendMode); } finally { setSending(false); }
  }

  return (
    <>
      <PageIntro eyebrow="Assistant" title="AI assistant" description="Ask for a plan, a summary, or a next step.">
        <button className="button button-secondary" onClick={onClear} disabled={!messages.length}>Clear chat</button>
      </PageIntro>
      <div className="assistant-layout">
        <section className="chat-card">
          <div className="chat-topline">
            <span className="assistant-avatar" aria-hidden="true"><AppIcon name="sparkles" size={16} /></span>
            <strong>NexaFlow assistant</strong>
            <span className="assistant-badge">{aiConfigured ? "Connected" : "Not connected"}</span>
          </div>
          {!aiConfigured && (
            <p className="empty-state">
              {syncMode === "local"
                ? <>No AI provider is connected yet. <button className="link-button" onClick={() => navigate("settings")}>Open Settings</button> to see how to add an API key.</>
                : <>The assistant runs through the local server, which isn’t used in {syncMode} mode.</>}
            </p>
          )}
          <div className="chat-messages" aria-live="polite">
            {messages.length === 0 && <Empty title="Start a conversation">Try one of the suggestions, or type your own message.</Empty>}
            {messages.map(message => (
              <div key={message.id} id={`message-${message.id}`} className={`message message-${message.role}`}>
                <div className="message-bubble">{message.content}</div>
              </div>
            ))}
            {sending && <div className="message message-assistant"><div className="message-bubble">Thinking…</div></div>}
            <div ref={endRef} />
          </div>
          <form className="chat-form" onSubmit={event => { event.preventDefault(); send(draft, mode); }}>
            <select value={mode} onChange={event => setMode(event.target.value)} aria-label="Assistant mode">
              <option value="chat">Ask</option>
              <option value="plan">Plan</option>
              <option value="summarize">Summarize</option>
            </select>
            <textarea value={draft} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) send(draft, mode); }} rows={2} placeholder="Message the assistant…" aria-label="Message" />
            <button className="button button-primary" type="submit" disabled={sending || !draft.trim()}>Send</button>
          </form>
        </section>
        <aside className="assistant-side-card">
          <h2>Try asking</h2>
          {SUGGESTED_PROMPTS.map(([promptMode, text]) => (
            <button key={text} className="button button-secondary" disabled={sending} onClick={() => send(text, promptMode)}>{text}</button>
          ))}
        </aside>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Notes                                                               */
/* ------------------------------------------------------------------ */

export function NotesPage({ notes, projects, tasks, openCreate, onDelete, onEdit }) {
  const [query, setQuery] = useState("");
  const [selectedProject, setSelectedProject] = useState("all");
  const [pinnedIds, setPinnedIds] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem("nexaflow-pinned-notes") || "[]"));
    } catch {
      return new Set();
    }
  });
  const [copiedId, setCopiedId] = useState(null);
  const [copyError, setCopyError] = useState("");

  function togglePin(id) {
    const next = new Set(pinnedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    try {
      localStorage.setItem("nexaflow-pinned-notes", JSON.stringify([...next]));
      setPinnedIds(next);
      setCopyError("");
    } catch (error) {
      setCopyError(`Could not save this note's pin state: ${error.message}`);
    }
  }

  async function handleCopy(note) {
    const textToCopy = `${note.title}\n\n${note.body || ""}`.trim();
    try {
      setCopyError("");
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard access is unavailable in this browser.");
      await navigator.clipboard.writeText(textToCopy);
      setCopyError("");
      setCopiedId(note.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (error) {
      setCopyError(`Could not copy the note: ${error.message}`);
    }
  }

  const q = query.trim().toLowerCase();
  const visible = useMemo(() => {
    return notes
      .filter(note => {
        if (selectedProject !== "all" && note.projectId !== selectedProject) return false;
        if (q && !`${note.title} ${note.body || ""}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const aPinned = pinnedIds.has(a.id) ? 1 : 0;
        const bPinned = pinnedIds.has(b.id) ? 1 : 0;
        if (bPinned !== aPinned) return bPinned - aPinned;
        return String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || ""));
      });
  }, [notes, q, selectedProject, pinnedIds]);

  return (
    <>
      <PageIntro eyebrow="Notes" title="Notes" description={`${notes.length} ${notes.length === 1 ? "note" : "notes"} saved.`}>
        <button className="button button-primary" onClick={() => openCreate("note")}>New note</button>
      </PageIntro>
      <div className="toolbar card-surface">
        <label className="search-field">
          <AppIcon name="search" size={16} className="search-svg-icon" />
          <input
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search notes…"
            aria-label="Search notes"
          />
        </label>
        {projects.length > 0 && (
          <div className="board-filter-group" role="group" aria-label="Filter notes by project">
            <button
              type="button"
              className={`filter-tab ${selectedProject === "all" ? "active" : ""}`}
              onClick={() => setSelectedProject("all")}
            >
              All projects
            </button>
            {projects.map(p => (
              <button
                key={p.id}
                type="button"
                className={`filter-tab ${selectedProject === p.id ? "active" : ""}`}
                onClick={() => setSelectedProject(p.id)}
              >
                {p.name}
              </button>
            ))}
          </div>
        )}
      </div>
      {copyError && <p className="connection-banner" role="alert">{copyError}</p>}
      {visible.length === 0
        ? <div className="card-surface"><Empty title={notes.length ? "No notes match your search" : "No notes yet"}>{notes.length ? "" : "Capture a thought and link it to a project or task."}</Empty></div>
        : (
          <div className="note-grid">
            {visible.map(note => {
              const linked = (note.relatedTaskIds || []).map(id => tasks.find(task => task.id === id)).filter(Boolean);
              const isPinned = pinnedIds.has(note.id);
              const wordCount = (note.body || "").split(/\s+/).filter(Boolean).length;
              return (
                <article key={note.id} className={`note-card ${isPinned ? "note-card-pinned" : ""}`}>
                  <div className="note-card-top-bar">
                    <span className="note-symbol" aria-hidden="true"><AppIcon name="file-text" size={16} /></span>
                    <button
                      type="button"
                      className={`note-pin-btn ${isPinned ? "pinned" : ""}`}
                      onClick={() => togglePin(note.id)}
                      title={isPinned ? "Unpin note" : "Pin note to top"}
                    >
                      <AppIcon name="pin" size={12} /> {isPinned ? "Pinned" : "Pin"}
                    </button>
                  </div>
                  <h2>{note.title}</h2>
                  {projectName(projects, note.projectId) && <small className="note-project-chip">{projectName(projects, note.projectId)}</small>}
                  <div className="note-card-markdown">
                    <MarkdownViewer content={(note.body || "").length > 250 ? `${note.body.slice(0, 250)}…` : note.body} />
                  </div>
                  {linked.length > 0 && <div className="task-badges">{linked.map(task => <span className="tag-chip" key={task.id}>{task.title}</span>)}</div>}
                  <div className="note-card-footer">
                    <small>Updated {formatDateTime(note.updatedAt || note.createdAt)} · {wordCount} words</small>
                  </div>
                  <div className="task-row-actions">
                    <button
                      type="button"
                      className="row-copy-btn"
                      onClick={() => handleCopy(note)}
                      title="Copy note text"
                    >
                      <AppIcon name={copiedId === note.id ? "check" : "copy"} size={12} /> {copiedId === note.id ? "Copied!" : "Copy"}
                    </button>
                    <button className="row-edit" onClick={() => onEdit(note)}>Edit</button>
                    <button className="row-delete" onClick={() => onDelete(note.id)}>Delete</button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export function SettingsPage({
  aiConfigured, aiModel, dataFile, state, darkMode, onToggleTheme, onImport, onEnableNotifications, onRemoveSamples,
  overviewPreferences, onUpdateOverview, syncSettings, syncSession, syncStatus, onUseLocal, onConnectSupabase, onConnectSelfHosted, onSignOutSupabase
}) {
  const [message, setMessage] = useState("");
  const [importMode, setImportMode] = useState("merge");
  // NOTE: these field names must match what sync.js reads from the settings object.
  const [supabase, setSupabase] = useState({ supabaseUrl: syncSettings.supabaseUrl || "", supabaseAnonKey: syncSettings.supabaseAnonKey || "" });
  const [selfHosted, setSelfHosted] = useState({
    selfHostedUrl: syncSettings.selfHostedUrl || syncSettings.serverUrl || "",
    selfHostedToken: syncSettings.selfHostedToken || syncSettings.serverToken || ""
  });
  const [account, setAccount] = useState({ email: "", password: "", accountAction: "sign-in", workspaceAction: "load" });
  const [busy, setBusy] = useState(false);
  const hasSamples = [...state.projects, ...state.tasks, ...state.notes].some(item => item.sampleData);

  async function run(action) {
    setBusy(true);
    setMessage("");
    try { setMessage((await action()) || ""); } catch (error) { setMessage(error.message); } finally { setBusy(false); }
  }
  async function handleImport(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    await run(async () => {
      let parsed;
      try { parsed = JSON.parse(await file.text()); } catch { throw new Error("That file is not valid JSON."); }
      await onImport(parsed, importMode);
      return "";
    });
  }
  async function handleNotifications() {
    try {
      const result = await onEnableNotifications();
      setMessage(result === "granted" ? "Browser reminders are on." : result === "unavailable" ? "Browser notifications need a secure (https or localhost) page and a supported browser." : "Browser reminders were not allowed. You can change this in your browser's site settings.");
    } catch (error) {
      setMessage(`Could not enable browser reminders: ${error.message}`);
    }
  }
  function moveSection(id, direction) {
    const order = [...overviewPreferences.order];
    const from = order.indexOf(id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= order.length) return;
    [order[from], order[to]] = [order[to], order[from]];
    onUpdateOverview({ ...overviewPreferences, order });
  }
  function toggleSection(id) {
    const visible = overviewPreferences.visible.includes(id) ? overviewPreferences.visible.filter(item => item !== id) : [...overviewPreferences.visible, id];
    onUpdateOverview({ ...overviewPreferences, visible });
  }

  return (
    <>
      <PageIntro eyebrow="Settings" title="Settings" description="Appearance, data, sync and reminders." />
      {message && <p className="connection-banner" role="status">{message}</p>}
      <div className="settings-grid">
        <section className="settings-card">
          <span className="settings-icon" aria-hidden="true"><AppIcon name={darkMode ? "moon" : "sun"} size={18} /></span>
          <h2>Appearance</h2>
          <label className="checkbox-field"><input type="checkbox" checked={darkMode} onChange={onToggleTheme} /> Dark mode</label>
        </section>

        <section className="settings-card">
          <span className="settings-icon settings-icon-mint" aria-hidden="true"><AppIcon name="bell" size={18} /></span>
          <h2>Reminders</h2>
          <p>Get a browser notification when a task reminder is due.</p>
          <button className="button button-secondary" onClick={handleNotifications}>Enable browser reminders</button>
        </section>

        <section className="settings-card">
          <span className="settings-icon" aria-hidden="true"><AppIcon name="sparkles" size={18} /></span>
          <h2>AI assistant</h2>
          <p>{aiConfigured ? `Connected. Model: ${aiModel}.` : "No API key found. Add one to your local server's environment and restart it."}</p>
        </section>

        <section className="settings-card">
          <span className="settings-icon settings-icon-mint" aria-hidden="true"><AppIcon name="database" size={18} /></span>
          <h2>Backup</h2>
          {dataFile && <p className="data-location">{dataFile}</p>}
          <div className="page-actions">
            <button className="button button-secondary" onClick={() => downloadFile(`nexaflow-backup-${todayKey()}.json`, JSON.stringify(state, null, 2), "application/json")}>Export backup</button>
            <select value={importMode} onChange={event => setImportMode(event.target.value)} aria-label="Import mode">
              <option value="merge">Import and merge</option>
              <option value="replace">Import and replace everything</option>
            </select>
            <label className="button button-secondary">Choose backup file<input type="file" accept="application/json,.json" onChange={handleImport} hidden /></label>
          </div>
          {hasSamples && <button className="button button-secondary" onClick={onRemoveSamples}>Remove sample items</button>}
        </section>

        <section className="settings-card">
          <span className="settings-icon" aria-hidden="true"><AppIcon name="sliders" size={18} /></span>
          <h2>Overview layout</h2>
          {overviewPreferences.order.map((id, index) => {
            const panel = OVERVIEW_PANELS.find(item => item.id === id);
            if (!panel) return null;
            return (
              <div key={id} className="stat-row">
                <label className="checkbox-field"><input type="checkbox" checked={overviewPreferences.visible.includes(id)} onChange={() => toggleSection(id)} /> {panel.label}</label>
                <span className="task-row-actions">
                  <button className="icon-button" aria-label={`Move ${panel.label} up`} disabled={index === 0} onClick={() => moveSection(id, -1)}><AppIcon name="chevron-up" size={14} /></button>
                  <button className="icon-button" aria-label={`Move ${panel.label} down`} disabled={index === overviewPreferences.order.length - 1} onClick={() => moveSection(id, 1)}><AppIcon name="chevron-down" size={14} /></button>
                </span>
              </div>
            );
          })}
        </section>

        <section className="settings-card">
          <span className="settings-icon settings-icon-mint" aria-hidden="true"><AppIcon name="cloud" size={18} /></span>
          <h2>Sync</h2>
          <p className="connection-status">Mode: {syncSettings.mode}. {syncStatus}</p>
          {syncSettings.mode !== "local" && <button className="button button-secondary" onClick={onUseLocal}>Use this device only</button>}

          <h3>Supabase</h3>
          <div className="create-form">
            <label>Project URL<input value={supabase.supabaseUrl} onChange={event => setSupabase({ ...supabase, supabaseUrl: event.target.value })} placeholder="https://xxxx.supabase.co" /></label>
            <label>Anon key<input value={supabase.supabaseAnonKey} onChange={event => setSupabase({ ...supabase, supabaseAnonKey: event.target.value })} /></label>
            <label>Email<input type="email" autoComplete="email" value={account.email} onChange={event => setAccount({ ...account, email: event.target.value })} /></label>
            <label>Password<input type="password" autoComplete="current-password" value={account.password} onChange={event => setAccount({ ...account, password: event.target.value })} /></label>
            <label>Account
              <select value={account.accountAction} onChange={event => setAccount({ ...account, accountAction: event.target.value })}>
                <option value="sign-in">Sign in</option>
                <option value="sign-up">Create account</option>
              </select>
            </label>
            <label>Workspace
              <select value={account.workspaceAction} onChange={event => setAccount({ ...account, workspaceAction: event.target.value })}>
                <option value="load">Load the cloud copy</option>
                <option value="upload">Upload this device's copy</option>
              </select>
            </label>
          </div>
          <div className="page-actions">
            <button className="button button-primary" disabled={busy} onClick={() => run(() => onConnectSupabase({ settings: supabase, ...account }))}>Connect Supabase</button>
            {syncSession && <button className="button button-secondary" disabled={busy} onClick={() => run(async () => { await onSignOutSupabase(); return "Signed out."; })}>Sign out</button>}
          </div>

          <h3>Self-hosted server</h3>
          <div className="create-form">
            <label>Server URL<input value={selfHosted.selfHostedUrl} onChange={event => setSelfHosted({ ...selfHosted, selfHostedUrl: event.target.value })} placeholder="https://example.com/nexaflow" /></label>
            <label>Access token<input type="password" value={selfHosted.selfHostedToken} onChange={event => setSelfHosted({ ...selfHosted, selfHostedToken: event.target.value })} /></label>
          </div>
          <div className="page-actions">
            <button className="button button-secondary" disabled={busy} onClick={() => run(() => onConnectSelfHosted({ settings: selfHosted, workspaceAction: "load" }))}>Connect and load</button>
            <button className="button button-secondary" disabled={busy} onClick={() => run(() => onConnectSelfHosted({ settings: selfHosted, workspaceAction: "upload" }))}>Connect and upload this device</button>
          </div>
        </section>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Dialogs                                                             */
/* ------------------------------------------------------------------ */

function CreateForm({ item, projects, tasks, notes, onClose, onCreate }) {
  const { type, record } = item;
  const initial = item.initialValues || {};
  const isEdit = Boolean(record);
  const [error, setError] = useState("");
  const [noteMode, setNoteMode] = useState("split");
  const [form, setForm] = useState(() => ({
    title: (record ? (record.title ?? record.name) : initial.title) || "",
    details: (record ? (type === "project" ? record.description : type === "note" ? record.body : record.details) : initial.details) || "",
    projectId: record?.projectId ?? item.projectId ?? initial.projectId ?? "",
    folder: record?.folder ?? initial.folder ?? "",
    tags: (record?.tags ?? initial.tags ?? []).join(", "),
    status: record?.status ?? initial.status ?? "todo",
    priority: record?.priority ?? initial.priority ?? "medium",
    dueDate: record?.dueDate ?? initial.dueDate ?? "",
    followUpDate: record?.followUpDate ?? initial.followUpDate ?? "",
    reminderAt: toLocalInput(record?.reminderAt ?? initial.reminderAt),
    scheduledAt: toLocalInput(record?.scheduledAt ?? initial.scheduledAt),
    estimatedMinutes: record?.estimatedMinutes ?? initial.estimatedMinutes ?? 25,
    recurrence: record?.recurrence ?? initial.recurrence ?? "",
    inbox: Boolean(record?.inbox ?? initial.inbox),
    subtasks: (record?.subtasks || []).map(subtask => subtask.title).join("\n"),
    dependencyIds: record?.dependencyIds || [],
    relatedNoteIds: record?.relatedNoteIds || [],
    relatedTaskIds: record?.relatedTaskIds || []
  }));

  const set = key => event => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm(current => ({ ...current, [key]: value }));
  };
  const setMulti = key => event => {
    const values = Array.from(event.target.selectedOptions, option => option.value);
    setForm(current => ({ ...current, [key]: values }));
  };

  function submit(event) {
    event.preventDefault();
    if (!form.title.trim()) {
      setError("Add a title to save.");
      return;
    }
    const result = {
      type,
      id: record?.id,
      title: form.title.trim(),
      details: form.details.trim(),
      projectId: form.projectId,
      folder: form.folder.trim(),
      tags: splitTags(form.tags),
      status: "todo",
      priority: "medium",
      dueDate: "",
      followUpDate: "",
      reminderAt: "",
      scheduledAt: "",
      estimatedMinutes: 0,
      recurrence: "",
      inbox: false,
      subtasks: [],
      dependencyIds: [],
      relatedNoteIds: [],
      relatedTaskIds: []
    };
    if (type === "task") {
      Object.assign(result, {
        status: form.status,
        priority: form.priority,
        dueDate: form.dueDate,
        followUpDate: form.followUpDate,
        reminderAt: fromLocalInput(form.reminderAt),
        scheduledAt: fromLocalInput(form.scheduledAt),
        estimatedMinutes: Math.max(0, Math.min(1440, Number(form.estimatedMinutes) || 0)),
        recurrence: form.recurrence,
        inbox: form.inbox,
        subtasks: form.subtasks.split("\n").map(line => line.trim()).filter(Boolean),
        dependencyIds: form.dependencyIds,
        relatedNoteIds: form.relatedNoteIds
      });
    } else if (type === "note") {
      result.relatedTaskIds = form.relatedTaskIds;
    }
    onCreate(result);
  }

  return (
    <Modal label={`${isEdit ? "Edit" : "New"} ${type}`} onClose={onClose}>
      <form onSubmit={submit} className="create-form">
        <h2>{isEdit ? "Edit" : "New"} {type}</h2>
        {error && <p className="task-waiting-note" role="alert">{error}</p>}
        <label>{type === "project" ? "Project name" : "Title"}<input autoFocus value={form.title} onChange={set("title")} /></label>

        {type === "note" ? (
          <div className="note-editor-wrapper">
            <div className="note-mode-toolbar">
              <span className="note-toolbar-label">Markdown Note</span>
              <div className="note-mode-buttons">
                {["write", "split", "preview"].map(mode => (
                  <button
                    key={mode}
                    type="button"
                    className={`note-mode-btn ${noteMode === mode ? "active" : ""}`}
                    onClick={() => setNoteMode(mode)}
                  >
                    {mode.charAt(0).toUpperCase() + mode.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            <div className={`note-editor-panes mode-${noteMode}`}>
              {(noteMode === "write" || noteMode === "split") && (
                <textarea
                  rows={8}
                  className="note-textarea"
                  value={form.details}
                  onChange={set("details")}
                  placeholder="Write your note in Markdown... (# Heading, - [ ] Checklist, **bold**, `code`)"
                />
              )}
              {(noteMode === "preview" || noteMode === "split") && (
                <div className="note-live-preview">
                  <MarkdownViewer content={form.details || "*No content yet. Type on the left to preview...*"} />
                </div>
              )}
            </div>
          </div>
        ) : (
          <label>Description<textarea rows={3} value={form.details} onChange={set("details")} /></label>
        )}

        {type !== "project" && (
          <label>Project
            <select value={form.projectId} onChange={set("projectId")}>
              <option value="">No project</option>
              {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
            </select>
          </label>
        )}
        {type === "project" && <label>Folder<input value={form.folder} onChange={set("folder")} placeholder="Personal" /></label>}
        {type !== "note" && <label>Tags (comma separated)<input value={form.tags} onChange={set("tags")} /></label>}

        {type === "task" && (
          <>
            <div className="form-grid">
              <label>Status<select value={form.status} onChange={set("status")}>{STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label>Priority<select value={form.priority} onChange={set("priority")}>{PRIORITIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
              <label>Due date<input type="date" value={form.dueDate} onChange={set("dueDate")} /></label>
              <label>Follow up on<input type="date" value={form.followUpDate} onChange={set("followUpDate")} /></label>
              <label>Reminder<input type="datetime-local" value={form.reminderAt} onChange={set("reminderAt")} /></label>
              <label>Scheduled for<input type="datetime-local" value={form.scheduledAt} onChange={set("scheduledAt")} /></label>
              <label>Estimate (minutes)<input type="number" min="0" max="1440" value={form.estimatedMinutes} onChange={set("estimatedMinutes")} /></label>
              <label>Repeat<select value={form.recurrence} onChange={set("recurrence")}>{RECURRENCES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            </div>
            <label className="checkbox-field"><input type="checkbox" checked={form.inbox} onChange={set("inbox")} /> Keep in quick-capture inbox</label>
            <label>Subtasks (one per line)<textarea rows={3} value={form.subtasks} onChange={set("subtasks")} /></label>
            <label>Blocked by (Ctrl/Cmd-click to select several)
              <select multiple value={form.dependencyIds} onChange={setMulti("dependencyIds")}>
                {tasks.filter(task => task.id !== record?.id).map(task => <option key={task.id} value={task.id}>{task.title}</option>)}
              </select>
            </label>
            <label>Related notes
              <select multiple value={form.relatedNoteIds} onChange={setMulti("relatedNoteIds")}>
                {notes.map(note => <option key={note.id} value={note.id}>{note.title}</option>)}
              </select>
            </label>
          </>
        )}

        {type === "note" && (
          <label>Related tasks
            <select multiple value={form.relatedTaskIds} onChange={setMulti("relatedTaskIds")}>
              {tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}
            </select>
          </label>
        )}

        <div className="modal-actions">
          <button type="button" className="button button-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="button button-primary">{isEdit ? "Save changes" : `Create ${type}`}</button>
        </div>
      </form>
    </Modal>
  );
}

export function CreateDialog({ item, projects, tasks, notes, onClose, onCreate }) {
  if (!item) return null;
  return <CreateForm item={item} projects={projects} tasks={tasks} notes={notes} onClose={onClose} onCreate={onCreate} />;
}

export function FirstRunDialog({ onStartSample, onStartBlank }) {
  return (
    <Modal label="Welcome to NexaFlow" onClose={onStartBlank}>
      <div className="create-form">
        <p className="eyebrow">Welcome</p>
        <h2>Welcome to NexaFlow</h2>
        <p>A calm place for your tasks, notes and projects. Explore a small sample workspace, or start with a blank one.</p>
        <div className="modal-actions">
          <button className="button button-secondary" onClick={onStartBlank}>Start blank</button>
          <button className="button button-primary" onClick={onStartSample}>Explore a sample workspace</button>
        </div>
      </div>
    </Modal>
  );
}

export function ShortcutsDialog({ onClose, onCreate }) {
  const shortcuts = [
    ["Ctrl/Cmd + K", "Open Command Palette (search, jump, actions)"],
    ["G then T / B / C / F / O / P / N", "Quick jump to Tab (Tasks, Board, Calendar, Focus, Overview...)"],
    ["Alt + Shift + T", "New task dialog"],
    ["Alt + Shift + P", "New project dialog"],
    ["Alt + Shift + N", "New note dialog"],
    ["Esc", "Close active modal or palette"],
    ["?", "Show this shortcuts cheatsheet"]
  ];
  return (
    <Modal label="Keyboard shortcuts" onClose={onClose}>
      <div className="create-form">
        <h2>Keyboard shortcuts</h2>
        {shortcuts.map(([keys, action]) => <div className="stat-row" key={keys}><kbd>{keys}</kbd><span>{action}</span></div>)}
        <div className="modal-actions">
          {["task", "project", "note"].map(type => (
            <button key={type} className="button button-secondary" onClick={() => { onClose(); onCreate(type); }}>New {type}</button>
          ))}
          <button className="button button-primary" onClick={onClose}>Close</button>
        </div>
      </div>
    </Modal>
  );
}