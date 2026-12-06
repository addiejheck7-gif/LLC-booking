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
