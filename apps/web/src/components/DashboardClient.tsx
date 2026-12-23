"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { clients, useRegistryMetrics } from "@/lib/useRegistryMetrics";
import { useChildContractActivity } from "@/lib/useChildContractActivity";
import { templates, templatesForMode } from "@/lib/templates";
import { explorerLink } from "@/lib/chains";

export function DashboardClient() {
  return (
    <Suspense fallback={<p>Loading analytics...</p>}>
      <Overview />
    </Suspense>
  );
}

function Overview() {
  const selected = useSearchParams().get("network");
  const mode = selected === "ink" || selected === "arc" ? selected : "all";
  const [revision, refresh] = useState(0);
  return (
    <div className="relative mx-auto max-w-6xl text-[#171714]">
      <header className="flex flex-wrap items-center justify-between gap-5 pb-8">
        <h1 className="brand-word text-4xl sm:text-6xl">Network activity</h1>
        <nav aria-label="Network" className="flex rounded-full bg-white/70 p-1 shadow-sm">
          {(["all", "ink", "arc"] as const).map((key) => (
            <Link
              key={key}
              href={key === "all" ? "/analytics" : "/analytics?network=" + key}
              aria-current={mode === key ? "page" : undefined}
              className="rounded-full px-4 py-2 text-sm font-semibold hover:bg-black/5 aria-[current=page]:bg-[#171714] aria-[current=page]:text-white motion-safe:transition-colors"
            >
              {{ all: "Overview", ink: "Ink", arc: "Arc" }[key]}
            </Link>
          ))}
        </nav>
      </header>
      <Report key={mode + revision} mode={mode} retry={() => refresh((n) => n + 1)} />
    </div>
  );
}

function useReport(network: keyof typeof clients, enabled: boolean) {
  const metrics = useRegistryMetrics(network, enabled);
  const activity = useChildContractActivity(metrics.recent, clients[network].chain.id, undefined, metrics.block);
  return { ...metrics, network, activity };
}

