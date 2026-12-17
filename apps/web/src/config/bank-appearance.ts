import {
  Binary,
  BookOpen,
  Calculator,
  Code2,
  Cpu,
  FlaskConical,
  Globe,
  Landmark,
  Languages,
  Network,
  Shapes,
  Sigma,
  type LucideIcon,
} from "lucide-react";

export const BANK_ICON_PRESETS: { id: string; icon: LucideIcon }[] = [
  { id: "book-open", icon: BookOpen },
  { id: "binary", icon: Binary },
  { id: "sigma", icon: Sigma },
  { id: "calculator", icon: Calculator },
  { id: "shapes", icon: Shapes },
  { id: "network", icon: Network },
  { id: "cpu", icon: Cpu },
  { id: "code-2", icon: Code2 },
  { id: "flask-conical", icon: FlaskConical },
  { id: "languages", icon: Languages },
  { id: "landmark", icon: Landmark },
  { id: "globe", icon: Globe },
];

export const DEFAULT_BANK_ICON = "book-open";
export const DEFAULT_BANK_COLOR = "#9a7448";

export function resolveBankIcon(id?: string): LucideIcon {
  return BANK_ICON_PRESETS.find((preset) => preset.id === id)?.icon ?? BookOpen;
}
