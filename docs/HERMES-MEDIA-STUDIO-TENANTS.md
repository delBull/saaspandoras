# Hermes / Growth · Media Studio multi-tenant (post-lanzamiento)

> **Estado:** especificación. No se implementa antes del lanzamiento de S'Narai.
> Objetivo: que un tenant de Hermes o Growth pueda producir, aprobar y publicar su
> propio contenido sin que Pandora's lo haga a mano.
>
> Hoy el estudio vive **local** (`~/Documents/Company/Crypto/Pandoras/Media/snarai-studio`):
> Remotion + Kokoro + ffmpeg, con renders en una carpeta. Eso sirve para la casa;
> no es producto.

> **Voz:** ver `docs/HERMES-VOICE-TENANTS.md` (clave, saldo y voces por
> tenant). Se implementa en la misma tanda que este documento.

## 1. Qué existe hoy (y sirve de base)

| Pieza | Dónde | Reutilizable |
|---|---|---|
| Plantillas de video (5 tipos) | Remotion local | sí, hay que parametrizarlas |
| Voz local (Kokoro) | script Python | sí, como servicio por tenant |
| Biblioteca de piezas | `tenant_media_assets` | sí |
| Aprobaciones con ámbito | `nexus_approvals` | sí |
| Distribución por canal | IG (puente), WhatsApp, Discord, newsletter | sí |
| Medición de costo | solicitudes de media + RunPod | sí |

## 2. Los tres huecos reales

### 2.1 Storage por tenant

Hoy los MP4 viven en el disco de la máquina. Para tenants hace falta:

- bucket (S3/Vercel Blob) con prefijo por `canonical_org_id`;
- cuota por plan (GB y piezas);
- **borrado programado**: los derivados publicados se borran a los N días; sólo
  se conservan masters si el tenant paga archivo;
- URL firmada para preview en el portal.

### 2.2 Plantillas administrables

Hoy cambiar un texto es tocar código. Para tenants:

- plantilla como registro (tipo, campos, versión) y el render la consume;
- el tenant elige tipo, escribe hook/copy y elige assets de su biblioteca;
- validaciones de marca por tenant (palabras prohibidas, claims, precios);
- una pieza = `templateId + variables + assets + voz`.

### 2.3 Producción y cola

- El render no puede correr en Vercel: necesita contenedor con Chrome (o servicio
  externo tipo Remotion Lambda).
- Cola por tenant con prioridad y cuota (una pieza a la vez por tenant).
- Costo medido por pieza (CPU/GPU/segundos de render) y reflejado en su saldo.

## 3. Fases sugeridas

| Fase | Alcance | Depende de |
|---|---|---|
| **M0** (actual) | estudio local para Pandora's/S'Narai | — |
| **M1** | storage por tenant + preview en portal | bucket y cuotas |
| **M2** | plantillas parametrizadas + formulario en portal | M1 |
| **M3** | cola de render + costo por pieza | contenedor/Remotion Lambda |
| **M4** | publicación por canal desde el portal (IG/Discord/X) | integraciones |

## 4. Decisiones que hay que tomar antes de M1

1. **Dónde se renderiza**: contenedor propio (Railway/RunPod CPU) o Remotion Lambda.
2. **Cuota por plan**: piezas/mes y GB de archivo.
3. **Borrado**: días de retención por defecto; qué se considera master.
4. **Voz**: Kokoro por tenant (barato) o ElevenLabs para planes altos.
5. **Marca por tenant**: quién define las palabras prohibidas y los claims.

## 5. Lo que NO se debe hacer

- Servir los MP4 desde el repo o desde `public/` de la app.
- Renderizar en la función serverless (tiempo y tamaño).
- Guardar assets de un tenant en la carpeta de otro (aunque "hoy sólo somos
  nosotros": la carpeta es la frontera).
- Publicar automáticamente sin aprobación: el canal publica, la persona autoriza.
