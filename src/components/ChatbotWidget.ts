import type { PortfolioData } from '../types/portfolio';
import { escapeHtml, sanitizeUrl } from '../utils/dom';

function buildDynamicReply(query: string, data: PortfolioData): string {
  const q = query.toLowerCase().trim();
  const { settings, projects, experience, skills } = data;

  if (q.includes('activ8')) {
    const ojt = experience.find((e) => e.company.toLowerCase().includes('activ8'));
    const site = projects.find((p) => p.title.toLowerCase().includes('activ8'));
    const parts: string[] = [];
    if (ojt) {
      parts.push(
        `${settings.brandName} served as a ${ojt.role} at ${ojt.company} (${ojt.badge}): ${ojt.summary}`
      );
    }
    if (site) {
      parts.push(
        `He also built the ${site.title}${site.liveUrl ? ` (${site.liveUrl})` : ''} — ${site.stagingNote ?? site.summary}`
      );
    }
    return parts.join(' ') || 'Rhizmon completed his Technical Intern (OJT) at Activ8 and built their redesigned website.';
  }

  if (q.includes('optimum')) {
    const site = projects.find((p) => p.title.toLowerCase().includes('optimum'));
    if (site) {
      return `${site.title}: ${site.summary} Stack: ${site.tags.join(', ')}.${site.liveUrl ? ` Staging: ${site.liveUrl}` : ''}`;
    }
  }

  if (q.includes('ojt') || q.includes('intern') || q.includes('experience') || q.includes('resume') || q.includes('work')) {
    const list = experience.map((e) => `${e.role} at ${e.company} (${e.badge})`).join('; ');
    return `Experience highlights (view full timeline on /about): ${list}. Education: ${settings.education}.`;
  }

  if (q.includes('project') || q.includes('build') || q.includes('site') || q.includes('app')) {
    const names = projects.map((p) => `${p.title} [${p.badge}]`).join(', ');
    return `Portfolio projects (${projects.length} total on /projects): ${names}. Open any project card to inspect its full dossier and staging links.`;
  }

  if (q.includes('skill') || q.includes('tech') || q.includes('stack') || q.includes('language')) {
    const summary = skills.map((g) => `${g.category}: ${g.items.join(', ')}`).join(' | ');
    return `Technical stack — ${summary}`;
  }

  if (q.includes('contact') || q.includes('email') || q.includes('hire') || q.includes('reach')) {
    return `You can reach ${settings.fullName} directly at ${settings.contactEmail} or via the inquiry form on the /contact page.`;
  }

  return `I'm ${settings.brandName}'s portfolio assistant! Ask me about his Activ8 OJT experience, client builds (Activ8 & Optimum Networks Enterprises), technical stack, or how to get in touch.`;
}

export class ChatbotWidget {
  private container: HTMLElement | null = null;
  private getData: () => PortfolioData;
  private isOpen = false;
  private hasGreeted = false;

  constructor(getData: () => PortfolioData) {
    this.getData = getData;
  }

  mount(parent: HTMLElement, enabled: boolean): void {
    this.unmount();
    if (!enabled) return;

    const wrap = document.createElement('div');
    wrap.className = 'chatbot-root';
    wrap.innerHTML = `
      <div class="chatbot-container" id="chatbotContainer" aria-label="AI Portfolio Assistant" aria-hidden="true">
        <div class="chatbot-header">
          <div class="chatbot-title-wrap">
            <span class="chatbot-led" aria-hidden="true"></span>
            <div>
              <h3>ORACLE // ASSISTANT</h3>
              <span class="chatbot-sub">Live Portfolio Knowledge Base</span>
            </div>
          </div>
          <button class="chatbot-close" id="chatbotClose" type="button" aria-label="Close AI Assistant">✕</button>
        </div>
        <div class="chatbot-messages" id="chatbotMessages"></div>
        <div class="chatbot-quick-chips" id="chatbotQuickChips">
          <button type="button" data-chip="Tell me about Activ8 OJT">Activ8 OJT</button>
          <button type="button" data-chip="Tell me about Optimum Networks">Optimum Site</button>
          <button type="button" data-chip="What is his tech stack?">Tech Stack</button>
        </div>
        <form class="chatbot-input-area" id="chatbotForm">
          <input type="text" id="chatbotInput" placeholder="Ask about projects, OJT, stack..." autocomplete="off" />
          <button id="chatbotSend" type="submit">Send</button>
        </form>
      </div>
      <button class="chatbot-toggle" id="chatbotToggle" type="button" data-magnetic>
        <span class="chatbot-toggle-dot" aria-hidden="true"></span>
        <span>Ask AI</span>
      </button>
    `;

    parent.appendChild(wrap);
    this.container = wrap;
    this.bindEvents();
  }

  unmount(): void {
    this.container?.remove();
    this.container = null;
    this.isOpen = false;
    this.hasGreeted = false;
  }

  private bindEvents(): void {
    if (!this.container) return;
    const toggle = this.container.querySelector<HTMLButtonElement>('#chatbotToggle');
    const panel = this.container.querySelector<HTMLDivElement>('#chatbotContainer');
    const closeBtn = this.container.querySelector<HTMLButtonElement>('#chatbotClose');
    const form = this.container.querySelector<HTMLFormElement>('#chatbotForm');
    const input = this.container.querySelector<HTMLInputElement>('#chatbotInput');
    const messages = this.container.querySelector<HTMLDivElement>('#chatbotMessages');
    const chips = this.container.querySelectorAll<HTMLButtonElement>('[data-chip]');

    if (!toggle || !panel || !closeBtn || !form || !input || !messages) return;

    const setOpen = (next: boolean) => {
      this.isOpen = next;
      panel.classList.toggle('active', next);
      panel.setAttribute('aria-hidden', String(!next));
      if (next) {
        if (!this.hasGreeted) {
          this.appendMsg(
            messages,
            `Greetings! Ask me about ${this.getData().settings.brandName}'s Activ8 OJT, client staging sites, or technical stack.`,
            'ai'
          );
          this.hasGreeted = true;
        }
        input.focus();
      }
    };

    toggle.addEventListener('click', () => setOpen(!this.isOpen));
    closeBtn.addEventListener('click', () => setOpen(false));

    const handleSend = async (rawText: string) => {
      const msg = rawText.trim();
      if (!msg) return;
      this.appendMsg(messages, msg, 'user');
      input.value = '';

      const typingEl = this.appendMsg(messages, 'Consulting chronicle...', 'ai');
      const reply = buildDynamicReply(msg, this.getData());

      window.setTimeout(() => {
        typingEl.textContent = reply;
        messages.scrollTop = messages.scrollHeight;
      }, 160);
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void handleSend(input.value);
    });

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const prompt = chip.dataset.chip ?? '';
        void handleSend(prompt);
      });
    });
  }

  private appendMsg(container: HTMLElement, text: string, sender: 'user' | 'ai'): HTMLElement {
    const row = document.createElement('div');
    row.className = `chatbot-message ${sender}`;
    const bubble = document.createElement('div');
    bubble.className = 'chatbot-message-content';
    bubble.innerHTML = escapeHtml(text);
    row.appendChild(bubble);
    container.appendChild(row);
    container.scrollTop = container.scrollHeight;
    return bubble;
  }
}

export function getSafeHref(url?: string): string {
  return sanitizeUrl(url, true);
}
