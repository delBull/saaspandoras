"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";

/**
 * Toggle claro/oscuro para las landings de marca (Hermes, Growth, RWA y afines).
 * Usa next-themes (html.light / html.dark) y evita parpadeo hasta montar.
 */
export function LandingThemeToggle({ lang = "es" }: { lang?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const isLight = mounted && resolvedTheme === "light";
  const label =
    lang === "en"
      ? isLight
        ? "Switch to dark mode"
        : "Switch to light mode"
      : isLight
        ? "Cambiar a modo oscuro"
        : "Cambiar a modo claro";

  return (
    <button
      type="button"
      onClick={() => setTheme(isLight ? "dark" : "light")}
      aria-label={label}
      title={label}
      className="pl-theme-toggle inline-flex h-8 w-8 items-center justify-center rounded-full border text-xs transition"
    >
      <span aria-hidden="true">{isLight ? "☾" : "☀"}</span>
    </button>
  );
}
