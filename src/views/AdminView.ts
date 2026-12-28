import {
  bindStaggeredEntry,
  triggerRouteTransition,
  type RouteTransitionSource,
} from '../effects/routeTransition';
import {
  getAuthSession,
  getExpectedEmail,
  isCustomEnvAuthConfigured,
  loginAdmin,
  logoutAdmin,
} from '../store/auth';
import { cmsStore } from '../store/cmsStore';
import type {
  ExperienceItem,
  PortfolioData,
  ProjectCategory,
  ProjectItem,
  SkillGroup,
  SocialLink,
} from '../types/portfolio';
import { downloadTextFile, escapeHtml, sanitizeUrl, uid } from '../utils/dom';

type AdminTab = 'projects' | 'experience' | 'settings' | 'json';

interface AdminViewOptions {
  onNavigate: (path: string, source?: RouteTransitionSource) => void;
  onThemeApplied: (theme: 'dark' | 'paper') => void;
}

const IMAGE_PRESETS = [
  { label: 'Activ8 Preview SVG', value: '/Assets/images/activ8-preview.svg' },
  { label: 'Optimum Preview SVG', value: '/Assets/images/optimum-preview.svg' },
  { label: 'Tapsilugaw Preview', value: '/Assets/images/tapsilugaw.jpg' },
  { label: 'PLV-Share Preview', value: '/Assets/images/PLV-Share.jpg' },
  { label: 'Singko O Tres Preview', value: '/Assets/images/SingkoOTres.jpg' },
  { label: 'Valcitizen Preview', value: '/Assets/images/valcitizen.jpg' },
];

export class AdminView {
  private root: HTMLElement;
  private options: AdminViewOptions;
  private activeTab: AdminTab = 'projects';
  private editingProjectId: string | null = null;
  private editingExpId: string | null = null;
  private editingSkillId: string | null = null;
  private toastTimer: number | null = null;
  private navSequence = 0;

  constructor(root: HTMLElement, options: AdminViewOptions) {
    this.root = root;
    this.options = options;
  }

  render(animateEntry = false, navSource: RouteTransitionSource = 'default'): void {
    if (animateEntry) {
      this.navSequence += 1;
      triggerRouteTransition(navSource);
    }
    const session = getAuthSession();
    if (!session) {
      this.renderLogin(animateEntry);
      return;
    }
    this.renderDashboard(cmsStore.getData(), session.mode, animateEntry);
  }

