#!/usr/bin/env bun
/**
 * Aprovisiona el Deal Pod de Celeste y la ficha de Annie para el canal maestro
 * de WhatsApp (Hermes). No envía mensajes ni toca el estado del deal.
 *
 * - Pod `celeste` en `nexus_deal_pods` (canonical_org_id = pandoras).
 * - Contacto Annie en `nexus_pod_contacts` con contexto del pack
 *   (`dulse/packages/hermes-core/src/packs/celeste/contact-context.json`).
 * - `welcome_enabled = false` hasta que el deploy con `customWelcome` esté en
 *   producción; después se activa con:
 *     update nexus_pod_contacts set welcome_enabled = true, updated_at = now() where phone = '525529093538';
 *
 * Uso: bun scripts/local/provision-celeste-hermes.ts [--apply]
 */
import postgres from "postgres";
import { readFileSync, existsSync } from "node:fs";

const APPLY = process.argv.includes("--apply");
const ENV_FILE = "/Users/Marco/Documents/Company/Crypto/Pandoras/DApps/saaspandoras/saaspandoras/.env.local";
const CONTEXT_FILE =
  "/Users/Marco/orca/workspaces/saaspandoras/dulse/packages/hermes-core/src/packs/celeste/contact-context.json";

function dbUrl(): string {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const text = readFileSync(ENV_FILE, "utf8");
  for (const line of text.split("\n")) {
    if (line.startsWith("DATABASE_URL=")) return line.slice("DATABASE_URL=".length).trim().replace(/^["']|["']$/g, "");
  }
  throw new Error("DATABASE_URL no encontrada");
}

if (!existsSync(CONTEXT_FILE)) throw new Error(`Falta contexto: ${CONTEXT_FILE}`);
const context = JSON.parse(readFileSync(CONTEXT_FILE, "utf8"));
const sql = postgres(dbUrl(), { ssl: "require", max: 1, idle_timeout: 20, onnotice: () => undefined });

async function main() {
  const result = await sql.begin(async (tx) => {
    const [existingPod] = await tx`
      select id from nexus_deal_pods where code = 'celeste' and canonical_org_id = 'pandoras' limit 1
    `;
    let podId: string;
    if (existingPod?.id) {
      podId = existingPod.id;
      if (APPLY) {
        await tx`
          update nexus_deal_pods
             set display_name = 'Celeste Beach Residences & Spa',
                 status = 'ACTIVE',
                 config = config || ${tx.json({ kind: "PROPOSAL", dealRoom: "PDR-63C2E9", landing: "/propuesta/celeste" } as never)},
                 updated_at = now()
           where id = ${podId}
        `;
      }
    } else {
      if (APPLY) {
        const [created] = await tx`
          insert into nexus_deal_pods (code, display_name, status, confidentiality, currency, canonical_org_id, created_by, config)
          values (
            'celeste', 'Celeste Beach Residences & Spa', 'ACTIVE', 'CONFIDENTIAL', 'USD', 'pandoras', 'ops:hermes-provision',
            ${tx.json({ kind: "PROPOSAL", dealRoom: "PDR-63C2E9", landing: "/propuesta/celeste" } as never)}
          )
          returning id
        `;
        podId = created.id;
      } else {
        podId = "dry-run-pod";
      }
    }

    if (APPLY && podId !== "dry-run-pod") {
      await tx`
        update nexus_deal_rooms
           set pod_id = coalesce(pod_id, ${podId}::uuid), updated_at = now()
         where public_id = 'PDR-63C2E9' and pod_id is null
      `;
    }

    const phone = "525529093538";
    const [existingContact] = await tx`
      select id from nexus_pod_contacts where canonical_org_id = 'pandoras' and phone = ${phone} limit 1
    `;
    if (existingContact?.id) {
      if (APPLY) {
        await tx`
          update nexus_pod_contacts
             set pod_id = ${podId}::uuid,
                 name = 'Annie',
                 role = 'ENCARGADA',
                 relationship = 'Encargada comercial · Celeste Beach Residences & Spa',
                 email = null,
                 context = ${tx.json(context as never)},
                 welcome_enabled = false,
                 welcome_cooldown_hours = 168,
                 updated_at = now()
           where id = ${existingContact.id}
        `;
      }
      return { podId, contactId: existingContact.id, action: "updated" };
    }
    if (APPLY) {
      const [created] = await tx`
        insert into nexus_pod_contacts
          (pod_id, canonical_org_id, phone, name, role, relationship, context, welcome_enabled, welcome_cooldown_hours)
        values (
          ${podId}::uuid, 'pandoras', ${phone}, 'Annie', 'ENCARGADA',
          'Encargada comercial · Celeste Beach Residences & Spa',
          ${tx.json(context as never)}, false, 168
        )
        returning id
      `;
      return { podId, contactId: created.id, action: "created" };
    }
    return { podId, contactId: "dry-run-contact", action: "would_create" };
  });
  console.log(APPLY ? "APPLIED" : "DRY-RUN", result);
}

main()
  .then(() => sql.end({ timeout: 5 }))
  .catch(async (error) => {
    console.error(error);
    await sql.end({ timeout: 5 }).catch(() => undefined);
    process.exit(1);
  });
