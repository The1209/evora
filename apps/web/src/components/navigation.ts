import {
  Activity,
  ChartSpline,
  ClipboardList,
  HeartPulse,
  LayoutDashboard,
  Moon,
  Salad,
  Stethoscope,
  Target,
  Weight,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const MAIN_NAV: NavItem[] = [
  { href: '/', label: 'Tableau de bord', icon: LayoutDashboard },
  { href: '/bilan', label: 'Mon bilan', icon: ClipboardList },
  { href: '/activite', label: 'Activité & Sport', icon: Activity },
  { href: '/sommeil', label: 'Sommeil', icon: Moon },
  { href: '/recuperation', label: 'Récupération', icon: HeartPulse },
  { href: '/nutrition', label: 'Nutrition', icon: Salad },
  { href: '/composition', label: 'Composition corporelle', icon: Weight },
  { href: '/sante', label: 'Santé & Analyses', icon: Stethoscope },
  { href: '/evolutions', label: 'Évolutions', icon: ChartSpline },
  { href: '/objectifs', label: 'Objectifs', icon: Target },
];

/** Un trait sépare le quotidien du suivi au long cours. */
export const FIRST_LONG_TERM = '/composition';

/** Barre inférieure mobile : consultation et saisie quotidiennes. */
export const MOBILE_NAV: NavItem[] = [
  { href: '/', label: 'Accueil', icon: LayoutDashboard },
  { href: '/bilan', label: 'Bilan', icon: ClipboardList },
  { href: '/activite', label: 'Sport', icon: Activity },
  { href: '/nutrition', label: 'Nutrition', icon: Salad },
];

export const isActive = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
