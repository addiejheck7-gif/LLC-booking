import { Baby, Dog, School, Sparkles, Sprout, type LucideProps } from "lucide-react";

const ICONS: Record<string, React.ComponentType<LucideProps>> = {
  babysitting: Baby,
  "dog-walking": Dog,
  "plant-watering": Sprout,
  "kid-pickup": School,
};

export default function ServiceIcon({ id, ...props }: { id: string } & LucideProps) {
  const Icon = ICONS[id] ?? Sparkles;
  return <Icon aria-hidden {...props} />;
}

const TINTS: Record<string, { tile: string; card: string }> = {
  babysitting: { tile: "bg-brand-100 text-brand-700", card: "from-brand-50" },
  "dog-walking": { tile: "bg-peach text-orange-600", card: "from-orange-50" },
  "plant-watering": { tile: "bg-mint text-emerald-600", card: "from-emerald-50" },
  "kid-pickup": { tile: "bg-lilac text-violet-600", card: "from-violet-50" },
};

/** Pastel colors per service (falls back to brand pink). */
export function serviceTint(id: string) {
  return TINTS[id] ?? TINTS.babysitting;
}
