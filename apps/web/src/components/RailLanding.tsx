import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowUpRight, BarChart3, Cable, GitBranch, Route } from "lucide-react";

const rails = [
  {
    href: "/arc",
    label: "Arc rail",
    title: "Launch USDC contracts on Arc.",
    copy: "Run preflight, deploy a Tip Jar or Escrow, then leave with a receipt and a working contract page.",
    meta: "Arc testnet",
    icon: Route,
    className: "rail-choice-arc",
    cta: "Start on Arc"
  },
  {
    href: "/ink",
    label: "Ink rail",
    title: "Launch user-owned contracts on Ink.",
    copy: "Five live contract kits on Ink Mainnet show the same launch terminal working beyond one route.",
    meta: "Ink mainnet",
    icon: GitBranch,
    className: "rail-choice-ink",
    cta: "Explore Ink"
  }
];

const lifecycle = ["Choose kit", "Preflight", "Deploy", "Receipt", "Manage"];

export function RailLanding() {
  return (
    <main className="rail-page relative min-h-[100dvh] overflow-hidden px-4 pb-5 pt-20 sm:px-6 lg:h-[100dvh] lg:px-10 lg:py-14">
      <div className="rail-grid" aria-hidden="true" />
      <div className="rail-perspective" aria-hidden="true">
        <span className="rail-track rail-track-a" />
        <span className="rail-track rail-track-b" />
        <span className="rail-track rail-track-c" />
        <span className="rail-track rail-track-d" />
        <span className="rail-pulse rail-pulse-a" />
        <span className="rail-pulse rail-pulse-b" />
      </div>

      <section className="relative mx-auto grid min-h-[calc(100dvh-8rem)] max-w-[1500px] items-center gap-8 lg:h-full lg:min-h-0 lg:grid-cols-[0.88fr_1.12fr]">
        <div className="reveal-in max-w-4xl space-y-6 [--index:0]">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#171714]/90 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#f8f6ef] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
            <Cable className="h-4 w-4" aria-hidden="true" />
            user-owned contract terminal
          </div>
          <div>
            <p className="brand-word text-[clamp(3.9rem,9.4vw,9.8rem)] leading-[0.78] tracking-[-0.075em] text-[#171714]">
              Faveri
            </p>
            <h1 className="mt-5 max-w-[12ch] text-[clamp(2.4rem,4.85vw,5.35rem)] font-semibold leading-[0.9] tracking-[-0.06em] text-[#171714]">
              Launch it. Verify it. Keep using it.
            </h1>
          </div>
          <p className="max-w-[48ch] text-base leading-6 text-[#555a52] md:text-lg md:leading-7">
            Choose a kit, pass launch preflight, deploy from your wallet, and manage the user-owned contract from its generated page.
          </p>
          <ol className="grid max-w-[40rem] grid-cols-2 gap-x-4 gap-y-3 border-t border-[#171714]/10 pt-4 sm:grid-cols-5">
            {lifecycle.map((step, index) => (
              <li className="text-xs font-semibold text-[#555a52]" key={step}>
                <span className="mb-1 block font-mono text-[10px] text-[#7b8178]">0{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-3">
            <Link className="route-button-primary" href="/arc">
              Start with Arc
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link className="route-button-secondary" href="/analytics">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              Onchain activity
            </Link>
          </div>
        </div>

        <div className="reveal-in grid gap-4 [--index:1] lg:self-center">
          {rails.map((rail, index) => {
            const Icon = rail.icon;
            return (
              <Link
                key={rail.href}
                className={`rail-choice group relative overflow-hidden rounded-[34px] p-5 transition duration-300 hover:-translate-y-1 active:translate-y-0 ${rail.className}`}
                href={rail.href}
                style={{ "--index": index } as CSSProperties}
              >
                <span className="rail-choice-lines" aria-hidden="true" />
                <span className="relative flex min-h-[218px] flex-col justify-between gap-6">
                  <span className="flex items-start justify-between gap-4">
                    <span>
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs uppercase tracking-[0.18em] text-[#687064]">{rail.label}</span>
                        <span className="rounded-full bg-[#171714]/[0.06] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#687064]">
                          {rail.meta}
                        </span>
                      </span>
                      <span className="mt-3 block max-w-[12ch] text-[2.45rem] font-semibold leading-[0.94] tracking-[-0.05em] text-[#171714] md:text-[3rem]">
                        {rail.title}
                      </span>
                    </span>
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#171714] text-[#f8f6ef] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] transition duration-300 group-hover:scale-105">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                  </span>
                  <span className="grid gap-5 md:grid-cols-[1fr_auto] md:items-end">
                    <span className="max-w-[48ch] text-sm leading-6 text-[#555a52]">{rail.copy}</span>
                    <span className="inline-flex items-center justify-center gap-2 rounded-full bg-white/65 px-4 py-3 text-sm font-semibold text-[#171714] shadow-[inset_0_1px_0_rgba(255,255,255,0.82)] backdrop-blur">
                      {rail.cta}
                      <ArrowUpRight className="h-4 w-4 transition duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                    </span>
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </main>
  );
}
