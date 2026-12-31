import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/common";

const control =
  "mt-1 block w-full rounded-lg border bg-background p-3 text-sm font-normal";
export function ExternalForm({ day, submit, close }) {
  const [kind, setKind] = useState("Lab test");
  const [image, setImage] = useState();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function attach(e) {
    const file = e.target.files[0];
    e.target.value = "";
    setImage(undefined);
    setError("");
    if (!file) return;
    if (
      !["image/jpeg", "image/png"].includes(file.type) ||
      file.size > 600 * 1024
    ) {
      setError("Select a JPG or PNG up to 600 KB.");
      return;
    }
    setBusy(true);
    try {
      const reader = new FileReader();
      const src = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const preview = new Image();
      preview.src = src;
      await preview.decode();
      setImage(src);
    } catch {
      setError("Cannot open this image. Choose another file.");
    } finally {
      setBusy(false);
    }
  }
  function save(e) {
    e.preventDefault();
    try {
      submit({
        ...Object.fromEntries(new FormData(e.currentTarget)),
        kind,
        image,
      });
    } catch (err) {
      setError(
        err.name === "ZodError"
          ? "Check the required fields and image format."
          : err.name === "QuotaExceededError"
            ? "Browser storage full. Try a smaller image."
            : err.message,
      );
    }
  }
  return (
    <Panel>
      <form
        className="mx-auto grid max-w-3xl gap-5 text-sm font-medium"
        onSubmit={save}
      >
        <div>
          <h2 className="text-xl font-semibold">Add external report</h2>
          <p className="text-muted-foreground">
            Record a test done elsewhere. No hospital order or charge will be
            created.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            Report type
            <select
              className={control}
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              <option>Lab test</option>
              <option>X-ray</option>
              <option>Other imaging</option>
            </select>
          </label>
          <label>
            Report date
            <input
              type="date"
              name="date"
              max={day}
              required
              className={control}
            />
          </label>
          <label>
            Outside lab or facility
            <input name="source" required maxLength={160} className={control} />
          </label>
          <label>
            Test or scan name
            <input name="test" required maxLength={160} className={control} />
          </label>
        </div>
        <label>
          {kind === "Lab test"
            ? "Results from the slip"
            : "Findings from the report"}
          <textarea
            name="findings"
            rows={5}
            required={kind === "Lab test" || !image}
            maxLength={4000}
            className={control}
            placeholder={
              kind === "Lab test"
                ? "Copy each test, value, unit and reference range on its own line."
                : "Enter the written findings or attach an image."
            }
          />
        </label>
        <div className="rounded-xl border border-dashed bg-muted/30 p-4">
          <label>
            {kind === "Lab test"
              ? "Attach slip (optional)"
              : "Attach scan image"}
            <input
              className={control}
              type="file"
              accept="image/png,image/jpeg"
              disabled={busy}
              onChange={attach}
            />
          </label>
          <p className="mt-2 text-muted-foreground">
            JPG or PNG up to 600 KB. Synthetic demo files only. Stored in this
            browser.
          </p>
          {image && (
            <>
              <img
                className="my-3 max-h-72"
                src={image}
                alt="Attachment preview"
              />
              <Button
                variant="outline"
                type="button"
                onClick={() => setImage(undefined)}
              >
                Remove image
              </Button>
            </>
          )}
        </div>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <div className="flex gap-3">
          <Button disabled={busy} type="submit">
            {busy ? "Reading image..." : "Save report"}
          </Button>
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
        </div>
      </form>
    </Panel>
  );
}

export function ExternalReports({ reports }) {
  return (
    <Panel>
      <h2 className="text-lg font-semibold">
        External reports ({reports.length})
      </h2>
      {reports.map((r) => (
        <details className="border-t py-3" key={r.savedAt}>
          <summary className="cursor-pointer font-medium">
            {r.kind} / {r.test} - {r.date}
          </summary>
          <p className="my-2 text-sm text-muted-foreground">
            {r.source} | Recorded by {r.doctor}
          </p>
          <p className="whitespace-pre-wrap break-words">{r.findings}</p>
          {r.image && (
            <img
              className="mt-3 max-w-full"
              src={r.image}
              alt={r.test + " external report"}
            />
          )}
        </details>
      ))}
    </Panel>
  );
}
