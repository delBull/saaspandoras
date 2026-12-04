# Instagram · qué responde el DM según el post

El comentario con la palabra clave no siempre debe terminar en un enlace de
WhatsApp. La respuesta se elige **por publicación**, usando el id del post que
llega en el webhook (`value.media.id`).

---

## 1. Por qué

Un comentario no es una venta: es una señal. Lo que la persona quiere ver cambia
según lo que acaba de mirar:

| Post | Quiere | Respuesta correcta |
|---|---|---|
| “Qué es un Título” | entender el modelo | explicación breve + opción de seguir aquí |
| “A pasos del mar” | ver la zona | ubicación y fotos |
| “Lo que hay en el documento” | confiar | conversación primero, sin link |
| “Por qué Bucerías” | contexto del lugar | zona + planos |
| “2 de 52” | resolver la duda del uso | conversación |

Mandar siempre el mismo enlace quema la conversación y baja la respuesta.

## 2. Cómo se configura

En el proyecto del tenant:

```json
community.dmTemplates = {
  "default": { "text": "…", "cta": "link" },
  "<mediaId del post>": { "text": "…", "cta": "none" }
}
```

- `cta: "link"` → agrega el enlace de WhatsApp y el número en claro.
- `cta: "none"` → sin enlace: se sigue en el DM de Instagram.
- Marcadores: `{{project}}` y `{{wa}}` (el enlace ya armado).

Si el post no tiene plantilla, se usa `default`. Si no hay `default`, se usa el
mensaje genérico actual.

## 3. Los cuatro tipos de respuesta

| Tipo | Cuándo | Qué lleva |
|---|---|---|
| **Enlace** | el post pide ver algo concreto | wa.me + número en claro |
| **Conversación** | post educativo o de duda | sin enlace; una pregunta abierta |
| **Recurso** | el post ofrece documento, plano o foto | enlace público al PDF/imagen (pendiente de assets) |
| **Ubicación** | post de lugar | enlace de maps o pin (pendiente de definir) |

Hoy están operativos **enlace** y **conversación**. Los otros dos necesitan
assets públicos; se activan cuando existan.

## 4. Ejemplos vivos (S'Narai)

| Post | media id | Respuesta |
|---|---|---|
| 01 · Qué es un Título | `18136056460874294` | “Te explico el modelo en dos minutos… ¿seguimos por aquí o prefieres WhatsApp?” |
| 02 · A pasos del mar | `17876702142642269` | “Te paso la ubicación exacta y fotos de la zona… y si quieres los planos.” |
| Resto | — | `default` |

## 5. Regla para las próximas producciones

Antes de publicar una pieza, **decidir qué quiere la persona al comentar** y
escribir su plantilla. El guion debe terminar en una acción coherente con esa
respuesta: si el DM no lleva enlace, el video no debe prometer “te mando el
enlace”.

Checklist por pieza:

1. ¿Qué pide el cierre del guion?
2. ¿La respuesta del DM cumple exactamente eso?
3. ¿Lleva enlace o conversación?
4. Al publicar, guardar el `mediaId` y su plantilla.

## 6. Herencia a tenants

La plantilla vive en `projects.extraConfig.community.dmTemplates`: es del tenant,
no del código. Un tenant nuevo sólo necesita su `default` y, si quiere, una por
post. El portal debería exponerlo (pendiente, ver Developer Hub).
