import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pandora's Pitch",
  description: "Institutional Agent OS",
};

/**
 * Los pitch son páginas largas: este wrapper **no puede recortar el alto**.
 *
 * Antes era `w-screen h-screen overflow-hidden`, y cualquier landing más alta que
 * la ventana quedaba sin scroll (nos pasó en `/pitch/pandoras`). El `overflow-hidden`
 * silenciaba el desbordamiento en vez de permitirlo.
 *
 * Regla: aquí sólo se pinta el fondo y la tipografía base. Si una página necesita
 * pantalla completa, la fija ella misma — no el layout compartido. Y `w-full` en
 * lugar de `w-screen` para no crear scroll horizontal cuando aparece la barra.
 */
export default function PitchLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen w-full bg-black text-white selection:bg-white/20">
      {children}
    </div>
  );
}
