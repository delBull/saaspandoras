/**
 * CLI del calendario de lanzamientos externos (`launch_events`).
 *
 *   bun scripts/launch-events.ts list
 *   bun scripts/launch-events.ts seed-hn
 *   bun scripts/launch-events.ts seed-linkedin
 *   bun scripts/launch-events.ts dry [ISO]
 *   bun scripts/launch-events.ts publish "<uuid o título exacto>" [url-publicada]
 *   bun scripts/launch-events.ts skip "<uuid o título exacto>" "motivo"
 *
 * `seed-hn` y `seed-linkedin` son idempotentes: la clave natural es
 * `(org, kind, title)` y no reescriben el `status` de un evento ya marcado.
 * Marcar publicado es una decisión humana: este script no publica nada en
 * Hacker News ni en LinkedIn.
 *
 * `dry [ISO]` redacta los avisos del cron (`runLaunchReminders` con `dryRun`) y
 * no envía ni marca nada. Con `ISO` se ensaya otra fecha.
 *
 * Contexto: `docs/HN-POST-FINAL.md` y `docs/LINKEDIN-ESTRATEGIA-MANUAL.md`.
 */
import {
  listUpcoming,
  markPublished,
  runLaunchReminders,
  upsertLaunchEvent,
  type LaunchEventInput,
} from "@/lib/marketing/launches";
import { buildLinkedInEvents } from "@/lib/marketing/linkedin-calendar";

const ORG = process.env.LAUNCH_ORG || "pandoras";

/**
 * Martes 15 de diciembre de 2026, 07:00 en Ciudad de México (UTC-6, sin DST).
 * La ventana recomendada en `docs/HN-POST-FINAL.md` §5 es 08:00–10:00 ET, que
 * en diciembre son 06:00–08:00 CDMX: las 07:00 caen al centro.
 */
const HN_EVENT: LaunchEventInput = {
  kind: "hn",
  title: "We spent 79 CPU-hours in a week because one build flag was a workaround",
  channel: "Hacker News · Ask HN-style text post",
  url: "https://news.ycombinator.com/submit",
  scheduledAt: "2026-12-15T07:00:00-06:00",
  notes:
    "Cuerpo de 271 palabras en docs/HN-POST-FINAL.md §2. Primer comentario §4. Campo URL vacío: los enlaces solo van en el primer comentario. Publicar desde la cuenta personal.",
  payload: {
    source_doc: "docs/HN-POST-FINAL.md",
    body_words: 271,
    first_comment_section: "§4",
    checklist: [
      "Título pegado exacto, ≤ 80 caracteres, sin signos de exclamación",
      "Campo URL vacío (text post); enlaces solo en el primer comentario",
      "Cuerpo pegado desde §2, sin markdown que HN no renderice",
      "Primer comentario (§4) listo para pegar en el minuto 1",
      "90 minutos libres por delante; sin eso no se publica",
      "Ventana: 08:00–10:00 ET = 06:00–08:00 CDMX, martes o miércoles",
      "Cuenta personal, no cuenta de marca",
      "Sin enlaces al producto, importes, tracción ni promesas",
      "Responder todo en menos de 30 min con dato o ruta de archivo",
      "Si a la hora no pasa de 5 puntos, se deja: no se reenvía ni se borra",
    ],
  },
};

function fmt(iso: string): string {
  return new Date(iso).toLocaleString("es-MX", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "America/Mexico_City",
  });
}

async function main() {
  const [command, ...args] = process.argv.slice(2);

  switch (command) {
    case "list": {
      const days = Number(args[0] ?? 60) || 60;
      const events = await listUpcoming(ORG, days);
      if (!events.length) {
        console.log(`Sin eventos en ${ORG} para los próximos ${days} días.`);
        return;
      }
      for (const event of events) {
        console.log(
          `${fmt(event.scheduled_at)} · ${event.kind} · ${event.status}\n  ${event.title}\n  ${event.id}${event.url ? `\n  ${event.url}` : ""}`,
        );
      }
      console.log(`\n${events.length} evento(s) · org ${ORG} · ${days} días`);
      return;
    }

    case "seed-hn": {
      const event = await upsertLaunchEvent(ORG, HN_EVENT);
      console.log(`OK · ${event.kind} · ${event.status} · ${fmt(event.scheduled_at)}`);
      console.log(`  ${event.title}`);
      console.log(`  ${event.id}`);
      return;
    }

    case "seed-linkedin": {
      const events = buildLinkedInEvents(ORG);
      for (const input of events) {
        const event = await upsertLaunchEvent(ORG, input);
        console.log(`OK · ${event.kind} · ${event.status} · ${fmt(event.scheduled_at)}`);
        console.log(`  ${event.title}`);
      }
      console.log(`\n${events.length} evento(s) de LinkedIn en ${ORG}`);
      return;
    }

    case "dry": {
      const at = args[0] ? new Date(args[0]) : undefined;
      if (at && Number.isNaN(at.getTime())) throw new Error(`fecha inválida: ${args[0]}`);
      const summary = await runLaunchReminders(ORG, { dryRun: true, now: at });
      if (!summary.notices.length) {
        console.log(`Sin avisos para ${ORG} en esa fecha.`);
        return;
      }
      for (const notice of summary.notices) {
        console.log(`──── ${notice.notice} · ${notice.summarized ? "resumen" : "completo"} · ${notice.title}`);
        console.log(notice.text);
      }
      console.log(
        `\n${summary.notices.length} aviso(s) redactado(s) · 0 enviados · 0 marcados · org ${ORG}`,
      );
      return;
    }

    case "publish":
    case "skip":
    case "failed": {
      const target = args[0];
      if (!target) throw new Error(`falta el id o el título exacto para "${command}"`);
      const extra =
        command === "publish"
          ? { url: args[1] ?? null }
          : { status: command as "skipped" | "failed", notes: args.slice(1).join(" ") || null };
      const event = await markPublished(ORG, target, extra);
      if (!event) throw new Error(`sin evento en ${ORG} para "${target}"`);
      console.log(`OK · ${event.kind} · ${event.status} · ${fmt(event.scheduled_at)}`);
      console.log(`  ${event.title}`);
      return;
    }

    default:
      console.log(
        [
          "uso:",
          "  bun scripts/launch-events.ts list [días]",
          "  bun scripts/launch-events.ts seed-hn",
          "  bun scripts/launch-events.ts seed-linkedin",
          "  bun scripts/launch-events.ts dry [ISO]",
          '  bun scripts/launch-events.ts publish "<id|título>" [url]',
          '  bun scripts/launch-events.ts skip "<id|título>" "motivo"',
        ].join("\n"),
      );
      process.exitCode = 1;
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
