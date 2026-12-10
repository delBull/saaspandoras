import { deflateSync } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import {
  advReportUrl,
  companyWebsite,
  contactLinksFromHtml,
  contactPageUrls,
  crdFromProspect,
  discoverEmail,
  emailsFromHtml,
  extractPdfText,
  firmDomainOf,
  firmWebsiteFromAdv,
  mailboxMatchesDomain,
  mailtoEmails,
  pickFirmEmail,
  registrableDomain,
} from "../email-discovery";

/**
 * Descubrimiento de correo.
 *
 * Los casos salen de las fuentes reales: el ADV de la SEC trae CRD, domicilio y
 * sitio web (Sección 1.I) pero **casi nunca** correo; una agenda de congreso no
 * es el sitio del despacho. La regla que estos tests protegen es que nunca se
 * invente un correo ni se atribuya uno de otro dominio.
 */

/** PDF mínimo con streams FlateDecode y cadenas literales, como los de la SEC. */
function makePdf(...texts: string[]): Buffer {
  const content = texts
    .map((text) => `BT (${text.replace(/([()\\])/g, "\\$1")}) Tj ET`)
    .join("\n");
  const compressed = deflateSync(Buffer.from(content, "latin1"));
  return Buffer.concat([
    Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Length ${compressed.length} >>\nstream\n`, "latin1"),
    compressed,
    Buffer.from("\nendstream\nendobj\n%%EOF\n", "latin1"),
  ]);
}

describe("dominios", () => {
  it("normaliza el dominio registrable", () => {
    expect(registrableDomain("www.HorizonFamilyWealth.com")).toBe("horizonfamilywealth.com");
    expect(registrableDomain("mail.firm.example.co")).toBe("example.co");
    expect(registrableDomain("localhost")).toBe("localhost");
  });

  it("rechaza registros, redes y buscadores como sitio del despacho", () => {
    expect(firmDomainOf("https://adviserinfo.sec.gov/firm/summary/298904")).toBeNull();
    expect(firmDomainOf("https://www.sec.gov/Archives/edgar/data/1/x.xml")).toBeNull();
    expect(firmDomainOf("https://www.linkedin.com/in/alguien")).toBeNull();
    expect(firmDomainOf("https://www.horizonfamilywealth.com/contact")).toBe(
      "horizonfamilywealth.com",
    );
    expect(firmDomainOf("no es una url")).toBeNull();
  });

  it("valida el buzón contra el dominio, incluidos subdominios", () => {
    expect(mailboxMatchesDomain("info@horizonfamilywealth.com", "horizonfamilywealth.com")).toBe(
      true,
    );
    expect(mailboxMatchesDomain("team@mail.horizonfamilywealth.com", "horizonfamilywealth.com")).toBe(
      true,
    );
    expect(mailboxMatchesDomain("info@horizonfamilywealth.com.evil.io", "horizonfamilywealth.com")).toBe(
      false,
    );
    expect(mailboxMatchesDomain("info@otrodespacho.com", "horizonfamilywealth.com")).toBe(false);
  });
});

describe("ADV Parte 2A", () => {
  it("construye la URL del reporte con el CRD", () => {
    expect(advReportUrl("298904")).toBe(
      "https://reports.adviserinfo.sec.gov/reports/ADV/298904/PDF/298904.pdf",
    );
    expect(advReportUrl(" 154476 ")).toBe(
      "https://reports.adviserinfo.sec.gov/reports/ADV/154476/PDF/154476.pdf",
    );
    expect(advReportUrl("CRD-123")).toBeNull();
    expect(advReportUrl("")).toBeNull();
  });

  it("saca el CRD de la URL del registro o del raw de la fila", () => {
    expect(crdFromProspect({ sourceUrl: "https://adviserinfo.sec.gov/firm/summary/298904" })).toBe(
      "298904",
    );
    expect(
      crdFromProspect({ sourceUrl: "https://adviserinfo.sec.gov/firm", raw: { crd: "340444" } }),
    ).toBe("340444");
    expect(crdFromProspect({ sourceUrl: "https://www.sec.gov/Archives/x.xml" })).toBeNull();
  });

  it("lee el texto del PDF inflando los streams", () => {
    const pdf = makePdf(
      "Primary Business Name: EXCEPTIONAL WEALTH & FAMILY OFFICE",
      "nota (interna) del despacho",
    );
    const text = extractPdfText(pdf);
    expect(text).toContain("EXCEPTIONAL WEALTH & FAMILY OFFICE");
    expect(text).toContain("nota (interna) del despacho");
  });

  it("no inventa texto con un PDF sin streams legibles", () => {
    expect(extractPdfText(Buffer.from("%PDF-1.4\n%%EOF\n", "latin1"))).toBe("");
  });

  it("toma el sitio del despacho de la Sección 1.I y descarta las redes", () => {
    const onlySocial = [
      "SECTION 1.I. Website Addresses",
      "Address of Website/Account on Publicly Available Social Media Platform:",
      "https://www.linkedin.com/in/taraseegers",
    ].join("\n");
    expect(firmWebsiteFromAdv(onlySocial)).toBeNull();

    const withSite = [
      "SECTION 1.I. Website Addresses",
      "https://www.linkedin.com/company/exceptionalwfo/",
      "https://www.horizonfamilywealth.com",
    ].join("\n");
    expect(firmWebsiteFromAdv(withSite)).toBe("https://www.horizonfamilywealth.com");
  });

  it("prefiere el correo del despacho y descarta el de terceros", () => {
    expect(
      pickFirmEmail(
        ["noreply@example.com", "agencia@marketingpartner.io", "info@horizonfamilywealth.com"],
        "horizonfamilywealth.com",
      ),
    ).toBe("info@horizonfamilywealth.com");
    expect(pickFirmEmail(["agencia@marketingpartner.io"], "horizonfamilywealth.com")).toBeNull();
    expect(pickFirmEmail([], null)).toBeNull();
  });

  it("prefiere el buzón de la oficina sobre el de una persona", () => {
    expect(
      pickFirmEmail(["reese@firm.com", "info@firm.com"], "firm.com"),
    ).toBe("info@firm.com");
    // En la portada sólo se acepta buzón de función (`roleOnly`).
    expect(pickFirmEmail(["reese@firm.com"], "firm.com", { roleOnly: true })).toBeNull();
    expect(pickFirmEmail(["contacto@firm.com"], "firm.com", { roleOnly: true })).toBe(
      "contacto@firm.com",
    );
  });
});

describe("página de contacto", () => {
  it("prueba las rutas declaradas en orden", () => {
    expect(contactPageUrls("https://www.horizonfamilywealth.com/about?x=1")).toEqual([
      "https://www.horizonfamilywealth.com/contact",
      "https://www.horizonfamilywealth.com/contacto",
      "https://www.horizonfamilywealth.com/about",
      "https://www.horizonfamilywealth.com/team",
    ]);
    expect(contactPageUrls("nada")).toEqual([]);
  });

  it("encuentra el enlace de contacto cuando la ruta fija no existe", () => {
    const html = `
      <a href="/">Inicio</a>
      <a href="/contact-us">Contacto</a>
      <a href="/our-team">Equipo</a>
      <a href="/our-difference">Servicios</a>
      <a href="https://linkedin.com/company/x">LinkedIn</a>
      <a href="mailto:info@horizonfamilywealth.com">Correo</a>`;
    expect(contactLinksFromHtml(html, "https://www.horizonfamilywealth.com")).toEqual([
      "https://www.horizonfamilywealth.com/contact-us",
      "https://www.horizonfamilywealth.com/our-team",
    ]);
  });

  it("extrae correos de los mailto y del texto visible, e ignora los scripts", () => {
    const html = `
      <html><body>
        <a href="mailto:info%40horizonfamilywealth.com">Escríbenos</a>
        <p>Alternativa: team@horizonfamilywealth.com</p>
        <script>var tracked = "pixel@sentry.io";</script>
      </body></html>`;
    const emails = emailsFromHtml(html);
    expect(emails).toContain("info@horizonfamilywealth.com");
    expect(emails).toContain("team@horizonfamilywealth.com");
    expect(emails).not.toContain("pixel@sentry.io");
  });

  it("distingue el mailto publicado del correo que sólo aparece en el texto", () => {
    const html = `<a href="mailto:bp@brightvc.com">Contacto</a><p>socio@brightvc.com</p>`;
    expect(mailtoEmails(html)).toEqual(["bp@brightvc.com"]);
    expect(emailsFromHtml(html).sort()).toEqual(["bp@brightvc.com", "socio@brightvc.com"]);
  });
});

describe("dominio propio del prospecto", () => {
  it("usa raw.website cuando la fuente lo publicó", () => {
    expect(
      companyWebsite({
        sourceType: "adv",
        sourceUrl: "https://adviserinfo.sec.gov/firm/summary/315484",
        raw: { website: "https://www.horizonfamilywealth.com" },
      }),
    ).toBe("https://www.horizonfamilywealth.com");
  });

  it("no toma el sitio del evento ni el registro como sitio del prospecto", () => {
    expect(
      companyWebsite({
        sourceType: "directory",
        sourceUrl: "https://www.ihifamericas.com/ihifamericascom/nyu-ihif-speakers",
      }),
    ).toBeNull();
    expect(
      companyWebsite({
        sourceType: "adv",
        sourceUrl: "https://adviserinfo.sec.gov/firm/summary/298904",
      }),
    ).toBeNull();
  });

  it("acepta la source_url cuando es el sitio de la propia empresa", () => {
    expect(
      companyWebsite({ sourceType: "corporate", sourceUrl: "https://www.empresa.com/equipo" }),
    ).toBe("https://www.empresa.com/equipo");
  });
});

describe("discoverEmail — atribución", () => {
  it("un prospecto de directorio no se lleva el correo del congreso", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(() => {
      throw new Error("no debe tocar la red: el sitio del evento no es del prospecto");
    });

    const result = await discoverEmail({
      company: null,
      personName: "Tim Abram",
      sourceType: "directory",
      sourceUrl: "https://www.ihifamericas.com/ihifamericascom/nyu-ihif-speakers",
    });

    expect(result.email).toBeNull();
    expect(result.emailSource).toBeNull();
    expect(result.emailFoundAt).toBeNull();
    expect(result.attempts.every((attempt) => attempt.status === "skipped")).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it("un prospecto sin CRD ni sitio no produce correo por patrón", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(() => {
      throw new Error("sin fuentes que consultar");
    });

    const result = await discoverEmail({
      company: "Ready Capital Corp",
      sourceType: "sec",
      sourceUrl: "https://www.sec.gov/Archives/edgar/data/1527590/000162828026012348/x.htm",
    });

    // Sin nombre ni dominio no hay correo posible: `nombre@dominio` es invención.
    expect(result.email).toBeNull();
    expect(result.attempts.map((attempt) => attempt.strategy)).toEqual(["contact_page"]);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
