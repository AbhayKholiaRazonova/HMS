import { useState } from "react";
import {
  CalendarDays,
  SlidersHorizontal,
  UsersRound,
  Download,
} from "lucide-react";
import dayjs from "dayjs";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandItem,
  CommandEmpty,
} from "@/components/ui/command";
import { Pick } from "@/components/common";
import { definitions } from "@/config/roles";
import { ranges } from "../services/calculations";
import { exportDashboardReport } from "../services/dashboardService";
export function RoleSelector({ choose }) {
  const [show, set] = useState(false);
  return (
    <>
      <Button onClick={() => set(true)}>
        <UsersRound />
        View as Role
      </Button>
      <CommandDialog open={show} onOpenChange={set} title="View as Role">
        <CommandInput placeholder="Find a dashboard" />
        <CommandList>
          <CommandEmpty>No matching roles</CommandEmpty>
          {definitions
            .filter((d) => d.id !== "AI_SERVICE")
            .map((d) => (
              <CommandItem
                key={d.id}
                onSelect={() => {
                  set(false);
                  choose(d.id);
                }}
              >
                {d.name}
              </CommandItem>
            ))}
        </CommandList>
      </CommandDialog>
    </>
  );
}
export function Filters({ filters, set, options }) {
  const [expanded, toggle] = useState(false),
    [dates, change] = useState();
  const count =
    ["facility", "department", "speciality"].filter((x) => filters[x]).length +
    Number(filters.range !== "Today");
  return (
    <div className="report-filters">
      <Button
        variant="outline"
        className="lg:hidden"
        onClick={() => toggle(!expanded)}
      >
        <SlidersHorizontal />
        Filters ({count})
      </Button>
      <div
        className={
          (expanded ? "flex" : "hidden") +
          " lg:flex flex-wrap gap-2 items-center"
        }
      >
        <span className="text-muted-foreground flex gap-2 items-center">
          <SlidersHorizontal size={15} /> Filters ({count})
        </span>
        <Pick
          value={filters.range}
          options={ranges}
          onChange={(range) => set({ ...filters, range })}
        />
        {filters.range === "Custom Date Range" && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">
                <CalendarDays />
                Choose dates
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto">
              <Calendar
                defaultMonth={dayjs(filters.end).toDate()}
                mode="range"
                selected={dates}
                onSelect={(range) => {
                  change(range);
                  if (range?.from && range?.to)
                    set({
                      ...filters,
                      start: dayjs(range.from).format("YYYY-MM-DD"),
                      end: dayjs(range.to).format("YYYY-MM-DD"),
                    });
                }}
              />
            </PopoverContent>
          </Popover>
        )}
        {["facility", "department", "speciality"].map((k, i) => (
          <Pick
            key={k}
            label={"All " + ["facilities", "departments", "specialities"][i]}
            options={options[["facilities", "departments", "specialities"][i]]}
            value={filters[k]}
            onChange={(v) =>
              set({
                ...filters,
                ...(!i ? { department: "" } : {}),
                speciality: "",
                [k]: v,
              })
            }
          />
        ))}
        <Button variant="ghost" onClick={() => set({ range: "Today" })}>
          Clear filters
        </Button>
      </div>
    </div>
  );
}
export function Export({ request }) {
  async function report(print) {
    try {
      const summary = await exportDashboardReport(request);
      if (print) {
        const root = document.createElement("article");
        root.id = "summary-print";
        for (const [key, value] of summary) {
          const line = document.createElement("p");
          line.textContent = key + " · " + value;
          root.append(line);
        }
        document.body.append(root);
        window.print();
        root.remove();
        return;
      }
      const csv = summary
        .map((row) =>
          row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(","),
        )
        .join("\r\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }),
      );
      a.download = request.role + "-summary.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) {
      toast.error(e.message);
    }
  }
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">
          <Download />
          Export report
        </Button>
      </PopoverTrigger>
      <PopoverContent className="grid w-52 gap-2">
        <Button variant="ghost" onClick={() => report(false)}>
          Download CSV
        </Button>
        <Button variant="ghost" onClick={() => report(true)}>
          Print report
        </Button>
      </PopoverContent>
    </Popover>
  );
}
