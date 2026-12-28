import { ChatbotWidget } from '../components/ChatbotWidget';
import { cursorEffects } from '../effects/cursor';
import {
  bindStaggeredEntry,
  prefersReducedMotion,
  triggerRouteTransition,
  type RouteTransitionSource,
} from '../effects/routeTransition';
import type { CertificateItem, PortfolioData, ProjectItem, PublicRoute } from '../types/portfolio';
import { escapeHtml, sanitizeUrl } from '../utils/dom';

interface PortfolioViewOptions {
  onNavigate: (path: string, source?: RouteTransitionSource) => void;
  getTheme: () => 'dark' | 'paper';
  onToggleTheme: () => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  all: 'All Works',
  client: 'Client Production',
  web: 'Web Apps',
  mobile: 'Mobile',
  ai: 'AI & Games',
};

const NAV_ITEMS: Array<{ route: PublicRoute; num: string; label: string }> = [
  { route: '/', num: 'I', label: 'Home' },
  { route: '/projects', num: 'II', label: 'Projects' },
  { route: '/about', num: 'III', label: 'About & Resume' },
  { route: '/contact', num: 'IV', label: 'Contact' },
];

export class PortfolioView {
  private root: HTMLElement;
  private options: PortfolioViewOptions;
  private data: PortfolioData;
  private currentRoute: PublicRoute = '/';
  private activeFilter = 'all';
  private chatbot: ChatbotWidget;
  private modalEl: HTMLDivElement | null = null;
  private scrollCleanup: (() => void) | null = null;
  private terminalInterval: number | null = null;
  private navSequence = 0;

  constructor(root: HTMLElement, initialData: PortfolioData, options: PortfolioViewOptions) {
    this.root = root;
    this.data = initialData;
    this.options = options;
    this.chatbot = new ChatbotWidget(() => this.data);
  }

  render(
    data: PortfolioData,
    route: PublicRoute = '/',
    isNotFound = false,
    animateEntry = false,
    navSource: RouteTransitionSource = 'default'
  ): void {
    this.data = data;
    this.currentRoute = route;
    this.cleanupTransient();

    if (animateEntry) {
      this.navSequence += 1;
      triggerRouteTransition(navSource);
    }

    const { settings } = data;
    const theme = this.options.getTheme();
    const routeKey = `${isNotFound ? '404' : route}-${this.navSequence}`;
    const entryClass = animateEntry ? `is-entering is-entering-${navSource}` : '';

    const pageMarkup = isNotFound
      ? this.renderNotFoundPage()
      : route === '/projects'
        ? this.renderProjectsPage()
        : route === '/about'
          ? this.renderAboutPage()
          : route === '/contact'
            ? this.renderContactPage()
            : this.renderHomePage();

    this.root.innerHTML = `
      <div class="scroll-progress" id="scrollProgress" aria-hidden="true"></div>
      <div class="nav-backdrop" id="navBackdrop"></div>

      <header class="navbar" id="navbar">
        <div class="nav-inner">
          <a href="/" class="brand-lockup" data-route-link="/" data-nav-source="navbar" data-cursor-label="HOME">
            <img src="${escapeHtml(sanitizeUrl(settings.logoImage) || '/Assets/images/logo.png')}" alt="${escapeHtml(settings.brandName)} Logo" class="brand-avatar" />
            <div class="brand-meta">
              <span class="brand-name">${escapeHtml(settings.brandName)}<span class="accent-dot">.</span></span>
              <span class="brand-tag">${escapeHtml(settings.brandTag)}</span>
            </div>
          </a>

          <nav aria-label="Primary Navigation">
            <ul class="nav-links" id="navLinks">
              ${NAV_ITEMS.map((item) => {
                const isActive = !isNotFound && this.currentRoute === item.route;
                return `
                  <li>
                    <a
                      href="${item.route}"
                      data-route-link="${item.route}"
                      data-nav-source="navbar"
                      class="${isActive ? 'active' : ''}"
                      ${isActive ? 'aria-current="page"' : ''}
                    >
                      <span class="nav-num">${item.num}</span>
                      <span>${item.label}</span>
                    </a>
                  </li>
                `;
              }).join('')}
            </ul>
          </nav>

          <div class="nav-utilities">
            <button
              type="button"
              class="theme-pill"
              id="themeToggleBtn"
              title="Toggle Eclipse Ink / Manuscript Paper theme"
              aria-label="Toggle color theme"
            >
              <span class="pill-led"></span>
              <span>${theme === 'dark' ? 'ECLIPSE' : 'PAPER'}</span>
            </button>
            <button
              class="menu-btn"
              id="menuBtn"
              type="button"
              aria-label="Toggle navigation menu"
              aria-expanded="false"
            >
              ☰
            </button>
          </div>
        </div>
      </header>

      <main class="portfolio-main">
        <div class="page-shell ${entryClass}" data-route-key="${escapeHtml(routeKey)}">
          ${pageMarkup}
        </div>
      </main>

      <footer class="site-footer">
        <div class="footer-inner">
          <div class="footer-brand">
            <strong>${escapeHtml(settings.fullName)}</strong>
            <span>© <span class="num-mono">2026</span> Rhizmon Portfolio · Eclipse Ink Edition</span>
          </div>
          <div class="footer-links">
            ${NAV_ITEMS.map((item) => {
              const isActive = !isNotFound && this.currentRoute === item.route;
              return `<a href="${item.route}" data-route-link="${item.route}" data-nav-source="navbar" class="${isActive ? 'active' : ''}">${item.label}</a>`;
            }).join('')}
          </div>
        </div>
      </footer>
    `;

    if (route === '/projects') {
      this.applyFilterState();
    }
    if (animateEntry) {
      bindStaggeredEntry(this.root);
    }
    this.bindInteractions(animateEntry);
    this.chatbot.mount(this.root, settings.enableChatbot);
    cursorEffects.refreshInteractiveTargets();
  }

