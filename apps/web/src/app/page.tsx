import Header from "@/components/Header";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  NotebookPen,
  ScanSearch,
  Sparkles,
  WandSparkles,
} from "lucide-react";

const metrics = [
  { label: "Capture speed", value: "Instant" },
  { label: "AI-ready notes", value: "Optional" },
  { label: "Context switching", value: "Reduced" },
];

const workflow = [
  {
    title: "Collect the raw thought",
    body: "Start with the full note, not a stripped-down template. The UI stays calm so the content carries the weight.",
    icon: NotebookPen,
  },
  {
    title: "Search what matters",
    body: "Scan titles and content fast across your personal archive with a cleaner dashboard and better hierarchy.",
    icon: ScanSearch,
  },
  {
    title: "Toggle the summary",
    body: "When AI is enabled, jump between the original note and its summary without losing the source material.",
    icon: WandSparkles,
  },
];

const proof = [
  "A sharper landing page that explains the product in one glance",
  "A calmer dashboard that feels like a workspace instead of a list view",
  "A note detail experience built around comparison, not clutter",
];

export default function Home() {
  return (
    <main className="min-h-screen">
      <Header />

      <section id="overview" className="relative overflow-hidden">
        <div className="app-grid absolute inset-0 opacity-45" />
        <div className="container relative grid gap-12 pb-24 pt-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pb-30 lg:pt-14">
          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white/70 px-4 py-2 font-montserrat text-xs uppercase tracking-[0.24em] text-ink/60">
              <Sparkles className="h-4 w-4 text-coral" />
              Notes without the generic look
            </div>
            <h1 className="mt-6 max-w-3xl font-montserrat text-5xl font-semibold tracking-[-0.06em] text-ink sm:text-6xl lg:text-7xl">
              A note-taking workspace with more signal and less noise.
            </h1>
            <p className="mt-6 max-w-2xl font-inter text-lg leading-8 text-ink/68 sm:text-xl">
              The web experience now feels editorial, intentional, and fast to scan. Capture a note, search the archive, and compare original writing against AI summaries in a single system.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/notes"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-ink px-6 py-4 font-montserrat text-sm font-medium text-white transition hover:bg-teal"
              >
                Enter the workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#workflow"
                className="inline-flex items-center justify-center rounded-full border border-ink/15 bg-white/75 px-6 py-4 font-montserrat text-sm font-medium text-ink transition hover:border-ink/35"
              >
                See the workflow
              </a>
            </div>

            <div className="mt-10 grid gap-3 sm:grid-cols-3">
              {metrics.map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-[28px] border border-white/60 bg-white/72 px-5 py-5 shadow-[0_16px_40px_rgba(17,32,51,0.06)]"
                >
                  <p className="font-montserrat text-xs uppercase tracking-[0.22em] text-ink/50">
                    {metric.label}
                  </p>
                  <p className="mt-3 font-montserrat text-2xl font-semibold text-ink">
                    {metric.value}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10">
            <div className="hero-card rounded-[36px] border border-white/70 bg-[linear-gradient(180deg,#112033_0%,#19324b_100%)] p-5 text-white sm:p-7">
              <div className="flex items-center justify-between rounded-[28px] bg-white/10 px-5 py-4">
                <div>
                  <p className="font-montserrat text-xs uppercase tracking-[0.22em] text-white/60">
                    Workspace preview
                  </p>
                  <p className="mt-2 font-montserrat text-2xl font-semibold">
                    Sprint retro themes
                  </p>
                </div>
                <div className="rounded-full bg-white/12 px-4 py-2 font-montserrat text-xs uppercase tracking-[0.2em] text-white/75">
                  Summary ready
                </div>
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-[0.8fr_1.2fr]">
                <div className="rounded-[28px] bg-white px-5 py-5 text-ink">
                  <p className="font-montserrat text-xs uppercase tracking-[0.22em] text-ink/45">
                    Notes list
                  </p>
                  <div className="mt-4 space-y-3">
                    {["Roadmap tradeoffs", "Sprint retro themes", "New onboarding script"].map(
                      (item, index) => (
                        <div
                          key={item}
                          className={`rounded-2xl px-4 py-4 ${
                            index === 1 ? "bg-sky" : "bg-surface"
                          }`}
                        >
                          <p className="font-montserrat text-sm font-medium">{item}</p>
                        </div>
                      ),
                    )}
                  </div>
                </div>

                <div className="rounded-[28px] bg-cream px-5 py-5 text-ink">
                  <div className="flex items-center gap-3">
                    <div className="rounded-full bg-ink px-4 py-2 font-montserrat text-xs uppercase tracking-[0.22em] text-white">
                      Original
                    </div>
                    <div className="rounded-full border border-ink/10 px-4 py-2 font-montserrat text-xs uppercase tracking-[0.22em] text-ink/55">
                      Summary
                    </div>
                  </div>
                  <p className="mt-5 font-inter text-[17px] leading-8 text-ink/78">
                    The team wants faster weekly planning, but the actual issue is decision quality. We need clearer note capture, sharper summaries, and better visibility into what changed since the last meeting.
                  </p>
                  <div className="mt-6 rounded-[24px] bg-white px-4 py-4">
                    <p className="font-montserrat text-xs uppercase tracking-[0.22em] text-ink/45">
                      Why it lands
                    </p>
                    <ul className="mt-3 space-y-3">
                      {proof.map((item) => (
                        <li key={item} className="flex items-start gap-3 font-inter text-sm leading-6 text-ink/72">
                          <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-teal" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="workflow" className="container pb-24">
        <div className="rounded-[40px] border border-white/70 bg-white/70 px-6 py-8 shadow-[0_18px_50px_rgba(17,32,51,0.06)] sm:px-10 sm:py-12">
          <div className="max-w-2xl">
            <p className="font-montserrat text-xs uppercase tracking-[0.26em] text-ink/50">
              Workflow
            </p>
            <h2 className="mt-4 font-montserrat text-4xl font-semibold tracking-[-0.05em] text-ink sm:text-5xl">
              Three moves. One coherent interface.
            </h2>
          </div>

          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            {workflow.map(({ title, body, icon: Icon }) => (
              <article
                key={title}
                className="rounded-[32px] border border-line bg-cream px-6 py-6"
              >
                <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-ink text-white">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="mt-6 font-montserrat text-2xl font-semibold tracking-[-0.04em] text-ink">
                  {title}
                </h3>
                <p className="mt-4 font-inter text-[16px] leading-8 text-ink/68">
                  {body}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="proof" className="container pb-26">
        <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="rounded-[36px] bg-ink px-7 py-8 text-white">
            <p className="font-montserrat text-xs uppercase tracking-[0.26em] text-white/55">
              Product stance
            </p>
            <h2 className="mt-4 font-montserrat text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">
              Utility first. Still visually ambitious.
            </h2>
            <p className="mt-5 font-inter text-lg leading-8 text-white/72">
              The redesign avoids template SaaS styling. It uses warmer surfaces, stronger typography, and better spacing so the app feels deliberate without getting harder to use.
            </p>
          </div>

          <div className="rounded-[36px] border border-line bg-white/78 px-7 py-8">
            <p className="font-montserrat text-xs uppercase tracking-[0.26em] text-ink/50">
              What changed
            </p>
            <ul className="mt-5 space-y-4">
              {proof.map((item) => (
                <li key={item} className="flex items-start gap-3 font-inter text-[17px] leading-8 text-ink/72">
                  <CheckCircle2 className="mt-2 h-5 w-5 shrink-0 text-coral" />
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-8">
              <Link
                href="/notes"
                className="inline-flex items-center gap-2 rounded-full bg-coral px-6 py-4 font-montserrat text-sm font-medium text-white transition hover:bg-teal"
              >
                Try the redesigned app
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
