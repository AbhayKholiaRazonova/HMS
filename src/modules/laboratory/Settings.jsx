import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "./Forms";
import { label } from "./access";
import { validateConfig } from "./settings";
export default function Settings({ config, staff, send, audit }) {
  const [c, set] = useState(() => structuredClone(config)),
    [error, fail] = useState(""),
    [index, select] = useState(0),
    [raw, edit] = useState("");
  const update = (f) => {
    const next = structuredClone(c);
    f(next);
    set(next);
    edit("");
  };
  const test = c.catalog[index];
  const field = (key, title, options, number = false) => (
    <Input
      title={title}
      options={options}
      value={test[key]}
      change={(v) =>
        update((n) => {
          n.catalog[index][key] = number ? Number(v) : v;
        })
      }
    />
  );
  return (
    <div className="stack">
      <h2>Test catalogue</h2>
      <div className="filters">
        <Input
          title="Test"
          options={c.catalog.map((x, i) => [i, x.name])}
          value={index}
          change={(v) => select(+v)}
        />
        <Button
          variant="outline"
          onClick={() => {
            update((n) =>
              n.catalog.push({
                ...structuredClone(test),
                code: "",
                name: "",
                active: false,
              }),
            );
            select(c.catalog.length);
          }}
        >
          New test from selected
        </Button>
        {["active", "direct"].map((k) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={test[k]}
              onChange={(e) =>
                update((n) => (n.catalog[index][k] = e.target.checked))
              }
            />{" "}
            {k === "active" ? "Active" : "Direct requests"}
          </label>
        ))}
      </div>
      <div className="lab-fields">
        {field("code", "Code")}
        {field("name", "Test name")}
        {field("kind", "Route", ["Lab", "Imaging"])}
        {field("price", "Price (INR)", null, true)}
        {field(
          "category",
          "Category",
          c.categories.map((x) => x.name),
        )}
        {field("sub", "Subcategory", [
          ["", "Select"],
          ...c.subcategories
            .filter((x) => x.parent === test.category)
            .map((x) => x.name),
        ])}
        {field("description", "Description")}
        {field("sampleKind", "Sample type", ["", ...c.samples])}
        {field("compatibility", "Shared sample group (blank = separate)")}
        {field("instructions", "Collection requirements")}
        {field("minutes", "Processing minutes", null, true)}
        {field("template", "Report template", c.templates)}
      </div>
      <h3>Parameters</h3>
      <p>
        Use fictional values only. Leave ranges blank unless configured. Age and
        gender overrides can be edited in advanced settings.
      </p>
      {test.params.map((p, i) => (
        <div className="filters" key={i}>
          {["name", "type", "unit", "range"].map((k) => (
            <Input
              key={k}
              title={k}
              options={
                k === "type"
                  ? ["Numeric", "Text", "Qualitative", "Attachment"]
                  : undefined
              }
              value={p[k]}
              change={(v) => update((n) => (n.catalog[index].params[i][k] = v))}
            />
          ))}
          <Button
            variant="outline"
            disabled={test.params.length === 1}
            onClick={() => update((n) => n.catalog[index].params.splice(i, 1))}
          >
            Remove parameter
          </Button>
        </div>
      ))}
      <Button
        variant="outline"
        onClick={() =>
          update((n) =>
            n.catalog[index].params.push({
              name: "",
              type: "Text",
              unit: "",
              range: "",
              rules: [],
            }),
          )
        }
      >
        Add parameter
      </Button>
      {["categories", "subcategories"].map((k) => (
        <details key={k}>
          <summary>Manage {k}</summary>
          {c[k].map((a, i) => (
            <div key={i} className="filters">
              {Object.keys(a)
                .filter((z) => z !== "active")
                .map((z) => (
                  <Input
                    key={z}
                    title={z}
                    value={a[z]}
                    options={
                      z === "parent"
                        ? c.categories.map((y) => y.name)
                        : undefined
                    }
                    change={(v) =>
                      update((n) => {
                        if (z === "name") {
                          for (const t of n.catalog) {
                            if (k === "categories" && t.category === a.name)
                              t.category = v;
                            if (
                              k === "subcategories" &&
                              t.category === a.parent &&
                              t.sub === a.name
                            )
                              t.sub = v;
                          }
                          if (k === "categories")
                            for (const sub of n.subcategories)
                              if (sub.parent === a.name) sub.parent = v;
                        }
                        n[k][i][z] = v;
                      })
                    }
                  />
                ))}
              <label>
                <input
                  type="checkbox"
                  checked={a.active}
                  onChange={(e) =>
                    update((n) => (n[k][i].active = e.target.checked))
                  }
                />{" "}
                Active
              </label>
            </div>
          ))}
          <Button
            variant="outline"
            onClick={() =>
              update((n) =>
                n[k].push({
                  name: "",
                  active: true,
                  ...(k === "subcategories"
                    ? { parent: n.categories[0].name, description: "" }
                    : {}),
                }),
              )
            }
          >
            Add entry
          </Button>
        </details>
      ))}
      <details>
        <summary>Department SLAs · minutes</summary>
        {Object.entries(c.sla).map(([team, s]) => (
          <div key={team} className="filters">
            <b>{label(team)}</b>
            {["accept", "process"].map((k) => (
              <Input
                key={k}
                title={k}
                type="number"
                value={s[k]}
                change={(v) => update((n) => (n.sla[team][k] = Number(v)))}
              />
            ))}
          </div>
        ))}
      </details>
      <div className="lab-fields">
        {["maxDiscount", "criticalMinutes"].map((k) => (
          <Input
            key={k}
            title={
              k === "maxDiscount"
                ? "Maximum discount %"
                : "Critical acknowledgement minutes"
            }
            type="number"
            value={c[k]}
            change={(v) => update((n) => (n[k] = Number(v)))}
          />
        ))}
        {["samples", "templates", "exceptions"].map((k) => (
          <Input
            key={k}
            title={k + " · comma separated"}
            value={c[k].join(",")}
            change={(v) =>
              update((n) => (n[k] = v ? v.split(",").map((s) => s.trim()) : []))
            }
          />
        ))}
      </div>
      <label>
        <input
          type="checkbox"
          checked={c.notifications}
          onChange={(e) => update((n) => (n.notifications = e.target.checked))}
        />{" "}
        Notify on all workflow updates (incoming requests always visible)
      </label>
      <label>
        <input
          type="checkbox"
          checked={!!c.pauseDelivery}
          onChange={(e) => update((n) => (n.pauseDelivery = e.target.checked))}
        />{" "}
        Simulate notification outage (queues remain available)
      </label>
      <details>
        <summary>Staff availability and assignments</summary>
        <Link to="/administration/users">Manage staff and roles</Link>
        {staff
          .filter((u) => !u.own && !u.dependents.length)
          .map((u) => (
            <label className="block" key={u.id}>
              <input
                type="checkbox"
                checked={c.unavailable.includes(u.id)}
                onChange={(e) =>
                  update(
                    (n) =>
                      (n.unavailable = e.target.checked
                        ? [...n.unavailable, u.id]
                        : n.unavailable.filter((a) => a !== u.id)),
                  )
                }
              />{" "}
              On leave · {u.name} · {u.roleNames.join(", ")} · {u.status}
            </label>
          ))}
      </details>
      <details>
        <summary>Advanced settings · validated demo JSON</summary>
        <p>
          Parameter rules use min, max, gender and range. First matching rule
          wins. Changes here replace the form when saved.
        </p>
        <textarea
          rows={14}
          className="w-full font-mono"
          value={raw || JSON.stringify(c, null, 2)}
          onChange={(e) => edit(e.target.value)}
        />
      </details>
      {error && <p role="alert">{error}</p>}
      <Button
        onClick={() => {
          try {
            const config = raw ? JSON.parse(raw) : c;
            validateConfig(config);
            fail("");
            send("Configure", null, { config });
          } catch (e) {
            fail(e.message);
          }
        }}
      >
        Save configuration
      </Button>
      <details>
        <summary>Configuration audit ({audit.length})</summary>
        {audit.map((a) => (
          <details key={a.id}>
            <summary>
              {a.name} · {new Date(a.time).toLocaleString()}
            </summary>
            <pre className="overflow-auto">{JSON.stringify(a, null, 2)}</pre>
          </details>
        ))}
      </details>
    </div>
  );
}
