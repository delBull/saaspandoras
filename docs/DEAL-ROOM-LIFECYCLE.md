# Deal Room · ciclo de vida, NDA y tipos de oferta

> Responde a una confusión concreta: una oferta que se promociona a muchos
> clientes durante meses no tiene el mismo ciclo que un contrato que se firma una
> vez. El sistema mezclaba los dos.

## 1. Son dos objetos distintos

**El documento (la sala).** Vive meses. Se comparte con N prospectos. En una
oferta de promoción **no se firma**: se lee.

**La relación (el prospecto).** Es individual: alguien pide acceso, se aprueba, se
le manda un enlace, firma el NDA y lee. Ese ciclo sí termina, y termina por
persona.

El error era tratar el estado de la sala como si fuera el estado de la relación.

## 2. Estados reales

### Sala (`nexus_deal_rooms.status`)

| Estado | Qué significa | Aplica a |
|---|---|---|
| `DRAFT` | Borrador. No se ha compartido como propuesta formal. | contrato y pitch |
| `PROPOSAL_SENT` | Se envió como propuesta a una contraparte. | contrato |
| `REVIEW` | La contraparte la está revisando. | contrato |
| `ACCEPTED` | Aceptada, pendiente de firma. | contrato |
| `SIGNED` | Todos los firmantes firmaron. **Se estampa entrada en vigor.** | contrato |
| `EXECUTING` / `EXECUTED` | Ejecución y cierre. | contrato |

Para un **pitch** (memorándum, deck, oferta informativa) el estado se queda en
`DRAFT` o, si se quiere marcar que ya circula, `PROPOSAL_SENT`. **Nunca debe llegar
a `SIGNED`**: eso significaría que alguien "aceptó" un documento que no es un
contrato.

### Firmante (`nexus_deal_signers.status`) — **por persona**

| Estado | Qué significa |
|---|---|
| `PENDING` | Registrado, sin enlace enviado. |
| `MAGIC_SENT` | Enlace enviado. |
| `VIEWED` | Abrió con token válido. |
| `SIGNED` | Firmó el **documento**. |

Aquí estaba la confusión: `PENDING` **no es un estado de la sala**, es de la
persona. En un pitch, la lista de firmantes funciona como **lista de accesos**;
que estén en `PENDING`/`MAGIC_SENT` no significa que la oferta esté pendiente.

### Solicitud de acceso (`nexus_deal_access_requests.status`)

`PENDING` → `APPROVED` | `REJECTED`. Es la puerta de entrada del prospecto; al
aprobar se registra como firmante y se manda el enlace.

### NDA (`nexus_nda_acceptances`)

Es **global por correo + versión**, no por sala. Quien firmó la v2.2 una vez no la
vuelve a firmar en otra sala: se aplica *bypass* y queda registrado en la auditoría
de la nueva sala.

## 3. Formas de NDA disponibles

| Versión | Tipo | Firmantes | Uso |
|---|---|---|---|
| `v1.0` | unilateral | 1 | NDA estándar del ecosistema |
| `v1.0-village` | unilateral | 1 | proyecto Village |
| `v1.0-patria` | unilateral | 1 | proyecto Patria |
| `v1.0-eld-hybrid` | **bilateral** | 2 | operación con contraparte que también firma |
| `v2.2` | unilateral | 1 | **Master NDA institucional** (el de la ronda) |

Para una oferta de promoción, la forma correcta es **unilateral**: el prospecto
acepta, no hay contrafirma. Es la que usa `PDR-PANDORAS-CAPITAL`.

## 4. Qué se cambió

Se añadió `nexus_deal_rooms.signature_required` (default `true`). En `false`:

- la sala **no muestra el panel de firma** después del NDA;
- la sala **no puede pasar a `SIGNED`** (el sincronizador se detiene);
- en su lugar aparece "Documento de lectura" con descarga del PDF.

`PDR-PANDORAS-CAPITAL` quedó en `false`. `PDR-SNARAI` y los contratos siguen en
`true`: esos sí se aceptan y se firman.

## 5. Cómo se opera una oferta de promoción

1. La sala se crea una vez (`DRAFT`, NDA `v2.2`, `signature_required=false`).
2. Cada prospecto entra por el enlace público y **solicita acceso**.
3. Se aprueba en Nexus → se le registra como firmante y se le manda el enlace.
4. Firma el NDA (una vez en su vida con Pandora's, versión v2.2).
5. Lee, descarga el PDF y se va. **La sala no cambia de estado.**
6. Si avanza, la relación se mueve en tareas/deal pod, no en el estado de la sala.

## 6. Lo que todavía se podría mejorar

- **Nombrar distinto.** En el panel, para un pitch, "firmantes" debería decir
  "accesos". Es cosmético pero evita la confusión que originó esta revisión.
- **Estado `PUBLISHED`.** Hoy se usa `DRAFT` para una sala que ya circula. Un
  estado propio diría la verdad sin tocar los contratos.
- **Auditoría por prospecto.** La sala registra eventos; falta una vista "quién
  entró, cuándo y qué sección abrió" por persona.
- **Revocación de acceso.** Quitar a un firmante no borra su NDA: es un registro
  legal. Debe seguir siendo así, pero conviene que la UI lo diga.