function Report({ mode, retry }: { mode: "ink" | "arc" | "all"; retry: () => void }) {
  const ink = useReport("ink", mode !== "arc");
  const arc = useReport("arc", mode !== "ink");
  const routes = mode === "all" ? [ink, arc] : [mode === "ink" ? ink : arc];
  const pending = routes.some((r) => r.isLoading);
  const ready = routes.filter((r) => r.updated);
  const complete = ready.length === routes.length;
  const records = ready.flatMap((r) => r.recent);
  const addresses = new Set(records.map((r) => r.deployer.toLowerCase()));
  const loading = ready.some((r) => r.activity.isLoading || r.activity.sampleSize !== r.recent.length);
  const incomplete = ready.some((r) => r.activity.partialFailures || r.activity.error);
  const interactions = ready.reduce((sum, r) => sum + r.activity.totalInteractions, 0n);
  const [monthly, setMonthly] = useState(true);
  const counts = new Map<string, number>();
  for (const record of records) {
    const date = new Date(Number(record.timestamp) * 1000).toISOString().slice(0, monthly ? 7 : 10);
    counts.set(date, (counts.get(date) ?? 0) + 1);
  }
  const now = new Date(ready[0]?.updated ?? Date.now());
  const days = Array.from({ length: monthly ? 12 : 14 }, (_, i) => {
    const date = monthly
      ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1)).toISOString().slice(0, 7)
      : new Date(now.getTime() - (13 - i) * 86400000).toISOString().slice(0, 10);
    return { date, count: counts.get(date) ?? 0 };
  });
  const peak = Math.max(1, ...days.map((d) => d.count));
  const rows = templates
    .map((t) => ({
      ...t,
      count: ready.reduce((sum, r) => sum + Number(r.usage[t.id] ?? 0n), 0)
    }))
    .filter((t) => mode === "all" || t.count || templatesForMode(mode).some((k) => k.id === t.id))
    .sort((a, b) => b.count - a.count);
  return (
    <div className="space-y-7 tabular-nums">
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-black/15 py-4">
        <div aria-live="polite" className="space-y-2 text-sm">
          {routes.map((r) => (
            <div key={r.network} className="flex flex-wrap items-baseline gap-x-4">
              <Link href={"/" + r.network} className="font-semibold hover:underline">
                {r.network === "ink" ? "Ink Mainnet" : "Arc Testnet"}
              </Link>
              {r.updated && r.registryAddress ? (
                <>
                  <span>
                    {String(r.total)} deployed · Updated{" "}
                    {new Date(r.updated).toISOString().slice(0, 19).replace("T", " ")} UTC
                  </span>
                  <a
                    className="inline-flex items-center gap-1 underline underline-offset-4"
                    target="_blank"
                    rel="noreferrer"
                    href={explorerLink(clients[r.network].chain.id, r.registryAddress) + "?tab=transactions"}
                  >
                    Registry · block {String(r.block)}
                    <ArrowUpRight size={14} />
                  </a>
                </>
              ) : (
                <span>{r.error ?? "Reading registry history..."}</span>
              )}
            </div>
          ))}
        </div>
        <button type="button" className="route-button-secondary motion-safe:active:scale-95" onClick={retry}>
          <RefreshCw size={15} className={pending || loading ? "motion-safe:animate-spin" : ""} />
          {routes.some((r) => r.error) || incomplete ? "Retry" : "Refresh"}
        </button>
      </div>
      {!complete ? (
        <p role="status">
          {pending ? "Loading deployment history..." : "Totals unavailable. Retry or select a single network."}
        </p>
      ) : (
        <>
          <dl className="grid gap-5 sm:grid-cols-3">
            {Object.entries({
              "Contracts deployed": records.length,
              "Deployment addresses": addresses.size,
              "Onchain interactions": loading ? "Reading..." : incomplete ? "Unavailable" : String(interactions)
            }).map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-[#51594f]">{label}</dt>
                <dd className="mt-2 text-3xl font-semibold lg:text-5xl">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr]">
            <section className="min-w-0 rounded-[26px] bg-[#18201c] p-5 text-white sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-2xl font-semibold">Deployments</h2>
                <div className="flex text-xs">
                  {[false, true].map(value => (
                    <button key={String(value)} type="button" aria-pressed={monthly === value}
                      className="rounded-full px-3 py-2 aria-pressed:bg-white/20 motion-safe:transition-colors"
                      onClick={() => setMonthly(value)}>{value ? "12 months" : "14 days"}</button>
                  ))}
                </div>
              </div>
              <p className="mt-1 text-sm text-white/75">
                {days[0].date} to {days[days.length - 1].date} · UTC · {days.reduce((s, d) => s + d.count, 0)} launches
              </p>
              <div className="mt-8 flex h-52 gap-1 sm:gap-2">
                {days.map(({ date, count }, i) => (
                  <div
                    key={date}
                    title={date + " UTC: " + count}
                    className="flex min-w-0 flex-1 flex-col justify-end gap-2 text-center font-mono text-[10px] sm:text-xs"
                  >
                    <span>{count}</span>
                    <div
                      className="rounded-t bg-[#b9e8c9] hover:bg-white motion-safe:transition-colors"
                      style={{ height: count ? Math.max(2, (145 * count) / peak) : 1 }}
                    />
                    <time dateTime={date} className="text-white/75">
                      {monthly ? new Date(date + "-01").toLocaleString("en", {month:"short", timeZone:"UTC"}) : date.slice(-2)}
                    </time>
                  </div>
                ))}
              </div>
            </section>
            <section>
              <h2 className="mb-4 text-2xl font-semibold">Template usage</h2>
              {rows.map((t) => (
                <div key={t.id} className="mb-3">
                  <div className="flex justify-between gap-3 text-sm">
                    <span>{t.title}</span>
                    <strong>{t.count}</strong>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-black/10">
                    <div
                      className="h-full rounded-full bg-[#41775c]"
                      style={{ width: (100 * t.count) / (records.length || 1) + "%" }}
                    />
                  </div>
                </div>
              ))}
            </section>
          </div>
          <section className="border-t border-black/15 pt-5">
            <h2 className="text-xl font-semibold">After deployment</h2>
            {incomplete ? (
              <p role="alert">Some contract reads failed. Refresh to retry.</p>
            ) : (
              !loading && (
                <div className="my-4 flex flex-wrap gap-x-8 gap-y-2">
                  {(["tips", "messages", "badgesMinted", "escrowSteps"] as const).map((field, i) => (
                    <span key={field}>
                      {["Tips", "Messages", "Badges minted", "Escrow steps"][i]}{" "}
                      <strong>{String(ready.reduce((s, r) => s + r.activity[field], 0n))}</strong>
                    </span>
                  ))}
                </div>
              )
            )}
            <p className="max-w-3xl text-sm leading-6 text-[#51594f]">
              All registry records, including testing. Deployment addresses count distinct wallets across selected
              networks. One person may use several addresses. Interaction counts include tips, messages, individual
              badges and minimum escrow steps inferred from status. Token transfers and withdrawals are excluded.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