  private renderHomePage(): string {
    const { settings, projects, experience } = this.data;
    const clientCount = projects.filter((p) => p.category === 'client').length;
    const stagingCount = projects.filter((p) => p.isStaging).length;
    const featuredProjects = projects.filter((p) => p.featured).slice(0, 3);
    const showcaseList = featuredProjects.length > 0 ? featuredProjects : projects.slice(0, 3);
    const ojtEntry = experience.find((e) => e.isOjt) ?? experience[0];

    return `
      <!-- HERO STAGE -->
      <section class="hero-panel-layout">
        <div class="hero-stage" data-enter style="--enter-delay: 40ms;">
          <div>
            <div class="hero-eyebrow-row" data-enter style="--enter-delay: 90ms;">
              <span class="status-pill">
                <span class="status-dot" aria-hidden="true"></span>
                <span>${escapeHtml(settings.statusText)}</span>
              </span>
            </div>

            <h1 class="hero-title">
              <span class="hero-title-main" data-enter="slash" style="--enter-delay: 140ms;">${escapeHtml(settings.heroHeadline)}</span>
              <span class="hero-title-serif" data-enter="slash" style="--enter-delay: 210ms;">${escapeHtml(settings.heroAccent)}</span>
            </h1>

            <p class="hero-lead" data-enter style="--enter-delay: 270ms;">${escapeHtml(settings.heroDescription)}</p>

            <div class="hero-cta-row" data-enter style="--enter-delay: 320ms;">
              <a href="/projects" class="btn-ink-primary" data-route-link="/projects" data-nav-source="cta" data-magnetic>
                <span>Explore Projects</span>
                <span aria-hidden="true">→</span>
              </a>
              <a href="/about" class="btn-ink-secondary" data-route-link="/about" data-nav-source="cta" data-magnetic>
                <span>About &amp; Resume</span>
              </a>
              <a href="/contact" class="btn-ink-ghost" data-route-link="/contact" data-nav-source="cta">
                <span>Contact</span>
              </a>
            </div>
          </div>

          <div class="telemetry-strip" data-enter style="--enter-delay: 380ms;">
            <div class="telemetry-cell">
              <span class="telemetry-label">CLIENT PRODUCTION</span>
              <strong class="telemetry-val num-mono">${String(clientCount).padStart(2, '0')} Live Sites</strong>
              <span class="telemetry-sub num-mono">${stagingCount} on Cloudflare Workers</span>
            </div>
            <div class="telemetry-cell">
              <span class="telemetry-label">FIELD TRAINING</span>
              <strong class="telemetry-val">Activ8 OJT</strong>
              <span class="telemetry-sub">Technical Intern Role</span>
            </div>
            <div class="telemetry-cell">
              <span class="telemetry-label">CORE DISCIPLINE</span>
              <strong class="telemetry-val">Web &amp; AI</strong>
              <span class="telemetry-sub">TS · Cloudflare · Python</span>
            </div>
          </div>
        </div>

        <aside class="dossier-card" data-tilt-card data-cursor-label="DOSSIER" data-enter="right" style="--enter-delay: 160ms;">
          <div class="dossier-portrait-frame">
            <img
              src="${escapeHtml(sanitizeUrl(settings.profileImage) || '/Assets/images/1x1.jpg')}"
              alt="${escapeHtml(settings.fullName)} portrait"
              class="dossier-portrait"
            />
            <span class="stamp-tag dossier-year-pill num-mono">2026</span>
          </div>

          <div class="dossier-meta-block">
            <div class="dossier-name-row">
              <div>
                <h2>${escapeHtml(settings.fullName)}</h2>
                <p>${escapeHtml(settings.roleHeadline)}</p>
              </div>
              <span class="stamp-tag">BSIT</span>
            </div>

            <div class="dossier-ledger">
              <div>
                <span>BASE</span>
                <strong>${escapeHtml(settings.location)}</strong>
              </div>
              <div>
                <span>TRACK</span>
                <strong>Web + AI Engineering</strong>
              </div>
            </div>

            <div class="terminal-readout" aria-live="polite">
              <span class="prompt-arrow">&gt;_</span>
              <span id="terminalTickerText">shipping: cloudflare workers + typescript + d1</span>
            </div>
          </div>
        </aside>
      </section>

      <!-- QUICK INTRO & CRAFT PILLARS -->
      <section class="section-block">
        <div class="section-heading-row" data-reveal>
          <div>
            <h2 class="section-heading">Ink, Steel &amp; <em>Modern Architecture</em></h2>
            <p class="section-subcopy">Turning business needs, civic tools, and AI interfaces into fast, dependable web systems.</p>
          </div>
          <a href="/about" class="btn-ink-secondary btn-sm" data-route-link="/about" data-nav-source="cta">Full Bio &amp; Resume →</a>
        </div>

        <div class="pillars-grid-home">
          <article class="pillar-card" data-reveal>
            <div class="pillar-top">
              <span class="pillar-num num-mono">01</span>
              <span class="pillar-tag">INTERFACE CRAFT</span>
            </div>
            <h3>Editorial &amp; High-Contrast UI</h3>
            <p>Responsive web platforms with deliberate typography, accessible contrast, and tactile pointer feedback.</p>
          </article>

          <article class="pillar-card" data-reveal>
            <div class="pillar-top">
              <span class="pillar-num num-mono">02</span>
              <span class="pillar-tag">EDGE &amp; FULL-STACK</span>
            </div>
            <h3>Cloudflare Workers &amp; CMS</h3>
            <p>Corporate platforms engineered with TypeScript, Vite, Tailwind CSS, Cloudflare Pages, Workers, and D1 SQL.</p>
          </article>

          <article class="pillar-card" data-reveal>
            <div class="pillar-top">
              <span class="pillar-num num-mono">03</span>
              <span class="pillar-tag">APPLIED AI</span>
            </div>
            <h3>Chatbots &amp; Automation</h3>
            <p>Integrating custom FAQ assistants, prompt workflows, and Python-backed tools into real client systems.</p>
          </article>
        </div>
      </section>

      <!-- OJT HIGHLIGHT -->
      ${
        ojtEntry
          ? `
        <section class="section-block">
          <div class="ojt-callout-panel" data-reveal>
            <div class="ojt-callout-copy">
              <h3>${escapeHtml(ojtEntry.role)} — ${escapeHtml(ojtEntry.company)}</h3>
              <p>${escapeHtml(ojtEntry.summary)}</p>
            </div>
            <a href="/about" class="btn-ink-primary btn-sm" data-route-link="/about" data-nav-source="cta" data-magnetic>
              <span>View Timeline &amp; CV</span>
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </section>
      `
          : ''
      }

      <!-- FEATURED WORK HIGHLIGHTS -->
      <section class="section-block">
        <div class="section-heading-row" data-reveal>
          <div>
            <h2 class="section-heading">Featured <em>Production &amp; Builds</em></h2>
            <p class="section-subcopy">Adopted client websites currently hosted on Cloudflare Workers staging URLs alongside featured application builds.</p>
          </div>
          <a href="/projects" class="btn-ink-primary btn-sm" data-route-link="/projects" data-nav-source="cta" data-magnetic>
            <span>All Projects (<span class="num-mono">${projects.length}</span>)</span>
            <span aria-hidden="true">→</span>
          </a>
        </div>

        <div class="projects-grid is-featured-home">
          ${showcaseList.map((project, idx) => this.renderProjectCard(project, idx)).join('')}
        </div>
      </section>

      <!-- MULTI-PAGE ROUTE DECK -->
      <section class="section-block">
        <div class="route-deck">
          <a href="/projects" class="route-card" data-route-link="/projects" data-nav-source="cta" data-cursor-label="PROJECTS" data-reveal>
            <div>
              <h3>All Projects &amp; Staging</h3>
              <p>Filter commissioned client platforms, web apps, Android mobile builds, and AI game experiments.</p>
            </div>
            <span class="route-card-foot">Open /projects →</span>
          </a>

          <a href="/about" class="route-card" data-route-link="/about" data-nav-source="cta" data-cursor-label="RESUME" data-reveal>
            <div>
              <h3>About, OJT &amp; Resume</h3>
              <p>Read my engineering background, Activ8 OJT timeline, technical stack, Cisco certificates, and PDF CV.</p>
            </div>
            <span class="route-card-foot">Open /about →</span>
          </a>

          <a href="/contact" class="route-card" data-route-link="/contact" data-nav-source="cta" data-cursor-label="DISPATCH" data-reveal>
            <div>
              <h3>Contact &amp; Socials</h3>
              <p>Send a direct inquiry for freelance web platforms, internship/junior roles, or collaborations.</p>
            </div>
            <span class="route-card-foot">Open /contact →</span>
          </a>
        </div>
      </section>
    `;
  }

