import { Check, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Pick, Field } from "@/components/common";
import { doctorsFor } from "./providers";
import { doctorAvailability } from "../dashboard/services/doctorAvailability";
export default function RegistrationDoctors({ s, user, selection, onChange }) {
  const { department, date, doctor } = selection;
  const providers = doctorsFor(s, user).filter((p) => p.status === "Active");
  const departments = user.roles.includes("DOCTOR_PA")
    ? [...new Set(providers.map((p) => p.department))]
    : [
        ...new Set([
          ...s.settings.departments,
          ...providers.map((p) => p.department),
        ]),
      ];
  const list = providers.filter((p) => p.department === department);
  return (
    <section className="grid gap-3 rounded-xl border bg-muted/20 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-2 text-sm font-medium [&_button]:w-full">
          Department
          <Pick
            label="Select department"
            options={departments}
            value={department}
            onChange={(v) =>
              onChange({ ...selection, department: v, doctor: "" })
            }
          />
        </div>
        <Field
          label="Check availability on"
          type="date"
          min={s.day}
          value={date}
          onChange={(e) =>
            onChange({
              ...selection,
              date: e.target.value || s.day,
              doctor: "",
            })
          }
        />
      </div>
      {department && (
        <>
          <p className="text-sm font-medium">Preferred doctor · Optional</p>
          {!list.length && (
            <p className="text-sm text-muted-foreground">
              No active doctors in this department.
            </p>
          )}
          {list.map((p) => {
            const info = doctorAvailability(
              s,
              { doctor: p.name, facility: s.facility },
              date,
            );
            const selected = doctor === p.name;
            return (
              <Button
                key={p.id}
                type="button"
                variant="outline"
                aria-pressed={selected}
                onClick={() =>
                  onChange({ ...selection, doctor: selected ? "" : p.name })
                }
                className="h-auto w-full justify-between flex-wrap whitespace-normal text-left p-3 aria-pressed:border-primary aria-pressed:bg-primary/5"
              >
                <span className="grid gap-1">
                  <span className="flex items-center gap-2">
                    {selected ? (
                      <Check className="text-primary" />
                    ) : (
                      <Stethoscope />
                    )}
                    {p.name}
                  </span>
                  <span className="text-xs font-normal text-muted-foreground">
                    {p.speciality}
                  </span>
                  {info.shift !== info.availability && (
                    <span className="text-xs">{info.shift}</span>
                  )}
                </span>
                <span className="grid justify-items-start gap-1 sm:justify-items-end">
                  <Badge
                    variant="secondary"
                    className={
                      info.openSlots
                        ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                        : "bg-amber-500/10 text-amber-800 dark:text-amber-300"
                    }
                  >
                    {info.openSlots
                      ? info.openSlots + " open slots"
                      : info.availability}
                  </Badge>
                  {!!info.openSlots && (
                    <span className="text-xs">Next · {info.next}</span>
                  )}
                </span>
              </Button>
            );
          })}
          <small className="text-muted-foreground">
            Registration saves a preference only. The assigned PA confirms the
            appointment.
          </small>
        </>
      )}
    </section>
  );
}
