/**
 * Every word on the page except the project cards (see data/projects.ts).
 * Edit here; nothing in the components needs to change.
 */

export const brand = {
  name: "Kerob",
  wordmark: "KEROB",
  email: "kerobgebru32@gmail.com",
  github: "https://github.com/Kerob-Gebru",
  linkedin: "https://linkedin.com/in/kerob-gebru-108740348",
};

export const nav = [
  { label: "About", href: "#about" },
  { label: "Timeline", href: "#log" },
  { label: "Stack", href: "#trajectory" },
  { label: "Projects", href: "#missions" },
  { label: "Contact", href: "#reserve" },
];

export const hero = {
  title: "KEROB",
  kicker: "Full-stack engineer · Addis Ababa",
  site: "Addis Ababa · 9.03°N 38.74°E",
};

export interface TimelineEntry {
  tag: string;
  title: string;
  sub: string;
  body: string;
}

export const about = {
  eyebrow: "Profile",
  heading: "Full-stack engineering, rooted in Ethiopia.",
  body: [
    "I’m a Computer Science & Engineering graduate of Adama Science and Technology University (ASTU) and a software engineer based in Addis Ababa, focused on high-impact technical solutions and modular, reliable systems.",
    "My public GitHub repositories showcase full-stack TypeScript and JavaScript architecture in practice—from multi-tenant trade and cash-flow systems like Coffee Business Manager and KBCoffeeLink (KBCoffee), to secure API proxy and client workflows in Movie Platform and Fitness Explorer, alongside foundational coursework in operating systems and Solidity smart contracts.",
    "Across both open-source repositories and production engineering, I focus on clean architectural boundaries, type-safe APIs, and dependable software built for real operational demands.",
  ],
  facts: [
    ["Role", "Full-Stack Engineer"],
    ["GitHub", "@Kerob-Gebru"],
    ["Education", "B.Sc. CSE · ASTU"],
    ["Based in", "Addis Ababa, ET"],
    ["Focus", "Next.js · NestJS · TS"],
    ["Status", "Open to opportunities"],
  ] as [string, string][],
};

export const intro = {
  eyebrow: "Timeline",
  heading: "Six chapters, frame by frame.",
  body: "From the lecture hall and student internships at ASTU to public GitHub builds, and the marketplace I’m building now.",
};

export const log: TimelineEntry[] = [
  {
    tag: "2018 — 2022",
    title: "ASTU",
    sub: "B.Sc. Computer Science & Engineering",
    body: "Adama Science and Technology University. 3.22 major GPA, 3.11 CGPA.",
  },
  {
    tag: "ASTU Internship",
    title: "Commercial Bank of Ethiopia (CBE)",
    sub: "Networking Intern",
    body: "Assisted with local network configuration, router/switch maintenance, and network troubleshooting across bank operational units.",
  },
  {
    tag: "ASTU Internship",
    title: "EagleLion System Technology",
    sub: "Web Development Intern",
    body: "Developed responsive web interfaces, built client-side features, and integrated backend APIs for core client web products.",
  },
  {
    tag: "Repository",
    title: "coffee-business-manager",
    sub: "In progress",
    body: "Multi-tenant coffee trade & cash flow ERP built with Next.js, NestJS, TypeScript, and Drizzle ORM. Features inventory, processing, invoices, fleet, HR, financial reports, and multi-language support (English, Amharic, Afaan Oromoo).",
  },
  {
    tag: "Repository",
    title: "fitness-explorer",
    sub: "Shipped",
    body: "Full-stack React workout tracker to search exercises, build custom routines, and track live workouts with local browser persistence (Zustand + React + client-side caching proxy).",
  },
  {
    tag: "Now",
    title: "KBCoffeeLink",
    sub: "In progress",
    body: "A B2B marketplace taking Ethiopian coffee from washing stations to licensed exporters.",
  },
];

/** Legs of the SOURCE → PRODUCTION trajectory, in drawing order. */
export const trajectory = {
  eyebrow: "Stack",
  heading: "From source to production, drawn as you scroll.",
  start: "SOURCE",
  end: "PRODUCTION",
  legs: [
    {
      day: "Orbit",
      title: "Languages",
      body: "Where everything starts: the languages I build in, from typed web services to smart contracts.",
      items: ["TypeScript", "JavaScript", "Python", "SQL", "Solidity"],
    },
    {
      day: "Coast",
      title: "Frameworks",
      body: "Interfaces and services, from React and Next.js on the client to NestJS and Express behind it.",
      items: ["React", "Next.js", "Node.js", "Express.js", "NestJS", "Tailwind CSS", "Vite"],
    },
    {
      day: "Capture",
      title: "Data & messaging",
      body: "Where state lives and moves: relational and document stores, caching, and message queues.",
      items: ["PostgreSQL", "MongoDB", "Redis", "Firebase", "RabbitMQ"],
    },
    {
      day: "Landing",
      title: "Delivery",
      body: "Getting it to production: version control, pipelines, containers and cloud.",
      items: ["Git", "GitHub Actions", "Docker", "AWS", "REST APIs"],
    },
  ],
};

export const missions = {
  eyebrow: "Projects",
  heading: "Pinned repositories.",
  note: "Synced with @Kerob-Gebru · one orbit ring per technology.",
};

export const githubSection = {
  eyebrow: "GitHub",
  heading: "Live repository & commit activity.",
  body: "Real-time contribution cadence, language distribution, and public repositories fetched directly from GitHub.",
};

export const reserve = {
  eyebrow: "Contact",
  heading: "Open a channel.",
  body: "Open to opportunities, collaborations, and conversations about building technology for local markets.",
  clockLabel: "Local time · Addis Ababa (EAT)",
  topics: ["Job opportunity", "Project / freelance", "Collaboration", "Just saying hi"],
};