  private renderProjectsPage(): string {
    const { projects } = this.data;
    const categoryCounts = projects.reduce<Record<string, number>>((acc, item) => {
      acc[item.category] = (acc[item.category] ?? 0) + 1;
      return acc;
    }, {});
    const availableFilters = ['all', ...Object.keys(categoryCounts)];

    return `
      <header class="page-masthead" data-enter style="--enter-delay: 40ms;">
        <h1 class="page-title" data-enter="slash" style="--enter-delay: 100ms;">Adopted Platforms &amp; <em>Projects</em></h1>
        <p class="page-subtitle" data-enter style="--enter-delay: 160ms;">
          Commissioned client productions on Cloudflare Workers staging URLs alongside full-stack web apps, mobile tools, and AI-driven builds. Click any card to inspect its architecture dossier.
        </p>
      </header>

      <div class="filter-bar" role="tablist" aria-label="Project Categories" data-enter style="--enter-delay: 220ms;">
        ${availableFilters
          .map((cat) => {
            const count = cat === 'all' ? projects.length : categoryCounts[cat] ?? 0;
            const label = CATEGORY_LABELS[cat] ?? cat;
            const isActive = this.activeFilter === cat;
            return `
              <button
                type="button"
                class="filter-chip ${isActive ? 'active' : ''}"
                data-filter-cat="${escapeHtml(cat)}"
                role="tab"
                aria-selected="${String(isActive)}"
              >
                <span>${escapeHtml(label)}</span>
                <span class="chip-count num-mono">${count}</span>
              </button>
            `;
          })
          .join('')}
      </div>

      <div class="projects-grid" id="projectsGrid">
        ${projects.map((project, idx) => this.renderProjectCard(project, idx, idx < 6 ? 250 + idx * 70 : null)).join('')}
      </div>
    `;
  }

