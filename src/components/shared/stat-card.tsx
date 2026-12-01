import type { LucideIcon } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Shades are dark enough to keep the white text readable. */
const TONES = {
  blue: "from-blue-600 to-indigo-600",
  emerald: "from-emerald-700 to-teal-700",
  amber: "from-amber-700 to-orange-700",
  violet: "from-violet-600 to-purple-700",
  rose: "from-rose-600 to-pink-700",
} as const;

export function StatCard({
  label,
  value,
  icon: Icon,
  isLoading,
  tone,
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  isLoading?: boolean;
  /** Solid colored background; omit for the plain white card. */
  tone?: keyof typeof TONES;
}) {
  return (
    <Card
      size="sm"
      className={cn(
        "transition-all hover:shadow-md",
        tone && `bg-gradient-to-br text-white shadow-md ring-0 hover:-translate-y-0.5 hover:shadow-lg ${TONES[tone]}`,
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-0">
        <CardTitle className={cn("text-xs font-medium", tone ? "text-white/90" : "text-muted-foreground")}>{label}</CardTitle>
        <div className={cn("flex size-8 items-center justify-center rounded-full", tone ? "bg-white/20" : "bg-primary/10")}>
          <Icon className={cn("size-4", tone ? "text-white" : "text-primary")} aria-hidden="true" />
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-7 w-20" />
        ) : (
          <p
            className={cn(
              "text-2xl font-semibold tracking-tight tabular-nums",
              tone ? "text-white" : "text-foreground",
            )}
          >{value}</p>
        )}
      </CardContent>
    </Card>
  );
}
