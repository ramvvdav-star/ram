export type ProjectCategory =
  | 'School Websites'
  | 'School Management Systems'
  | 'Hospital Websites'
  | 'Healthcare Management Systems'
  | 'Business Websites'
  | 'E-commerce'
  | 'SaaS Applications'
  | 'Custom Web Applications'
  | 'Cybersecurity Projects'
  | 'Personal Projects';

export type DemoEngineType =
  | 'school-erp'
  | 'preschool'
  | 'hospital-hms'
  | 'cbt-exam'
  | 'neet-booklet'
  | 'eyewear-store'
  | 'cyber-lab'
  | 'ops-saas'
  | 'executive-profile'
  | 'training-institute'
  | 'unavailable';

export interface ProjectTheme {
  primary: string;
  secondary: string;
  surface: string;
  text: string;
  accent: string;
  isDark?: boolean;
}

export interface ProjectItem {
  id: string;
  slug: string;
  name: string;
  repoName: string;
  githubUrl: string;
  demoUrl?: string;
  category: ProjectCategory;
  status:
    | 'Live Demo Ready'
    | 'Interactive Demo Ready'
    | 'Build Failed (Missing Gitignored Data)'
    | 'Repository Unavailable (404)'
    | 'In Development';
  featured: boolean;
  visible: boolean;
  shortDescription: string;
  fullDescription: string;
  techStack: string[];
  framework: string;
  backendDependencies: string[];
  availablePages: string[];
  features: string[];
  portals?: string[];
  thumbnailUrl?: string;
  demoEngine: DemoEngineType;
  theme: ProjectTheme;
  location?: string;
  tagline?: string;
  unavailableReason?: string;
}

export type ServiceGroup =
  | 'Website Development'
  | 'Web Application Development'
  | 'Additional Services';

export interface ServiceItem {
  id: string;
  name: string;
  group: ServiceGroup;
  startingPriceInr: number;
  priceSuffix?: string;
  isStartingFrom: boolean;
  enabled: boolean;
  description?: string;
}

export interface CalculatorOption {
  id: string;
  label: string;
  category: 'websiteType' | 'pageCount' | 'addon';
  priceInr: number;
  monthlyInr?: number;
  enabled: boolean;
  description?: string;
}

export interface TechnologyGroup {
  id: string;
  title: string;
  items: string[];
}

export interface SiteContent {
  brandName: string;
  roleTitle: string;
  heroHeadline: string;
  heroSubtext: string;
  aboutHeadline: string;
  aboutBio: string;
  ceoName?: string;
  ceoRole?: string;
  ceoImageUrl?: string;
  contactPhoneNumber?: string;
  whatsappNumber?: string;
  whatsappCountryCode?: string;
  whatsappDefaultMessage?: string;
  contactEmailDisplay: string;
  whatsappNumberDisplay: string;
  locationDisplay: string;
  pricingDisclaimer: string;
  technologies: TechnologyGroup[];
}

export type EnquiryStatus = 'new' | 'reviewed' | 'quoted' | 'archived';

export interface EnquiryItem {
  id: string;
  name: string;
  organization: string;
  email: string;
  phone: string;
  projectType: string;
  estimatedBudget: string;
  description: string;
  selectedServices: string[];
  calculatedEstimateInr?: number;
  status: EnquiryStatus;
  createdAt: string;
}

export interface PortfolioDataState {
  projects: ProjectItem[];
  services: ServiceItem[];
  calculatorOptions: CalculatorOption[];
  siteContent: SiteContent;
}