  private renderAboutPage(): string {
    const { settings, experience, skills, certificates } = this.data;

    return `
      <header class="page-masthead" data-enter style="--enter-delay: 40ms;">
        <div class="section-heading-row" style="margin-bottom: 0;">
          <div>
            <h1 class="page-title" data-enter="slash" style="--enter-delay: 100ms;">About &amp; <em>Resume</em></h1>
            <p class="page-subtitle" data-enter style="--enter-delay: 160ms;">Background, education, Activ8 OJT experience, technical capabilities, and verified credentials.</p>
          </div>
          <div class="resume-toolbar" data-enter style="--enter-delay: 200ms;">
            <a
              class="btn-ink-primary btn-sm"
              href="${escapeHtml(sanitizeUrl(settings.resumePdfUrl) || '/Assets/Poquiz_Resume.pdf')}"
              target="_blank"
              rel="noopener noreferrer"
              download
              data-magnetic
            >
              <span>Download Resume PDF</span>
              <span aria-hidden="true">↓</span>
            </a>
            <button type="button" class="btn-ink-secondary btn-sm" id="printResumeBtn">
              <span>Print Dossier</span>
            </button>
          </div>
        </div>
      </header>

      <div class="about-layout">
        <div class="about-narrative-card" data-enter style="--enter-delay: 230ms;">
          <h2 class="about-subhead">${escapeHtml(settings.aboutHeadline)}</h2>
          <div class="about-prose">
            ${settings.aboutParagraphs
              .map((p, idx) => `<p class="${idx === 0 ? 'has-dropcap' : ''}">${escapeHtml(p)}</p>`)
              .join('')}
          </div>

          <div class="journey-callout">
            <h3 class="journey-heading">My Journey</h3>
            ${settings.journeyParagraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
          </div>
        </div>

        <aside class="resume-sidebar-dossier" data-enter="right" style="--enter-delay: 290ms;">
          <div class="dossier-inner">
            <span class="mono-kicker" style="margin-bottom: 8px;">CURRICULUM VITAE</span>
            <h3>${escapeHtml(settings.fullName)}</h3>
            <p class="dossier-role">${escapeHtml(settings.roleHeadline)}</p>
            <dl class="dossier-facts">
              <div>
                <dt>Education</dt>
                <dd>${escapeHtml(settings.education)}</dd>
              </div>
              <div>
                <dt>OJT Experience</dt>
                <dd>Technical Intern (OJT) — Activ8</dd>
              </div>
              <div>
                <dt>Location</dt>
                <dd>${escapeHtml(settings.location)}</dd>
              </div>
              <div>
                <dt>Direct Email</dt>
                <dd><a href="mailto:${escapeHtml(settings.contactEmail)}">${escapeHtml(settings.contactEmail)}</a></dd>
              </div>
              <div>
                <dt>Verified Credentials</dt>
                <dd class="num-mono">${certificates.length} Certificates</dd>
              </div>
            </dl>
            <a href="/contact" class="btn-ink-primary btn-sm full-width" data-route-link="/contact" data-nav-source="cta">
              <span>Contact Me</span>
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </aside>
      </div>

      <!-- EXPERIENCE TIMELINE -->
      <section class="section-block">
        <h2 class="section-heading" style="margin-bottom: 22px;" data-reveal>Field Work &amp; <em>Experience</em></h2>

        <div class="experience-list">
          ${experience
            .map(
              (exp, idx) => `
            <article class="exp-card ${exp.featured ? 'is-featured' : ''}" data-reveal>
              <div class="exp-card-top">
                <div class="exp-id-cluster">
                  <span class="exp-index num-mono">EXP_${String(idx + 1).padStart(2, '0')}</span>
                  ${exp.isOjt ? '<span class="ojt-badge">OJT / INTERNSHIP</span>' : ''}
                </div>
                <span class="exp-period num-mono">${escapeHtml(exp.period)}</span>
              </div>
              <div class="exp-title-row">
                <div>
                  <h3>${escapeHtml(exp.role)}</h3>
                  <p class="exp-company">${escapeHtml(exp.company)}</p>
                </div>
                <span class="exp-badge-pill">${escapeHtml(exp.badge)}</span>
              </div>
              <p class="exp-summary">${escapeHtml(exp.summary)}</p>
              ${
                exp.highlights.length > 0
                  ? `<ul class="exp-bullets">${exp.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`
                  : ''
              }
            </article>
          `
            )
            .join('')}
        </div>
      </section>

      <!-- SKILLS MATRIX -->
      <section class="section-block">
        <h2 class="section-heading" style="margin-bottom: 22px;" data-reveal>Technical <em>Capabilities</em></h2>

        <div class="skills-matrix-grid">
          ${skills
            .map(
              (group) => `
            <article class="skill-matrix-card" data-reveal>
              <div class="skill-card-head">
                <span class="skill-code num-mono">${escapeHtml(group.code)}</span>
                <h3>${escapeHtml(group.category)}</h3>
              </div>
              <div class="skill-pills-wrap">
                ${group.items.map((item) => `<span class="skill-pill">${escapeHtml(item)}</span>`).join('')}
              </div>
            </article>
          `
            )
            .join('')}
        </div>
      </section>

      <!-- CERTIFICATES -->
      <section class="section-block">
        <div class="certs-block" data-reveal>
          <div class="certs-header">
            <h4>Verified Certificates <span class="num-mono">(${certificates.length})</span></h4>
            <span class="mono-hint">Click any credential to inspect</span>
          </div>
          <div class="certs-grid">
            ${certificates
              .map(
                (cert) => `
              <button type="button" class="cert-thumb" data-cert-id="${escapeHtml(cert.id)}" data-cursor-label="INSPECT">
                <img src="${escapeHtml(sanitizeUrl(cert.image))}" alt="${escapeHtml(cert.title)}" loading="lazy" />
                <span class="cert-caption">${escapeHtml(cert.issuer)}</span>
              </button>
            `
              )
              .join('')}
          </div>
        </div>
      </section>
    `;
  }

