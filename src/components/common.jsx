import { useState } from "react";
import { Moon, Sun, Eye, EyeOff, Activity, Search, Inbox } from "lucide-react";
import { useSelector } from "react-redux";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Badge } from "./ui/badge";
import { Card } from "./ui/card";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "./ui/select";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "./ui/alert-dialog";
import { toggle, usePermission } from "@/app/store";
import { brand } from "@/mocks/data";
export function Brand() {
  return (
    <div className="hms-brand flex min-w-0 items-center gap-3 text-base sm:text-xl leading-tight font-bold tracking-tight">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-500 text-white">
        <Activity />
      </span>
      <div className="text-balance">{brand}</div>
    </div>
  );
}
export function Theme() {
  const dark = useSelector((s) => s.preferences.dark);
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Toggle theme"
      onClick={toggle}
    >
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}
export function PermissionGate({ permission, children }) {
  return usePermission(permission) ? children : null;
}
export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {children}
    </div>
  );
}
export function Panel({ children }) {
  return <Card className="gap-5 p-5 sm:p-6">{children}</Card>;
}
export function Field({ label, ...props }) {
  return (
    <Label className="grid gap-2">
      {label}
      <Input {...props} />
    </Label>
  );
}
export function PasswordInput({ label = "Password", ...props }) {
  const [show, set] = useState(false);
  return (
    <div className="relative">
      <Field label={label} type={show ? "text" : "password"} {...props} />
      <Button
        variant="ghost"
        size="icon"
        className="absolute right-1 bottom-1"
        type="button"
        aria-label={"Toggle " + label}
        onClick={() => set(!show)}
      >
        {show ? <EyeOff /> : <Eye />}
      </Button>
    </div>
  );
}
export function PasswordStrength({ value }) {
  const rules = ["8+ characters", "Uppercase", "Lowercase", "Number", "Symbol"],
    ok = [
      value.length >= 8,
      /[A-Z]/.test(value),
      /[a-z]/.test(value),
      /\d/.test(value),
      /[^\w\s]/.test(value),
    ];
  return (
    <div>
      <progress
        className="w-full accent-teal-600"
        max="5"
        value={ok.filter(Boolean).length}
      />
      <div className="flex flex-wrap gap-2 text-xs">
        {rules.map((r, i) => (
          <span key={r} className={ok[i] ? "text-teal-600" : ""}>
            {ok[i] ? "✓" : "○"} {r}
          </span>
        ))}
      </div>
    </div>
  );
}
export function SearchInput({ value, onChange, placeholder = "Search" }) {
  return (
    <div className="relative flex-1 min-w-44">
      <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
      <Input
        className="pl-9"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
export function Pick({ value, onChange, options, label, formatOption }) {
  return (
    <Select
      value={value || "*"}
      onValueChange={(x) => onChange(x === "*" ? "" : x)}
    >
      <SelectTrigger aria-label={label || "Select"}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {label && <SelectItem value="*">{label}</SelectItem>}
        {options.map((x) => (
          <SelectItem key={x} value={x}>
            {formatOption ? formatOption(x) : x}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
export function ConfirmDialog({ title, onConfirm, onClose, children }) {
  return (
    <AlertDialog open onOpenChange={(v) => !v && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            {children || "This change takes effect immediately in the demo."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Confirm</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
export function StatusBadge({ children }) {
  return (
    <Badge
      variant="secondary"
      className={
        ["Active", "Success"].includes(children)
          ? "bg-teal-100 text-teal-900"
          : ""
      }
    >
      {children}
    </Badge>
  );
}
export function EmptyState() {
  return (
    <div className="py-10 text-center text-muted-foreground">
      <Inbox className="mx-auto mb-2" />
      No matching records
    </div>
  );
}
