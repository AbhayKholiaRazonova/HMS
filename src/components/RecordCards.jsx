import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  FileText,
  Inbox,
} from "lucide-react";
import { Card } from "./ui/card";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Avatar, AvatarFallback } from "./ui/avatar";
import "./record-cards.css";

function tone(status) {
  if (status === "Low" || status === "Standard") return "green";
  if (status === "Moderate") return "yellow";
  if (status === "Not triaged") return "blue";
  if (
    /critical|rejected|failed|out of stock|cancelled|denied|deactivated|exception/i.test(
      status,
    )
  )
    return "red";
  if (
    /pending|high|low stock|waiting|suspended|on leave|degraded|urgent/i.test(
      status,
    )
  )
    return "amber";
  if (
    /available|released|success|completed|approved|confirmed|^active$|paid|healthy|verified|ready|settled/i.test(
      status,
    )
  )
    return "green";
  if (/in surgery|processing|reserved/i.test(status)) return "purple";
  if (
    /checked in|in consultation|scheduled|upcoming|occupied|custom|in progress/i.test(
      status,
    )
  )
    return "blue";
  return "neutral";
}
export function RecordCard({
  title,
  subtitle,
  person,
  icon: Icon = FileText,
  status,
  fields = [],
  meta,
  onView,
  to,
  action,
  children,
  className = "",
}) {
  const linkContent = (
    <>
      <span>View</span>
      <ArrowUpRight size={14} />
    </>
  );
  const linkProps = { className: "record-link", "aria-label": "View " + title };
  return (
    <Card className={"record-card " + className} data-tone={tone(status)}>
      <div className="record-top">
        {person ? (
          <Avatar className="size-10">
            <AvatarFallback>
              {person
                .trim()
                .split(/\s+/)
                .filter((x) => x !== "Dr")
                .slice(-2)
                .map((x) => x[0])
                .join("")}
            </AvatarFallback>
          </Avatar>
        ) : (
          <span className="record-symbol">
            <Icon size={19} />
          </span>
        )}
        {status && (
          <Badge className="record-status" variant="secondary">
            <i />
            {status}
          </Badge>
        )}
      </div>
      <div className="record-name">
        <h3>{title}</h3>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {fields.length > 0 && (
        <dl>
          {fields.map(([key, val]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{val ?? "—"}</dd>
            </div>
          ))}
        </dl>
      )}
      {children}
      <div className="record-foot">
        <span>{meta}</span>
        {action ||
          (to ? (
            <Link {...linkProps} to={to}>
              {linkContent}
            </Link>
          ) : (
            <button {...linkProps} onClick={onView}>
              {linkContent}
            </button>
          ))}
      </div>
    </Card>
  );
}
export function RecordGrid({ children, className = "" }) {
  return (
    <div className={"record-area " + className}>
      <div className="record-grid">{children}</div>
    </div>
  );
}
export function CardCollection({ rows, render }) {
  const [page, setPage] = useState(0),
    size = 9,
    last = Math.ceil(rows.length / size) - 1,
    current = Math.min(page, last);
  if (!rows.length)
    return (
      <div className="py-10 text-center text-muted-foreground">
        <Inbox className="mx-auto mb-2" />
        No matching records
      </div>
    );
  return (
    <>
      <RecordGrid>
        {rows.slice(current * size, (current + 1) * size).map((r) => (
          <RecordCard key={r.id} {...render(r)} />
        ))}
      </RecordGrid>
      {last > 0 && (
        <div className="flex gap-3 justify-end items-center text-xs">
          <span className="mr-auto text-muted-foreground">
            {rows.length} records
          </span>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Previous"
            disabled={!current}
            onClick={() => setPage(current - 1)}
          >
            <ChevronLeft />
          </Button>
          {current + 1} / {last + 1}
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Next"
            disabled={current === last}
            onClick={() => setPage(current + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      )}
    </>
  );
}
