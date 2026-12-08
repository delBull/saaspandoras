# Obtener leads: pagado, orgánico y scraping

Preparado el 8 dic 2026. **Nada desplegado ni publicado.**

---

## 1. La aritmética antes de la táctica

Un lead no vale nada si el embudo no lo atiende. Con los números de S'Narai:

```text
para cerrar 1 venta al mes necesitamos ~20 conversaciones reales
20 conversaciones  ≈  60 leads con intención
60 leads           ≈  600–1,200 clics pagados
```

Si el clic cuesta $8–15 MXN y el lead se convierte en 1 de cada 5–10, el
**coste por lead** queda entre $80 y $200. Por debajo de $80 es sano; por encima
de $250 hay que cambiar el anuncio, no el presupuesto.

Ese número —coste por lead— es lo único que hay que mirar las primeras semanas.

## 2. Los tres canales, con su trampa

| Canal | Intención | Coste por lead | Trampa |
|---|---|---|---|
| **Google Search** | alta: busca comprar | $150–300 | poco volumen en Bucerías |
| **Meta / Instagram Ads** | baja: descubre | $40–120 | mucha curiosidad, poca intención |
| **Orgánico** (IG, X, Reddit, HN) | media | $0 en dinero, alto en tiempo | lento; 3–6 meses |

Regla: **Google paga la intención, Meta paga el alcance.** No se comparan por
coste por lead, se comparan por coste por conversación cerrada.

## 3. Google Search: lo que ya está montado

La campaña está creada y en pausa. Para encenderla faltan dos piezas:

1. **Evento de conversión** en el clic de WhatsApp (o formulario).
2. **Página `/gracias`** con botón de WhatsApp, si se usa formulario.

Sin lo primero, Google optimiza a clics y no a conversaciones.

## 4. Meta / Instagram Ads: la que trae volumen

Es la que más sentido tiene para este producto, porque **el comprador de segunda
residencia no busca: descubre**. Y ya tenemos el material: los reels y las
tarjetas.

### Estructura mínima

```text
Objetivo        Mensajes (WhatsApp) o Clientes potenciales
Ubicación       Bucerías + 40 km · CDMX · Guadalajara · Monterrey ·
                San Diego · Los Ángeles (hispanohablantes)
Edad            35–65
Intereses       bienes raíces de playa, segunda residencia, inversión inmobiliaria
Presupuesto     $150–250 MXN/día
Creativos       3 reels ya producidos + 2 tarjetas de X
Destino         WhatsApp directo (mejor) o formulario nativo
```

### La regla del creativo

Un anuncio de inmobiliaria fracasa cuando muestra la fachada. Funciona cuando
muestra **una escena que el comprador quiere vivir**: el café en la terraza, la
luz de la tarde, el camino al mar. Nuestros reels ya están hechos así.

### Lo que hay que medir

```
CTR                 > 1 %      si baja, el creativo no engancha
coste por mensaje   < $150     si sube, el público está mal
respuesta en 1 h    > 80 %     si no, el lead se enfría
lead → conversación > 30 %     si no, el mensaje automático está mal
```

## 5. El embudo que hay que cerrar antes de gastar

```text
anuncio
  → WhatsApp (o formulario)
  → respuesta en menos de 1 hora, con nombre y proyecto
  → 3 preguntas: ¿para usar o para rentar? ¿cuándo? ¿solo o con familia?
  → si hay intención: documento + invitación a visita
  → lead en CRM con origen y campaña
```

**Sin respuesta en una hora, el 70 % se pierde.** Ese es el cuello real, no el
anuncio.

## 6. Scraping: para escribir a quien ya tiene interés

No para llenar el CRM. Sirve para tres listas concretas:

| Lista | De dónde (público) | Para qué |
|---|---|---|
| Family offices MX/US | sitios institucionales, registros públicos | deal pods, ticket alto |
| Brokers de Riviera | directorios de inmobiliarias, LinkedIn público | canal de distribución |
| Desarrolladores de la zona | registros de obra, prensa local | alianzas |

Reglas:

1. Sólo datos de contacto **de negocio** publicados por la propia empresa.
2. Sin datos personales de personas físicas.
3. Respetar `robots.txt` y los términos del sitio.
4. Cada registro guarda **URL y fecha de origen**.
5. Sin fuente, no entra al CRM.

Herramienta: un script propio en Python que lee páginas públicas, extrae nombre,
sitio, correo de contacto y guarda la procedencia. Nada de comprar listas.

## 7. Orden de las próximas dos semanas

```text
1. cerrar el embudo de WhatsApp (respuesta < 1 h, mensaje base)
2. evento de conversión + /gracias
3. encender Google Ads con $150/día y una sola campaña
4. en paralelo: Meta con 3 reels, $150/día, un solo público
5. a los 7 días: apagar el creativo con CTR < 1 % y el público con CPL > $250
6. primera lista de scraping: brokers de Riviera (50 contactos)
7. HN y Reddit: publicar y responder, sin enlace en el primer mensaje
```

## 8. Lo que no se hace

- No se encienden dos canales pagados el mismo día: no se sabría qué funcionó.
- No se manda tráfico pagado a la home: siempre al proyecto o a WhatsApp.
- No se compra ninguna lista.
- No se promete rendimiento en el anuncio: es rechazo seguro.
- No se gasta sin evento de conversión instalado.
