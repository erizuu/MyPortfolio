import seedJson from '../data/seedData.json';
import type {
  ExperienceItem,
  PortfolioData,
  ProjectItem,
  SiteSettings,
  SkillGroup,
  SocialLink,
} from '../types/portfolio';

const STORAGE_KEY = 'rhizmon_portfolio_cms_v4';

function cloneSeed(): PortfolioData {
  return JSON.parse(JSON.stringify(seedJson)) as PortfolioData;
}

function isValidPortfolioData(candidate: unknown): candidate is PortfolioData {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Partial<PortfolioData>;
  return (
    typeof obj.settings === 'object' &&
    obj.settings !== null &&
    Array.isArray(obj.projects) &&
    Array.isArray(obj.experience) &&
    Array.isArray(obj.skills)
  );
}

function mergeWithSeed(parsed: Partial<PortfolioData>): PortfolioData {
  const base = cloneSeed();
  const mergedSettings: SiteSettings = {
    ...base.settings,
    ...(parsed.settings ?? {}),
  };
  if (mergedSettings.brandTag === 'CODEX // WEB · AI') {
    mergedSettings.brandTag = base.settings.brandTag;
  }
  return {
    version: typeof parsed.version === 'number' ? parsed.version : base.version,
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : base.updatedAt,
    settings: mergedSettings,
    projects: Array.isArray(parsed.projects) ? parsed.projects : base.projects,
    experience: Array.isArray(parsed.experience) ? parsed.experience : base.experience,
    skills: Array.isArray(parsed.skills) ? parsed.skills : base.skills,
    certificates: Array.isArray(parsed.certificates) ? parsed.certificates : base.certificates,
    socials: Array.isArray(parsed.socials) ? parsed.socials : base.socials,
  };
}

type Listener = (data: PortfolioData) => void;

class CmsStore {
  private data: PortfolioData;
  private listeners = new Set<Listener>();

  constructor() {
    this.data = this.loadInitial();
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (event) => {
        if (event.key === STORAGE_KEY) {
          this.data = this.loadInitial();
          this.emit();
        }
      });
    }
  }

  private loadInitial(): PortfolioData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloneSeed();
      const parsed = JSON.parse(raw) as unknown;
      if (isValidPortfolioData(parsed)) {
        return mergeWithSeed(parsed);
      }
    } catch {
      // Fall back to seed data if localStorage is unavailable or corrupted
    }
    return cloneSeed();
  }

  private persist(next: PortfolioData): void {
    const stamped: PortfolioData = {
      ...next,
      updatedAt: new Date().toISOString(),
    };
    this.data = stamped;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped));
    } catch {
      // Ignore storage quota errors in restricted browsing modes
    }
    this.emit();
  }

  private emit(): void {
    const snapshot = this.getData();
    this.listeners.forEach((listener) => listener(snapshot));
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getData(): PortfolioData {
    return JSON.parse(JSON.stringify(this.data)) as PortfolioData;
  }

  hasLocalOverrides(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEY) !== null;
    } catch {
      return false;
    }
  }

  resetToSeed(): PortfolioData {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    this.data = cloneSeed();
    this.emit();
    return this.getData();
  }

  exportJson(): string {
    return JSON.stringify(this.data, null, 2);
  }

  importJson(raw: string): { ok: true; data: PortfolioData } | { ok: false; error: string } {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!isValidPortfolioData(parsed)) {
        return {
          ok: false,
          error: 'JSON must include settings, projects[], experience[], and skills[] arrays.',
        };
      }
      const merged = mergeWithSeed(parsed);
      this.persist(merged);
      return { ok: true, data: merged };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Invalid JSON syntax.',
      };
    }
  }

  updateSettings(partial: Partial<SiteSettings>): void {
    const next = this.getData();
    next.settings = { ...next.settings, ...partial };
    this.persist(next);
  }

  updateSocials(socials: SocialLink[]): void {
    const next = this.getData();
    next.socials = socials;
    this.persist(next);
  }

  upsertProject(project: ProjectItem): void {
    const next = this.getData();
    const idx = next.projects.findIndex((p) => p.id === project.id);
    if (idx >= 0) {
      next.projects[idx] = project;
    } else {
      next.projects.unshift(project);
    }
    this.persist(next);
  }

  deleteProject(id: string): void {
    const next = this.getData();
    next.projects = next.projects.filter((p) => p.id !== id);
    this.persist(next);
  }

  moveProject(id: string, direction: 'up' | 'down'): void {
    const next = this.getData();
    const idx = next.projects.findIndex((p) => p.id === id);
    if (idx < 0) return;
    const target = direction === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= next.projects.length) return;
    const [item] = next.projects.splice(idx, 1);
    next.projects.splice(target, 0, item);
    this.persist(next);
  }

  upsertExperience(item: ExperienceItem): void {
    const next = this.getData();
    const idx = next.experience.findIndex((e) => e.id === item.id);
    if (idx >= 0) {
      next.experience[idx] = item;
    } else {
      next.experience.unshift(item);
    }
    this.persist(next);
  }

  deleteExperience(id: string): void {
    const next = this.getData();
    next.experience = next.experience.filter((e) => e.id !== id);
    this.persist(next);
  }

  moveExperience(id: string, direction: 'up' | 'down'): void {
    const next = this.getData();
    const idx = next.experience.findIndex((e) => e.id === id);
    if (idx < 0) return;
    const target = direction === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= next.experience.length) return;
    const [item] = next.experience.splice(idx, 1);
    next.experience.splice(target, 0, item);
    this.persist(next);
  }

  upsertSkillGroup(group: SkillGroup): void {
    const next = this.getData();
    const idx = next.skills.findIndex((s) => s.id === group.id);
    if (idx >= 0) {
      next.skills[idx] = group;
    } else {
      next.skills.push(group);
    }
    this.persist(next);
  }

  deleteSkillGroup(id: string): void {
    const next = this.getData();
    next.skills = next.skills.filter((s) => s.id !== id);
    this.persist(next);
  }
}

export const cmsStore = new CmsStore();
