# Plantillas de contenido y horarios de publicación

Lo que tenemos, lo que falta y a qué hora se publica. Cuenta para nosotros y para
un tenant.

---

## 1. Horarios (Instagram, México, público inversionista)

| Formato | Mejor ventana | Por qué |
|---|---|---|
| **Reel** | martes y jueves **20:00–21:30** CDMX | el inversionista de 35–60 consume en la noche; el guardado y el comentario suben |
| **Reel de fin de semana** | sábado **11:00** | ocio, más tiempo de lectura |
| **Historia** | **08:00**, **13:00** y **20:00** | tres toques: antes del trabajo, comida, noche |
| **Carrusel** | miércoles **20:00** | formato de guardado, funciona en la misma ventana que el reel |

Regla: **una pieza fuerte por día como máximo**. Dos reels el mismo día se
canibalizan.

Programación actual: el publicador local corre **todos los días a las 20:00
CDMX** y publica lo que ya venció (reels e historias). Si la Mac está apagada, se
ejecuta al despertar.

## 2. Las seis plantillas

### T1 · Reel narrativo (en uso)
9:16, 22–35 s, voz + karaoke arriba, bloques visuales por beat, cierre con campo
de comentario. **Costo:** 1 audio + 1 render.

### T2 · Historia (en uso)
9:16, 12–18 s, 3–6 beats, un ancla visual por frase, sin karaoke. **Costo:** 1
audio corto + render.

### T3 · Demo de producto (3 subtipos, ya producidos)
Maqueta de interfaz en marco de navegador, etiqueta de paso arriba, elemento
resaltado, barra fija “Comenta SNARAI”.

- **3a Dolor**: problema → costo → solución → prueba → cierre.
- **3b Tutorial**: paso 1…5 de la web.
- **3c Antes/Después**: pantalla dividida.

**Costo:** sin voz (o voz corta), sólo render.

### T4 · Número grande + metáfora (referencia IMG_0535)
Fondo oscuro, una cifra gigante que se convierte en metáfora (2,200
microservicios → galaxia), luego descomposición en capas.

Para S'Narai: **“52 semanas”, “2 de 52”, “1,250 m²”, “4 niveles”**. Es el mismo
lenguaje que ya usamos en la rejilla, llevado a primer plano.

**Costo:** render, sin voz obligatoria. **Uso:** datos duros del proyecto.

### T5 · Cita / talking head (referencia IMG_0528)
Una persona habla a cámara y el video corta a pantalla o documento. Requiere
rostro real y consentimiento.

Alternativa sin rostro: **cita sobre fondo** + corte a documento/pantalla, con la
voz de marca. Es lo que ya tenemos (Marto) más un card de cita.

**Costo:** alto si hay rostro; bajo en la versión cita.

### T6 · Cinemático 3D (referencia IMG_0534)
Planos 3D, luces, tipografía en el espacio. Es el formato más caro y el que más
envejece rápido.

Para S'Narai: reservado a **hitos** (lanzamiento, entrega, cierre de año). No
para el calendario semanal.

**Costo:** alto; requiere render 3D aparte.

## 3. Qué plantilla usa cada pieza

| Tipo de mensaje | Plantilla |
|---|---|
| Educativo (qué es, cómo funciona) | T1 |
| Dato del proyecto | T4 |
| Lugar / zona | T1 con foto + T4 para cifras |
| Confianza / documento | T1 + T5 (cita) |
| Proceso / portal | T3 |
| Hito o lanzamiento | T6 |
| Diario, detrás de cámara | T2 |

## 4. Historias: cadencia

- 3 al día es el techo razonable; hoy tenemos 5 piezas, así que van **cada dos
  días** hasta producir más.
- Siempre con un objeto visual; nunca sólo texto.
- La historia no pide comentario: la acción es responder o tocar el enlace.

## 5. Herencia a tenants

| Pieza | Dónde cambia |
|---|---|
| Horarios | configuración del tenant (hoy: `schedule.json` local) |
| Plantillas | `src/scenes/*` + `pieces.json` |
| DM por post | `community.dmTemplates` |
| Cadencia | calendario del tenant |

Para que un tenant programe por su cuenta hace falta un **worker de publicación**
con su token y su calendario (hoy es un agente local). Es el siguiente paso del
Developer Hub.
