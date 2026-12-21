import { Pick } from "@/components/common";
export default function ReminderConsent({ value, onChange }) {
  return (
    <div className="grid gap-2 sm:col-span-2">
      <p className="text-sm font-medium">Consent for appointment reminders</p>
      <p className="text-xs text-muted-foreground">
        Does the patient agree to receive appointment reminders? Choosing No
        still allows registration.
      </p>
      <Pick
        label="Select reminder consent"
        options={["Yes", "No"]}
        value={value || ""}
        onChange={onChange}
      />
    </div>
  );
}
