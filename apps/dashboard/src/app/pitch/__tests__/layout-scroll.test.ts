/**
 * El layout de `/pitch` recortaba el alto (`h-screen overflow-hidden`) y las
 * landings largas quedaban sin scroll. Pasó al menos dos veces, así que la regla
 * queda fijada aquí: si alguien vuelve a poner el wrapper a pantalla completa,
 * esta prueba falla.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("layout de /pitch", () => {
  const source = readFileSync(new URL("../layout.tsx", import.meta.url), "utf8");
  // El comentario del archivo explica el bug: se mide el código, no la prosa.
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

  it("no recorta el alto de la página", () => {
    expect(code).not.toMatch(/overflow-hidden/);
    expect(code).not.toMatch(/(^|\s)h-screen(\s|")/);
  });

  it("deja crecer el contenedor", () => {
    expect(code).toMatch(/min-h-screen/);
  });
});

/**
 * La página de S'Narai volvió a congelarse al inicio porque usaba
 * `h-full overflow-y-auto` dentro de un contenedor `min-h-screen`: el alto del
 * 100% no resuelve y el scroll interno nunca se activa. Se mide el código.
 */
describe("página /pitch/snarai", () => {
  const source = readFileSync(new URL("../snarai/page.tsx", import.meta.url), "utf8");

  it("no crea un contenedor de scroll anidado", () => {
    expect(source).not.toMatch(/<main[^>]*overflow-y-auto/);
    expect(source).not.toMatch(/<main[^>]*\bh-full\b/);
  });

  it("deja que el documento crezca", () => {
    expect(source).toMatch(/<main[^>]*min-h-screen/);
  });
});
