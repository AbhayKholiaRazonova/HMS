import { Checkbox } from "@/components/ui/checkbox";

export function Checks({ items, values, set }) {
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {items.map(({ id, name }) => (
        <label className="flex gap-2 items-center" key={id}>
          <Checkbox
            checked={values.includes(id)}
            onCheckedChange={(v) =>
              set(v ? [...values, id] : values.filter((x) => x !== id))
            }
          />
          {name}
        </label>
      ))}
    </div>
  );
}
