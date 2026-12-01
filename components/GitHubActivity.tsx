"use client";

import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { ArrowUpRight, GitFork, RefreshCw, Star } from "lucide-react";
import type {
  ContributionDay,
  GitHubActivityEvent,
  GitHubRepoSummary,
  GitHubTelemetryPayload,
} from "@/app/api/github/route";
import { githubSection } from "@/data/content";
import { useReveals } from "@/hooks/useReveals";

type ViewTab = "repos" | "activity";
type RepoSort = "pushed" | "stars";

const LEVEL_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "bg-white/[0.05] ring-white/[0.04]",
  1: "bg-signal/25 ring-signal/20",
  2: "bg-signal/45 ring-signal/35",
  3: "bg-signal/70 ring-signal/55",
  4: "bg-signal ring-signal/80",
};

const LANG_COLORS = [
  "bg-signal",
  "bg-ember",
  "bg-sunlit",
  "bg-dust",
  "bg-white/40",
  "bg-white/20",
];

const SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function formatRelativeDate(iso: string): string {
  if (!iso) return "—";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "—";
  const diffDays = Math.floor((Date.now() - ts) / 86_400_000);
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 30) return `${diffDays}d ago`;
  return SHORT_DATE.format(new Date(ts));
}

function getMonthLabels(weeks: (ContributionDay | null)[][]): { index: number; label: string }[] {
  const labels: { index: number; label: string }[] = [];
  let lastMonth = "";
  weeks.forEach((week, index) => {
    const firstValid = week.find((d) => d !== null);
    if (!firstValid) return;
    const month = new Date(`${firstValid.date}T00:00:00Z`).toLocaleString("en-US", {
      month: "short",
      timeZone: "UTC",
    });
    if (month !== lastMonth) {
      if (labels.length === 0 || index - labels[labels.length - 1].index >= 3) {
        labels.push({ index, label: month });
        lastMonth = month;
      }
    }
  });
  return labels;
}

