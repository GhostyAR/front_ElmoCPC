import { useField } from "formik";
import { useCallback, useEffect, useRef, useState } from "react";
import { lookupInviteRecipientService } from "@/services/teamService";

export type InviteLookupStatus = "idle" | "loading" | "eligible" | "missing" | "error";

const statusText: Record<Exclude<InviteLookupStatus, "idle">, string> = {
  loading: "در حال بررسی حساب...",
  eligible: "این ایمیل برای یک حساب تأییدشده ثبت شده است.",
  missing: "حساب تأییدشده‌ای با این ایمیل پیدا نشد.",
  error: "بررسی ایمیل انجام نشد. دوباره تلاش کنید.",
};

const validEmail = (value: string) =>
  /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(value.trim());

interface InviteEmailFieldProps {
  id: string;
  teamId?: number | string | null;
  onEligibilityChange?: (status: InviteLookupStatus, email: string) => void;
  disabled?: boolean;
  statusOverride?: {
    status: InviteLookupStatus;
    email: string;
    token: number;
  };
}

export default function InviteEmailField({ id, teamId, onEligibilityChange, disabled = false, statusOverride }: InviteEmailFieldProps) {
  const [field, meta] = useField<string>("email");
  const error = meta.touched && meta.error;
  const [lookupStatus, setLookupStatus] = useState<InviteLookupStatus>("idle");
  const requestRef = useRef(0);
  const onEligibilityChangeRef = useRef(onEligibilityChange);
  onEligibilityChangeRef.current = onEligibilityChange;

  const updateStatus = useCallback((status: InviteLookupStatus, email: string) => {
    setLookupStatus(status);
    onEligibilityChangeRef.current?.(status, email);
  }, []);

  const lookup = useCallback(async (rawEmail: string) => {
    const email = rawEmail.trim();
    if (!teamId || !validEmail(email)) {
      requestRef.current += 1;
      updateStatus("idle", email);
      return;
    }
    const request = ++requestRef.current;
    updateStatus("loading", email);
    try {
      const result = await lookupInviteRecipientService(String(teamId), email);
      if (request !== requestRef.current) return;
      updateStatus(result.eligible ? "eligible" : "missing", email);
    } catch {
      if (request !== requestRef.current) return;
      updateStatus("error", email);
    }
  }, [teamId, updateStatus]);

  useEffect(() => {
    const email = field.value ?? "";
    requestRef.current += 1;
    updateStatus("idle", email.trim());
    if (!teamId || !validEmail(email)) return;
    const timer = window.setTimeout(() => void lookup(email), 300);
    return () => window.clearTimeout(timer);
  }, [field.value, lookup, teamId, updateStatus]);

  useEffect(() => {
    if (!statusOverride) return;
    requestRef.current += 1;
    updateStatus(statusOverride.status, statusOverride.email.trim());
  }, [statusOverride, updateStatus]);

  return (
    <div>
      <div className="fl">
        <input
          {...field}
          id={id}
          className="input fl-control"
          type="email"
          dir="ltr"
          placeholder=" "
          autoComplete="email"
          required
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={[error ? `${id}-error` : "", lookupStatus !== "idle" ? `${id}-lookup-status` : ""]
            .filter(Boolean).join(" ") || undefined}
          onBlur={field.onBlur}
        />
        <label className="fl-label" htmlFor={id}>ایمیل</label>
      </div>
      {error && <p id={`${id}-error`} className="field-error" role="alert">{error}</p>}
      {lookupStatus !== "idle" && (
        <p
          id={`${id}-lookup-status`}
          className={lookupStatus === "eligible" ? "field-success" : lookupStatus === "error" ? "field-error" : "field-help"}
          role={lookupStatus === "error" ? "alert" : "status"}
          aria-live="polite"
        >
          {statusText[lookupStatus]}
          {(lookupStatus === "error" || lookupStatus === "missing") && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => void lookup(field.value ?? "")}
            >
              تلاش دوباره
            </button>
          )}
        </p>
      )}
    </div>
  );
}
