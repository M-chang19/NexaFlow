// src/ProductivityPages.jsx
// Professional, polished redesign with crisp SVG icons, clean layout grids, and modern executive styling.
import { useMemo, useState } from "react";
import { triggerConfetti } from "./Gamification.jsx";
import { AppIcon } from "./Icons.jsx";
export { AppIcon };

const makeId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;

/* ------------------------------------------------------------------ */
/* Starter Templates (Clean SVG iconography)                          */
/* ------------------------------------------------------------------ */

const STARTER_TEMPLATES = [
  {
    id: "tpl-weekly-review",
    title: "Weekly Review & Planning",
    category: "Routines",
    type: "task",
    iconName: "refresh",
    accentColor: "indigo",
    priority: "high",
    estimatedMinutes: 30,
    tags: ["routine", "planning"],
    details: "A comprehensive weekly check-in to clear backlogs, evaluate progress, and line up the next 7 days.",
    subtasks: [
      "Process email and task inbox to zero",
      "Review open tasks and follow-ups",
      "Evaluate progress against monthly goals",
      "Select top 3 needle-moving priorities for next week",
      "Block focus time on calendar"
    ]
  },
  {
    id: "tpl-morning-standup",
    title: "Daily Morning Kickoff",
    category: "Routines",
    type: "task",
    iconName: "sun",
    accentColor: "amber",
    priority: "medium",
    estimatedMinutes: 15,
    tags: ["routine", "daily"],
    details: "Start the day intentional: review today's schedule, choose the one must-win task, and clear urgent blockers.",
    subtasks: [
      "Review calendar events & meetings today",
      "Identify the #1 most important task",
      "Clear immediate urgent blockers"
    ]
  },
  {
    id: "tpl-deep-work",
    title: "Deep Work Focus Block (45m)",
    category: "Routines",
    type: "task",
    iconName: "sparkles",
    accentColor: "purple",
    priority: "high",
    estimatedMinutes: 45,
    tags: ["focus", "deep-work"],
    details: "Single-task distraction-free flow session with zero context switching.",
    subtasks: [
      "Silence notifications and close chat apps",
      "Define single tangible deliverable",
      "Turn on ambient focus sound and start 45m timer"
    ]
  },
  {
    id: "tpl-pomodoro-sprint",
    title: "Pomodoro Deep Work Sprint (25m)",
    category: "Routines",
    type: "task",
    iconName: "timer",
    accentColor: "rose",
    priority: "high",
    estimatedMinutes: 25,
    tags: ["pomodoro", "sprint"],
    details: "High-intensity focused sprint: one task, 25 minutes, zero interruptions, quick checkpoint review.",
    subtasks: [
      "Select single priority item & close all other tabs",
      "Set phone on Do Not Disturb",
      "Run timer with ambient soundscape",
      "Log completed output & take 5m rest"
    ]
  },
  {
    id: "tpl-feature-launch",
    title: "Product Feature Launch",
    category: "Development",
    type: "project",
    iconName: "rocket",
    accentColor: "blue",
    folder: "Engineering",
    tags: ["release", "feature"],
    details: "End-to-end milestone tracker for scoping, implementing, testing, and shipping a new user feature.",
    subtasks: [
      "Write PRD and technical architecture spec",
      "UI design review & design system components",
      "Implementation and automated test coverage",
      "QA regression testing in staging",
      "Production deployment & release changelog"
    ]
  },
  {
    id: "tpl-bug-fix",
    title: "Bug Triage & Resolution",
    category: "Development",
    type: "task",
    iconName: "bug",
    accentColor: "emerald",
    priority: "high",
    estimatedMinutes: 30,
    tags: ["bug", "dev"],
    details: "Disciplined bug resolution workflow to prevent regressions.",
    subtasks: [
      "Reproduce bug with minimal steps",
      "Isolate root cause in codebase",
      "Write regression test to capture bug",
      "Implement fix and submit pull request"
    ]
  },
  {
    id: "tpl-code-review",
    title: "Peer Code Review",
    category: "Development",
    type: "task",
    iconName: "code",
    accentColor: "cyan",
    priority: "medium",
    estimatedMinutes: 20,
    tags: ["review", "dev"],
    details: "Thorough peer review checking architecture, edge cases, test coverage, and documentation.",
    subtasks: [
      "Verify PR matches issue requirements",
      "Inspect edge cases and error handling",
      "Check unit test coverage and CI results",
      "Leave constructive feedback or approve"
    ]
  },
  {
    id: "tpl-design-system",
    title: "Design System & UI Component Audit",
    category: "Development",
    type: "project",
    iconName: "palette",
    accentColor: "violet",
    folder: "Design",
    tags: ["ui", "design-system"],
    details: "Audit components, ensure contrast ratios, test responsiveness, and verify theme consistency.",
    subtasks: [
      "Review color palette & contrast ratios (WCAG AAA)",
      "Audit typography scale & line heights",
      "Verify light/dark theme CSS variables",
      "Test component responsiveness across mobile & desktop",
      "Document component variants in storybook/spec"
    ]
  },
  {
    id: "tpl-content-article",
    title: "Blog Post / Documentation Guide",
    category: "Content",
    type: "project",
    iconName: "file-text",
    accentColor: "amber",
    folder: "Marketing",
    tags: ["content", "writing"],
    details: "Full pipeline for researching, drafting, reviewing, and publishing high-impact content.",
    subtasks: [
      "Keyword research and topic outline",
      "First draft writing",
      "Peer review & copy editing",
      "Create banner diagrams and screenshots",
      "Publish and distribute"
    ]
  },
  {
    id: "tpl-client-onboarding",
    title: "Client Onboarding Sequence",
    category: "Operations",
    type: "project",
    iconName: "users",
    accentColor: "sky",
    folder: "Operations",
    tags: ["client", "onboarding"],
    details: "Smooth handoff and onboarding checklist for new accounts and partnerships.",
    subtasks: [
      "Send welcome packet & kickoff questionnaire",
      "Schedule kickoff call",
      "Set up shared Google Drive & Slack channel",
      "Confirm project deliverables & milestone dates"
    ]
  },
  {
    id: "tpl-incident-postmortem",
    title: "Incident Post-Mortem & Retrospective",
    category: "Operations",
    type: "project",
    iconName: "alert-triangle",
    accentColor: "red",
    folder: "Operations",
    tags: ["incident", "postmortem"],
    details: "Blameless post-mortem framework to uncover root causes and prevent system outages.",
    subtasks: [
      "Document incident timeline & severity impact",
      "Identify 5 Whys root cause analysis",
      "List immediate remediation actions taken",
      "Create preventive engineering action items",
      "Share retro summary with stakeholders"
    ]
  }
];

