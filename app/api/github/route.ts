import { NextRequest, NextResponse } from "next/server";

const DEFAULT_USERNAME = "Kerob-Gebru";
const GITHUB_API_BASE = "https://api.github.com";

export interface ContributionDay {
  date: string;
  level: 0 | 1 | 2 | 3 | 4;
  count: number;
  label: string;
}

export interface GitHubRepoSummary {
  id: number;
  name: string;
  description: string | null;
  language: string | null;
  stars: number;
  forks: number;
  pushedAt: string;
  url: string;
  homepage: string | null;
  topics: string[];
  isFork: boolean;
}

export interface GitHubActivityEvent {
  id: string;
  type: string;
  action: string;
  repo: string;
  repoUrl: string;
  detail: string | null;
  createdAt: string;
}

export interface LanguageStat {
  name: string;
  count: number;
  percentage: number;
}

export interface PinnedRepoSummary {
  name: string;
  fullName: string;
  description: string | null;
  language: string | null;
  stars: number;
  url: string;
}

export interface GitHubTelemetryPayload {
  fetchedAt: string;
  profile: {
    login: string;
    name: string;
    avatarUrl: string;
    bio: string | null;
    publicRepos: number;
    followers: number;
    following: number;
    url: string;
    createdAt: string;
  };
  stats: {
    yearlyContributions: number | null;
    totalStars: number;
    totalForks: number;
    activeDays: number;
    currentStreak: number;
    longestStreak: number;
  };
  calendar: {
    weeks: (ContributionDay | null)[][];
    days: ContributionDay[];
  };
  languages: LanguageStat[];
  pinnedRepos: PinnedRepoSummary[];
  repos: GitHubRepoSummary[];
  events: GitHubActivityEvent[];
}

function getConfiguredUsername(): string {
  const envUser = process.env.GITHUB_USERNAME?.trim();
  if (envUser && /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(envUser)) {
    return envUser;
  }
  return DEFAULT_USERNAME;
}

function safeHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getGitHubHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "kerob-portfolio-app",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function parseContributionCalendar(html: string): {
  yearlyContributions: number | null;
  days: ContributionDay[];
  weeks: (ContributionDay | null)[][];
  activeDays: number;
  currentStreak: number;
  longestStreak: number;
} {
  const totalMatch = html.match(/([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year/i);
  const yearlyContributions = totalMatch ? Number(totalMatch[1].replace(/,/g, "")) : null;

  const tooltipMap = new Map<string, string>();
  const tooltipRegex = /<tool-tip[^>]*\bfor="([^"]+)"[^>]*>([^<]+)<\/tool-tip>/g;
  let tipMatch: RegExpExecArray | null;
  while ((tipMatch = tooltipRegex.exec(html)) !== null) {
    tooltipMap.set(tipMatch[1], tipMatch[2].trim());
  }

  const days: ContributionDay[] = [];
  const tdRegex = /<td\b([^>]*\bdata-date="[^"]+"[^>]*)>/g;
  let tdMatch: RegExpExecArray | null;
  while ((tdMatch = tdRegex.exec(html)) !== null) {
    const attrs = tdMatch[1];
    const dateMatch = attrs.match(/\bdata-date="(\d{4}-\d{2}-\d{2})"/);
    const levelMatch = attrs.match(/\bdata-level="([0-4])"/);
    const idMatch = attrs.match(/\bid="([^"]+)"/);

    if (!dateMatch) continue;
    const date = dateMatch[1];
    const level = (levelMatch ? Number(levelMatch[1]) : 0) as 0 | 1 | 2 | 3 | 4;
    const cellId = idMatch?.[1] ?? "";
    const rawLabel = tooltipMap.get(cellId) ?? `${level > 0 ? "Contributions" : "No contributions"} on ${date}`;

    const countMatch = rawLabel.match(/^(\d+)\s+contribution/i);
    const count = countMatch ? Number(countMatch[1]) : 0;

    days.push({
      date,
      level,
      count,
      label: rawLabel,
    });
  }

  days.sort((a, b) => a.date.localeCompare(b.date));

  let activeDays = 0;
  let longestStreak = 0;
  let running = 0;
  for (const day of days) {
    if (day.level > 0 || day.count > 0) {
      activeDays += 1;
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  let currentStreak = 0;
  if (days.length > 0) {
    let idx = days.length - 1;
    // Allow today to still have 0 contributions if yesterday was active
    if (days[idx].level === 0 && days[idx].count === 0 && idx > 0) {
      idx -= 1;
    }
    while (idx >= 0 && (days[idx].level > 0 || days[idx].count > 0)) {
      currentStreak += 1;
      idx -= 1;
    }
  }

  // Group into Sunday-to-Saturday week columns
  const weeks: (ContributionDay | null)[][] = [];
  if (days.length > 0) {
    const firstDow = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
    let currentWeek: (ContributionDay | null)[] = Array.from({ length: firstDow }, () => null);
    for (const day of days) {
      currentWeek.push(day);
      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
    }
    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) currentWeek.push(null);
      weeks.push(currentWeek);
    }
  }

  return {
    yearlyContributions,
    days,
    weeks,
    activeDays,
    currentStreak,
    longestStreak,
  };
}

