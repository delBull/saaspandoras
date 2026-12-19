/**
 * Deck base de S'Narai (contenido público aprobado).
 *
 * Reglas: sin precios, montos, fases, número de títulos por nivel, fideicomiso,
 * NOM-151, "hotel", "noches", "CPs" ni rendimientos garantizados. El producto es
 * el Título de Propiedad bajo Aztecas Hub S.A.P.I. de C.V.; los cuatro niveles
 * oficiales son Explorador, Residente, Embajador y Riviera Owner, y las
 * condiciones se revisan en sesión con el equipo.
 */
export const mockSNaraiDeck = {
    title: "S'Narai — Título de Propiedad",
    slug: "pitch-deck",
    blocks: [
        {
            type: "hero",
            data: {
                title: "Un derecho con calendario.",
                subtitle:
                    "Residencial boutique en la Zona Dorada de Bucerías, Riviera Nayarit. Títulos de Propiedad con estancias anuales y participación en la operación, conforme al contrato.",
                tagline: "Título de Propiedad",
                projectName: "S'Narai",
                backgroundImage: undefined
            }
        },
        {
            type: "info",
            data: {
                sectionLabel: "Resumen del Proyecto",
                title: "El activo existe. El derecho se documenta.",
                content:
                    "S'Narai es un desarrollo residencial boutique en la Zona Dorada de Bucerías, Riviera Nayarit, desarrollado por Aztecas Real Estate y operado bajo Aztecas Hub S.A.P.I. de C.V.\n\nEl producto es el Título de Propiedad: documenta estancias anuales según el nivel, participación pro-rata en utilidades de la renta vacacional y exposición al valor del inmueble, conforme al contrato. No opera bajo fideicomiso ni NOM-151.",
                stats: [
                    { label: "Ubicación", value: "Zona Dorada, Bucerías, Nayarit" },
                    { label: "Tipología", value: "Residencial boutique" },
                    { label: "Entidad", value: "Aztecas Hub S.A.P.I. de C.V." },
                    { label: "Operación", value: "Renta vacacional administrada" }
                ]
            }
        },
        {
            type: "phases",
            data: {
                title: "Niveles de participación",
                description:
                    "Los niveles oficiales son cuatro: Explorador, Residente, Embajador y Riviera Owner. Cada uno define estancias anuales, participación y derechos según el contrato. Las condiciones, montos y disponibilidad se revisan en sesión con el equipo; no se publican paquetes ni precios.",
                currentPhaseName: "Condiciones en sesión",
                currentPrice: "",
                progressPercent: 0,
                soldUnits: "",
                totalUnits: "",
                phases: [
                    { name: "Explorador", price: "", description: "Primer nivel de participación.", active: true },
                    { name: "Residente", price: "", description: "Más estancias y participación.", active: false },
                    { name: "Embajador", price: "", description: "Nivel intermedio con participación ampliada.", active: false },
                    { name: "Riviera Owner", price: "", description: "Nivel patrimonial máximo del proyecto.", active: false }
                ]
            }
        },
        {
            type: "investment_example",
            data: {
                initialInvestment: "",
                titlesCount: "",
                timeline: [],
                conclusion:
                    "No hay rendimiento fijo ni garantizado. Cualquier escenario se revisa con el equipo y con declaración de riesgos; la liquidez depende del mercado secundario interno o de recompras sujetas a disponibilidad."
            }
        },
        {
            type: "financials",
            data: {
                title: "Riesgos declarados",
                annualYield: "No garantizado",
                capitalGain: "No garantizado",
                irr: "n/d"
            }
        }
    ]
};
