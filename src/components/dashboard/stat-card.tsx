import type { LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface StatCardProps {
  title: string;
  value: string;
  caption?: string;
  icon: LucideIcon;
}

export function StatCard({ title, value, caption, icon: Icon }: StatCardProps) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-muted-foreground text-sm font-medium">
            {title}
          </CardTitle>
          <Icon className="text-muted-foreground size-4" />
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-foreground font-serif text-4xl font-semibold">
          {value}
        </p>
        {caption ? (
          <p className="text-muted-foreground mt-1 text-xs">{caption}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
