import "./landing.css";
import { AppIcon } from "./Icons.jsx";

const features = [
  {
    number: "01",
    icon: "check-square",
    title: "Capture & execute with zero friction",
    description: "Organize tasks, Kanban boards, calendar blocks, and an Eisenhower priority matrix in one unified flow."
  },
  {
    number: "02",
    icon: "target",
    title: "Turn goals into measurable milestones",
    description: "Break long-term outcomes into verifiable checkpoints, reusable workflow templates, and focused daily plans."
  },
  {
    number: "03",
    icon: "timer",
    title: "Deep work built right in",
    description: "Launch distraction-free focus timers with ambient soundscapes without switching apps or losing context."
  }
];

function Logo() {
  return (
    <a className="landing-logo" href="/" aria-label="NexaFlow home">
      <img className="landing-logo-mark" src="/icon.svg" alt="" />
      <span>Nexa<span>Flow</span></span>
    </a>
  );
}

function WorkspacePreview() {
  return (
    <div className="preview-frame" role="img" aria-label="Preview of the NexaFlow workspace">
      <div className="preview-window-bar" aria-hidden="true">
        <span /><span /><span />
        <div className="preview-address">nexaflow / workspace</div>
      </div>
      <div className="preview-workspace">
        <aside className="preview-sidebar" aria-hidden="true">
          <div className="preview-mini-brand"><img className="preview-brand-mark" src="/icon.svg" alt="" /> NexaFlow</div>
          <div className="preview-nav active"><AppIcon name="home" size={13} /> Overview</div>
          <div className="preview-nav"><AppIcon name="check-square" size={13} /> My tasks</div>
          <div className="preview-nav"><AppIcon name="columns" size={13} /> Kanban board</div>
          <div className="preview-nav"><AppIcon name="target" size={13} /> Goals</div>
          <div className="preview-nav"><AppIcon name="timer" size={13} /> Focus timer</div>
        </aside>
        <div className="preview-main">
          <div className="preview-topline">
            <span>WORKSPACE OVERVIEW</span>
            <span className="preview-save"><i /> Saved locally</span>
          </div>
          <div className="preview-heading">Focus on what moves the needle.</div>
          <div className="preview-kpis">
            <div className="preview-kpi"><span>Open Tasks</span><strong>08</strong></div>
            <div className="preview-kpi"><span>Due Today</span><strong>03</strong></div>
            <div className="preview-kpi"><span>Completion</span><strong>74%</strong></div>
          </div>
          <div className="preview-tasks">
            <div className="preview-task">
              <span className="preview-check done"><AppIcon name="check" size={10} strokeWidth={3} /></span>
              <div className="preview-task-copy">
                <b>Finalize v2 architecture &amp; sprint goals</b>
                <small>Engineering · Completed today</small>
              </div>
              <span className="preview-badge">Done</span>
            </div>
            <div className="preview-task">
              <span className="preview-check" />
              <div className="preview-task-copy">
                <b>Ship customer onboarding checklist</b>
                <small>Product Launch · 45m focus</small>
              </div>
              <span className="preview-badge">High</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="landing-header-inner">
          <Logo />
          <nav className="landing-nav" aria-label="Main navigation">
            <a href="#features">Features</a>
            <a href="#privacy">Local-first</a>
          </nav>
          <a className="landing-header-cta" href="/workspace">
            Open Workspace <AppIcon name="arrow-up-right" size={14} />
          </a>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <div className="landing-eyebrow">
              <span className="landing-eyebrow-dot" /> Focus-First Productivity Suite
            </div>
            <h1>Make space for what <em>matters.</em></h1>
            <p className="landing-lede">
              Tasks, projects, notes, goals, and focus sessions unified in one fast, local-first workspace designed for clarity.
            </p>
            <div className="landing-actions">
              <a className="landing-primary-button" href="/workspace">
                Open Workspace <AppIcon name="arrow-right" size={16} />
              </a>
              <a className="landing-text-link" href="#features">
                Explore features
              </a>
            </div>
            <div className="landing-reassurance">
              <span><i className="landing-reassurance-dot" /> Local-first storage</span>
              <span><i className="landing-reassurance-dot" /> Offline-ready</span>
              <span><i className="landing-reassurance-dot" /> Optional AI &amp; Cloud Sync</span>
            </div>
          </div>
          <WorkspacePreview />
        </section>

        <section className="landing-principles" aria-label="Core capabilities">
          <div className="landing-principles-inner">
            <span><AppIcon name="check-square" size={15} /> Tasks &amp; Matrix</span>
            <span><AppIcon name="columns" size={15} /> Kanban &amp; Calendar</span>
            <span><AppIcon name="target" size={15} /> Goals &amp; Templates</span>
            <span><AppIcon name="timer" size={15} /> Focus &amp; Soundscapes</span>
          </div>
        </section>

        <section className="landing-features" id="features">
          <div className="landing-section-heading">
            <div className="landing-eyebrow">Built for deep execution</div>
            <h2>Everything connected. <em>Zero visual noise.</em></h2>
            <p>Move effortlessly from quick thought capture to scheduled sprint execution.</p>
          </div>
          <div className="landing-feature-grid">
            {features.map(feature => (
              <article className="landing-feature" key={feature.number}>
                <div className="landing-feature-top">
                  <span className="landing-feature-icon" aria-hidden="true">
                    <AppIcon name={feature.icon} size={20} />
                  </span>
                  <span className="landing-feature-number">{feature.number}</span>
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-data" id="privacy">
          <div className="landing-data-symbol" aria-hidden="true">
            <AppIcon name="database" size={44} strokeWidth={1.7} />
          </div>
          <div>
            <div className="landing-eyebrow">Your workspace, yours</div>
            <h2>Private by default. <em>Sync when you choose.</em></h2>
            <p>
              NexaFlow runs directly on your machine and works offline without an account. Enable Supabase, self-hosted sync, or AI assistance only when you want them.
            </p>
            <a className="landing-data-link" href="/workspace">
              Launch workspace <AppIcon name="arrow-right" size={15} />
            </a>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <Logo />
          <span className="landing-footer-copy">Crafted for calm, focused work.</span>
          <a className="landing-footer-cta" href="/workspace">
            Open Workspace <AppIcon name="arrow-up-right" size={14} />
          </a>
        </div>
      </footer>
    </div>
  );
}