  private showToast(message: string, kind: 'success' | 'error' = 'success'): void {
    let toast = this.root.querySelector<HTMLDivElement>('#adminToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'adminToast';
      toast.className = 'admin-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      this.root.appendChild(toast);
    }
    toast.className = `admin-toast is-visible ${kind === 'error' ? 'is-error' : 'is-success'}`;
    toast.textContent = message;
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      toast?.classList.remove('is-visible');
    }, 3200);
  }

  private renderLogin(animateEntry = false): void {
    const customEnv = isCustomEnvAuthConfigured();
    const expectedEmail = getExpectedEmail();
    const routeKey = `admin-auth-${this.navSequence}`;

    this.root.innerHTML = `
      <div class="admin-shell admin-auth-shell ${animateEntry ? 'is-entering' : ''}" data-route-key="${escapeHtml(routeKey)}">
        <div class="admin-auth-card" data-enter style="--enter-delay: 60ms;">
          <div class="window-chrome">
            <div class="chrome-marks" aria-hidden="true"><span></span><span></span><span></span></div>
            <span class="chrome-title">AUTH_GATE // /ADMIN</span>
            <span class="chrome-badge">${customEnv ? 'ENV CONFIGURED' : 'LOCAL DEFAULT'}</span>
          </div>

          <div class="admin-auth-body">
            <div class="auth-header" data-enter="slash" style="--enter-delay: 130ms;">
              <h1>Admin Console Sign-In</h1>
              <p>Sign in with your administrator email and password to manage projects, OJT/experience, skills, and site content.</p>
            </div>

            <div class="auth-notice ${customEnv ? 'is-prod' : ''}">
              <strong>${customEnv ? 'Environment Auth Active' : 'Local Dev & Testing Credentials'}</strong>
              <span>
                ${customEnv
        ? 'Credentials are verified against your configured environment variables (<code>VITE_ADMIN_EMAIL</code> / <code>VITE_ADMIN_PASSWORD</code>).'
        : 'Default local credentials are active (<code>rhizmonpoquiz@gmail.com</code>). Override via <code>.env</code> or Vercel Environment Variables before deploying to production.'
      }
              </span>
            </div>

            <form id="adminLoginForm" class="ink-form" style="padding: 0;">
              <div class="field-group">
                <label for="loginEmail">Admin Email</label>
                <input
                  type="email"
                  id="loginEmail"
                  value="${escapeHtml(expectedEmail)}"
                  placeholder="rhizmonpoquiz@gmail.com"
                  autocomplete="email"
                  required
                />
              </div>
              <div class="field-group">
                <label for="loginPassword">Password</label>
                <input
                  type="password"
                  id="loginPassword"
                  placeholder="Enter admin password"
                  autocomplete="current-password"
                  required
                />
              </div>
              <div id="loginError" class="form-feedback" role="alert"></div>
              <button type="submit" class="btn-ink-primary full-width">
                <span>Unlock Admin CMS</span>
                <span aria-hidden="true">→</span>
              </button>
            </form>

            <div class="auth-footer-links">
              <a href="/" id="backToPortfolioLink">← Return to Public Portfolio</a>
            </div>
          </div>
        </div>
      </div>
    `;

    if (animateEntry) {
      bindStaggeredEntry(this.root);
    }

    this.root.querySelector('#backToPortfolioLink')?.addEventListener('click', (e) => {
      e.preventDefault();
      this.options.onNavigate('/', 'navbar');
    });

    const form = this.root.querySelector<HTMLFormElement>('#adminLoginForm');
    const errorEl = this.root.querySelector<HTMLElement>('#loginError');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = (this.root.querySelector<HTMLInputElement>('#loginEmail')?.value ?? '').trim();
      const password = this.root.querySelector<HTMLInputElement>('#loginPassword')?.value ?? '';
      const result = await loginAdmin(email, password);
      if (!result.ok) {
        if (errorEl) {
          errorEl.className = 'form-feedback is-error';
          errorEl.textContent = result.error;
        }
        return;
      }
      this.render();
    });
  }

  private renderDashboard(data: PortfolioData, authMode: 'env' | 'local-default', animateEntry = false): void {
    const hasOverrides = cmsStore.hasLocalOverrides();
    const stagingCount = data.projects.filter((p) => p.isStaging).length;
    const routeKey = `admin-dash-${this.navSequence}`;

    this.root.innerHTML = `
      <div class="admin-shell ${animateEntry ? 'is-entering' : ''}" data-route-key="${escapeHtml(routeKey)}">
        <header class="admin-topbar" data-enter style="--enter-delay: 40ms;">
          <div class="admin-topbar-left">
            <a href="/" class="brand-lockup" data-admin-public="/">
              <img src="${escapeHtml(sanitizeUrl(data.settings.logoImage) || '/Assets/images/logo.png')}" alt="Logo" class="brand-avatar" />
              <div class="brand-meta">
                <span class="brand-name">CMS // ${escapeHtml(data.settings.brandName)}</span>
                <span class="brand-tag">/admin</span>
              </div>
            </a>
            <span class="admin-status-pill ${hasOverrides ? 'is-edited' : ''}">
              ${hasOverrides ? 'LOCAL STORAGE ACTIVE' : 'SEED DATA ACTIVE'}
            </span>
            <span class="admin-status-pill ${authMode === 'local-default' ? 'is-warn' : ''}">
              ${authMode === 'local-default' ? 'LOCAL DEV AUTH' : 'ENV AUTH'}
            </span>
          </div>

          <div class="admin-topbar-actions">
            <a href="/" class="btn-ink-secondary btn-sm" data-admin-public="/">Home ↗</a>
            <a href="/projects" class="btn-ink-ghost btn-sm" data-admin-public="/projects">Projects</a>
            <a href="/about" class="btn-ink-ghost btn-sm" data-admin-public="/about">About</a>
            <a href="/contact" class="btn-ink-ghost btn-sm" data-admin-public="/contact">Contact</a>
            <button type="button" class="btn-ink-primary btn-sm" id="quickExportBtn">Export JSON ↓</button>
            <button type="button" class="btn-ink-ghost btn-sm" id="adminLogoutBtn">Sign Out</button>
          </div>
        </header>

        <div class="admin-layout">
          <aside class="admin-sidebar" data-enter style="--enter-delay: 110ms;">
            <div class="admin-stats-mini">
              <div><span>Projects</span><strong>${data.projects.length}</strong></div>
              <div><span>Staging</span><strong>${stagingCount}</strong></div>
              <div><span>Experience</span><strong>${data.experience.length}</strong></div>
              <div><span>Skill Groups</span><strong>${data.skills.length}</strong></div>
            </div>

            <nav class="admin-nav" aria-label="CMS Sections">
              <button type="button" class="admin-tab-btn ${this.activeTab === 'projects' ? 'active' : ''}" data-tab="projects">
                <span>01</span> Projects Manager
              </button>
              <button type="button" class="admin-tab-btn ${this.activeTab === 'experience' ? 'active' : ''}" data-tab="experience">
                <span>02</span> Experience &amp; Skills
              </button>
              <button type="button" class="admin-tab-btn ${this.activeTab === 'settings' ? 'active' : ''}" data-tab="settings">
                <span>03</span> Hero, About &amp; Contact
              </button>
              <button type="button" class="admin-tab-btn ${this.activeTab === 'json' ? 'active' : ''}" data-tab="json">
                <span>04</span> Export / Import JSON
              </button>
            </nav>

            <div class="admin-sidebar-note">
              <strong>Persistence Note</strong>
              <p>Changes persist immediately to <code>localStorage</code> for live preview across <code>/</code>, <code>/projects</code>, <code>/about</code>, and <code>/contact</code>. Export JSON to commit permanently to <code>src/data/seedData.json</code>.</p>
            </div>
          </aside>

          <main class="admin-main" id="adminMainPanel" data-enter style="--enter-delay: 160ms;">
            ${this.renderTabContent(data)}
          </main>
        </div>
      </div>
    `;

    if (animateEntry) {
      bindStaggeredEntry(this.root);
    }
    this.bindDashboardEvents(data);
  }

  private renderTabContent(data: PortfolioData): string {
    switch (this.activeTab) {
      case 'projects':
        return this.renderProjectsTab(data);
      case 'experience':
        return this.renderExperienceTab(data);
      case 'settings':
        return this.renderSettingsTab(data);
      case 'json':
        return this.renderJsonTab();
    }
  }

  private renderProjectsTab(data: PortfolioData): string {
    const editing =
      this.editingProjectId && this.editingProjectId !== '__new__'
        ? data.projects.find((p) => p.id === this.editingProjectId) ?? null
        : null;

    return `
      <div class="admin-section-head">
        <div>
          <h2>Projects (${data.projects.length})</h2>
        </div>
        <button type="button" class="btn-ink-primary btn-sm" id="addNewProjectBtn">+ Add Project</button>
      </div>

      ${this.editingProjectId !== null ? this.renderProjectForm(editing) : ''}

      <div class="admin-list">
        ${data.projects
        .map(
          (p, idx) => `
          <article class="admin-item-card" data-enter style="--enter-delay: ${200 + Math.min(idx, 5) * 60}ms;">
            <div class="admin-item-thumb">
              <img src="${escapeHtml(sanitizeUrl(p.image) || '/Assets/images/activ8-preview.svg')}" alt="${escapeHtml(p.title)}" />
            </div>
            <div class="admin-item-body">
              <div class="admin-item-top">
                <span class="project-badge-mini ${p.category === 'client' ? 'client' : ''}">${escapeHtml(p.badge)}</span>
                <span class="mono-hint">${escapeHtml(p.category.toUpperCase())} • ${escapeHtml(p.year)}</span>
                ${p.isStaging ? '<span class="staging-chip">Cloudflare Staging</span>' : ''}
                ${p.featured ? '<span class="staging-chip">Featured on Home</span>' : ''}
              </div>
              <h3>${escapeHtml(p.title)}</h3>
              <p>${escapeHtml(p.summary)}</p>
              <div class="tags-row">
                ${p.tags.map((t) => `<span>${escapeHtml(t)}</span>`).join('')}
              </div>
            </div>
            <div class="admin-item-controls">
              <button type="button" class="ctrl-btn" data-move-proj="${escapeHtml(p.id)}" data-dir="up" ${idx === 0 ? 'disabled' : ''} title="Move Up">↑</button>
              <button type="button" class="ctrl-btn" data-move-proj="${escapeHtml(p.id)}" data-dir="down" ${idx === data.projects.length - 1 ? 'disabled' : ''} title="Move Down">↓</button>
              <button type="button" class="ctrl-btn" data-edit-proj="${escapeHtml(p.id)}">Edit</button>
              <button type="button" class="ctrl-btn is-danger" data-del-proj="${escapeHtml(p.id)}">Delete</button>
            </div>
          </article>
        `
        )
        .join('')}
      </div>
    `;
  }

  private renderProjectForm(project: ProjectItem | null): string {
    const isNew = !project;
    const p: ProjectItem = project ?? {
      id: '',
      title: '',
      category: 'web',
      badge: 'Web App',
      role: 'Full-Stack Developer',
      year: String(new Date().getFullYear()),
      summary: '',
      highlights: [],
      tags: [],
      image: '/Assets/images/activ8-preview.svg',
      liveUrl: '',
      liveLabel: 'Open Cloudflare Staging',
      isStaging: false,
      stagingNote: 'Cloudflare Workers staging URL — awaiting custom domain migration',
      featured: false,
    };

    return `
      <form class="admin-editor-panel" id="projectEditorForm">
        <div class="editor-head">
          <h3>${isNew ? 'Add New Project' : `Editing: ${escapeHtml(p.title)}`}</h3>
          <button type="button" class="ctrl-btn" id="cancelProjectEditBtn">Cancel</button>
        </div>

        <div class="form-row-two">
          <div class="field-group">
            <label for="projTitle">Project Title *</label>
            <input type="text" id="projTitle" value="${escapeHtml(p.title)}" required />
          </div>
          <div class="field-group">
            <label for="projRole">Role *</label>
            <input type="text" id="projRole" value="${escapeHtml(p.role)}" required />
          </div>
        </div>

        <div class="form-row-three">
          <div class="field-group">
            <label for="projCategory">Category</label>
            <select id="projCategory">
              <option value="client" ${p.category === 'client' ? 'selected' : ''}>Client Production</option>
              <option value="web" ${p.category === 'web' ? 'selected' : ''}>Web Apps</option>
              <option value="mobile" ${p.category === 'mobile' ? 'selected' : ''}>Mobile</option>
              <option value="ai" ${p.category === 'ai' ? 'selected' : ''}>AI &amp; Games</option>
            </select>
          </div>
          <div class="field-group">
            <label for="projBadge">Status Badge</label>
            <input type="text" id="projBadge" value="${escapeHtml(p.badge)}" placeholder="Client Production" required />
          </div>
          <div class="field-group">
            <label for="projYear">Year</label>
            <input type="text" id="projYear" value="${escapeHtml(p.year)}" placeholder="2026" />
          </div>
        </div>

        <div class="field-group">
          <label for="projSummary">Description / Summary *</label>
          <textarea id="projSummary" rows="3" required>${escapeHtml(p.summary)}</textarea>
        </div>

        <div class="form-row-two">
          <div class="field-group">
            <label for="projTags">Tech Stack Tags (comma-separated)</label>
            <input type="text" id="projTags" value="${escapeHtml(p.tags.join(', '))}" placeholder="TypeScript, Vite, Tailwind CSS, Cloudflare D1" />
          </div>
          <div class="field-group">
            <label for="projLiveUrl">Live / Staging URL</label>
            <input type="url" id="projLiveUrl" value="${escapeHtml(p.liveUrl ?? '')}" placeholder="https://..." />
          </div>
        </div>

        <div class="field-group">
          <label for="projHighlights">Architecture Highlights (one per line)</label>
          <textarea id="projHighlights" rows="3" placeholder="Built with TypeScript & Vite...">${escapeHtml(p.highlights.join('\n'))}</textarea>
        </div>

        <div class="form-row-two">
          <div class="field-group">
            <label for="projImage">Thumbnail Path or Data URL</label>
            <input type="text" id="projImage" value="${escapeHtml(p.image)}" placeholder="/Assets/images/..." />
          </div>
          <div class="field-group">
            <label for="projImagePreset">Quick Asset Preset / Upload</label>
            <div class="preset-upload-row">
              <select id="projImagePreset">
                <option value="">Choose repo asset...</option>
                ${IMAGE_PRESETS.map((pr) => `<option value="${escapeHtml(pr.value)}">${escapeHtml(pr.label)}</option>`).join('')}
              </select>
              <label class="ctrl-btn upload-label">
                Upload
                <input type="file" id="projImageFile" accept="image/*" hidden />
              </label>
            </div>
          </div>
        </div>

        <div class="form-row-two">
          <div style="display: grid; gap: 10px;">
            <label class="checkbox-field">
              <input type="checkbox" id="projIsStaging" ${p.isStaging ? 'checked' : ''} />
              <span>Cloudflare Staging Status Badge</span>
            </label>
            <label class="checkbox-field">
              <input type="checkbox" id="projFeatured" ${p.featured ? 'checked' : ''} />
              <span>Feature on Home Page</span>
            </label>
          </div>
          <div class="field-group">
            <label for="projStagingNote">Staging Note</label>
            <input type="text" id="projStagingNote" value="${escapeHtml(p.stagingNote ?? '')}" />
          </div>
        </div>

        <div class="editor-actions">
          <button type="submit" class="btn-ink-primary btn-sm">Save Project</button>
        </div>
      </form>
    `;
  }

  private renderExperienceTab(data: PortfolioData): string {
    const editingExp =
      this.editingExpId && this.editingExpId !== '__new__'
        ? data.experience.find((e) => e.id === this.editingExpId) ?? null
        : null;
    const editingSkill =
      this.editingSkillId && this.editingSkillId !== '__new__'
        ? data.skills.find((s) => s.id === this.editingSkillId) ?? null
        : null;

    return `
      <div class="admin-section-head">
        <div>
          <h2>Experience &amp; OJT Entries (${data.experience.length})</h2>
        </div>
        <button type="button" class="btn-ink-primary btn-sm" id="addNewExpBtn">+ Add Experience</button>
      </div>

      ${this.editingExpId !== null ? this.renderExpForm(editingExp) : ''}

      <div class="admin-list" style="margin-bottom: 42px;">
        ${data.experience
        .map(
          (exp, idx) => `
          <article class="admin-item-card" data-enter style="--enter-delay: ${200 + Math.min(idx, 5) * 60}ms;">
            <div class="admin-item-body">
              <div class="admin-item-top">
                <span class="project-badge-mini ${exp.isOjt ? 'client' : ''}">${escapeHtml(exp.badge)}</span>
                <span class="mono-hint">${escapeHtml(exp.period)}</span>
                ${exp.isOjt ? '<span class="staging-chip">OJT Role</span>' : ''}
              </div>
              <h3>${escapeHtml(exp.role)} — <span style="color: var(--accent-bright)">${escapeHtml(exp.company)}</span></h3>
              <p>${escapeHtml(exp.summary)}</p>
            </div>
            <div class="admin-item-controls">
              <button type="button" class="ctrl-btn" data-move-exp="${escapeHtml(exp.id)}" data-dir="up" ${idx === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="ctrl-btn" data-move-exp="${escapeHtml(exp.id)}" data-dir="down" ${idx === data.experience.length - 1 ? 'disabled' : ''}>↓</button>
              <button type="button" class="ctrl-btn" data-edit-exp="${escapeHtml(exp.id)}">Edit</button>
              <button type="button" class="ctrl-btn is-danger" data-del-exp="${escapeHtml(exp.id)}">Delete</button>
            </div>
          </article>
        `
        )
        .join('')}
      </div>

      <div class="admin-section-head">
        <div>
          <h2>Skill Groups (${data.skills.length})</h2>
        </div>
        <button type="button" class="btn-ink-primary btn-sm" id="addNewSkillBtn">+ Add Skill Group</button>
      </div>

      ${this.editingSkillId !== null ? this.renderSkillForm(editingSkill) : ''}

      <div class="admin-list">
        ${data.skills
        .map(
          (sk) => `
          <article class="admin-item-card">
            <div class="admin-item-body">
              <div class="admin-item-top">
                <span class="project-badge-mini">${escapeHtml(sk.code)}</span>
              </div>
              <h3>${escapeHtml(sk.category)}</h3>
              <div class="tags-row">
                ${sk.items.map((item) => `<span>${escapeHtml(item)}</span>`).join('')}
              </div>
            </div>
            <div class="admin-item-controls">
              <button type="button" class="ctrl-btn" data-edit-skill="${escapeHtml(sk.id)}">Edit</button>
              <button type="button" class="ctrl-btn is-danger" data-del-skill="${escapeHtml(sk.id)}">Delete</button>
            </div>
          </article>
        `
        )
        .join('')}
      </div>
    `;
  }

  private renderExpForm(exp: ExperienceItem | null): string {
    const e: ExperienceItem = exp ?? {
      id: '',
      role: '',
      company: '',
      badge: 'Experience',
      period: '2026',
      isOjt: false,
      featured: false,
      summary: '',
      highlights: [],
    };
    return `
      <form class="admin-editor-panel" id="expEditorForm">
        <div class="editor-head">
          <h3>${exp ? `Editing: ${escapeHtml(e.role)}` : 'Add Experience Entry'}</h3>
          <button type="button" class="ctrl-btn" id="cancelExpEditBtn">Cancel</button>
        </div>
        <div class="form-row-two">
          <div class="field-group">
            <label for="expRole">Role Title *</label>
            <input type="text" id="expRole" value="${escapeHtml(e.role)}" required />
          </div>
          <div class="field-group">
            <label for="expCompany">Company / Organization *</label>
            <input type="text" id="expCompany" value="${escapeHtml(e.company)}" required />
          </div>
        </div>
        <div class="form-row-two">
          <div class="field-group">
            <label for="expBadge">Badge Label</label>
            <input type="text" id="expBadge" value="${escapeHtml(e.badge)}" />
          </div>
          <div class="field-group">
            <label for="expPeriod">Period</label>
            <input type="text" id="expPeriod" value="${escapeHtml(e.period)}" />
          </div>
        </div>
        <div class="field-group">
          <label for="expSummary">Summary *</label>
          <textarea id="expSummary" rows="3" required>${escapeHtml(e.summary)}</textarea>
        </div>
        <div class="field-group">
          <label for="expHighlights">Bullet Points (one per line)</label>
          <textarea id="expHighlights" rows="3">${escapeHtml(e.highlights.join('\n'))}</textarea>
        </div>
        <div class="form-row-two">
          <label class="checkbox-field">
            <input type="checkbox" id="expIsOjt" ${e.isOjt ? 'checked' : ''} />
            <span>OJT / Internship Role</span>
          </label>
          <label class="checkbox-field">
            <input type="checkbox" id="expFeatured" ${e.featured ? 'checked' : ''} />
            <span>Highlight as Featured</span>
          </label>
        </div>
        <div class="editor-actions">
          <button type="submit" class="btn-ink-primary btn-sm">Save Experience</button>
        </div>
      </form>
    `;
  }

  private renderSkillForm(group: SkillGroup | null): string {
    const s: SkillGroup = group ?? {
      id: '',
      category: '',
      code: 'ARC.NEW',
      items: [],
    };
    return `
      <form class="admin-editor-panel" id="skillEditorForm">
        <div class="editor-head">
          <h3>${group ? `Editing: ${escapeHtml(s.category)}` : 'Add Skill Group'}</h3>
          <button type="button" class="ctrl-btn" id="cancelSkillEditBtn">Cancel</button>
        </div>
        <div class="form-row-two">
          <div class="field-group">
            <label for="skillCategory">Category Name *</label>
            <input type="text" id="skillCategory" value="${escapeHtml(s.category)}" required />
          </div>
          <div class="field-group">
            <label for="skillCode">System Code</label>
            <input type="text" id="skillCode" value="${escapeHtml(s.code)}" placeholder="ARC.FE" />
          </div>
        </div>
        <div class="field-group">
          <label for="skillItems">Skills (comma-separated) *</label>
          <input type="text" id="skillItems" value="${escapeHtml(s.items.join(', '))}" required />
        </div>
        <div class="editor-actions">
          <button type="submit" class="btn-ink-primary btn-sm">Save Skill Group</button>
        </div>
      </form>
    `;
  }

  private renderSettingsTab(data: PortfolioData): string {
    const { settings, socials } = data;
    return `
      <div class="admin-section-head">
        <div>
          <h2>Hero, About Bio &amp; Contact Settings</h2>
        </div>
      </div>

      <form class="admin-editor-panel" id="settingsForm">
        <div class="form-row-two">
          <div class="field-group">
            <label for="setBrandName">Brand Name</label>
            <input type="text" id="setBrandName" value="${escapeHtml(settings.brandName)}" required />
          </div>
          <div class="field-group">
            <label for="setFullName">Full Name</label>
            <input type="text" id="setFullName" value="${escapeHtml(settings.fullName)}" required />
          </div>
        </div>

        <div class="form-row-two">
          <div class="field-group">
            <label for="setRoleHeadline">Role Headline</label>
            <input type="text" id="setRoleHeadline" value="${escapeHtml(settings.roleHeadline)}" required />
          </div>
          <div class="field-group">
            <label for="setStatusText">Availability Status Badge</label>
            <input type="text" id="setStatusText" value="${escapeHtml(settings.statusText)}" required />
          </div>
        </div>

        <div class="form-row-two">
          <div class="field-group">
            <label for="setHeroHeadline">Hero Headline</label>
            <input type="text" id="setHeroHeadline" value="${escapeHtml(settings.heroHeadline)}" required />
          </div>
          <div class="field-group">
            <label for="setHeroAccent">Hero Accent Line (Italic Serif)</label>
            <input type="text" id="setHeroAccent" value="${escapeHtml(settings.heroAccent)}" required />
          </div>
        </div>

        <div class="field-group">
          <label for="setAboutHeadline">About Page Subheadline</label>
          <input type="text" id="setAboutHeadline" value="${escapeHtml(settings.aboutHeadline)}" required />
        </div>

        <div class="field-group">
          <label for="setHeroDesc">Hero Bio / Description</label>
          <textarea id="setHeroDesc" rows="3" required>${escapeHtml(settings.heroDescription)}</textarea>
        </div>

        <div class="form-row-two">
          <div class="field-group">
            <label for="setLocation">Location</label>
            <input type="text" id="setLocation" value="${escapeHtml(settings.location)}" />
          </div>
          <div class="field-group">
            <label for="setEducation">Education</label>
            <input type="text" id="setEducation" value="${escapeHtml(settings.education)}" />
          </div>
        </div>

        <div class="field-group">
          <label for="setAboutParagraphs">About Bio Paragraphs (separate with blank line)</label>
          <textarea id="setAboutParagraphs" rows="4">${escapeHtml(settings.aboutParagraphs.join('\n\n'))}</textarea>
        </div>

        <div class="field-group">
          <label for="setJourneyParagraphs">Journey Field Notes (separate with blank line)</label>
          <textarea id="setJourneyParagraphs" rows="4">${escapeHtml(settings.journeyParagraphs.join('\n\n'))}</textarea>
        </div>

        <div class="form-row-two">
          <div class="field-group">
            <label for="setContactEmail">Contact Email</label>
            <input type="email" id="setContactEmail" value="${escapeHtml(settings.contactEmail)}" required />
          </div>
          <div class="field-group">
            <label for="setContactHeadline">Contact Page Headline</label>
            <input type="text" id="setContactHeadline" value="${escapeHtml(settings.contactHeadline)}" required />
          </div>
        </div>

        <div class="form-row-two">
          <div class="field-group">
            <label for="setFormspree">Formspree Endpoint URL</label>
            <input type="url" id="setFormspree" value="${escapeHtml(settings.formspreeAction)}" required />
          </div>
          <div class="field-group">
            <label for="setDefaultTheme">Default Visual Theme</label>
            <select id="setDefaultTheme">
              <option value="dark" ${settings.defaultTheme === 'dark' ? 'selected' : ''}>Eclipse Ink (Dark)</option>
              <option value="paper" ${settings.defaultTheme === 'paper' ? 'selected' : ''}>Manuscript Paper (Light)</option>
            </select>
          </div>
        </div>

        <div class="field-group">
          <label for="setContactSubtitle">Contact Subtitle</label>
          <textarea id="setContactSubtitle" rows="2">${escapeHtml(settings.contactSubtitle)}</textarea>
        </div>

        <div class="field-group">
          <label for="setSocialsText">Social Links (one per line: Label | Handle | URL | Icon Path)</label>
          <textarea id="setSocialsText" rows="6" class="mono-textarea">${escapeHtml(
      socials
        .map((s) => `${s.label} | ${s.handle ?? ''} | ${s.url} | ${s.icon}`)
        .join('\n')
    )}</textarea>
        </div>

        <div class="form-row-three">
          <label class="checkbox-field">
            <input type="checkbox" id="setCustomCursor" ${settings.enableCustomCursor ? 'checked' : ''} />
            <span>Custom Cursor Reticle</span>
          </label>
          <label class="checkbox-field">
            <input type="checkbox" id="setGrainTexture" ${settings.enableGrainTexture ? 'checked' : ''} />
            <span>Manga Grain Overlay</span>
          </label>
          <label class="checkbox-field">
            <input type="checkbox" id="setChatbot" ${settings.enableChatbot ? 'checked' : ''} />
            <span>AI Assistant Widget</span>
          </label>
        </div>

        <div class="editor-actions">
          <button type="submit" class="btn-ink-primary">Save Site Settings</button>
        </div>
      </form>
    `;
  }

  private renderJsonTab(): string {
    const jsonText = cmsStore.exportJson();
    return `
      <div class="admin-section-head">
        <div>
          <h2>Export / Import Portfolio JSON</h2>
        </div>
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button type="button" class="btn-ink-primary btn-sm" id="downloadJsonBtn">Download JSON ↓</button>
          <button type="button" class="btn-ink-secondary btn-sm" id="copyJsonBtn">Copy JSON</button>
          <button type="button" class="btn-ink-ghost btn-sm" id="resetSeedBtn">Reset to Seed Defaults</button>
        </div>
      </div>

      <div class="admin-editor-panel">
        <p class="mono-hint">
          Export this JSON and replace <code>src/data/seedData.json</code> to commit your CMS changes permanently to Git/Vercel.
        </p>

        <div class="field-group">
          <label for="jsonUploadInput">Import from <code>.json</code> file</label>
          <input type="file" id="jsonUploadInput" accept=".json,application/json" />
        </div>

        <div class="field-group">
          <label for="jsonTextarea">Live Portfolio JSON Payload</label>
          <textarea id="jsonTextarea" rows="16" class="mono-textarea">${escapeHtml(jsonText)}</textarea>
        </div>

        <div class="editor-actions">
          <button type="button" class="btn-ink-primary btn-sm" id="applyJsonBtn">Import &amp; Apply JSON</button>
        </div>
      </div>
    `;
  }

  private bindDashboardEvents(data: PortfolioData): void {
    this.root.querySelectorAll<HTMLAnchorElement>('[data-admin-public]').forEach((link) => {
      link.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        const path = link.dataset.adminPublic || '/';
        this.options.onNavigate(path, 'navbar');
      });
    });

    this.root.querySelector('#adminLogoutBtn')?.addEventListener('click', () => {
      logoutAdmin();
      this.render();
    });

    this.root.querySelector('#quickExportBtn')?.addEventListener('click', () => {
      downloadTextFile('portfolio-data.json', cmsStore.exportJson());
      this.showToast('Exported portfolio-data.json');
    });

    // Tab switching
    this.root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = (btn.dataset.tab as AdminTab) ?? 'projects';
        this.editingProjectId = null;
        this.editingExpId = null;
        this.editingSkillId = null;
        this.render();
      });
    });

    // Projects Tab events
    this.root.querySelector('#addNewProjectBtn')?.addEventListener('click', () => {
      this.editingProjectId = '__new__';
      this.render();
    });
    this.root.querySelector('#cancelProjectEditBtn')?.addEventListener('click', () => {
      this.editingProjectId = null;
      this.render();
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-edit-proj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.editingProjectId = btn.dataset.editProj ?? null;
        this.render();
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-del-proj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delProj;
        if (!id) return;
        cmsStore.deleteProject(id);
        this.showToast('Project deleted');
        this.render();
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-move-proj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.moveProj;
        const dir = btn.dataset.dir as 'up' | 'down';
        if (!id) return;
        cmsStore.moveProject(id, dir);
        this.render();
      });
    });

    const projPreset = this.root.querySelector<HTMLSelectElement>('#projImagePreset');
    const projImgInput = this.root.querySelector<HTMLInputElement>('#projImage');
    projPreset?.addEventListener('change', () => {
      if (projPreset.value && projImgInput) {
        projImgInput.value = projPreset.value;
      }
    });
    const projFile = this.root.querySelector<HTMLInputElement>('#projImageFile');
    projFile?.addEventListener('change', () => {
      const file = projFile.files?.[0];
      if (!file || !projImgInput) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          projImgInput.value = reader.result;
          this.showToast('Image loaded into thumbnail field');
        }
      };
      reader.readAsDataURL(file);
    });

    this.root.querySelector<HTMLFormElement>('#projectEditorForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = (id: string) =>
        (this.root.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`#${id}`)?.value ?? '').trim();
      const checked = (id: string) => Boolean(this.root.querySelector<HTMLInputElement>(`#${id}`)?.checked);

      const isNew = this.editingProjectId === '__new__' || !this.editingProjectId;
      const existing = !isNew ? data.projects.find((p) => p.id === this.editingProjectId) : null;

      const project: ProjectItem = {
        id: existing?.id ?? uid('prj'),
        title: val('projTitle'),
        category: (val('projCategory') as ProjectCategory) || 'web',
        badge: val('projBadge') || 'Project',
        role: val('projRole') || 'Developer',
        year: val('projYear') || '2026',
        summary: val('projSummary'),
        highlights: val('projHighlights')
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        tags: val('projTags')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        image: val('projImage') || '/Assets/images/activ8-preview.svg',
        liveUrl: val('projLiveUrl') || undefined,
        liveLabel: existing?.liveLabel ?? 'Open Cloudflare Staging',
        isStaging: checked('projIsStaging'),
        stagingNote: val('projStagingNote') || undefined,
        featured: checked('projFeatured'),
      };

      cmsStore.upsertProject(project);
      this.editingProjectId = null;
      this.showToast(`Saved "${project.title}"`);
      this.render();
    });

    // Experience events
    this.root.querySelector('#addNewExpBtn')?.addEventListener('click', () => {
      this.editingExpId = '__new__';
      this.render();
    });
    this.root.querySelector('#cancelExpEditBtn')?.addEventListener('click', () => {
      this.editingExpId = null;
      this.render();
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-edit-exp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.editingExpId = btn.dataset.editExp ?? null;
        this.render();
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-del-exp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delExp;
        if (!id) return;
        cmsStore.deleteExperience(id);
        this.showToast('Experience deleted');
        this.render();
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-move-exp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.moveExp;
        const dir = btn.dataset.dir as 'up' | 'down';
        if (!id) return;
        cmsStore.moveExperience(id, dir);
        this.render();
      });
    });

    this.root.querySelector<HTMLFormElement>('#expEditorForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = (id: string) =>
        (this.root.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${id}`)?.value ?? '').trim();
      const checked = (id: string) => Boolean(this.root.querySelector<HTMLInputElement>(`#${id}`)?.checked);
      const isNew = this.editingExpId === '__new__' || !this.editingExpId;

      const exp: ExperienceItem = {
        id: isNew ? uid('exp') : (this.editingExpId as string),
        role: val('expRole'),
        company: val('expCompany'),
        badge: val('expBadge') || 'Experience',
        period: val('expPeriod') || '2026',
        isOjt: checked('expIsOjt'),
        featured: checked('expFeatured'),
        summary: val('expSummary'),
        highlights: val('expHighlights')
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
      };
      cmsStore.upsertExperience(exp);
      this.editingExpId = null;
      this.showToast(`Saved "${exp.role}"`);
      this.render();
    });

    // Skills events
    this.root.querySelector('#addNewSkillBtn')?.addEventListener('click', () => {
      this.editingSkillId = '__new__';
      this.render();
    });
    this.root.querySelector('#cancelSkillEditBtn')?.addEventListener('click', () => {
      this.editingSkillId = null;
      this.render();
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-edit-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.editingSkillId = btn.dataset.editSkill ?? null;
        this.render();
      });
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-del-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delSkill;
        if (!id) return;
        cmsStore.deleteSkillGroup(id);
        this.showToast('Skill group deleted');
        this.render();
      });
    });

    this.root.querySelector<HTMLFormElement>('#skillEditorForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = (id: string) =>
        (this.root.querySelector<HTMLInputElement>(`#${id}`)?.value ?? '').trim();
      const isNew = this.editingSkillId === '__new__' || !this.editingSkillId;
      const group: SkillGroup = {
        id: isNew ? uid('sk') : (this.editingSkillId as string),
        category: val('skillCategory'),
        code: val('skillCode') || 'ARC.MOD',
        items: val('skillItems')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      cmsStore.upsertSkillGroup(group);
      this.editingSkillId = null;
      this.showToast(`Saved "${group.category}"`);
      this.render();
    });

    // Site Settings & Social Links form
    this.root.querySelector<HTMLFormElement>('#settingsForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = (id: string) =>
        (this.root.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`#${id}`)?.value ?? '').trim();
      const checked = (id: string) => Boolean(this.root.querySelector<HTMLInputElement>(`#${id}`)?.checked);
      const themeChoice = (val('setDefaultTheme') as 'dark' | 'paper') || 'dark';

      cmsStore.updateSettings({
        brandName: val('setBrandName'),
        fullName: val('setFullName'),
        roleHeadline: val('setRoleHeadline'),
        statusText: val('setStatusText'),
        heroHeadline: val('setHeroHeadline'),
        heroAccent: val('setHeroAccent'),
        heroDescription: val('setHeroDesc'),
        aboutHeadline: val('setAboutHeadline'),
        location: val('setLocation'),
        education: val('setEducation'),
        aboutParagraphs: val('setAboutParagraphs')
          .split(/\n\s*\n/)
          .map((p) => p.trim())
          .filter(Boolean),
        journeyParagraphs: val('setJourneyParagraphs')
          .split(/\n\s*\n/)
          .map((p) => p.trim())
          .filter(Boolean),
        contactEmail: val('setContactEmail'),
        contactHeadline: val('setContactHeadline'),
        contactSubtitle: val('setContactSubtitle'),
        formspreeAction: val('setFormspree'),
        defaultTheme: themeChoice,
        enableCustomCursor: checked('setCustomCursor'),
        enableGrainTexture: checked('setGrainTexture'),
        enableChatbot: checked('setChatbot'),
      });

      const parsedSocials: SocialLink[] = val('setSocialsText')
        .split('\n')
        .map((line, index): SocialLink | null => {
          const parts = line.split('|').map((part) => part.trim());
          const label = parts[0] || '';
          const handle = parts[1] || '';
          const url = parts[2] || '';
          const icon = parts[3] || '';
          if (!label || !url) return null;
          return {
            id: data.socials[index]?.id ?? uid('soc'),
            label,
            url,
            icon,
            ...(handle ? { handle } : {}),
          };
        })
        .filter((item): item is SocialLink => item !== null);

      if (parsedSocials.length > 0) {
        cmsStore.updateSocials(parsedSocials);
      }

      this.options.onThemeApplied(themeChoice);
      this.showToast('Site settings & contact links saved');
    });

    // JSON Export / Import
    this.root.querySelector('#downloadJsonBtn')?.addEventListener('click', () => {
      downloadTextFile('portfolio-data.json', cmsStore.exportJson());
      this.showToast('Downloaded portfolio-data.json');
    });

    this.root.querySelector('#copyJsonBtn')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(cmsStore.exportJson());
        this.showToast('JSON copied to clipboard');
      } catch {
        this.showToast('Clipboard blocked — use Download JSON', 'error');
      }
    });

    const jsonArea = this.root.querySelector<HTMLTextAreaElement>('#jsonTextarea');
    const jsonUpload = this.root.querySelector<HTMLInputElement>('#jsonUploadInput');
    jsonUpload?.addEventListener('change', () => {
      const file = jsonUpload.files?.[0];
      if (!file || !jsonArea) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          jsonArea.value = reader.result;
          this.showToast('JSON file loaded into editor — click Apply');
        }
      };
      reader.readAsText(file);
    });

    this.root.querySelector('#applyJsonBtn')?.addEventListener('click', () => {
      if (!jsonArea) return;
      const res = cmsStore.importJson(jsonArea.value);
      if (!res.ok) {
        this.showToast(res.error, 'error');
        return;
      }
      this.showToast('Imported JSON successfully!');
      this.render();
    });

    this.root.querySelector('#resetSeedBtn')?.addEventListener('click', () => {
      if (window.confirm('Reset all local CMS edits back to seed defaults?')) {
        cmsStore.resetToSeed();
        this.showToast('Reset to seedData.json defaults');
        this.render();
      }
    });
  }

  destroy(): void {
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
  }
}
