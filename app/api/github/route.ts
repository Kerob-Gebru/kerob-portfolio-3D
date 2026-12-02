import { NextRequest, NextResponse } from "next/server";

const DEFAULT_USERNAME = "Kerob-Gebru";
const GITHUB_API_BASE = "https://api.github.com";
const CACHE_TTL_MS = 5 * 60 * 1000;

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

interface CacheEntry {
  payload: GitHubTelemetryPayload;
  cachedAt: number;
}

const memoryCache = new Map<string, CacheEntry>();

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

const HTML_HEADERS: HeadersInit = {
  "User-Agent": "kerob-portfolio-app",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
};

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&middot;/g, "·");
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
    const rawLabel =
      tooltipMap.get(cellId) ??
      `${level > 0 ? "Contributions" : "No contributions"} on ${date}`;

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
    if (days[idx].level === 0 && days[idx].count === 0 && idx > 0) {
      idx -= 1;
    }
    while (idx >= 0 && (days[idx].level > 0 || days[idx].count > 0)) {
      currentStreak += 1;
      idx -= 1;
    }
  }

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
    const starMatch =
      chunk.match(/aria-label="(\d+)\s+star/i) ??
      chunk.match(/stargazers[^>]*>[\s\S]*?(\d+)\s*<\/a>/);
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

function parseProfileFromHtml(html: string, username: string, repoFallbackCount: number) {
  const nameMatch = html.match(/itemprop="name"[^>]*>([\s\S]*?)<\/span>/);
  const bioMatch = html.match(/data-bio-text="([^"]*)"/);
  const avatarMatch = html.match(/itemprop="image"[^>]*href="([^"]+)"/);
  const repoCountMatch = html.match(/Repositories[\s\S]{0,250}?Counter[^>]*>(\d+)</);
  const followersMatch = html.match(/tab=followers[\s\S]{0,1200}?text-bold[^>]*>(\d+)</);
  const followingMatch = html.match(/tab=following[\s\S]{0,1200}?text-bold[^>]*>(\d+)</);

  return {
    login: username,
    name: nameMatch ? decodeHtmlEntities(nameMatch[1].trim()) : username,
    avatarUrl: safeHttpsUrl(avatarMatch?.[1]) ?? "",
    bio: bioMatch?.[1] ? decodeHtmlEntities(bioMatch[1].trim()) : null,
    publicRepos: repoCountMatch ? Number(repoCountMatch[1]) : repoFallbackCount,
    followers: followersMatch ? Number(followersMatch[1]) : 0,
    following: followingMatch ? Number(followingMatch[1]) : 0,
    url: `https://github.com/${username}`,
    createdAt: "",
  };
}

function parseReposFromHtml(html: string, username: string): GitHubRepoSummary[] {
  const listPart = html.split('id="user-repositories-list"')[1] ?? "";
  if (!listPart) return [];

  const blocks = listPart.split("<li ").slice(1);
  const repos: GitHubRepoSummary[] = [];

  blocks.forEach((chunk, index) => {
    const nameMatch = chunk.match(/itemprop="name codeRepository"[^>]*>\s*([^<\s]+)/);
    if (!nameMatch) return;
    const name = decodeHtmlEntities(nameMatch[1].trim());
    const descMatch = chunk.match(/itemprop="description"[^>]*>([\s\S]*?)<\/p>/);
    const description = descMatch
      ? decodeHtmlEntities(descMatch[1].replace(/<[^>]+>/g, "").trim())
      : null;
    const langMatch = chunk.match(/itemprop="programmingLanguage"[^>]*>([^<]+)</);
    const language = langMatch ? decodeHtmlEntities(langMatch[1].trim()) : null;
    const dtMatch = chunk.match(/<relative-time[^>]*datetime="([^"]+)"/);
    const starsMatch = chunk.match(/href="\/[^"]+\/stargazers"[^>]*>[\s\S]*?<\/svg>\s*(\d+)/);
    const forksMatch = chunk.match(/href="\/[^"]+\/forks"[^>]*>[\s\S]*?<\/svg>\s*(\d+)/);
    const isFork = /Forked from/i.test(chunk);

    repos.push({
      id: index + 1,
      name,
      description,
      language,
      stars: starsMatch ? Number(starsMatch[1]) : 0,
      forks: forksMatch ? Number(forksMatch[1]) : 0,
      pushedAt: dtMatch?.[1] ?? "",
      url: `https://github.com/${username}/${encodeURIComponent(name)}`,
      homepage: null,
      topics: [],
      isFork,
    });
  });

  return repos;
}

