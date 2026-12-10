/**
 * Recalcula la puerta de las filas de prospección con la **regla nueva** (la
 * fuente manda, el texto no) y aplica las excepciones por emisor declaradas en
 * el job (lista blanca / exclusiones).
 *
 * No hay red implícita: las filas `adv` necesitan el domicilio que el registro
 * publica, y se consulta la API pública de `adviserinfo.sec.gov` por CRD (una
 * petición por firma, 1 req/s). Si el registro no responde, la fila **no** se
 * reasigna: queda sin puerta y se anota el motivo.
 *
 * Uso:
 *   bun run scripts/prospecting-recompute-doors.ts --job=8971c582
 *   bun run scripts/prospecting-recompute-doors.ts --job=8971c582 --apply
 *   bun run scripts/prospecting-recompute-doors.ts --job=8971c582 --apply --issuer-rules
 *
 * `--apply` escribe `door` (y la base en `raw`). `--issuer-rules` aplica además
 * `issuerAllowlist` / `issuerBlocklist` a las filas existentes: estado y
 * `reject_reason`. Sin los dos flags el script sólo informa.
 */
import { db } from "@saasfly/db-core";
import { nexusProspectJobs, nexusProspects } from "@saasfly/db-core/schema";
import { eq } from "@saasfly/db-core";
import {
  advDoor,
  directoryDoor,
  FORMD_DOOR,
  issuerDecision,
  matchIssuerException,
} from "../src/lib/prospecting/doors";
import { normalizeSpec } from "../src/lib/prospecting/spec";
import type { Door, DoorBasis, JobSpec } from "../src/lib/prospecting/types";

const ADVISER_API = "https://api.adviserinfo.sec.gov/search/firm";
const USER_AGENT = "PandorasProspecting/1.0 (contacto@pandoras.finance)";

function flag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