  private renderContactPage(): string {
    const { settings, socials } = this.data;

    return `
      <header class="page-masthead" data-enter style="--enter-delay: 40ms;">
        <h1 class="page-title" data-enter="slash" style="--enter-delay: 100ms;">${escapeHtml(settings.contactHeadline)}</h1>
        <p class="page-subtitle" data-enter style="--enter-delay: 160ms;">${escapeHtml(settings.contactSubtitle)}</p>
      </header>

      <div class="contact-layout">
        <div class="contact-info-panel" data-enter style="--enter-delay: 220ms;">
          <div class="status-pill" style="align-self: flex-start;">
            <span class="status-dot" aria-hidden="true"></span>
            <span>${escapeHtml(settings.statusText)}</span>
          </div>

          <div class="direct-email-box">
            <div>
              <span class="telemetry-label">DIRECT EMAIL</span>
              <strong class="email-address">${escapeHtml(settings.contactEmail)}</strong>
            </div>
            <div class="email-actions">
              <button type="button" class="btn-ink-secondary btn-sm" id="copyEmailBtn">Copy</button>
              <a href="mailto:${escapeHtml(settings.contactEmail)}" class="btn-ink-primary btn-sm">Email ↗</a>
            </div>
          </div>

          <div class="socials-grid">
            ${socials
              .map((soc, idx) => {
                const safeHref = sanitizeUrl(soc.url, true);
                const safeIcon = sanitizeUrl(soc.icon);
                return `
                  <a
                    href="${escapeHtml(safeHref)}"
                    ${safeHref.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''}
                    class="social-tile"
                    data-cursor-label="OPEN"
                    data-enter
                    style="--enter-delay: ${260 + idx * 50}ms;"
                  >
                    ${safeIcon ? `<img src="${escapeHtml(safeIcon)}" alt="${escapeHtml(soc.label)}" />` : ''}
                    <div>
                      <strong>${escapeHtml(soc.label)}</strong>
                      ${soc.handle ? `<span>${escapeHtml(soc.handle)}</span>` : ''}
                    </div>
                    <span class="tile-arrow" aria-hidden="true">↗</span>
                  </a>
                `;
              })
              .join('')}
          </div>
        </div>

        <div class="contact-form-panel" data-enter="right" style="--enter-delay: 280ms;">
          <div class="panel-header-strip">
            <span class="mono-kicker">DISPATCH_MESSAGE.SH</span>
          </div>
          <form
            class="ink-form"
            id="contactForm"
            method="POST"
            action="${escapeHtml(sanitizeUrl(settings.formspreeAction) || 'https://formspree.io/f/xlgvzqky')}"
          >
            <div class="form-row-two">
              <div class="field-group">
                <label for="contactName">Your Name</label>
                <input type="text" id="contactName" name="name" placeholder="Jane Doe" required />
              </div>
              <div class="field-group">
                <label for="contactEmail">Your Email</label>
                <input type="email" id="contactEmail" name="email" placeholder="jane@company.com" required />
              </div>
            </div>
            <div class="field-group">
              <label for="contactSubject">Subject</label>
              <input type="text" id="contactSubject" name="subject" placeholder="Web Platform / OJT / Collaboration" required />
            </div>
            <div class="field-group">
              <label for="contactMessage">Message</label>
              <textarea id="contactMessage" name="message" rows="6" placeholder="Tell me about your project, timeline, or opportunity..." required></textarea>
            </div>
            <div id="formMessage" class="form-feedback" role="status" aria-live="polite"></div>
            <button type="submit" class="btn-ink-primary full-width" id="contactSubmitBtn" data-magnetic>
              <span>Transmit Message</span>
              <span aria-hidden="true">→</span>
            </button>
          </form>
        </div>
      </div>
    `;
  }

