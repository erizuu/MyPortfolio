export type PublicRoute = '/' | '/projects' | '/about' | '/contact';

export type ProjectCategory = 'client' | 'web' | 'mobile' | 'ai';

export interface ProjectItem {
  id: string;
  title: string;
  category: ProjectCategory;
  badge: string;
  role: string;
  year: string;
  summary: string;
  highlights: string[];
  tags: string[];
  image: string;
  liveUrl?: string;
  liveLabel?: string;
  isStaging?: boolean;
  stagingNote?: string;
  featured?: boolean;
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  badge: string;
  period: string;
  isOjt?: boolean;
  featured?: boolean;
  summary: string;
  highlights: string[];
}

export interface SkillGroup {
  id: string;
  category: string;
  code: string;
  items: string[];
}

export interface CertificateItem {
  id: string;
  title: string;
  issuer: string;
  image: string;
}

export interface SocialLink {
  id: string;
  label: string;
  url: string;
  icon: string;
  handle?: string;
}

export interface SiteSettings {
  brandName: string;
  brandTag: string;
  fullName: string;
  roleHeadline: string;
  heroEyebrow: string;
  heroHeadline: string;
  heroAccent: string;
  heroDescription: string;
  statusText: string;
  location: string;
  education: string;
  aboutHeadline: string;
  aboutParagraphs: string[];
  journeyParagraphs: string[];
  contactEmail: string;
  contactHeadline: string;
  contactSubtitle: string;
  formspreeAction: string;
  resumePdfUrl: string;
  profileImage: string;
  logoImage: string;
  defaultTheme: 'dark' | 'paper';
  enableCustomCursor: boolean;
  enableGrainTexture: boolean;
  enableChatbot: boolean;
}

export interface PortfolioData {
  version: number;
  updatedAt: string;
  settings: SiteSettings;
  projects: ProjectItem[];
  experience: ExperienceItem[];
  skills: SkillGroup[];
  certificates: CertificateItem[];
  socials: SocialLink[];
}
