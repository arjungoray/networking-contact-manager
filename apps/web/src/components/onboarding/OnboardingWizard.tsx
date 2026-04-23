"use client";

import { useUser, SignInButton } from "@clerk/nextjs";
import { api } from "@packages/backend/convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

const STEPS = [
  { key: "welcome", title: "Welcome to Orbit" },
  { key: "workspace", title: "Name your workspace" },
  { key: "imports", title: "Bring your contacts" },
  { key: "calendar", title: "Calendar" },
  { key: "reminders", title: "Reminder style" },
  { key: "focus", title: "One priority contact" },
] as const;

type ImportChoice = "skipped" | "csv_planned" | "ready";
type CalendarChoice = "skipped" | "later" | "connected";
type ReminderStyle = "gentle" | "balanced" | "direct";

const defaultForm = {
  workspaceName: "My workspace",
  importChoice: "skipped" as ImportChoice,
  calendarChoice: "later" as CalendarChoice,
  reminderStyle: "balanced" as ReminderStyle,
  priorityContactName: "",
};

export function OnboardingWizard() {
  const { isLoaded, isSignedIn } = useUser();
  const router = useRouter();
  const status = useQuery(
    api.onboarding.getOnboardingStatus,
    isLoaded && isSignedIn ? {} : "skip",
  );
  const saveProgress = useMutation(api.onboarding.saveOnboardingProgress);
  const complete = useMutation(api.onboarding.completeOnboarding);

  const [step, setStep] = useState(0);
  const [form, setForm] = useState(defaultForm);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const hydrated = useMemo(() => {
    if (status?.kind !== "needs_onboarding" || !status.draft) return false;
    return true;
  }, [status]);


  useEffect(() => {
    if (status?.kind === "needs_onboarding" && status.draft) {
      const d = status.draft;
      setStep(
        Math.min(
          d.currentStep ?? 0,
          STEPS.length - 1,
        ),
      );
      setForm((prev) => ({
        ...prev,
        workspaceName: d.workspaceName?.trim() || prev.workspaceName,
        importChoice: d.importChoice ?? prev.importChoice,
        calendarChoice: d.calendarChoice ?? prev.calendarChoice,
        reminderStyle: d.reminderStyle ?? prev.reminderStyle,
        priorityContactName: d.priorityContactName?.trim() ?? "",
      }));
    }
  }, [status]);

  const persist = useCallback(
    async (nextStep: number, nextForm: typeof defaultForm) => {
      if (!isSignedIn) return;
      setErr(null);
      setSaving(true);
      try {
        await saveProgress({
          patch: {
            currentStep: nextStep,
            updatedAt: Date.now(),
            workspaceName: nextForm.workspaceName,
            importChoice: nextForm.importChoice,
            calendarChoice: nextForm.calendarChoice,
            reminderStyle: nextForm.reminderStyle,
            priorityContactName: nextForm.priorityContactName || undefined,
          },
        });
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Could not save progress");
      } finally {
        setSaving(false);
      }
    },
    [isSignedIn, saveProgress],
  );

  const onNext = async () => {
    const next = Math.min(step + 1, STEPS.length - 1);
    setStep(next);
    await persist(next, form);
  };

  const onBack = () => {
    setStep((s) => Math.max(0, s - 1));
  };

  const finish = async (overrideForm?: typeof defaultForm) => {
    const f = overrideForm ?? form;
    setErr(null);
    setSaving(true);
    try {
      await complete({
        final: {
          workspaceName: f.workspaceName.trim() || "My workspace",
          importChoice: f.importChoice,
          calendarChoice: f.calendarChoice,
          reminderStyle: f.reminderStyle,
          priorityContactName: f.priorityContactName.trim() || undefined,
        },
      });
      router.replace("/today");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not complete setup");
    } finally {
      setSaving(false);
    }
  };

  if (!isLoaded) {
    return (
      <div className="container flex min-h-[50vh] items-center justify-center font-montserrat text-ink/60">
        Loading…
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="container max-w-lg py-20">
        <h1 className="font-montserrat text-3xl font-semibold text-ink">
          Sign in to continue setup
        </h1>
        <p className="mt-4 font-inter text-ink/70">
          Orbit needs your account to save workspace preferences and your Today
          list.
        </p>
        <div className="mt-8">
          <SignInButton mode="modal">
            <button
              type="button"
              className="rounded-full bg-ink px-6 py-3 font-montserrat text-sm font-medium text-white transition hover:bg-teal"
            >
              Sign in
            </button>
          </SignInButton>
        </div>
        <p className="mt-6 font-inter text-sm text-ink/50">
          <Link href="/" className="text-teal hover:underline">
            Back to home
          </Link>
        </p>
      </div>
    );
  }

  if (status === undefined) {
    return (
      <div className="container flex min-h-[50vh] items-center justify-center font-montserrat text-ink/60">
        Loading your setup…
      </div>
    );
  }

  if (status.kind === "ready") {
    return (
      <div className="container max-w-lg py-20">
        <h1 className="font-montserrat text-3xl font-semibold text-ink">
          You are set up
        </h1>
        <p className="mt-4 font-inter text-ink/70">
          Your workspace and Today list are ready. Open Settings → setup to
          review the choices you made.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/today"
            className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 font-montserrat text-sm font-medium text-white transition hover:bg-teal"
          >
            Go to Today
          </Link>
          <Link
            href="/settings/setup"
            className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-6 py-3 font-montserrat text-sm font-medium text-ink"
          >
            Setup checklist
          </Link>
        </div>
      </div>
    );
  }

  const isLast = step === STEPS.length - 1;

  return (
    <div className="container max-w-2xl py-12 sm:py-16">
      <div className="mb-10 flex items-center justify-between gap-4">
        <p className="font-montserrat text-xs uppercase tracking-[0.24em] text-ink/45">
          Setup · Step {step + 1} of {STEPS.length}
        </p>
        <Link
          href="/"
          className="font-montserrat text-xs uppercase tracking-[0.2em] text-ink/50 transition hover:text-ink"
        >
          Home
        </Link>
      </div>

      <div className="h-1.5 overflow-hidden rounded-full bg-surface">
        <div
          className="h-full bg-teal transition-all duration-300"
          style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
        />
      </div>

      <div className="mt-8 rounded-[36px] border border-white/60 bg-white/80 px-6 py-8 shadow-[0_18px_50px_rgba(17,32,51,0.06)] sm:px-10 sm:py-10">
        <h1 className="font-montserrat text-3xl font-semibold tracking-[-0.04em] text-ink sm:text-4xl">
          {STEPS[step].title}
        </h1>
        {err ? (
          <p className="mt-4 font-inter text-sm text-coral" role="alert">
            {err}
          </p>
        ) : null}

        {step === 0 && (
          <div className="mt-6 space-y-4 font-inter text-[17px] leading-8 text-ink/72">
            <p>
              In a few quick steps you will name a workspace, sketch how you want
              to import people and your calendar, pick a nudge style, and land on
              a Today list with a few real starters.
            </p>
            <p className="text-ink/60">
              You can skip any step and catch up later under Settings → setup.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={async () => {
                  setForm(defaultForm);
                  setStep(0);
                  await finish(defaultForm);
                }}
                className="font-montserrat text-sm font-medium text-teal underline-offset-2 hover:underline"
                disabled={saving}
              >
                Use defaults and skip to Today
              </button>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="mt-8">
            <label className="block font-montserrat text-xs uppercase tracking-[0.2em] text-ink/45">
              Workspace name
            </label>
            <input
              className="mt-3 w-full rounded-2xl border border-line bg-cream px-4 py-3 font-inter text-ink shadow-inner outline-none ring-teal/30 focus:ring-2"
              value={form.workspaceName}
              onChange={(e) =>
                setForm((f) => ({ ...f, workspaceName: e.target.value }))
              }
              autoFocus
            />
            <p className="mt-3 font-inter text-sm text-ink/55">
              This is the personal home for your contacts, tasks, and notes.
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="mt-8 space-y-3">
            {(
              [
                { id: "skipped" as const, label: "Not now" },
                { id: "csv_planned" as const, label: "I will import a CSV next" },
                { id: "ready" as const, label: "I am ready to import" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setForm((f) => ({ ...f, importChoice: opt.id }))
                }
                className={`flex w-full items-center justify-between rounded-2xl border px-4 py-4 text-left font-montserrat text-sm transition ${
                  form.importChoice === opt.id
                    ? "border-ink/25 bg-cream"
                    : "border-line bg-white/50 hover:border-ink/20"
                }`}
              >
                {opt.label}
                {form.importChoice === opt.id ? (
                  <Check className="h-5 w-5 text-teal" />
                ) : null}
              </button>
            ))}
          </div>
        )}

        {step === 3 && (
          <div className="mt-8 space-y-3">
            <p className="font-inter text-ink/65">
              Calendar connect is not wired in this build; choose how you want to
              treat it.
            </p>
            {(
              [
                { id: "skipped" as const, label: "Skip" },
                { id: "later" as const, label: "I will connect later" },
                { id: "connected" as const, label: "I will connect in Settings" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setForm((f) => ({ ...f, calendarChoice: opt.id }))
                }
                className={`flex w-full items-center justify-between rounded-2xl border px-4 py-4 text-left font-montserrat text-sm transition ${
                  form.calendarChoice === opt.id
                    ? "border-ink/25 bg-cream"
                    : "border-line bg-white/50 hover:border-ink/20"
                }`}
              >
                {opt.label}
                {form.calendarChoice === opt.id ? (
                  <Check className="h-5 w-5 text-teal" />
                ) : null}
              </button>
            ))}
          </div>
        )}

        {step === 4 && (
          <div className="mt-8 space-y-3">
            {(
              [
                {
                  id: "gentle" as const,
                  label: "Gentle",
                  hint: "Softer nudges, more spacing between check-ins",
                },
                {
                  id: "balanced" as const,
                  label: "Balanced",
                  hint: "A steady default for most people",
                },
                {
                  id: "direct" as const,
                  label: "Direct",
                  hint: "Clear, tight follow-up prompts",
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setForm((f) => ({ ...f, reminderStyle: opt.id }))
                }
                className={`w-full rounded-2xl border px-4 py-4 text-left transition ${
                  form.reminderStyle === opt.id
                    ? "border-ink/25 bg-cream"
                    : "border-line bg-white/50 hover:border-ink/20"
                }`}
              >
                <p className="font-montserrat text-sm font-medium text-ink">
                  {opt.label}
                </p>
                <p className="mt-1 font-inter text-sm text-ink/55">
                  {opt.hint}
                </p>
              </button>
            ))}
          </div>
        )}

        {step === 5 && (
          <div className="mt-8">
            <label className="block font-montserrat text-xs uppercase tracking-[0.2em] text-ink/45">
              Name (optional)
            </label>
            <input
              className="mt-3 w-full rounded-2xl border border-line bg-cream px-4 py-3 font-inter text-ink shadow-inner outline-none ring-teal/30 focus:ring-2"
              value={form.priorityContactName}
              onChange={(e) =>
                setForm((f) => ({ ...f, priorityContactName: e.target.value }))
              }
              placeholder="e.g. Sam Chen"
            />
            <p className="mt-3 font-inter text-sm text-ink/55">
              We will add them as a contact and tie your first reminders to them.
            </p>
          </div>
        )}

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
          <div>
            {step > 0 ? (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-2 rounded-full border border-ink/12 px-5 py-3 font-montserrat text-sm font-medium text-ink/80 transition hover:border-ink/30"
                disabled={saving}
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {!isLast ? (
              <button
                type="button"
                onClick={onNext}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 font-montserrat text-sm font-medium text-white transition hover:bg-teal disabled:opacity-50"
              >
                {saving && hydrated ? "Saving…" : "Continue"}
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void finish()}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-coral px-6 py-3 font-montserrat text-sm font-medium text-white transition hover:bg-teal disabled:opacity-50"
              >
                {saving ? "Finishing…" : "Go to Today"}
                <Check className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {hydrated ? (
        <p className="mt-4 text-center font-inter text-xs text-ink/45">
          Your answers are saved as you go.
        </p>
      ) : null}
    </div>
  );
}
