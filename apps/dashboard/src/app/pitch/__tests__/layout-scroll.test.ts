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
