"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const LOCALES = new Set(["es", "en", "ja", "ko", "zh"]);

/** Sincroniza <html lang> con el locale de la ruta (el layout raíz es compartido). */
export function HtmlLangSync() {
  const pathname = usePathname();
  useEffect(() => {
    const first = pathname?.split("/")[1] ?? "";
    if (LOCALES.has(first)) {
      document.documentElement.lang = first;
    } else if (pathname === "/" || pathname === "") {
      document.documentElement.lang = "es";
    }
  }, [pathname]);
  return null;
}