  private renderNotFoundPage(): string {
    return `
      <section class="manga-panel" style="padding: 42px 32px; max-width: 680px; margin: 40px auto; --enter-delay: 60ms;" data-enter>
        <h1 class="page-title" style="margin: 0 0 12px;">Chronicle Not Found</h1>
        <p class="page-subtitle" style="margin-bottom: 24px;">
          The requested path does not exist in this portfolio archive. Return to one of the main chapters below.
        </p>
        <div class="hero-cta-row" style="margin-bottom: 0;">
          <a href="/" class="btn-ink-primary" data-route-link="/" data-nav-source="cta">Return Home →</a>
          <a href="/projects" class="btn-ink-secondary" data-route-link="/projects" data-nav-source="cta">View Projects</a>
          <a href="/about" class="btn-ink-ghost" data-route-link="/about" data-nav-source="cta">About &amp; Resume</a>
        </div>
      </section>
    `;
  }

  private renderProjectCard(project: ProjectItem, idx: number, enterDelayMs: number | null = null): string {
    const safeImg = sanitizeUrl(project.image);
    const safeLive = sanitizeUrl(project.liveUrl, false);
    const isClient = project.category === 'client';
    const animAttr =
      enterDelayMs !== null
        ? `data-enter style="--enter-delay: ${enterDelayMs}ms;"`
        : 'data-reveal';

    return `
      <article
        class="project-card-manga ${isClient ? 'is-client' : ''}"
        data-category="${escapeHtml(project.category)}"
        data-project-id="${escapeHtml(project.id)}"
        data-tilt-card
        ${animAttr}
      >
        <button
          type="button"
          class="project-media-trigger"
          data-open-project="${escapeHtml(project.id)}"
          data-cursor-label="INSPECT"
          aria-label="Inspect ${escapeHtml(project.title)} details"
        >
          ${safeImg ? `<img src="${escapeHtml(safeImg)}" alt="${escapeHtml(project.title)} preview" loading="lazy" />` : '<div class="project-placeholder">NO PREVIEW</div>'}
          <span class="media-hover-bar">Click to inspect architecture dossier</span>
        </button>

        <div class="project-card-body">
          <div class="project-meta-row">
            <span class="project-index-year num-mono">${String(idx + 1).padStart(2, '0')} · ${escapeHtml(project.year || '2026')}</span>
            <span class="project-badge-mini ${isClient ? 'client' : ''}">${escapeHtml(project.badge)}</span>
          </div>

          <h3>${escapeHtml(project.title)}</h3>
          <p class="project-role-line">${escapeHtml(project.role)}</p>
          <p class="project-summary">${escapeHtml(project.summary)}</p>

          ${
            project.isStaging
              ? `
            <div class="staging-banner">
              <span class="staging-led" aria-hidden="true"></span>
              <span>${escapeHtml(project.stagingNote || 'Cloudflare Workers staging URL — awaiting custom domain migration')}</span>
            </div>
          `
              : ''
          }

          <div class="tags-row">
            ${project.tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join('')}
          </div>

          <div class="project-card-actions">
            <button type="button" class="btn-card-inspect" data-open-project="${escapeHtml(project.id)}">
              Inspect Dossier
            </button>
            ${
              safeLive
                ? `<a href="${escapeHtml(safeLive)}" target="_blank" rel="noopener noreferrer" class="btn-card-live" data-cursor-label="OPEN ↗">Live Staging ↗</a>`
                : ''
            }
          </div>
        </div>
      </article>
    `;
  }

  private applyFilterState(animate = false): void {
    const cards = this.root.querySelectorAll<HTMLElement>('.project-card-manga[data-category]');
    const reduced = prefersReducedMotion();
    let visibleIdx = 0;

    cards.forEach((card) => {
      const match = this.activeFilter === 'all' || card.dataset.category === this.activeFilter;
      card.classList.toggle('is-hidden-filter', !match);
      card.classList.remove('is-filter-entering');

      if (match) {
        card.classList.add('is-revealed', 'is-entered');
        if (animate && !reduced) {
          card.style.setProperty('--filter-delay', `${Math.min(visibleIdx, 6) * 50}ms`);
          void card.offsetWidth;
          card.classList.add('is-filter-entering');
        }
        visibleIdx += 1;
      }
    });
  }

  private bindInteractions(animateEntry: boolean): void {
    this.root.querySelector('#themeToggleBtn')?.addEventListener('click', () => {
      this.options.onToggleTheme();
    });

    // Mobile menu drawer
    const menuBtn = this.root.querySelector<HTMLButtonElement>('#menuBtn');
    const navLinks = this.root.querySelector<HTMLElement>('#navLinks');
    const navBackdrop = this.root.querySelector<HTMLElement>('#navBackdrop');
    const setMenuOpen = (open: boolean) => {
      if (!menuBtn || !navLinks) return;
      navLinks.classList.toggle('active', open);
      navBackdrop?.classList.toggle('active', open);
      document.body.classList.toggle('menu-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.textContent = open ? '✕' : '☰';
    };

    menuBtn?.addEventListener('click', () => {
      const next = !navLinks?.classList.contains('active');
      setMenuOpen(Boolean(next));
    });
    navBackdrop?.addEventListener('click', () => setMenuOpen(false));

    // Multi-page route links with source awareness
    this.root.querySelectorAll<HTMLAnchorElement>('a[data-route-link]').forEach((link) => {
      link.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        const target = link.dataset.routeLink;
        if (!target) return;
        e.preventDefault();
        const sourceAttr = link.dataset.navSource;
        const source: RouteTransitionSource =
          sourceAttr === 'navbar' || sourceAttr === 'cta' ? sourceAttr : 'default';
        setMenuOpen(false);
        this.options.onNavigate(target, source);
      });
    });

