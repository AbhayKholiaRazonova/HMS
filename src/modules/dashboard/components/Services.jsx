import { Card } from "@/components/ui/card";
import { Worklist } from "./Worklist";
export default function Services({ service, rows }) {
  const items = rows[service.source] || [];
  return (
    <Card className="min-w-0 gap-5 p-4 sm:p-6">
      <div className="flex flex-wrap gap-x-8 gap-y-3 border-b pb-4">
        {[["Total records", items.length], ...service.summary(items)].map(
          ([name, value]) => (
            <div key={name}>
              <div className="text-xs text-muted-foreground">{name}</div>
              <strong className="text-xl tabular-nums">{value}</strong>
            </div>
          ),
        )}
      </div>
      {items.length ? (
        <Worklist key={service.path} rows={items} title={service.title} />
      ) : (
        <p>No records match these filters.</p>
      )}
    </Card>
  );
}