function summarizeEvent(raw: Record<string, unknown>): GitHubActivityEvent | null {
  const id = typeof raw.id === "string" ? raw.id : String(raw.id ?? "");
  const type = typeof raw.type === "string" ? raw.type : "Activity";
  const createdAt = typeof raw.created_at === "string" ? raw.created_at : new Date().toISOString();
  const repoObj = (raw.repo && typeof raw.repo === "object" ? raw.repo : {}) as Record<string, unknown>;
  const repoName = typeof repoObj.name === "string" ? repoObj.name : "repository";
  const payload = (raw.payload && typeof raw.payload === "object" ? raw.payload : {}) as Record<string, unknown>;

  const repoUrl = `https://github.com/${repoName.replace(/[^a-zA-Z0-9._/-]/g, "")}`;
  let action = "Updated repository";
  let detail: string | null = null;

  switch (type) {
    case "PushEvent": {
      const ref = typeof payload.ref === "string" ? payload.ref.replace("refs/heads/", "") : null;
      const commits = Array.isArray(payload.commits) ? payload.commits : null;
      const commitCount = commits?.length ?? (typeof payload.size === "number" ? payload.size : null);
      action = commitCount && commitCount > 0 ? `Pushed ${commitCount} commit${commitCount === 1 ? "" : "s"}` : "Pushed commits";
      detail = ref ? `Branch ${ref}` : null;
      break;
    }
    case "CreateEvent": {
      const refType = typeof payload.ref_type === "string" ? payload.ref_type : "resource";
      const ref = typeof payload.ref === "string" ? payload.ref : null;
      action = `Created ${refType}`;
      detail = ref;
      break;
    }
    case "PullRequestEvent": {
      const prAction = typeof payload.action === "string" ? payload.action : "updated";
      const pr = (payload.pull_request && typeof payload.pull_request === "object" ? payload.pull_request : {}) as Record<string, unknown>;
      action = `Pull request ${prAction}`;
      detail = typeof pr.title === "string" ? pr.title : null;
      break;
    }
    case "IssuesEvent": {
      const issueAction = typeof payload.action === "string" ? payload.action : "updated";
      const issue = (payload.issue && typeof payload.issue === "object" ? payload.issue : {}) as Record<string, unknown>;
      action = `Issue ${issueAction}`;
      detail = typeof issue.title === "string" ? issue.title : null;
      break;
    }
    case "ForkEvent": {
      action = "Forked repository";
      break;
    }
    case "WatchEvent": {
      action = "Starred repository";
      break;
    }
    case "ReleaseEvent": {
      const rel = (payload.release && typeof payload.release === "object" ? payload.release : {}) as Record<string, unknown>;
      action = "Published release";
      detail = typeof rel.tag_name === "string" ? rel.tag_name : null;
      break;
    }
    default: {
      action = type.replace(/Event$/, "");
    }
  }

  return {
    id,
    type,
    action,
    repo: repoName,
    repoUrl,
    detail,
    createdAt,
  };
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parsePinnedRepos(html: string): PinnedRepoSummary[] {
  const results: PinnedRepoSummary[] = [];
  const seen = new Set<string>();
  const blocks = html.split("pinned-item-list-item").slice(1);

  for (const block of blocks) {
    const endIdx = block.indexOf("</li>");
    if (endIdx === -1) continue;
    const chunk = block.slice(0, endIdx);

    const hrefMatch = chunk.match(/href="(\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+)"/);
    const nameMatch = chunk.match(/<span class="repo"[^>]*>([\s\S]*?)<\/span>/);
    if (!hrefMatch || !nameMatch) continue;

    const fullName = hrefMatch[1].slice(1);
    if (seen.has(fullName)) continue;
    seen.add(fullName);

    const url = safeHttpsUrl(`https://github.com${hrefMatch[1]}`);
    if (!url) continue;

    const name = decodeHtmlEntities(nameMatch[1].replace(/<[^>]+>/g, "").trim());
    const descMatch = chunk.match(/<p class="pinned-item-desc[^"]*">([\s\S]*?)<\/p>/);
    const description = descMatch
      ? decodeHtmlEntities(descMatch[1].replace(/<[^>]+>/g, "").trim())
      : null;
    const langMatch = chunk.match(/itemprop="programmingLanguage">([^<]+)</);
    const language = langMatch ? decodeHtmlEntities(langMatch[1].trim()) : null;
    const starMatch = chunk.match(/aria-label="(\d+)\s+star/i) ?? chunk.match(/stargazers[^>]*>[\s\S]*?(\d+)\s*<\/a>/);
    const stars = starMatch ? Number(starMatch[1]) : 0;

    results.push({
      name,
      fullName,
      description,
      language,
      stars,
      url,
    });
  }

  return results;
}

export async function GET(req: NextRequest) {
  const username = getConfiguredUsername();
  const isFresh = req.nextUrl.searchParams.get("fresh") === "1";
  const fetchOptions: RequestInit & { next?: { revalidate?: number } } = isFresh
    ? { cache: "no-store", signal: AbortSignal.timeout(8000) }
    : { next: { revalidate: 300 }, signal: AbortSignal.timeout(8000) };

  const headers = getGitHubHeaders();

  try {
    const [userRes, reposRes, eventsRes, contribRes, profilePageRes] = await Promise.all([
      fetch(`${GITHUB_API_BASE}/users/${username}`, { ...fetchOptions, headers }),
      fetch(`${GITHUB_API_BASE}/users/${username}/repos?sort=pushed&per_page=100&type=owner`, { ...fetchOptions, headers }),
      fetch(`${GITHUB_API_BASE}/users/${username}/events/public?per_page=25`, { ...fetchOptions, headers }),
      fetch(`https://github.com/users/${username}/contributions`, {
        ...fetchOptions,
        headers: {
          "User-Agent": "kerob-portfolio-app",
          Accept: "text/html",
        },
      }),
      fetch(`https://github.com/${username}`, {
        ...fetchOptions,
        headers: {
          "User-Agent": "kerob-portfolio-app",
          Accept: "text/html",
        },
      }),
    ]);

    if (!userRes.ok) {
      return NextResponse.json(
        { error: `GitHub API returned ${userRes.status}. Rate limit may have been reached.` },
        { status: userRes.status === 403 || userRes.status === 429 ? 429 : 502 }
      );
    }

    const userRaw = (await userRes.json()) as Record<string, unknown>;
    const reposRaw = reposRes.ok ? ((await reposRes.json()) as Record<string, unknown>[]) : [];
    const eventsRaw = eventsRes.ok ? ((await eventsRes.json()) as Record<string, unknown>[]) : [];
    const contribHtml = contribRes.ok ? await contribRes.text() : "";
    const profileHtml = profilePageRes.ok ? await profilePageRes.text() : "";
    const pinnedRepos = profileHtml ? parsePinnedRepos(profileHtml) : [];

    const repos: GitHubRepoSummary[] = reposRaw
      .map((r) => ({
        id: Number(r.id ?? 0),
        name: String(r.name ?? ""),
        description: typeof r.description === "string" ? r.description : null,
        language: typeof r.language === "string" ? r.language : null,
        stars: Number(r.stargazers_count ?? 0),
        forks: Number(r.forks_count ?? 0),
        pushedAt: typeof r.pushed_at === "string" ? r.pushed_at : String(r.updated_at ?? ""),
        url: safeHttpsUrl(r.html_url) ?? `https://github.com/${username}`,
        homepage: safeHttpsUrl(r.homepage),
        topics: Array.isArray(r.topics) ? r.topics.filter((t): t is string => typeof t === "string").slice(0, 5) : [],
        isFork: Boolean(r.fork),
      }))
      .filter((r) => Boolean(r.name));

    const totalStars = repos.reduce((sum, r) => sum + r.stars, 0);
    const totalForks = repos.reduce((sum, r) => sum + r.forks, 0);

    const langCounts = new Map<string, number>();
    for (const repo of repos) {
      if (repo.language) {
        langCounts.set(repo.language, (langCounts.get(repo.language) ?? 0) + 1);
      }
    }
    const totalWithLang = Array.from(langCounts.values()).reduce((a, b) => a + b, 0) || 1;
    const languages: LanguageStat[] = Array.from(langCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => ({
        name,
        count,
        percentage: Math.round((count / totalWithLang) * 100),
      }));

    const events: GitHubActivityEvent[] = eventsRaw
      .map(summarizeEvent)
      .filter((ev): ev is GitHubActivityEvent => ev !== null)
      .slice(0, 12);

    const calendarParsed = contribHtml
      ? parseContributionCalendar(contribHtml)
      : {
          yearlyContributions: null,
          days: [],
          weeks: [],
          activeDays: 0,
          currentStreak: 0,
          longestStreak: 0,
        };

    const payload: GitHubTelemetryPayload = {
      fetchedAt: new Date().toISOString(),
      profile: {
        login: String(userRaw.login ?? username),
        name: String(userRaw.name ?? username),
        avatarUrl: safeHttpsUrl(userRaw.avatar_url) ?? "",
        bio: typeof userRaw.bio === "string" ? userRaw.bio : null,
        publicRepos: Number(userRaw.public_repos ?? repos.length),
        followers: Number(userRaw.followers ?? 0),
        following: Number(userRaw.following ?? 0),
        url: safeHttpsUrl(userRaw.html_url) ?? `https://github.com/${username}`,
        createdAt: typeof userRaw.created_at === "string" ? userRaw.created_at : "",
      },
      stats: {
        yearlyContributions: calendarParsed.yearlyContributions,
        totalStars,
        totalForks,
        activeDays: calendarParsed.activeDays,
        currentStreak: calendarParsed.currentStreak,
        longestStreak: calendarParsed.longestStreak,
      },
      calendar: {
        weeks: calendarParsed.weeks,
        days: calendarParsed.days,
      },
      languages,
      pinnedRepos,
      repos,
      events,
    };

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": isFresh ? "no-store" : "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to reach GitHub API";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