function arg(name: string): string | undefined {
  const hit = process.argv.find((item) => item.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RowLike {
  id: string;
  sourceType: string;
  sourceUrl: string;
  company: string | null;
  email: string | null;
  door: string | null;
  status: string;
  rejectReason: string | null;
  raw: Record<string, unknown>;
}

interface Resolution {
  door: Door | null;
  basis: DoorBasis;
  /** Nota para `raw`: cómo se obtuvo la puerta o por qué no se pudo. */
  note: string;
}

// ─── adv: domicilio desde el registro público ────────────────────────────────

interface AdvRegistryAddress {
  country: string | null;
  state: string | null;
}

function crdFromUrl(url: string): string | null {
  const match = /adviserinfo\.sec\.gov\/firm\/summary\/(\d{1,7})/.exec(url);
  return match?.[1] ?? null;
}

async function registryAddress(crd: string): Promise<AdvRegistryAddress | null> {
  const query = new URLSearchParams({
    query: crd,
    hl: "true",
    nrows: "1",
    start: "0",
    r: "25",
    sort: "score desc",
    wt: "json",
  });
  try {
    const response = await fetch(`${ADVISER_API}?${query.toString()}`, {
      headers: { "user-agent": USER_AGENT, accept: "application/json" },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      hits?: { hits?: Array<{ _source?: { firm_source_id?: string; firm_ia_address_details?: string } }> };
    };
    const source = payload.hits?.hits?.[0]?._source;
    if (!source) return null;
    // El registro puede devolver una firma distinta si el CRD no coincide.
    if (source.firm_source_id && source.firm_source_id !== crd) return null;
    const details = JSON.parse(source.firm_ia_address_details ?? "{}") as {
      officeAddress?: { country?: string; state?: string };
    };
    return {
      country: details.officeAddress?.country ?? null,
      state: details.officeAddress?.state ?? null,
    };
  } catch {
    return null;
  }
}

// ─── resolución por fila ─────────────────────────────────────────────────────

async function resolveRow(row: RowLike, spec: JobSpec): Promise<Resolution> {
  switch (row.sourceType) {
    case "adv": {
      const crd = crdFromUrl(row.sourceUrl);
      if (!crd) {
        return {
          door: null,
          basis: "SOURCE_ADDRESS_UNKNOWN",
          note: "adv sin CRD en la URL: no hay domicilio que consultar",
        };
      }
      const address = await registryAddress(crd);
      await sleep(1_050);
      if (!address) {
        return {
          door: null,
          basis: "SOURCE_ADDRESS_UNKNOWN",
          note: `adv CRD ${crd}: el registro no respondió; no se reasigna la puerta`,
        };
      }
      const door = advDoor(address);
      return {
        door: door.door,
        basis: door.basis,
        note: `adv CRD ${crd}: oficina principal ${address.state ?? "—"}/${address.country ?? "—"}`,
      };
    }
    case "formd":
      return {
        door: FORMD_DOOR.door,
        basis: FORMD_DOOR.basis,
        note: "formd: emisor de oferta privada (capital de largo plazo)",
      };
    case "directory": {
      const door = directoryDoor(spec, row.sourceUrl);
      return {
        door: door.door,
        basis: door.basis,
        note:
          door.door === null
            ? "directory: el job no declara puerta para este evento"
            : `directory: puerta declarada por el job para ${row.sourceUrl}`,
      };
    }
    default:
      // `sec`, `press`, `corporate`, `search`: la fuente no decide y el cuerpo ya
      // no está almacenado, así que no hay evidencia literal que evaluar.
      return {
        door: null,
        basis: "NONE",
        note: `${row.sourceType}: la fuente no asigna puerta y no hay cuerpo almacenado; queda sin puerta`,
      };
  }
}

// ─── reporte ─────────────────────────────────────────────────────────────────

function distribution(rows: Array<{ door: string | null }>): Map<string, number> {
  const out = new Map<string, number>();
  for (const row of rows) {
    const key = row.door ?? "—";
    out.set(key, (out.get(key) ?? 0) + 1);
  }
  return new Map([...out.entries()].sort((a, b) => b[1] - a[1]));
}

function printDistribution(label: string, rows: Array<{ door: string | null }>): void {
  const total = rows.length;
  console.log(`\n${label} (${total} filas)`);
  for (const [door, count] of distribution(rows)) {
    console.log(`  ${door.padEnd(16)} ${String(count).padStart(3)}`);
  }
}

// ─── principal ───────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const prefix = arg("job");
  if (!prefix) {
    console.error("Falta --job=<prefijo del id>. Nada se ejecutó.");
    process.exitCode = 1;
    return;
  }

  const apply = flag("apply");
  const applyIssuerRules = flag("issuer-rules");

  const jobs = await db.select().from(nexusProspectJobs);
  const job = jobs.find((item) => item.id.startsWith(prefix));
  if (!job) {
    console.error(`Job no encontrado con prefijo ${prefix}. Nada se ejecutó.`);
    process.exitCode = 1;
    return;
  }

  const spec = normalizeSpec(job.spec, job.query);
  const rows = (await db
    .select()
    .from(nexusProspects)
    .where(eq(nexusProspects.jobId, job.id))) as unknown as RowLike[];

  console.log(`Job ${job.id} · “${job.label}”`);
  console.log(
    `spec: ${spec.sources.join("/")} · puertas del job: ${spec.doors.join(", ") || "(cualquiera)"} · ` +
      `eventos declarados: ${Object.keys(spec.rules.targetDoors).length}`,
  );
  console.log(
    `excepciones declaradas: lista blanca [${spec.rules.issuerAllowlist.map((entry) => entry.match).join(", ") || "—"}] · ` +
      `exclusiones [${spec.rules.issuerBlocklist.map((entry) => entry.match).join(", ") || "—"}]`,
  );

  printDistribution("ANTES · reparto por puerta", rows);

  const planned: Array<{ row: RowLike; resolution: Resolution }> = [];
  for (const row of rows) {
    const resolution = await resolveRow(row, spec);
    // La puerta declarada en la lista blanca del job sólo rellena el hueco que la
    // fuente deja: nunca sustituye una puerta asignada por la fuente.
    const allowed = matchIssuerException(row.company, spec.rules.issuerAllowlist);
    if (resolution.door === null && allowed?.door) {
      planned.push({
        row,
        resolution: {
          door: allowed.door,
          basis: "JOB_ISSUER_RULE",
          note: `puerta declarada en la lista blanca del job (“${allowed.match}”): ${allowed.reason}`,
        },
      });
      continue;
    }
    planned.push({ row, resolution });
  }

  printDistribution(
    "DESPUÉS (simulado) · reparto por puerta",
    planned.map((item) => ({ door: item.resolution.door })),
  );

  console.log("\nDetalle:");
  for (const { row, resolution } of planned) {
    const before = row.door ?? "—";
    const after = resolution.door ?? "—";
    const marker = before === after ? " " : "→";
    console.log(
      `  ${marker} ${(row.company ?? "(sin empresa)").slice(0, 44).padEnd(44)} ` +
        `${row.sourceType.padEnd(9)} ${before.padEnd(15)} ${after.padEnd(15)} ${resolution.basis}`,
    );
    console.log(`      ${resolution.note}`);
  }

  // Excepciones por emisor declaradas en el job.
  const issuerUpdates: Array<{ row: RowLike; decision: NonNullable<ReturnType<typeof issuerDecision>> }> = [];
  for (const row of rows) {
    const decision = issuerDecision({
      company: row.company,
      allowlist: spec.rules.issuerAllowlist,
      blocklist: spec.rules.issuerBlocklist,
      email: row.email,
    });
    if (decision) issuerUpdates.push({ row, decision });
  }

  if (issuerUpdates.length > 0) {
    console.log("\nExcepciones por emisor:");
    for (const { row, decision } of issuerUpdates) {
      console.log(
        `  ${(row.company ?? "(sin empresa)").slice(0, 44).padEnd(44)} ` +
          `${row.status} → ${decision.status} · ${decision.rejectReason ?? "sin motivo de rechazo"}`,
      );
    }
  }

  if (!apply && !applyIssuerRules) {
    console.log("\nSin --apply / --issuer-rules: no se escribió nada.");
    return;
  }

  let doorUpdates = 0;
  if (apply) {
    for (const { row, resolution } of planned) {
      if ((row.door ?? null) === resolution.door) continue;
      await db
        .update(nexusProspects)
        .set({
          door: resolution.door,
          raw: {
            ...(row.raw ?? {}),
            doorBasis: resolution.basis,
            doorNote: resolution.note,
            doorRecalculatedAt: new Date().toISOString(),
          },
          updatedAt: new Date(),
        })
        .where(eq(nexusProspects.id, row.id));
      doorUpdates += 1;
    }
    console.log(`\nPuertas actualizadas: ${doorUpdates}`);
  }

  let issuerChanged = 0;
  if (applyIssuerRules) {
    for (const { row, decision } of issuerUpdates) {
      if (row.status === decision.status && row.rejectReason === decision.rejectReason) continue;
      await db
        .update(nexusProspects)
        .set({
          status: decision.status,
          rejectReason: decision.rejectReason,
          raw: {
            ...(row.raw ?? {}),
            issuer: decision.evidence,
            issuerRuleAppliedAt: new Date().toISOString(),
          },
          updatedAt: new Date(),
        })
        .where(eq(nexusProspects.id, row.id));
      issuerChanged += 1;
    }
    console.log(`Filas con excepción aplicada: ${issuerChanged}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
