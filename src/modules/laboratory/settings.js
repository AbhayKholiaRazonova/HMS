import { z } from "zod";
const name = z.string().trim().min(1),
  positive = z.number().positive();
const config = z.object({
  categories: z.array(z.object({ name, active: z.boolean() })),
  subcategories: z.array(
    z.object({
      name,
      parent: name,
      description: z.string(),
      active: z.boolean(),
    }),
  ),
  samples: z.array(name),
  templates: z.array(name),
  unavailable: z.array(name),
  sla: z.record(name, z.object({ accept: positive, process: positive })),
  maxDiscount: z.number().min(0).max(100),
  notifications: z.boolean(),
  criticalMinutes: positive,
  exceptions: z.array(name),
  catalog: z
    .array(
      z.strictObject({
        name,
        code: name.regex(/^[\w-]+$/),
        price: positive.multipleOf(0.01),
        minutes: positive,
        category: name,
        sub: name,
        description: z.string(),
        instructions: z.string(),
        template: name,
        active: z.boolean(),
        direct: z.boolean(),
        kind: z.enum(["Imaging", "Lab"]),
        sampleKind: z.string(),
        compatibility: z.string(),
        params: z
          .array(
            z.object({
              name,
              type: z.enum(["Text", "Numeric", "Qualitative", "Attachment"]),
              unit: z.string(),
              range: z.string(),
              rules: z.array(
                z
                  .object({
                    min: z.number().nonnegative(),
                    max: z.number().nonnegative(),
                    gender: z.string(),
                    range: name,
                  })
                  .refine((x) => x.max >= x.min),
              ),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
});
export function validateConfig(c) {
  const result = config.safeParse(c);
  if (!result.success) {
    const e = result.error.issues[0];
    throw Error(e.path.join(" / ") + ": " + e.message);
  }
  for (const team of [
    "Desk",
    "Billing",
    "Testing",
    "Collection",
    "Verification",
    "Imaging",
    "Reading",
    "Doctor",
  ])
    if (!c.sla[team]) throw Error("Missing SLA: " + team);
  for (const values of [
    c.catalog.map((x) => x.code),
    c.categories.map((x) => x.name),
    c.subcategories.map((x) => x.parent + "/" + x.name),
    c.samples,
    c.templates,
  ])
    if (new Set(values).size !== values.length)
      throw Error("Use unique codes and names");
  for (const t of c.catalog) {
    if (
      !c.categories.some((x) => x.name === t.category) ||
      !c.subcategories.some(
        (x) => x.name === t.sub && x.parent === t.category,
      ) ||
      !c.templates.includes(t.template) ||
      (t.kind === "Lab" && !c.samples.includes(t.sampleKind))
    )
      throw Error(
        "Check category, subcategory, template and sample for " + t.name,
      );
    if (
      (/^(CT|MRI|X-?Ray|Ultrasound)\b/i.test(t.code) ||
        /^(CT|MRI|X-?Ray|Ultrasound)\b/i.test(t.name) ||
        t.category === "Radiology") &&
      t.kind !== "Imaging"
    )
      throw Error("Imaging must go to Radiology");
  }
}
