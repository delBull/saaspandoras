# Plataformas de alcance fuera de IG y X

Preparado el 7 dic 2026. Para sumar comunidad y abrir la puerta a web3 sin
depender de dos redes.

---

## 1. La regla que ordena todo

Cada plataforma tiene un trabajo distinto. Publicar lo mismo en todas es la
forma más rápida de no servir en ninguna.

| Plataforma | Trabajo | Tono |
|---|---|---|
| Instagram | descubrimiento visual | marca |
| X | tesis y conversación pública | opinión |
| **Reddit** | respuesta a preguntas reales | útil, sin marca |
| **Hacker News** | credibilidad técnica | técnico, sin venta |
| **Product Hunt** | lanzamiento del producto | producto |
| **Indie Hackers** | construcción en público | proceso |
| **YouTube Shorts** | reutilización de reels | visual |
| **Discord** | comunidad | conversación |
| **Google Business** | búsqueda local | ficha, no contenido |
| Telegram | avisos rápidos | directo |

## 2. Reddit: el más rentable y el más fácil de arruinar

Reddit castiga la promoción y premia la utilidad. Ahí no se publica marca: se
responde.

Subreddits candidatos (verificar reglas de cada uno antes de escribir):

```text
r/mexico            preguntas de extranjeros que se mudan
r/Bucerias / r/Nayarit   comunidad local, poco volumen, alto valor
r/RealEstateMexico  nicho directo
r/investing / r/financialindependence   sólo si es discusión, nunca promo
r/digitalnomad      estancias largas
```

Regla de oro: **cinco respuestas útiles por cada mención propia**, y la mención
sólo si alguien pregunta exactamente por eso.

## 3. Hacker News: sólo si hay historia técnica

HN no compra inmuebles. Compra cómo se construyó algo. La historia que tenemos es
real y es buena:

```text
"Cómo automatizamos contenido multi-tenant sin gastar en builds"
"Cómo un cron de GitHub que se retrasaba 8 horas nos costó una factura"
"Verificar titulares con una firma de wallet y una tabla"
```

Formato: Show HN o un post técnico. Nunca un anuncio. Si el título huele a venta,
muere en minutos.

## 4. Product Hunt e Indie Hackers

- **Product Hunt**: un lanzamiento por producto, no por funcionalidad. Se prepara
  con demo, capturas y una oferta clara. Después del día 1, se abandona.
- **Indie Hackers**: sólo si se publica el proceso con números reales. Es donde
  una historia honesta de "esto costó, esto falló" funciona.

## 5. Búsqueda local: lo que casi nadie hace

- **Google Business Profile** para el proyecto y para la oficina. Es gratis y
  captura búsquedas de "inmobiliaria en Bucerías".
- **Google Maps**: ficha con fotos reales, horario y preguntas respondidas.
- **Directorios locales** de Riviera Nayarit y Bahía de Banderas.

Esto no da viralidad, da intención.

## 6. Scraping: qué sí y qué no

Sirve para **encontrar a quién escribir**, no para llenar el CRM de basura.

Se puede:

- listar family offices y brokers con datos públicos de su sitio;
- identificar desarrolladores con proyectos en la zona;
- detectar eventos y ferias del sector.

No se puede:

- extraer datos personales de personas físicas sin base legal;
- ignorar `robots.txt` o los términos del sitio;
- comprar listas;
- scrapear perfiles privados.

Cada registro guarda **de dónde salió**. Sin fuente, no entra.

## 7. Orden de arranque

```text
1. Google Business + Maps        (1 semana, gratis, intención directa)
2. Reddit: 5 respuestas útiles   (continuo, 20 min/día)
3. Directorios locales           (1 día)
4. HN: un post técnico           (cuando haya historia cerrada)
5. Product Hunt                  (cuando haya algo que lanzar)
```

## 8. Lo que hay que decidir

1. ¿Quién responde en Reddit? Un humano, siempre. Un bot ahí es expulsión.
2. ¿Publicamos el stack en HN con números reales? Es la historia más creíble que
   tenemos.
3. ¿Google Business a nombre de qué entidad?

## 9. Lo que se hereda a tenants

- La lista de plataformas y su función.
- Las reglas de tono por plataforma.
- El registro de origen de cada lead.

Lo que no se hereda: la cuenta y la reputación, que son de cada marca.


---

## 10. Scraping: la primera lista

No se empieza con family offices: se empieza con **brokers de la zona**, porque
son decenas, están publicados y su contacto es de negocio.

### Fuentes legales, en orden

| Fuente | Qué se extrae | Por qué es legítima |
|---|---|---|
| **AMPI** (asociación de profesionales inmobiliarios) | nombre, oficina, teléfono corporativo | directorio de socios, publicado para ser contactado |
| **Cámaras de comercio locales** | empresas y contacto | registro público de negocios |
| **Directorios de Riviera Nayarit** | inmobiliarias y servicios | listados comerciales |
| **Sitios de desarrolladores** | correo de contacto | publicado con ese fin |

### Lo que se guarda por registro

```text
nombre_comercial
sitio
correo_de_contacto
telefono_de_oficina
ciudad
fuente_url
fecha_de_extraccion
```

Sin `fuente_url`, el registro no entra. Así se puede responder a "¿de dónde
salieron estos datos?" en cualquier momento.

### Lo que no se hace

- No se scrapea LinkedIn, Google Maps ni portales que lo prohíben en sus términos.
- No se extraen personas físicas ni correos personales.
- No se compra ninguna lista.
- No se envía nada sin consentimiento o sin ser contacto de negocio.

### Primer entregable

Un archivo CSV de 50 brokers de Riviera con procedencia, para una secuencia de
presentación de una sola pieza: "somos Pandora's, tenemos S'Narai en Bucerías,
¿te interesa la ficha para tus clientes?".

Eso no es spam: es una propuesta de canal.
