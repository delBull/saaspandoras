# Pandora's · Correo de primer contacto al inversionista

> Tres correos, un solo flujo. El objetivo del primero no es vender: es que pidan
> el memorándum. El NDA y la sala vienen después, cuando ya hay interés.
>
> Todo lo que sigue se puede mandar hoy. No requiere nada del fondo.

## Antes de enviar (checklist de 5 minutos)

1. **Verifica el dominio de envío.** El correo sale de `hola@pandoras.finance`
   (o el que tengas configurado en Resend). Si el dominio no está autenticado
   (SPF/DKIM/DMARC), el correo cae en spam y no hay segunda oportunidad.
2. **Abre tú mismo los dos enlaces** en una ventana privada:
   - `https://dash.pandoras.finance/pitch/pandoras/resumen` → debe cargar el
     one-pager.
   - `https://dash.pandoras.finance/deal/PDR-PANDORAS-CAPITAL` → debe mostrar
     "Documento confidencial" con el formulario de solicitud.
3. **Ten la bandeja de solicitudes abierta.** Cuando el fondo pida acceso,
   apruébalo en menos de 24 h: el enlace mágico lo manda el sistema al aprobar.
4. **No adjuntes el PDF en el primer correo.** Se manda el enlace; el adjunto
   parece spam y además pierdes el registro de quién lo abrió.
5. **Anota el `utm_campaign`** que uses por fondo (`fondo-<nombre>`). Es lo que te
   dirá después qué canal trajo la reunión.

---

## Correo 1 · Primer contacto

**Asunto:** Pandora's — activos propios y un modelo de licencias (resumen de una página)

**Cuerpo (texto plano, el que menos falla):**

> Hola [Nombre],
>
> Te escribo porque estamos preparando la ronda de Pandora's y creo que encaja con
> lo que busca [Fondo].
>
> Pandora's es un grupo con inmuebles propios y el software que los opera: agentes
> de IA con permisos, límites y auditoría. Nuestro primer activo es un desarrollo
> inmobiliario de 200 millones de pesos; el modelo ya opera ahí y ahora se licencia.
> Eso cambia la conversación: no pedimos capital para probar una idea.
>
> Te dejo un resumen de una página, sin cifras confidenciales:
> https://dash.pandoras.finance/pitch/pandoras/resumen
>
> Si te interesa, el memorándum completo —respaldo, tracción, modelo y riesgos
> declarados— está en una sala privada. Se abre con acuerdo de confidencialidad:
> https://dash.pandoras.finance/deal/PDR-PANDORAS-CAPITAL?utm_source=email&utm_campaign=fondo-[nombre]
>
> Si prefieres, agendamos 30 minutos y lo vemos juntos.
>
> Marco Del Toro
> CEO · Pandora's
> hola@pandoras.finance

**Versión HTML:** la misma estructura, fondo claro, un solo botón por enlace. Se
puede reutilizar la plantilla de `packages/nexus-deals-sdk/src/email.ts` (ya tiene
los estilos en línea y el encabezado de marca) cambiando el bloque de contenido.

---

## Correo 2 · Seguimiento (a los 4 días, si no respondió)

**Asunto:** Re: Pandora's — te dejo el resumen

> [Nombre], te reenvío el resumen por si se perdió entre correos:
> https://dash.pandoras.finance/pitch/pandoras/resumen
>
> Una línea que quizá ayude a decidir: el respaldo no es una proyección, son
> inmuebles del grupo (209 MDP estimados). El software es lo que los hace valer más.
>
> Si no es para [Fondo], ¿a quién de tu red le podría interesar? Con eso me basta.

---

## Correo 3 · Después de la firma del NDA

**Asunto:** Acceso a la sala de Pandora's

> [Nombre], tu acceso quedó registrado. La sala está abierta:
> https://dash.pandoras.finance/deal/PDR-PANDORAS-CAPITAL?token=[enlace personal]
>
> Dentro: las 14 secciones (respaldo, activo, producto, tracción, modelo, oferta,
> riesgos) y la lista de documentos de la data room. El PDF se descarga desde la
> misma sala.
>
> Cualquier cifra que quieras verificar, la vemos contra la fuente en la sesión.

**Nota:** este correo lo dispara el sistema al aprobar la solicitud. No lo mandes a
mano: si lo haces, el token no queda asociado a la solicitud y pierdes la
trazabilidad.

---

## Cómo funciona el enlace (lo que ya está resuelto)

```
correo → /pitch/pandoras/resumen        (one-pager, sin NDA)
       → /deal/PDR-PANDORAS-CAPITAL     (solicitud de acceso)
            → aprobación humana en Nexus → Pods → Solicitudes
                 → enlace mágico (24 h, un solo uso) → NDA → deck + PDF
```

- El enlace de la sala **no** da acceso por sí solo: abre el formulario.
- La aprobación registra al firmante y **envía el enlace mágico** (24 h).
- El enlace mágico se construye con el dominio correcto: si
  `NEXT_PUBLIC_APP_URL` apunta a `localhost`, el sistema usa
  `dash.pandoras.finance` en su lugar.
- La sesión ya canjeada dura 7 días; el enlace del correo, 24 h.

---

## Qué NO poner en el primer correo

- Montos de la ronda o valoración (van en la sala, no en el inbox).
- Proyecciones de rendimiento.
- Adjuntos pesados.
- Copiar a varias personas del fondo: el acceso es individual y queda registrado.

---

## Métricas que conviene mirar

| Señal | Dónde |
|---|---|
| Correo abierto / clic | proveedor de envío |
| Solicitud creada | `nexus_deal_access_requests` (pod `pandoras`) |
| NDA firmado | `nexus_deal_signers` + auditoría de la sala |
| Sección más leída | consola de la sala (si se habilita) |

Con eso se decide a quién insistir y con qué sección abrir la reunión.