export function GitHubActivity() {
  const ref = useReveals<HTMLElement>();
  const [data, setData] = useState<GitHubTelemetryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<ViewTab>("repos");
  const [selectedLang, setSelectedLang] = useState<string>("all");
  const [sortBy, setSortBy] = useState<RepoSort>("pushed");
  const [hoveredDay, setHoveredDay] = useState<ContributionDay | null>(null);

  const loadGitHub = useCallback(async (fresh = false) => {
    if (fresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const res = await fetch(fresh ? "/api/github?fresh=1" : "/api/github");
      const json = (await res.json()) as GitHubTelemetryPayload & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || `Request failed (${res.status})`);
      }
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load GitHub activity.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadGitHub(false);
  }, [loadGitHub]);

  const monthLabels = useMemo(() => {
    if (!data?.calendar.weeks.length) return [];
    return getMonthLabels(data.calendar.weeks);
  }, [data]);

  const languageOptions = useMemo(() => {
    if (!data) return [];
    return ["all", ...data.languages.map((l) => l.name)];
  }, [data]);

  const visibleRepos: GitHubRepoSummary[] = useMemo(() => {
    if (!data) return [];
    const filtered = data.repos.filter(
      (r) => selectedLang === "all" || r.language === selectedLang
    );
    const sorted = [...filtered].sort((a, b) => {
      if (sortBy === "stars") {
        if (b.stars !== a.stars) return b.stars - a.stars;
      }
      return Date.parse(b.pushedAt) - Date.parse(a.pushedAt);
    });
    return sorted.slice(0, 6);
  }, [data, selectedLang, sortBy]);

  const events: GitHubActivityEvent[] = data?.events ?? [];

  const summaryMetrics: [string, string, string][] = useMemo(() => {
    if (!data) return [];
    const contribVal =
      data.stats.yearlyContributions !== null
        ? data.stats.yearlyContributions.toLocaleString("en-US")
        : String(data.events.length);
    return [
      [
        "Contributions · 12 mo",
        contribVal,
        `${data.stats.activeDays} active days`,
      ],
      [
        "Public repositories",
        String(data.profile.publicRepos),
        `${data.profile.followers} followers · ${data.profile.following} following`,
      ],
      [
        "Longest streak",
        `${data.stats.longestStreak}d`,
        `Current ${data.stats.currentStreak}d`,
      ],
      [
        "Stars & forks",
        String(data.stats.totalStars),
        `${data.stats.totalForks} forks across repos`,
      ],
    ];
  }, [data]);

  return (
    <section
      ref={ref}
      id="github"
      aria-labelledby="github-title"
      className="relative bg-void px-4 py-28 sm:px-6 md:px-[6vw] md:py-40"
    >
      <div className="border-t border-white/10 pt-20 md:pt-28">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between" data-reveal>
          <div>
            <p className="font-mono text-label text-signal uppercase">{githubSection.eyebrow}</p>
            <h2
              id="github-title"
              className="mt-4 max-w-[22ch] font-display text-display text-white [text-wrap:balance]"
            >
              {githubSection.heading}
            </h2>
            <p className="mt-4 max-w-[42rem] text-body text-regolith/70">
              {githubSection.body}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-mono text-label uppercase">
            <button
              type="button"
              onClick={() => void loadGitHub(true)}
              disabled={refreshing || loading}
              className="inline-flex items-center gap-2 rounded-[4px] px-4 py-2.5 text-regolith/80 ring-1 ring-white/20 transition-colors hover:text-white hover:ring-white/45 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
              {refreshing ? "Syncing" : "Refresh"}
            </button>
            <a
              href={data?.profile.url ?? "https://github.com/Kerob-Gebru"}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-white px-4 py-2.5 text-void transition-colors hover:bg-signal whitespace-nowrap shrink-0"
            >
              @{data?.profile.login ?? "Kerob-Gebru"}
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="mt-12 space-y-6" aria-busy="true" aria-label="Loading GitHub activity">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="brackets h-28 animate-pulse bg-void-2/50 p-5 text-white/15" />
              ))}
            </div>
            <div className="h-48 animate-pulse rounded-[8px] bg-void-2/60 ring-1 ring-white/10" />
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="h-48 animate-pulse rounded-[8px] bg-void-2/60 ring-1 ring-white/10" />
              ))}
            </div>
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div className="mt-12 rounded-[8px] bg-void-2/70 p-6 ring-1 ring-ember/40 md:p-8" role="alert">
            <p className="font-mono text-label text-ember uppercase">GitHub feed unavailable</p>
            <p className="mt-2 max-w-[42rem] text-body text-regolith/80">{error}</p>
            <button
              type="button"
              onClick={() => void loadGitHub(true)}
              className="mt-5 inline-flex items-center gap-2 rounded-[4px] bg-white px-4 py-2.5 font-mono text-label text-void uppercase transition-colors hover:bg-signal"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Try again
            </button>
          </div>
        )}

        {/* Live GitHub data */}
        {!loading && !error && data && (
          <div className="mt-12 space-y-8">
            {/* 4-column HUD KPI strip */}
            <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {summaryMetrics.map(([label, value, sub]) => (
                <div key={label} className="brackets bg-void-2/40 p-5 text-white/25 md:p-6">
                  <dt className="font-mono text-[0.625rem] tracking-[0.14em] text-regolith/55 uppercase">
                    {label}
                  </dt>
                  <dd className="mt-2 font-display text-[1.5rem] text-white tabular-nums md:text-[2rem]">
                    {value}
                  </dd>
                  <dd className="mt-1 font-mono text-[0.6875rem] text-regolith/60 tabular-nums">
                    {sub}
                  </dd>
                </div>
              ))}
            </dl>

            {/* Contribution calendar + language bar */}
            {data.calendar.weeks.length > 0 && (
              <div className="rounded-[8px] bg-void-2/60 p-5 ring-1 ring-white/10 md:p-7">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="font-display text-[0.9375rem] tracking-[0.08em] text-white uppercase">
                      Contribution matrix
                    </h3>
                    <p className="mt-1 font-mono text-[0.6875rem] text-regolith/60 tabular-nums">
                      {hoveredDay
                        ? hoveredDay.label
                        : `${data.stats.yearlyContributions ?? 0} contributions across the last 52 weeks`}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 font-mono text-[0.625rem] tracking-[0.12em] text-regolith/55 uppercase">
                    <span>Less</span>
                    {([0, 1, 2, 3, 4] as const).map((lvl) => (
                      <span
                        key={lvl}
                        aria-hidden="true"
                        className={`size-2.5 rounded-[2px] ring-1 ${LEVEL_CLASSES[lvl]}`}
                      />
                    ))}
                    <span>More</span>
                  </div>
                </div>

                <div className="mt-5 overflow-x-auto pb-1">
                  <div className="inline-block min-w-full">
                    {/* Month labels */}
                    <div
                      className="mb-1.5 grid gap-[3px] pl-8 font-mono text-[0.625rem] text-regolith/50"
                      style={{
                        gridTemplateColumns: `repeat(${data.calendar.weeks.length}, minmax(10px, 1fr))`,
                      }}
                    >
                      {data.calendar.weeks.map((_, weekIdx) => {
                        const match = monthLabels.find((m) => m.index === weekIdx);
                        return (
                          <span key={weekIdx} className="truncate">
                            {match ? match.label : ""}
                          </span>
                        );
                      })}
                    </div>

                    <div className="flex items-stretch gap-2">
                      {/* Day labels */}
                      <div className="grid w-6 shrink-0 grid-rows-7 gap-[3px] font-mono text-[0.5625rem] text-regolith/45">
                        <span />
                        <span className="flex items-center">Mon</span>
                        <span />
                        <span className="flex items-center">Wed</span>
                        <span />
                        <span className="flex items-center">Fri</span>
                        <span />
                      </div>

                      {/* 52-week grid */}
                      <div
                        className="grid flex-1 gap-[3px]"
                        style={{
                          gridTemplateColumns: `repeat(${data.calendar.weeks.length}, minmax(10px, 1fr))`,
                        }}
                      >
                        {data.calendar.weeks.map((week, wIdx) => (
                          <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                            {week.map((day, dIdx) =>
                              day ? (
                                <button
                                  key={day.date}
                                  type="button"
                                  aria-label={day.label}
                                  onMouseEnter={() => setHoveredDay(day)}
                                  onFocus={() => setHoveredDay(day)}
                                  onMouseLeave={() => setHoveredDay(null)}
                                  className={`aspect-square w-full min-w-[10px] rounded-[2px] ring-1 transition-transform duration-150 hover:scale-125 focus-visible:scale-125 ${LEVEL_CLASSES[day.level]}`}
                                />
                              ) : (
                                <span key={`empty-${wIdx}-${dIdx}`} className="aspect-square w-full min-w-[10px]" />
                              )
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Language composition */}
                {data.languages.length > 0 && (
                  <div className="mt-6 border-t border-white/10 pt-5">
                    <div className="flex h-2 w-full overflow-hidden rounded-[2px] bg-white/[0.06]">
                      {data.languages.map((lang, i) => (
                        <div
                          key={lang.name}
                          style={{ width: `${lang.percentage}%` } as CSSProperties}
                          className={`${LANG_COLORS[i % LANG_COLORS.length]} h-full transition-opacity`}
                          title={`${lang.name}: ${lang.percentage}%`}
                        />
                      ))}
                    </div>
                    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 font-mono text-[0.6875rem] text-regolith/75">
                      {data.languages.map((lang, i) => (
                        <li key={lang.name} className="flex items-center gap-2 tabular-nums">
                          <span
                            aria-hidden="true"
                            className={`size-2 rounded-[2px] ${LANG_COLORS[i % LANG_COLORS.length]}`}
                          />
                          <span className="text-white">{lang.name}</span>
                          <span className="text-regolith/50">{lang.percentage}%</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Controls bar: Tabs + language filter + sort */}
            <div className="flex flex-col gap-4 border-t border-white/10 pt-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2 font-mono text-label uppercase" role="tablist" aria-label="GitHub views">
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "repos"}
                  onClick={() => setTab("repos")}
                  className={`rounded-[4px] px-4 py-2 ring-1 transition-colors whitespace-nowrap shrink-0 ${
                    tab === "repos"
                      ? "bg-white text-void ring-white"
                      : "text-regolith/70 ring-white/15 hover:text-white hover:ring-white/40"
                  }`}
                >
                  Repositories
                  <span className={`ml-2 tabular-nums ${tab === "repos" ? "text-void/60" : "text-regolith/40"}`}>
                    {data.repos.length}
                  </span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "activity"}
                  onClick={() => setTab("activity")}
                  className={`rounded-[4px] px-4 py-2 ring-1 transition-colors whitespace-nowrap shrink-0 ${
                    tab === "activity"
                      ? "bg-white text-void ring-white"
                      : "text-regolith/70 ring-white/15 hover:text-white hover:ring-white/40"
                  }`}
                >
                  Recent activity
                  <span className={`ml-2 tabular-nums ${tab === "activity" ? "text-void/60" : "text-regolith/40"}`}>
                    {events.length}
                  </span>
                </button>
              </div>

              {tab === "repos" && (
                <div className="flex flex-wrap items-center gap-2 font-mono text-[0.6875rem] uppercase">
                  {languageOptions.map((lang) => {
                    const active = selectedLang === lang;
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setSelectedLang(lang)}
                        className={`rounded-[4px] px-3 py-1.5 ring-1 transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? "bg-signal text-void ring-signal"
                            : "text-regolith/65 ring-white/15 hover:text-white hover:ring-white/35"
                        }`}
                      >
                        {lang === "all" ? "All languages" : lang}
                      </button>
                    );
                  })}

                  <span aria-hidden="true" className="mx-1 text-white/20 max-sm:hidden">
                    /
                  </span>

                  <button
                    type="button"
                    onClick={() => setSortBy((prev) => (prev === "pushed" ? "stars" : "pushed"))}
                    className="rounded-[4px] px-3 py-1.5 text-regolith/80 ring-1 ring-white/15 transition-colors hover:text-white hover:ring-white/40 whitespace-nowrap shrink-0"
                  >
                    Sort: {sortBy === "pushed" ? "Latest push" : "Most stars"}
                  </button>
                </div>
              )}
            </div>

            {/* Tab Panel 1: Repositories */}
            {tab === "repos" && (
              <>
                {visibleRepos.length === 0 ? (
                  <p className="rounded-[8px] bg-void-2/40 p-8 text-body text-regolith/65 ring-1 ring-white/10">
                    No public repositories match that language filter.
                  </p>
                ) : (
                  <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {visibleRepos.map((repo) => (
                      <li
                        key={repo.id}
                        className="group flex flex-col rounded-[8px] bg-void-2/60 p-6 ring-1 ring-white/10 transition-all duration-200 hover:-translate-y-1 hover:ring-white/30"
                      >
                        <div className="flex items-center gap-2 font-mono text-[0.6875rem] text-regolith/60">
                          <span>{repo.language ?? "Code"}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">Updated {formatRelativeDate(repo.pushedAt)}</span>
                          {repo.isFork && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-ember">Fork</span>
                            </>
                          )}
                        </div>

                        <h3 className="mt-4 font-display text-[1rem] tracking-[0.06em] text-white uppercase break-words">
                          {repo.name}
                        </h3>

                        <p className="mt-3 mb-6 text-[0.9rem] leading-relaxed text-regolith/70 line-clamp-3">
                          {repo.description || "Repository hosted on GitHub."}
                        </p>

                        <div className="mt-auto flex items-center justify-between border-t border-white/10 pt-5">
                          <div className="flex items-center gap-4 font-mono text-[0.75rem] text-regolith/75 tabular-nums">
                            <span className="inline-flex items-center gap-1.5" title="Stars">
                              <Star className="size-3.5 text-ember" aria-hidden="true" />
                              {repo.stars}
                            </span>
                            <span className="inline-flex items-center gap-1.5" title="Forks">
                              <GitFork className="size-3.5 text-signal" aria-hidden="true" />
                              {repo.forks}
                            </span>
                          </div>

                          <a
                            href={repo.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-label text-white uppercase transition-colors hover:text-signal whitespace-nowrap shrink-0"
                          >
                            Source
                            <ArrowUpRight className="size-3.5" aria-hidden="true" />
                          </a>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </>
            )}

            {/* Tab Panel 2: Recent public events */}
            {tab === "activity" && (
              <div className="rounded-[8px] bg-void-2/60 ring-1 ring-white/10">
                {events.length === 0 ? (
                  <p className="p-8 text-body text-regolith/65">
                    No recent public events returned by GitHub in the last 90 days.
                  </p>
                ) : (
                  <ol className="divide-y divide-white/10">
                    {events.map((ev) => (
                      <li
                        key={ev.id}
                        className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-7"
                      >
                        <div className="min-w-0">
                          <p className="text-[0.9375rem] text-white">
                            <span className="font-medium">{ev.action}</span>
                            <span className="mx-2 text-regolith/40">·</span>
                            <a
                              href={ev.repoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono text-[0.8125rem] text-signal hover:underline"
                            >
                              {ev.repo}
                            </a>
                          </p>
                          {ev.detail && (
                            <p className="mt-1 truncate font-mono text-[0.6875rem] text-regolith/60">
                              {ev.detail}
                            </p>
                          )}
                        </div>
                        <span className="font-mono text-[0.6875rem] text-regolith/50 tabular-nums whitespace-nowrap shrink-0">
                          {formatRelativeDate(ev.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}

            <p className="font-mono text-[0.6875rem] text-regolith/45 tabular-nums">
              Synced from GitHub REST & contribution feed · {SHORT_DATE.format(new Date(data.fetchedAt))}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