function parseEventsFromAtom(xml: string, username: string): GitHubActivityEvent[] {
  const entries = xml.split("<entry>").slice(1, 13);
  const events: GitHubActivityEvent[] = [];

  for (const entry of entries) {
    const id = entry.match(/<id>([^<]+)<\/id>/)?.[1] ?? String(events.length + 1);
    const publishedRaw = entry.match(/<published>([^<]+)<\/published>/)?.[1] ?? "";
    const link = entry.match(/<link[^>]*href="([^"]+)"/)?.[1] ?? "";
    const titleRaw = entry.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1]?.trim() ?? "";
    const title = decodeHtmlEntities(titleRaw);

    const parsedDate = Date.parse(publishedRaw.replace(" UTC", "Z"));
    const createdAt = Number.isNaN(parsedDate)
      ? new Date().toISOString()
      : new Date(parsedDate).toISOString();

    const repoPathMatch = link.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)/);
    const repo = repoPathMatch ? repoPathMatch[1] : `${username}/repository`;
    const repoUrl = `https://github.com/${repo}`;

    let type = "Activity";
    let action = title || "Updated repository";
    let detail: string | null = null;

    if (/\bpushed\b/i.test(title)) {
      type = "PushEvent";
      action = "Pushed commits";
      detail = "Public push event";
    } else if (/\bcreated\b/i.test(title)) {
      type = "CreateEvent";
      action = "Created branch or repository";
    } else if (/\bstarred\b/i.test(title)) {
      type = "WatchEvent";
      action = "Starred repository";
    } else if (/\bforked\b/i.test(title)) {
      type = "ForkEvent";
      action = "Forked repository";
    } else if (/\bopened a pull request\b/i.test(title)) {
      type = "PullRequestEvent";
      action = "Pull request opened";
    } else if (/\bmerged a pull request\b/i.test(title)) {
      type = "PullRequestEvent";
      action = "Pull request merged";
    } else if (/\bopened an issue\b/i.test(title)) {
      type = "IssuesEvent";
      action = "Issue opened";
    }

    events.push({
      id,
      type,
      action,
      repo,
      repoUrl,
      detail,
      createdAt,
    });
  }

  return events;
}