    // rAF-throttled scroll progress bar (GPU scaleX, never layout width)
    const navbar = this.root.querySelector<HTMLElement>('#navbar');
    const progress = this.root.querySelector<HTMLElement>('#scrollProgress');
    let scrollRaf: number | null = null;

    const applyScrollState = () => {
      scrollRaf = null;
      const y = window.scrollY || document.documentElement.scrollTop;
      navbar?.classList.toggle('scrolled', y > 16);
      if (progress) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
        progress.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }
    };

    const onScroll = () => {
      if (scrollRaf === null) {
        scrollRaf = requestAnimationFrame(applyScrollState);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    applyScrollState();

    // Terminal ticker on Home
    const tickerEl = this.root.querySelector<HTMLElement>('#terminalTickerText');
    const tickerLines = [
      'shipping: cloudflare workers + typescript + d1',
      'experience: technical intern (ojt) @ activ8',
      'building: modern web platforms & ai assistants',
      'status: open to web & ai engineering roles',
    ];
    let tickerIdx = 0;
    if (tickerEl) {
      this.terminalInterval = window.setInterval(() => {
        tickerIdx = (tickerIdx + 1) % tickerLines.length;
        tickerEl.textContent = tickerLines[tickerIdx];
      }, 3200);
    }

    // Scroll reveal observer
    const revealEls = this.root.querySelectorAll<HTMLElement>('[data-reveal]');
    const reduced = prefersReducedMotion();
    if (!animateEntry || reduced || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-revealed'));
    } else {
      let aboveFoldIdx = 0;
      const obs = new IntersectionObserver(
        (entries) => {
          let batchCount = 0;
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const target = entry.target as HTMLElement;
              if (!target.style.getPropertyValue('--reveal-delay')) {
                target.style.setProperty('--reveal-delay', `${(batchCount % 4) * 65}ms`);
                batchCount += 1;
              }
              target.classList.add('is-revealed');
              obs.unobserve(target);
            }
          });
        },
        { threshold: 0.08, rootMargin: '0px 0px -28px 0px' }
      );
      revealEls.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.bottom < 0) {
          el.classList.add('is-revealed');
          return;
        }
        if (rect.height > 0 && rect.top < window.innerHeight) {
          el.style.setProperty('--reveal-delay', `${200 + (aboveFoldIdx % 4) * 65}ms`);
          aboveFoldIdx += 1;
        }
        obs.observe(el);
      });
    }

    // Category filter buttons (/projects)
    this.root.querySelectorAll<HTMLButtonElement>('[data-filter-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeFilter = btn.dataset.filterCat ?? 'all';
        this.root.querySelectorAll<HTMLButtonElement>('[data-filter-cat]').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        this.applyFilterState(true);
      });
    });

    // Project modal triggers
    this.root.querySelectorAll<HTMLElement>('[data-open-project]').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const id = trigger.dataset.openProject;
        const proj = this.data.projects.find((p) => p.id === id);
        if (proj) this.openProjectModal(proj);
      });
    });

    // Certificate lightbox triggers (/about)
    this.root.querySelectorAll<HTMLElement>('[data-cert-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.certId;
        const cert = this.data.certificates.find((c) => c.id === id);
        if (cert) this.openCertModal(cert);
      });
    });

    // Print Resume (/about)
    this.root.querySelector('#printResumeBtn')?.addEventListener('click', () => {
      window.print();
    });

    // Copy email (/contact)
    const copyBtn = this.root.querySelector<HTMLButtonElement>('#copyEmailBtn');
    copyBtn?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(this.data.settings.contactEmail);
        copyBtn.textContent = 'Copied!';
        window.setTimeout(() => {
          copyBtn.textContent = 'Copy';
        }, 1800);
      } catch {
        copyBtn.textContent = this.data.settings.contactEmail;
      }
    });

    // Contact form (/contact)
    const contactForm = this.root.querySelector<HTMLFormElement>('#contactForm');
    const formFeedback = this.root.querySelector<HTMLElement>('#formMessage');
    const submitBtn = this.root.querySelector<HTMLButtonElement>('#contactSubmitBtn');
    contactForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!formFeedback || !submitBtn) return;

      submitBtn.disabled = true;
      submitBtn.textContent = 'Transmitting...';
      formFeedback.className = 'form-feedback';
      formFeedback.textContent = '';

      try {
        const res = await fetch(contactForm.action, {
          method: 'POST',
          body: new FormData(contactForm),
          headers: { Accept: 'application/json' },
        });
        if (res.ok) {
          formFeedback.classList.add('is-success');
          formFeedback.textContent = "Message transmitted! I'll respond as soon as possible.";
          contactForm.reset();
        } else {
          formFeedback.classList.add('is-error');
          formFeedback.textContent = 'Could not submit via form endpoint. Try emailing directly.';
        }
      } catch {
        formFeedback.classList.add('is-error');
        formFeedback.textContent = 'Network error. Please try again or use direct email.';
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<span>Transmit Message</span><span aria-hidden="true">→</span>';
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        this.closeModal();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    this.scrollCleanup = () => {
      if (scrollRaf !== null) {
        cancelAnimationFrame(scrollRaf);
        scrollRaf = null;
      }
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('keydown', onKeyDown);
    };
  }

  private ensureModal(): HTMLDivElement {
    if (this.modalEl && document.body.contains(this.modalEl)) return this.modalEl;
    const modal = document.createElement('div');
    modal.className = 'dossier-modal-overlay';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.addEventListener('click', (e) => {
      if (e.target === modal) this.closeModal();
    });
    document.body.appendChild(modal);
    this.modalEl = modal;
    return modal;
  }

  private closeModal(): void {
    if (!this.modalEl) return;
    this.modalEl.classList.remove('active');
    document.body.classList.remove('modal-open');
  }

  private openProjectModal(project: ProjectItem): void {
    const modal = this.ensureModal();
    const safeImg = sanitizeUrl(project.image);
    const safeLive = sanitizeUrl(project.liveUrl, false);

    modal.innerHTML = `
      <div class="dossier-modal">
        <div class="modal-header-bar">
          <span class="chrome-title num-mono">PROJECT_DOSSIER // ${escapeHtml(project.id.toUpperCase())}</span>
          <button type="button" class="modal-close-btn" aria-label="Close modal">✕</button>
        </div>
        ${safeImg ? `<div class="modal-cover-wrap"><img src="${escapeHtml(safeImg)}" alt="${escapeHtml(project.title)}" /></div>` : ''}
        <div class="modal-content-pad">
          <div class="modal-tags-head">
            <span class="project-badge-mini ${project.category === 'client' ? 'client' : ''}">${escapeHtml(project.badge)}</span>
            <span class="modal-meta-text num-mono">${escapeHtml(project.year || '2026')} · ${escapeHtml(project.role)}</span>
          </div>
          <h3>${escapeHtml(project.title)}</h3>
          ${
            project.isStaging
              ? `<div class="staging-banner"><span class="staging-led"></span><span>${escapeHtml(project.stagingNote || 'Deployed on Cloudflare Workers staging URL')}</span></div>`
              : ''
          }
          <p class="modal-summary">${escapeHtml(project.summary)}</p>
          ${
            project.highlights.length > 0
              ? `
            <div class="modal-section-label">ARCHITECTURE &amp; HIGHLIGHTS</div>
            <ul class="modal-highlights-list">
              ${project.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}
            </ul>
          `
              : ''
          }
          <div class="tags-row">
            ${project.tags.map((t) => `<span>${escapeHtml(t)}</span>`).join('')}
          </div>
          <div class="modal-actions-row">
            ${
              safeLive
                ? `<a href="${escapeHtml(safeLive)}" target="_blank" rel="noopener noreferrer" class="btn-ink-primary"><span>${escapeHtml(project.liveLabel || 'Visit Live Staging')}</span><span>↗</span></a>`
                : ''
            }
            <button type="button" class="btn-ink-secondary modal-close-action">Close Dossier</button>
          </div>
        </div>
      </div>
    `;

    modal.querySelector('.modal-close-btn')?.addEventListener('click', () => this.closeModal());
    modal.querySelector('.modal-close-action')?.addEventListener('click', () => this.closeModal());
    modal.classList.add('active');
    document.body.classList.add('modal-open');
  }

  private openCertModal(cert: CertificateItem): void {
    const modal = this.ensureModal();
    const safeImg = sanitizeUrl(cert.image);

    modal.innerHTML = `
      <div class="dossier-modal">
        <div class="modal-header-bar">
          <span class="chrome-title num-mono">VERIFIED_CREDENTIAL // ${escapeHtml(cert.issuer.toUpperCase())}</span>
          <button type="button" class="modal-close-btn" aria-label="Close modal">✕</button>
        </div>
        ${safeImg ? `<div class="modal-cover-wrap is-cert"><img src="${escapeHtml(safeImg)}" alt="${escapeHtml(cert.title)}" /></div>` : ''}
        <div class="modal-content-pad">
          <span class="project-badge-mini">Certificate</span>
          <h3>${escapeHtml(cert.title)}</h3>
          <p class="modal-summary">Issued by ${escapeHtml(cert.issuer)}.</p>
          <div class="modal-actions-row">
            ${safeImg ? `<a href="${escapeHtml(safeImg)}" target="_blank" rel="noopener noreferrer" class="btn-ink-primary">Open Full Resolution ↗</a>` : ''}
            <button type="button" class="btn-ink-secondary modal-close-action">Close</button>
          </div>
        </div>
      </div>
    `;

    modal.querySelector('.modal-close-btn')?.addEventListener('click', () => this.closeModal());
    modal.querySelector('.modal-close-action')?.addEventListener('click', () => this.closeModal());
    modal.classList.add('active');
    document.body.classList.add('modal-open');
  }

  private cleanupTransient(): void {
    this.scrollCleanup?.();
    this.scrollCleanup = null;
    if (this.terminalInterval !== null) {
      clearInterval(this.terminalInterval);
      this.terminalInterval = null;
    }
    this.closeModal();
    this.chatbot.unmount();
  }

  destroy(): void {
    this.cleanupTransient();
    this.modalEl?.remove();
    this.modalEl = null;
  }
}
