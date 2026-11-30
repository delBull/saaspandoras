# Pandora's · Data room del inversionista

> Lista completa de lo que hay que tener listo **antes** de mandar la sala a un
> fondo. Cada documento sostiene una afirmación del deck. Sin el documento, la
> afirmación se retira.
>
> Estado al 30/11/2026: la sala y el deck existen; los documentos, no.

## Cómo se usa

1. Se prepara en tres bloques: **P0** (sin esto no se manda nada), **P1** (due
   diligence) y **P2** (cierre).
2. Cada archivo se nombra `PDR-DOC-<n>_<nombre>_<AAAA-MM>.pdf`.
3. En la sala se listan por sección; el inversionista los pide y se le dan por el
   canal ya establecido, nunca por enlace público.
4. Cuando un documento no exista todavía, no se promete: se dice "en preparación" y
   se quita del deck la cifra que dependía de él.

---

## P0 — Sin esto no se manda la sala

| # | Documento | Qué afirmación sostiene | Quién lo prepara | Estado |
|---|---|---|---|---|
| 1 | **Avalúo de S'Narai** (perito valuador, fecha, metodología) | "valor comercial ≈200 MDP" | Perito externo | ⏳ |
| 2 | **Avalúo de Nuevo Vallarta** | "≈9 MDP" | Perito externo | ⏳ |
| 3 | **Escritura / folio real de S'Narai** | que el inmueble es del grupo | Notaría / Registro | ⏳ |
| 4 | **Escritura / folio real de Nuevo Vallarta** | idem | Notaría / Registro | ⏳ |
| 5 | **Acta constitutiva de la SAPI + libro de accionistas** | quién es titular de los inmuebles | Notaría / corporativo | ⏳ |
| 6 | **Acta de MXHUB Ecosistema Blockchain, S.A. de C.V. + poderes** | quién firma y con qué facultades | Corporativo | ⏳ |
| 7 | **Operating Agreement de Pandora's USA LLC + certificado de formación** | quién es dueño de la IP | Delaware / corporativo | ⏳ |
| 8 | **Cap table actual (100% Marco) y propuesta de Clase B** | qué se ofrece y a quién | Corporativo | ⏳ |

## P1 — Due diligence

| # | Documento | Para qué | Quién | Estado |
|---|---|---|---|---|
| 9 | Contratos de licencia intercompañía (LLC → S.A. de C.V. / SAPI) | demostrar que la IP se licencia y a qué precio | Legal | ⏳ |
| 10 | Contratos de S'Narai con sus miembros (modelo de estancia) | probar que el inmueble no está gravado | Legal | ⏳ |
| 11 | Estados financieros 12 meses + balanza de comprobación | sostener el costo de operación | Contador | ⏳ |
| 12 | Pólizas de seguro de ambos inmuebles | proteger el respaldo | Aseguradora | ⏳ |
| 13 | Opinión de cumplimiento fiscal (SAT) | descartar contingencias | Contador | ⏳ |
| 14 | Licencias firmadas o cartas de intención | probar demanda de terceros | Comercial | ⏳ |
| 15 | Métricas crudas por organización (export de la consola de consumo) | sostener la tracción | Producto | ✅ (se genera) |
| 16 | Términos y condiciones del modelo de estancia | claridad para el inversionista | Legal | ⏳ |

## P2 — Cierre

| # | Documento | Para qué | Estado |
|---|---|---|---|
| 17 | Estructura de consolidación: SAPI bajo la holding | condición previa del cierre | ⏳ |
| 18 | Borrador de acuerdo de suscripción de Clase B | instrumento | ⏳ |
| 19 | Borrador de contrato de licencia master (si aplica) | instrumento alterno | ⏳ |
| 20 | Política de distribución y derechos de Clase B | gobierno | ⏳ |

---

## Lo que cada cifra del deck necesita

| Cifra en el deck | Documento que la sostiene | Si falta |
|---|---|---|
| 209 MDP de respaldo | #1, #2, #3, #4 | se retira la cifra, no el deck |
| 2.0x de valor creado | #1 + costo de origen documentado | se presenta como "estimación interna" |
| Estructura del grupo | #5, #6, #7 | se presenta como "estructura objetivo" |
| Cliente interno probado | #10 | se explica sin cifras |
| Tracción | #15 | se genera en el momento |
| Demanda de terceros | #14 | se dice "sin ventas todavía" |

---

## Convenciones

- **Nunca** se sube un documento con datos personales de terceros sin consentimiento.
- Los estados financieros se entregan en PDF firmado, no en Excel editable.
- Los avalúos deben tener fecha menor a 12 meses al momento de la sesión.
- Todo lo que se entregue queda registrado en la sala (quién, cuándo, qué).

---

## Lo que ya está listo

| Pieza | Estado |
|---|---|
| Landing `/pitch/pandoras` | ✅ reescrita (v2, respaldo primero) |
| Deck de 14 secciones en `PDR-PANDORAS-CAPITAL` | ✅ cargado |
| PDF de la sala | ✅ 15 páginas (portada + 14 secciones, una por página) |
| Protección por NDA (contenido y PDF) | ✅ en código, **pendiente de deploy** |
| Data room | ❌ este documento es la lista, no los archivos |