export async function GET(req: NextRequest) {
  const username = getConfiguredUsername();
  const isFresh = req.nextUrl.searchParams.get("fresh") === "1";

  const cached = memoryCache.get(username);
  if (!isFresh && cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return NextResponse.json(cached.payload, {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  }

  const fetchOptions: RequestInit & { next?: { revalidate?: number } } = isFresh
    ? { cache: "no-store", signal: AbortSignal.timeout(8000) }
    : { next: { revalidate: 300 }, signal: AbortSignal.timeout(8000) };

  const headers = getGitHubHeaders();

  try {
    const [userRes, reposRes, eventsRes, contribRes, profilePageRes] = await Promise.all([
      fetch(`${GITHUB_API_BASE}/users/${username}`, { ...fetchOptions, headers }).catch(() => null),
      fetch(`${GITHUB_API_BASE}/users/${username}/repos?sort=pushed&per_page=100&type=owner`, {
        ...fetchOptions,
        headers,
      }).catch(() => null),
      fetch(`${GITHUB_API_BASE}/users/${username}/events/public?per_page=25`, {
        ...fetchOptions,
        headers,
      }).catch(() => null),
      fetch(`https://github.com/users/${username}/contributions`, {
        ...fetchOptions,
        headers: HTML_HEADERS,
      }).catch(() => null),
      fetch(`https://github.com/${username}`, {
        ...fetchOptions,
        headers: HTML_HEADERS,
      }).catch(() => null),
    ]);

    const needHtmlRepoFallback = !userRes?.ok || !reposRes?.ok;
    const needAtomEventsFallback = !eventsRes?.ok;

    const [reposPageRes, atomFeedRes] = await Promise.all([
      needHtmlRepoFallback
        ? fetch(`https://github.com/${username}?tab=repositories`, {
            ...fetchOptions,
            headers: HTML_HEADERS,
          }).catch(() => null)
        : Promise.resolve(null),
      needAtomEventsFallback
        ? fetch(`https://github.com/${username}.atom`, {
            ...fetchOptions,
            headers: HTML_HEADERS,
          }).catch(() => null)
        : Promise.resolve(null),
    ]);

    const contribHtml = contribRes?.ok ? await contribRes.text() : "";
    const profileHtml = profilePageRes?.ok ? await profilePageRes.text() : "";
    const reposHtml = reposPageRes?.ok ? await reposPageRes.text() : "";
    const atomXml = atomFeedRes?.ok ? await atomFeedRes.text() : "";

    const pinnedRepos = profileHtml ? parsePinnedRepos(profileHtml) : [];

    let repos: GitHubRepoSummary[] = [];
    if (reposRes?.ok) {
      const reposRaw = (await reposRes.json()) as Record<string, unknown>[];
      repos = reposRaw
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
          topics: Array.isArray(r.topics)
            ? r.topics.filter((t): t is string => typeof t === "string").slice(0, 5)
            : [],
          isFork: Boolean(r.fork),
        }))
        .filter((r) => Boolean(r.name));
    } else if (reposHtml) {
      repos = parseReposFromHtml(reposHtml, username);
    }

    let profile: GitHubTelemetryPayload["profile"];
    if (userRes?.ok) {
      const userRaw = (await userRes.json()) as Record<string, unknown>;
      profile = {
        login: String(userRaw.login ?? username),
        name: String(userRaw.name ?? username),
        avatarUrl: safeHttpsUrl(userRaw.avatar_url) ?? "",
        bio: typeof userRaw.bio === "string" ? userRaw.bio : null,
        publicRepos: Number(userRaw.public_repos ?? repos.length),
        followers: Number(userRaw.followers ?? 0),
        following: Number(userRaw.following ?? 0),
        url: safeHttpsUrl(userRaw.html_url) ?? `https://github.com/${username}`,
        createdAt: typeof userRaw.created_at === "string" ? userRaw.created_at : "",
      };
    } else if (reposHtml || profileHtml) {
      profile = parseProfileFromHtml(reposHtml || profileHtml, username, repos.length);
    } else if (cached?.payload) {
      return NextResponse.json(cached.payload, {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
        },
      });
    } else {
      return NextResponse.json(
        { error: "Unable to reach GitHub right now. Please try again in a moment." },
        { status: 502 }
      );
    }

    let events: GitHubActivityEvent[] = [];
    if (eventsRes?.ok) {
      const eventsRaw = (await eventsRes.json()) as Record<string, unknown>[];
      events = eventsRaw
        .map(summarizeEvent)
        .filter((ev): ev is GitHubActivityEvent => ev !== null)
        .slice(0, 12);
    } else if (atomXml) {
      events = parseEventsFromAtom(atomXml, username);
    }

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
      profile,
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

    memoryCache.set(username, { payload, cachedAt: Date.now() });

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": isFresh ? "no-store" : "public, s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (err) {
    if (cached?.payload) {
      return NextResponse.json(cached.payload, {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
        },
      });
    }
    const message = err instanceof Error ? err.message : "Failed to reach GitHub";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
