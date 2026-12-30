import {
  Activity,
  Archive,
  BookOpen,
  ChartSpline,
  ClipboardList,
  Compass,
  Dumbbell,
  Fingerprint,
  Gauge,
  HeartPulse,
  LayoutDashboard,
  Lightbulb,
  MessageCircle,
  Moon,
  Mountain,
  NotebookPen,
  PiggyBank,
  Salad,
  Sprout,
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

export interface NavSection {
  /** Sans titre : toujours visible. */
  title: string | null;
  items: NavItem[];
}

/** Deux univers repliables : l'un ouvert ne cache pas l'autre, et le menu reste court. */
export const NAV_SECTIONS: NavSection[] = [
  {
    title: null,
    items: [
      { href: '/', label: 'Tableau de bord', icon: LayoutDashboard },
      { href: '/bilan', label: 'Mon bilan', icon: ClipboardList },
      { href: '/assistant', label: 'Partenaire de réflexion', icon: MessageCircle },
      { href: '/budget', label: 'Mon budget', icon: PiggyBank },
    ],
  },
  {
    title: 'Mon évolution',
    items: [
      { href: '/journal', label: 'Journal', icon: NotebookPen },
      { href: '/reflexions', label: 'Mes réflexions', icon: Lightbulb },
      { href: '/connaissance', label: 'Me connaître', icon: Fingerprint },
      { href: '/vision', label: 'Ma vision', icon: Mountain },
      { href: '/capacites', label: 'Mes capacités', icon: Sprout },
      { href: '/apprentissage', label: 'Apprentissage', icon: BookOpen },
      { href: '/experiences', label: 'Expériences', icon: Compass },
      { href: '/memoire', label: 'Ma mémoire', icon: Archive },
    ],
  },
  {
    title: 'Mon corps',
    items: [
      { href: '/forme', label: 'Ma forme', icon: Gauge },
      { href: '/coach', label: 'Coach sportif', icon: Dumbbell },
      { href: '/activite', label: 'Activité & Sport', icon: Activity },
      { href: '/sommeil', label: 'Sommeil', icon: Moon },
      { href: '/recuperation', label: 'Récupération', icon: HeartPulse },
      { href: '/nutrition', label: 'Nutrition', icon: Salad },
      { href: '/composition', label: 'Composition corporelle', icon: Weight },
      { href: '/sante', label: 'Santé & Analyses', icon: Stethoscope },
      { href: '/evolutions', label: 'Évolutions', icon: ChartSpline },
      { href: '/objectifs', label: 'Objectifs', icon: Target },
    ],
  },
];

/** Barre inférieure mobile : consultation et saisie quotidiennes. */
export const MOBILE_NAV: NavItem[] = [
  { href: '/', label: 'Accueil', icon: LayoutDashboard },
  { href: '/journal', label: 'Journal', icon: NotebookPen },
  { href: '/reflexions', label: 'Réflexions', icon: Lightbulb },
  { href: '/forme', label: 'Forme', icon: Gauge },
];

export const isActive = (pathname: string, href: string) =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
