import {
  AudioLines,
  BookOpen,
  Bot,
  Brain,
  Briefcase,
  Camera,
  Clapperboard,
  Code,
  Boxes,
  Database,
  Gamepad2,
  Gift,
  Globe,
  GraduationCap,
  HeartPulse,
  Image as ImageIcon,
  KeyRound,
  Languages,
  ListChecks,
  Megaphone,
  MessagesSquare,
  Mic,
  Microscope,
  Music,
  Palette,
  PenTool,
  Server,
  Shapes,
  ShieldCheck,
  Sparkles,
  SquareTerminal,
  Unlock,
  Users,
  Workflow,
  type LucideIcon,
} from 'lucide-react';

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Unlock,
  Boxes,
  MessagesSquare,
  Image: ImageIcon,
  Clapperboard,
  Workflow,
  Server,
  KeyRound,
  SquareTerminal,
  ListChecks,
  Microscope,
  AudioLines,
  Sparkles,
  Bot,
  Brain,
  Code,
  Database,
  Globe,
  BookOpen,
  GraduationCap,
  Languages,
  Mic,
  Music,
  Palette,
  PenTool,
  Camera,
  Gamepad2,
  HeartPulse,
  ShieldCheck,
  Briefcase,
  Megaphone,
  Users,
  Shapes,
  Gift,
};

/** Every icon name the admin can pick for a category. */
export const CATEGORY_ICON_NAMES = Object.keys(CATEGORY_ICONS);

export function CategoryIcon({ icon, size = 18, className }: { icon: string; size?: number; className?: string }) {
  const Icon = CATEGORY_ICONS[icon] ?? Shapes;
  return <Icon size={size} strokeWidth={1.6} aria-hidden="true" className={className} />;
}

/** The X (formerly Twitter) logo. */
export function XIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

/** The GitHub mark. */
export function GitHubIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.69 1.25 3.35.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}
