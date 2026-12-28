import './styles/main.css';
import { cursorEffects } from './effects/cursor';
import { emberEngine } from './effects/emberEngine';
import type { RouteTransitionSource } from './effects/routeTransition';
import { cmsStore } from './store/cmsStore';
import type { PublicRoute } from './types/portfolio';
import { AdminView } from './views/AdminView';
import { PortfolioView } from './views/PortfolioView';

const THEME_OVERRIDE_KEY = 'rhizmon_theme_override_v2';

type ResolvedRoute =
  | { kind: 'admin' }
  | { kind: 'public'; route: PublicRoute }
  | { kind: 'not-found'; path: string };

function normalizePath(pathname: string): string {
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned || '/';
}

function resolveRoute(pathname: string): ResolvedRoute {
  const normalized = normalizePath(pathname);
  if (normalized === '/index/admin' || normalized === '/admin') {
    return { kind: 'admin' };
  }
  if (normalized === '/' || normalized === '/index.html') {
    return { kind: 'public', route: '/' };
  }
  if (normalized === '/projects') {
    return { kind: 'public', route: '/projects' };
  }
  if (normalized === '/about') {
    return { kind: 'public', route: '/about' };
  }
  if (normalized === '/contact') {
    return { kind: 'public', route: '/contact' };
  }
  return { kind: 'not-found', path: normalized };
}

function getActiveTheme(defaultTheme: 'dark' | 'paper'): 'dark' | 'paper' {
  try {
    const saved = localStorage.getItem(THEME_OVERRIDE_KEY);
    if (saved === 'dark' || saved === 'paper') return saved;
  } catch {
    // ignore storage access issues
  }
  return defaultTheme;
}

function applyRootVisualAttributes(theme: 'dark' | 'paper', enableGrain: boolean): void {
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.setAttribute('data-grain', enableGrain ? 'on' : 'off');
}

function getRouteDocumentTitle(route: ResolvedRoute, brandName: string, fullName: string, roleHeadline: string): string {
  if (route.kind === 'admin') return `${brandName} — Admin CMS`;
  if (route.kind === 'not-found') return `404 — ${fullName}`;
  switch (route.route) {
    case '/projects':
      return `Projects — ${fullName}`;
    case '/about':
      return `About & Resume — ${fullName}`;
    case '/contact':
      return `Contact — ${fullName}`;
    case '/':
    default:
      return `${fullName} — ${roleHeadline}`;
  }
}

function bootstrap(): void {
  const root = document.getElementById('app');
  if (!root) return;

  let activeMode: 'portfolio' | 'admin' | null = null;
  let portfolioView: PortfolioView | null = null;
  let adminView: AdminView | null = null;

  const navigate = (targetPath: string, source: RouteTransitionSource = 'default') => {
    const normalizedTarget = normalizePath(targetPath);
    const currentNormalized = normalizePath(window.location.pathname);
    if (currentNormalized !== normalizedTarget) {
      window.history.pushState({}, '', normalizedTarget);
    }
    renderRoute(source);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const toggleTheme = () => {
    const data = cmsStore.getData();
    const current = getActiveTheme(data.settings.defaultTheme);
    const next: 'dark' | 'paper' = current === 'dark' ? 'paper' : 'dark';
    try {
      localStorage.setItem(THEME_OVERRIDE_KEY, next);
    } catch {
      // ignore
    }
    applyRootVisualAttributes(next, data.settings.enableGrainTexture);
    if (activeMode === 'portfolio' && portfolioView) {
      const resolved = resolveRoute(window.location.pathname);
      const route: PublicRoute = resolved.kind === 'public' ? resolved.route : '/';
      portfolioView.render(data, route, resolved.kind === 'not-found');
    }
  };

  const renderRoute = (source: RouteTransitionSource = 'default') => {
    const data = cmsStore.getData();
    const theme = getActiveTheme(data.settings.defaultTheme);
    applyRootVisualAttributes(theme, data.settings.enableGrainTexture);

    const resolved = resolveRoute(window.location.pathname);
    document.title = getRouteDocumentTitle(
      resolved,
      data.settings.brandName,
      data.settings.fullName,
      data.settings.roleHeadline
    );

    if (resolved.kind === 'admin') {
      portfolioView?.destroy();
      portfolioView = null;
      cursorEffects.unmount();
      emberEngine.unmount();

      activeMode = 'admin';
      if (!adminView) {
        adminView = new AdminView(root, {
          onNavigate: navigate,
          onThemeApplied: (nextTheme) => {
            try {
              localStorage.setItem(THEME_OVERRIDE_KEY, nextTheme);
            } catch {
              // ignore
            }
            applyRootVisualAttributes(nextTheme, cmsStore.getData().settings.enableGrainTexture);
          },
        });
      }
      adminView.render(true, source);
      return;
    }

    adminView?.destroy();
    adminView = null;

    const wasPortfolio = activeMode === 'portfolio';
    activeMode = 'portfolio';
    if (!portfolioView) {
      portfolioView = new PortfolioView(root, data, {
        onNavigate: navigate,
        getTheme: () => getActiveTheme(cmsStore.getData().settings.defaultTheme),
        onToggleTheme: toggleTheme,
      });
    }

    const activePublicRoute: PublicRoute = resolved.kind === 'public' ? resolved.route : '/';
    portfolioView.render(data, activePublicRoute, resolved.kind === 'not-found', true, source);
    cursorEffects.mount(data.settings.enableCustomCursor);
    cursorEffects.refreshInteractiveTargets();
    if (!wasPortfolio) {
      emberEngine.mount(document.body);
    }
  };

  cmsStore.subscribe((updated) => {
    const theme = getActiveTheme(updated.settings.defaultTheme);
    applyRootVisualAttributes(theme, updated.settings.enableGrainTexture);
    if (activeMode === 'portfolio' && portfolioView) {
      const resolved = resolveRoute(window.location.pathname);
      const activePublicRoute: PublicRoute = resolved.kind === 'public' ? resolved.route : '/';
      portfolioView.render(updated, activePublicRoute, resolved.kind === 'not-found');
      cursorEffects.mount(updated.settings.enableCustomCursor);
      cursorEffects.refreshInteractiveTargets();
    }
  });

  window.addEventListener('popstate', () => renderRoute('default'));
  renderRoute('default');
}

bootstrap();
