export type Category =
  | "full-stack"
  | "backend"
  | "frontend"
  | "blockchain"
  | "systems";

export type ProjectStatus = "In progress" | "Shipped" | "Prototype" | "Coursework";

export type Project = {
  id: string;
  repoName: string;
  name: string;
  tagline: string;
  description: string;
  stack: string[];
  category: Category;
  status: ProjectStatus;
  links: { label: string; href: string }[];
  /** Shown instead of links when the source isn't public. */
  private?: boolean;
  featured?: boolean;
};

export const categoryLabels: Record<Category, string> = {
  "full-stack": "full-stack",
  backend: "backend",
  frontend: "frontend",
  blockchain: "blockchain",
  systems: "systems",
};

/**
 * Curated metadata for Kerob Gebru's pinned repositories on GitHub (@Kerob-Gebru).
 * Enriched dynamically at runtime with live GitHub repository telemetry via /api/github.
 */
export const projects: Project[] = [
  {
    id: "coffee-business-manager",
    repoName: "coffee-business-manager",
    name: "coffee-business-manager",
    tagline: "Multi-tenant coffee trade & cash flow ERP",
    description:
      "Multi-tenant coffee trade and cash flow ERP built with Next.js, NestJS, TypeScript, and Drizzle ORM. Features modules for inventory, processing, invoices, fleet, HR, financial reports, calculators, and exchange rates, with multi-language support (English, Amharic, Afaan Oromoo).",
    stack: [
      "Next.js",
      "NestJS",
      "TypeScript",
      "Drizzle ORM",
      "PostgreSQL",
      "Tailwind CSS",
    ],
    category: "full-stack",
    status: "In progress",
    featured: true,
    links: [
      {
        label: "Repository",
        href: "https://github.com/Kerob-Gebru/coffee-business-manager",
      },
      {
        label: "Live app",
        href: "https://coffee-business-manager.onrender.com/",
      },
    ],
  },
  {
    id: "kbcoffee",
    repoName: "KBCoffee",
    name: "KBCoffee",
    tagline: "Ethiopian B2B coffee marketplace (KBCoffeeLink)",
    description:
      "B2B marketplace connecting Ethiopian coffee washing stations, merchants, and licensed exporters using Next.js and NestJS—covering lot management, contracting, negotiation, quality tracking, and bilingual trade workflows.",
    stack: ["Next.js", "NestJS", "TypeScript", "React", "PostgreSQL"],
    category: "full-stack",
    status: "In progress",
    links: [
      { label: "Repository", href: "https://github.com/Kerob-Gebru/KBCoffee" },
    ],
  },
  {
    id: "fitness-explorer",
    repoName: "fitness-explorer",
    name: "fitness-explorer",
    tagline: "Full-stack workout builder & live tracker",
    description:
      "Full-stack React application to search exercises, build custom routines, and track live workouts with local browser persistence. Powered by React and Zustand, backed by a dedicated proxy layer for secure API operations and caching.",
    stack: ["React", "JavaScript", "Zustand", "Node.js", "Express"],
    category: "full-stack",
    status: "Shipped",
    links: [
      {
        label: "Repository",
        href: "https://github.com/Kerob-Gebru/fitness-explorer",
      },
    ],
  },
  {
    id: "doweit-voice",
    repoName: "Doweit_Voice",
    name: "Doweit_Voice",
    tagline: "Voice-first AI platform for generative-voice agents",
    description:
      "Reusable JavaScript and React SDK paired with a Next.js UI to build, run, and embed generative-voice agents. Integrates generative and voice providers that invoke registered JS functions seamlessly with optimized runtime latency.",
    stack: ["Next.js", "React", "JavaScript", "Node.js", "Tailwind CSS"],
    category: "full-stack",
    status: "Shipped",
    links: [
      {
        label: "Repository",
        href: "https://github.com/andymarrow/Doweit_Voice",
      },
      {
        label: "Live app",
        href: "https://doweit-voice.vercel.app",
      },
    ],
  },
  {
    id: "kerob-portfolio-3d",
    repoName: "kerob-portfolio-3D",
    name: "kerob-portfolio-3D",
    tagline: "Scroll-driven 3D & orbital personal portfolio",
    description:
      "Dark, scroll-driven personal portfolio built with Next.js, TypeScript, and Tailwind CSS. Features custom SVG orbital landscapes, a pinned career timeline reel, an animated tech-stack trajectory, a live Addis Ababa clock, and live GitHub telemetry.",
    stack: ["Next.js", "TypeScript", "React", "Tailwind CSS", "Lenis"],
    category: "frontend",
    status: "Shipped",
    links: [
      {
        label: "Repository",
        href: "https://github.com/Kerob-Gebru/kerob-portfolio-3D",
      },
      {
        label: "Live app",
        href: "https://kerob-portfolio-3d.onrender.com/",
      },
    ],
  },
  {
    id: "movie-platform",
    repoName: "Movie-Platform",
    name: "Movie-Platform",
    tagline: "Movie & series discovery UI with a secure API proxy",
    description:
      "Modern React and Vite 6 discovery interface for movies and series. Features a built-in server-side proxy that keeps API keys out of browser JavaScript while adding client-side caching, request pacing, and multi-provider fallback routing.",
    stack: ["React", "Vite", "JavaScript", "Redux Toolkit", "Axios"],
    category: "frontend",
    status: "In progress",
    links: [
      {
        label: "Repository",
        href: "https://github.com/Kerob-Gebru/Movie-Platform",
      },
    ],
  },
];
