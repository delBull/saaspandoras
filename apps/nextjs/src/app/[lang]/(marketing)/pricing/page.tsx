import { permanentRedirect } from "next/navigation";

/**
 * La página vieja de "Properties" quedó reemplazada por los planes canónicos de
 * las tres verticales en `dash.pandoras.finance/pricing` y por las landings
 * `/[lang]/hermes`, `/[lang]/growth` y `/[lang]/rwa`.
 */
export default function LegacyPricingRedirectPage() {
  permanentRedirect("https://dash.pandoras.finance/pricing");
}