/* ------------------------------------------------------------------ */
/* Templates Page                                                      */
/* ------------------------------------------------------------------ */

export function TemplatesPage({ templates, update, notify, logActivity, createItem }) {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newType, setNewType] = useState("task");
  const [expandedTplId, setExpandedTplId] = useState(null);

  // Combine built-in starter templates and user custom templates
  const allTemplates = useMemo(() => {
    const customList = (templates || []).map(t => ({
      ...t,
      isCustom: true,
      category: t.category || "My Custom",
      iconName: t.iconName || (t.type === "project" ? "folder" : "layers"),
      accentColor: t.accentColor || "indigo",
      subtasks: t.subtasks || []
    }));
    return [...STARTER_TEMPLATES, ...customList];
  }, [templates]);

  // Categories list
  const categories = useMemo(() => {
    const set = new Set(["All", "Routines", "Development", "Content", "Operations"]);
    if (templates && templates.length > 0) set.add("My Custom");
    return Array.from(set);
  }, [templates]);

  // Filtered templates
  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTemplates.filter(t => {
      if (selectedCategory !== "All") {
        if (selectedCategory === "My Custom" && !t.isCustom) return false;
        if (selectedCategory !== "My Custom" && t.category !== selectedCategory) return false;
      }
      if (q) {
        const text = `${t.title} ${t.details || ""} ${(t.tags || []).join(" ")}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [allTemplates, selectedCategory, searchQuery]);

  function handleUseTemplate(template) {
    createItem({
      type: template.type,
      title: template.title,
      details: template.details || "",
      priority: template.priority || "medium",
      estimatedMinutes: template.estimatedMinutes || 25,
      folder: template.folder || "",
      tags: template.tags || [],
      subtasks: template.subtasks || [],
      dependencyIds: [],
      relatedNoteIds: [],
      relatedTaskIds: [],
      status: "todo"
    });
  }

  function handleCreateCustom(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const title = String(data.get("title") || "").trim();
    if (!title) return;

    const rawSubtasks = String(data.get("subtasks") || "")
      .split("\n")
      .map(s => s.trim())
      .filter(Boolean);

    const rawTags = String(data.get("tags") || "")
      .split(",")
      .map(s => s.trim())
      .filter(Boolean);

    const newTemplate = {
      id: makeId(),
      type: newType,
      title,
      category: "My Custom",
      iconName: newType === "project" ? "folder" : "sparkles",
      accentColor: "indigo",
      details: String(data.get("details") || "").trim(),
      priority: String(data.get("priority") || "medium"),
      estimatedMinutes: Math.max(0, Number(data.get("estimatedMinutes") || 25)),
      folder: String(data.get("folder") || "").trim(),
      tags: rawTags,
      subtasks: rawSubtasks
    };

    update(current => ({
      ...current,
      templates: [...(current.templates || []), newTemplate],
      activity: logActivity(current, `Saved ${newTemplate.type} template: ${newTemplate.title}`)
    }));

    notify("Custom template created.");
    setShowCreateModal(false);
  }

  function handleDeleteCustom(templateId) {
    update(current => ({
      ...current,
      templates: (current.templates || []).filter(item => item.id !== templateId)
    }));
    notify("Template deleted.");
  }

  function handleDuplicateTemplate(template) {
    const duplicated = {
      id: makeId(),
      type: template.type,
      title: `${template.title} (Custom)`,
      category: "My Custom",
      iconName: template.iconName || "copy",
      accentColor: template.accentColor || "indigo",
      details: template.details || "",
      priority: template.priority || "medium",
      estimatedMinutes: template.estimatedMinutes || 25,
      folder: template.folder || "",
      tags: [...(template.tags || [])],
      subtasks: [...(template.subtasks || [])]
    };

    update(current => ({
      ...current,
      templates: [...(current.templates || []), duplicated],
      activity: logActivity(current, `Duplicated template: ${template.title}`)
    }));

    notify(`Created custom copy of "${template.title}".`);
    setSelectedCategory("My Custom");
    triggerConfetti();
  }

  function handleExportTemplates() {
    const customList = templates || [];
    const exportData = {
      app: "NexaFlow",
      version: 1,
      exportedAt: new Date().toISOString(),
      templates: customList.length > 0 ? customList : STARTER_TEMPLATES
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nexaflow-templates-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Templates exported to JSON file.");
  }

  function handleImportTemplates(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = event => {
      try {
        const parsed = JSON.parse(event.target.result);
        const importedList = Array.isArray(parsed) ? parsed : parsed.templates;
        if (!Array.isArray(importedList) || importedList.length === 0) {
          notify("No templates found in uploaded file.");
          return;
        }

        const validTemplates = importedList.map(t => ({
          id: makeId(),
          type: t.type === "project" ? "project" : "task",
          title: String(t.title || "Imported Template").slice(0, 120),
          category: "My Custom",
          iconName: t.iconName || "sparkles",
          accentColor: "indigo",
          details: String(t.details || ""),
          priority: t.priority || "medium",
          estimatedMinutes: Math.max(0, Number(t.estimatedMinutes) || 25),
          folder: String(t.folder || ""),
          tags: Array.isArray(t.tags) ? t.tags : [],
          subtasks: Array.isArray(t.subtasks) ? t.subtasks : []
        }));

        update(current => ({
          ...current,
          templates: [...(current.templates || []), ...validTemplates],
          activity: logActivity(current, `Imported ${validTemplates.length} custom template(s)`)
        }));

        notify(`Imported ${validTemplates.length} template(s) successfully!`);
        setSelectedCategory("My Custom");
        triggerConfetti();
      } catch {
        notify("Failed to parse JSON file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  return (
    <section className="view active templates-view modern-productivity-page">
      <div className="page-intro templates-page-intro">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> REUSABLE WORKFLOWS & ROUTINES
          </p>
          <h1>Workflow Templates</h1>
          <p>Instantiate battle-tested routines, project scaffolds, and sprint checklists in one click.</p>
        </div>
        <div className="templates-intro-actions">
          <button
            className="button button-primary create-template-btn"
            onClick={() => setShowCreateModal(true)}
          >
            <AppIcon name="plus" size={16} /> Create Custom Template
          </button>
        </div>
      </div>

      <div className="templates-toolbar card-surface modern-toolbar">
        <label className="search-field templates-search">
          <AppIcon name="search" size={16} className="search-svg-icon" />
          <input
            type="search"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search templates (e.g. review, launch, bug)..."
            aria-label="Search templates"
          />
        </label>
        <div className="templates-categories">
          {categories.map(cat => (
            <button
              key={cat}
              className={`filter-tab ${selectedCategory === cat ? "active" : ""}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="templates-import-export-group">
          <button
            type="button"
            className="button button-secondary button-small template-io-btn"
            onClick={handleExportTemplates}
            title="Download JSON backup of templates"
          >
            <AppIcon name="download" size={14} /> Export
          </button>
          <label className="button button-secondary button-small template-io-btn template-import-label" title="Upload JSON templates file">
            <AppIcon name="upload" size={14} /> Import
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleImportTemplates}
              style={{ display: "none" }}
            />
          </label>
        </div>
      </div>

      <div className="template-grid modern-template-grid">
        {filteredTemplates.map(template => {
          const subtasks = template.subtasks || [];
          const isExpanded = expandedTplId === template.id;
          const displaySubtasks = isExpanded ? subtasks : subtasks.slice(0, 3);

          return (
            <article className={`card-surface template-card modern-template-card ${template.isCustom ? "custom-card" : ""}`} key={template.id}>
              <div className="template-card-header">
                <div className="template-icon-wrap">
                  <div className={`template-svg-badge accent-${template.accentColor || "indigo"}`}>
                    <AppIcon name={template.iconName || "layers"} size={20} />
                  </div>
                  <span className={`template-type-badge type-${template.type}`}>
                    {template.type.toUpperCase()}
                  </span>
                </div>
                {template.isCustom && (
                  <button
                    className="row-delete template-delete-btn"
                    onClick={() => handleDeleteCustom(template.id)}
                    title="Delete custom template"
                    aria-label={`Delete ${template.title}`}
                  >
                    <AppIcon name="x" size={16} />
                  </button>
                )}
              </div>

              <h2 className="template-title">{template.title}</h2>
              <p className="template-desc">{template.details || "A blank reusable starting point."}</p>

              {subtasks.length > 0 && (
                <div className="template-subtasks-preview">
                  <span className="template-subtasks-title">Includes {subtasks.length} checklist items:</span>
                  <ul className="template-subtasks-list">
                    {displaySubtasks.map((st, i) => (
                      <li key={i}>
                        <span className="subtask-bullet">
                          <AppIcon name="check" size={12} />
                        </span>
                        <span>{st}</span>
                      </li>
                    ))}
                  </ul>
                  {subtasks.length > 3 && (
                    <button
                      type="button"
                      className="template-expand-btn"
                      onClick={() => setExpandedTplId(isExpanded ? null : template.id)}
                    >
                      {isExpanded ? "Show fewer" : `+${subtasks.length - 3} more items`}
                    </button>
                  )}
                </div>
              )}

              <div className="template-card-footer">
                <div className="template-meta-pills">
                  {template.priority && (
                    <span className={`meta-pill priority-${template.priority}`}>
                      <AppIcon name="zap" size={12} /> {template.priority}
                    </span>
                  )}
                  {template.estimatedMinutes > 0 && (
                    <span className="meta-pill time-pill">
                      <AppIcon name="clock" size={12} /> {template.estimatedMinutes}m
                    </span>
                  )}
                  {(template.tags || []).slice(0, 2).map(tag => (
                    <span key={tag} className="meta-pill tag-pill">
                      #{tag}
                    </span>
                  ))}
                </div>

                <div className="template-card-btns">
                  <button
                    type="button"
                    className="button button-secondary button-small template-dup-btn"
                    onClick={() => handleDuplicateTemplate(template)}
                    title="Duplicate as custom template"
                  >
                    <AppIcon name="copy" size={14} /> Copy
                  </button>
                  <button
                    className="button button-primary template-use-btn"
                    onClick={() => handleUseTemplate(template)}
                  >
                    Use Template <AppIcon name="arrow-right" size={14} />
                  </button>
                </div>
              </div>
            </article>
          );
        })}

        {filteredTemplates.length === 0 && (
          <div className="empty-card template-empty-card">
            <div className="empty-state">
              <span className="empty-icon-wrap">
                <AppIcon name="layers" size={32} />
              </span>
              <strong>No templates found</strong>
              <p>Try clearing your search or category filter.</p>
            </div>
          </div>
        )}
      </div>

      {showCreateModal && (
        <div className="palette-backdrop" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content template-modal-card modern-modal-card" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowCreateModal(false)}>
              <AppIcon name="x" size={18} />
            </button>
            <form onSubmit={handleCreateCustom} className="create-form modern-form-layout">
              <div className="modal-title-row">
                <div className="modal-icon-badge">
                  <AppIcon name="sparkles" size={20} />
                </div>
                <div>
                  <h2>Create a Custom Template</h2>
                  <p className="modal-subtitle">Save a reusable outline for tasks or projects you create often.</p>
                </div>
              </div>

              <div className="form-grid-modern">
                <label className="form-field-label">
                  <span className="label-text">Template Type</span>
                  <select value={newType} onChange={e => setNewType(e.target.value)} className="form-input-modern">
                    <option value="task">Task Template</option>
                    <option value="project">Project Template</option>
                  </select>
                </label>
                <label className="form-field-label">
                  <span className="label-text">Template Name</span>
                  <input name="title" required maxLength={120} placeholder="e.g. Sprint Retrospective" className="form-input-modern" />
                </label>
              </div>

              <label className="form-field-label">
                <span className="label-text">Description / Purpose</span>
                <textarea name="details" rows="2" maxLength={1000} placeholder="What is this template for?" className="form-input-modern" />
              </label>

              {newType === "task" ? (
                <div className="form-grid-modern">
                  <label className="form-field-label">
                    <span className="label-text">Default Priority</span>
                    <select name="priority" defaultValue="medium" className="form-input-modern">
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </label>
                  <label className="form-field-label">
                    <span className="label-text">Estimated Duration (min)</span>
                    <input name="estimatedMinutes" type="number" min="0" max="1440" step="5" defaultValue="25" className="form-input-modern" />
                  </label>
                </div>
              ) : (
                <label className="form-field-label">
                  <span className="label-text">Project Folder</span>
                  <input name="folder" placeholder="e.g. Engineering, Marketing" className="form-input-modern" />
                </label>
              )}

              <label className="form-field-label">
                <span className="label-text">Subtasks / Checklist (one per line)</span>
                <textarea
                  name="subtasks"
                  rows="4"
                  placeholder={"Step 1: Gather background data\nStep 2: Draft proposal\nStep 3: Review with team"}
                  className="form-input-modern"
                />
              </label>

              <label className="form-field-label">
                <span className="label-text">Tags (comma separated)</span>
                <input name="tags" placeholder="e.g. weekly, planning, routine" className="form-input-modern" />
              </label>

              <div className="modal-actions modern-modal-actions">
                <button type="button" className="button button-secondary" onClick={() => setShowCreateModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="button button-primary">
                  Save Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Goals & Milestones Page (Executive Redesign)                        */
/* ------------------------------------------------------------------ */

export function GoalsPage({ goals, projects, update, notify, logActivity }) {
  const [milestoneInputs, setMilestoneInputs] = useState({});
  const [goalFilter, setGoalFilter] = useState("all");
  const [showGoalCreator, setShowGoalCreator] = useState(false);

  function createGoal(goal) {
    update(current => ({
      ...current,
      goals: [...(current.goals || []), goal],
      activity: logActivity(current, `Created goal: ${goal.title}`, goal.projectId)
    }));
    notify("Goal created successfully.");
    setShowGoalCreator(false);
    triggerConfetti();
  }

  function toggleGoalMilestone(goalId, milestoneId) {
    update(current => {
      let isNowComplete = false;
      const updatedGoals = (current.goals || []).map(goal => {
        if (goal.id !== goalId) return goal;
        const milestones = (goal.milestones || []).map(m => (m.id === milestoneId ? { ...m, done: !m.done } : m));
        if (milestones.length > 0 && milestones.every(m => m.done)) {
          isNowComplete = true;
        }
        return { ...goal, milestones };
      });
      if (isNowComplete) {
        triggerConfetti();
        notify("Goal 100% completed!");
      }
      return {
        ...current,
        goals: updatedGoals
      };
    });
  }

  function addGoalMilestone(goalId, milestone) {
    update(current => ({
      ...current,
      goals: (current.goals || []).map(goal => (goal.id === goalId ? { ...goal, milestones: [...(goal.milestones || []), milestone] } : goal))
    }));
  }

  function deleteGoal(goalId) {
    const goal = (goals || []).find(item => item.id === goalId);
    if (!goal || !window.confirm(`Delete goal "${goal.title}"?`)) return;
    update(current => ({
      ...current,
      goals: (current.goals || []).filter(item => item.id !== goalId),
      activity: logActivity(current, `Deleted goal: ${goal.title}`, goal.projectId)
    }));
    notify("Goal deleted.");
  }

  // Pre-configured executive starter goals
  function createStarterGoal(starter) {
    createGoal({
      id: makeId(),
      title: starter.title,
      targetDate: starter.targetDate,
      projectId: "",
      milestones: starter.milestones.map(m => ({ id: makeId(), title: m, done: false })),
      createdAt: new Date().toISOString()
    });
  }

  const allGoals = goals || [];
  const achievedGoals = allGoals.filter(g => g.milestones?.length && g.milestones.every(m => m.done));
  const activeGoals = allGoals.filter(g => !(g.milestones?.length && g.milestones.every(m => m.done)));
  const totalMilestones = allGoals.reduce((sum, g) => sum + (g.milestones?.length || 0), 0);
  const doneMilestones = allGoals.reduce((sum, g) => sum + (g.milestones?.filter(m => m.done).length || 0), 0);
  const overallProgress = totalMilestones > 0 ? Math.round((doneMilestones / totalMilestones) * 100) : 0;

  const filteredGoals = useMemo(() => {
    return allGoals.filter(goal => {
      const milestones = goal.milestones || [];
      const isComplete = milestones.length > 0 && milestones.every(m => m.done);
      if (goalFilter === "active") return !isComplete;
      if (goalFilter === "completed") return isComplete;
      return true;
    });
  }, [allGoals, goalFilter]);

  return (
    <section className="view active goals-view modern-productivity-page">
      {/* Executive Intro */}
      <div className="page-intro goals-page-intro">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> STRATEGIC OUTCOMES & MILESTONES
          </p>
          <h1>Goals & Objectives</h1>
          <p>Align daily execution with major outcomes. Break long-term vision into verifiable checkpoints.</p>
        </div>
        <div className="goals-intro-actions">
          <button
            className="button button-primary goals-add-btn"
            onClick={() => setShowGoalCreator(prev => !prev)}
          >
            <AppIcon name={showGoalCreator ? "x" : "plus"} size={16} />
            {showGoalCreator ? "Close Form" : "Set New Goal"}
          </button>
        </div>
      </div>

      {/* Stats KPI Overview */}
      <div className="goals-kpi-grid">
        <div className="goal-kpi-card goal-kpi-feature card-surface">
          <div
            className="goal-progress-ring"
            style={{ "--goal-progress": `${overallProgress * 3.6}deg` }}
            aria-label={`${overallProgress}% overall milestone progress`}
          >
            <div className="goal-progress-ring-inner">
              <strong>{overallProgress}%</strong>
              <span>complete</span>
            </div>
          </div>
          <div className="kpi-info">
            <span className="kpi-label">Overall Momentum</span>
            <strong className="kpi-feature-value">
              {doneMilestones} of {totalMilestones} milestones
            </strong>
            <span className="kpi-feature-caption">
              {allGoals.length ? "Keep moving the most important outcomes forward." : "Create a goal to start tracking progress."}
            </span>
          </div>
        </div>

        <div className="goal-kpi-card card-surface">
          <div className="kpi-info">
            <span className="kpi-label"><AppIcon name="target" size={14} /> Active</span>
            <strong className="kpi-value">{activeGoals.length}<small> goals</small></strong>
          </div>
          <div className="kpi-icon-wrap kpi-target"><AppIcon name="target" size={20} /></div>
        </div>

        <div className="goal-kpi-card card-surface">
          <div className="kpi-info">
            <span className="kpi-label"><AppIcon name="trophy" size={14} /> Achieved</span>
            <strong className="kpi-value">{achievedGoals.length}<small> goals</small></strong>
          </div>
          <div className="kpi-icon-wrap kpi-trophy"><AppIcon name="trophy" size={20} /></div>
        </div>
      </div>

      {/* Goal Creator Card (Modern Collapsible Layout) */}
      {showGoalCreator && (
        <div className="goal-creator-container card-surface">
          <div className="creator-header">
            <div className="creator-title-group">
              <div className="creator-icon-badge">
                <AppIcon name="flag" size={20} />
              </div>
              <div>
                <h2>Set a Strategic Goal</h2>
                <p>Define an ambitious objective with tangible milestone checkpoints.</p>
              </div>
            </div>
            <button
              type="button"
              className="modal-close"
              onClick={() => setShowGoalCreator(false)}
              aria-label="Close form"
            >
              <AppIcon name="x" size={18} />
            </button>
          </div>

          <form
            className="modern-form-layout"
            onSubmit={event => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              createGoal({
                id: makeId(),
                title: String(data.get("title") || "").trim(),
                targetDate: String(data.get("targetDate") || ""),
                projectId: String(data.get("projectId") || ""),
                milestones: String(data.get("milestones") || "")
                  .split("\n")
                  .map(title => title.trim())
                  .filter(Boolean)
                  .slice(0, 40)
                  .map(title => ({ id: makeId(), title, done: false })),
                createdAt: new Date().toISOString()
              });
              event.currentTarget.reset();
            }}
          >
            <label className="form-field-label">
              <span className="label-text">Goal Title / Objective *</span>
              <input
                name="title"
                required
                maxLength={120}
                placeholder="e.g. Launch NexaFlow v2.0 on Product Hunt"
                className="form-input-modern"
              />
            </label>

            <div className="form-grid-modern">
              <label className="form-field-label">
                <span className="label-text">
                  <AppIcon name="calendar" size={14} /> Target Completion Date
                </span>
                <input name="targetDate" type="date" className="form-input-modern" />
              </label>

              <label className="form-field-label">
                <span className="label-text">
                  <AppIcon name="folder" size={14} /> Related Project (Optional)
                </span>
                <select name="projectId" className="form-input-modern">
                  <option value="">No project assigned</option>
                  {projects.map(project => (
                    <option value={project.id} key={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="form-field-label">
              <span className="label-text">
                <AppIcon name="check-circle" size={14} /> Milestones (one checkpoint per line)
              </span>
              <textarea
                name="milestones"
                rows="4"
                maxLength={2400}
                placeholder={"Finalize core feature set\nComplete QA & staging validation\nPrepare demo video and launch screenshots\nSchedule launch day announcements"}
                className="form-input-modern"
              />
            </label>

            <div className="creator-actions">
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setShowGoalCreator(false)}
              >
                Cancel
              </button>
              <button className="button button-primary" type="submit">
                <AppIcon name="target" size={16} /> Save & Activate Goal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Filter Tabs Toolbar */}
      <div className="toolbar card-surface modern-toolbar">
        <div className="board-filter-group" role="group" aria-label="Filter goals">
          {[
            ["all", `All Goals (${allGoals.length})`],
            ["active", `In Progress (${activeGoals.length})`],
            ["completed", `Achieved (${achievedGoals.length})`]
          ].map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              className={`filter-tab ${goalFilter === val ? "active" : ""}`}
              onClick={() => setGoalFilter(val)}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Goal Cards Grid */}
      <div className="goal-grid-modern">
        {filteredGoals.length ? (
          filteredGoals.map(goal => {
            const milestones = goal.milestones || [];
            const complete = milestones.filter(item => item.done).length;
            const progress = milestones.length ? Math.round((complete / milestones.length) * 100) : 0;
            const project = projects.find(item => item.id === goal.projectId);
            const isAchieved = milestones.length > 0 && complete === milestones.length;

            return (
              <article
                className={`card-surface modern-goal-card ${isAchieved ? "goal-card-achieved" : ""}`}
                key={goal.id}
              >
                <div className="goal-card-header">
                  <div className="goal-badges-row">
                    <span className={`goal-tag-pill ${isAchieved ? "pill-achieved" : "pill-active"}`}>
                      <AppIcon name={isAchieved ? "trophy" : "target"} size={13} />
                      {isAchieved ? "ACHIEVED" : "IN PROGRESS"}
                    </span>
                    {project && (
                      <span className="goal-project-pill">
                        <AppIcon name="folder" size={13} /> {project.name}
                      </span>
                    )}
                  </div>
                  <button
                    className="row-delete goal-del-btn"
                    onClick={() => deleteGoal(goal.id)}
                    aria-label={`Delete goal ${goal.title}`}
                    title="Delete goal"
                  >
                    <AppIcon name="trash" size={15} />
                  </button>
                </div>

                <h2 className="goal-card-title">{goal.title}</h2>

                {goal.targetDate && (
                  <div className="goal-target-row">
                    <AppIcon name="calendar" size={14} className="target-icon" />
                    <span>
                      Target:{" "}
                      {new Date(`${goal.targetDate}T00:00:00`).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric"
                      })}
                    </span>
                  </div>
                )}

                {/* Progress bar with percentage */}
                <div className="goal-progress-section">
                  <div className="progress-caption">
                    <span className="milestones-counter">
                      <strong>{complete}</strong> of {milestones.length} milestones complete
                    </span>
                    <span className="progress-percent-pill">{progress}%</span>
                  </div>
                  <div className="progress-track modern-progress-track">
                    <div
                      className={`progress-fill ${isAchieved ? "fill-achieved" : ""}`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                {/* Milestones Checklist */}
                <div className="goal-milestones-list">
                  {milestones.map(milestone => (
                    <label key={milestone.id} className="milestone-checkbox-item">
                      <input
                        type="checkbox"
                        checked={Boolean(milestone.done)}
                        onChange={() => toggleGoalMilestone(goal.id, milestone.id)}
                      />
                      <span className={`milestone-text ${milestone.done ? "milestone-done" : ""}`}>
                        {milestone.title}
                      </span>
                    </label>
                  ))}
                </div>

                {/* Inline Milestone Quick-Add */}
                <form
                  className="goal-add-milestone-form"
                  onSubmit={event => {
                    event.preventDefault();
                    const title = String(new FormData(event.currentTarget).get("milestone") || "").trim();
                    if (!title) return;
                    addGoalMilestone(goal.id, { id: makeId(), title, done: false });
                    setMilestoneInputs(current => ({ ...current, [goal.id]: "" }));
                  }}
                >
                  <input
                    name="milestone"
                    value={milestoneInputs[goal.id] || ""}
                    onChange={event => setMilestoneInputs(current => ({ ...current, [goal.id]: event.target.value }))}
                    maxLength={120}
                    placeholder="+ Add next milestone..."
                    className="milestone-quick-input"
                  />
                  {Boolean(milestoneInputs[goal.id]?.trim()) && (
                    <button className="button button-primary button-small" type="submit">
                      Add
                    </button>
                  )}
                </form>
              </article>
            );
          })
        ) : (
          <div className="empty-card modern-empty-card">
            <div className="empty-state">
              <div className="empty-icon-wrap">
                <AppIcon name="target" size={36} />
              </div>
              <strong>No goals in this view</strong>
              <p>Choose an outcome and break it into measurable checkpoints to drive momentum.</p>

              <div className="starter-goals-prompt">
                <span className="starter-prompt-label">Quick Starter Ambitions:</span>
                <div className="starter-goals-chips">
                  {[
                    {
                      title: "Ship MVP Launch on Product Hunt",
                      targetDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
                      milestones: ["Finalize feature set", "Staging regression QA", "Demo video and assets", "Launch campaign"]
                    },
                    {
                      title: "Achieve 100 Daily Active Users",
                      targetDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
                      milestones: ["Customer feedback interviews", "Onboarding funnel polish", "Weekly changelog distribution"]
                    },
                    {
                      title: "Complete Design System & Accessibility Audit",
                      targetDate: new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10),
                      milestones: ["Color contrast verification", "Keyboard navigation audit", "Component specs in docs"]
                    }
                  ].map(starter => (
                    <button
                      key={starter.title}
                      type="button"
                      className="starter-goal-chip"
                      onClick={() => createStarterGoal(starter)}
                    >
                      <AppIcon name="plus" size={13} /> {starter.title}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
