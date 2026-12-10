# Tanda C2 · 6 hilos educativos · S'Narai (Títulos de Propiedad, Bucerías)

Tanda C2 del plan de `docs/ESTRATEGIA-CONTENIDO-PROBLEMA.md` §8. Complementa a
`docs/content/TANDA-C-X.md`: seis hilos de cuatro posts, uno por pregunta básica
de quien todavía no conoce el producto. La aprobación sigue siendo el lote de
`/admin/content`.

---

## 1. Reglas de la tanda

```text
plataforma   X (secundario en la estrategia, activo desde ahora)
estructura   6 hilos · 4 posts por hilo · 24 posts
voz          sobria, español de México, sin emojis, sin signos de exclamación
largo        80–260 caracteres por post (el límite de X es 280)
cierre       ningún hilo pide nada; el hilo 6 cierra con una instrucción de mesa
mecánica     ningún CTA de comentario; la respuesta vive en el documento
```

Cada post trae tres campos: `serie` (id estable, también nombra la serie en
`x_posts`), `formato` (`explica` · `lista` · `limite`) y el texto. El formato es
editorial: en `x_posts` los seis hilos se guardan con el enum `hilo`, el primero
en `text` y los otros tres en `thread`.

Reparto: el orden de los hilos va de lo más concreto a lo más abstracto. El
hilo 1 enseña a leer; el 5 dice qué no resuelve; el 6 compara sin cifras.

---

## 2. Hilo 1 · Cómo se lee un contrato tipo

Tesis: un contrato no se lee de corrido, se lee por partes y en orden.

**1/4** · serie `tanda-c2-01-1` · formato `explica`

> Un contrato tipo no se lee de corrido. Se lee por partes: quién firma, qué se transmite, cómo se usa y cómo termina. Cuatro preguntas, en ese orden.

**2/4** · serie `tanda-c2-01-2` · formato `lista`

> Primero las partes y las firmas. Después el objeto: qué derecho queda a tu nombre y con qué límites. Si esa hoja no es clara, lo demás no importa.

**3/4** · serie `tanda-c2-01-3` · formato `lista`

> Luego el uso: el calendario, los horarios y quién autoriza cada reserva. Al final, la salida: avisos, plazos y condiciones para transmitir.

**4/4** · serie `tanda-c2-01-4` · formato `limite`

> Un contrato se entiende cuando puedes contar lo mismo que dice, sin leerlo. Si no puedes, pide que te lo expliquen por escrito antes de firmar.

---

## 3. Hilo 2 · Qué es un calendario de titular

Tesis: el calendario es la parte del documento que convierte un derecho en días concretos.

**1/4** · serie `tanda-c2-02-1` · formato `explica`

> El calendario de un titular no es una agenda personal: es la parte del documento que dice cuándo puedes usar el inmueble y cuándo no.

**2/4** · serie `tanda-c2-02-2` · formato `lista`

> Se lee como una tabla: meses, días disponibles, reglas de reserva y tiempos de aviso. Todo escrito antes de firmar, no acordado por mensaje.

**3/4** · serie `tanda-c2-02-3` · formato `limite`

> El calendario no se acumula. Lo que no usaste en su ventana no se guarda para después, y por eso conviene leerlo antes, no el día que quieres llegar.

**4/4** · serie `tanda-c2-02-4` · formato `limite`

> Si alguien te explica el calendario de memoria, pide la hoja. Un calendario que solo vive en la conversación no se puede revisar ni comparar.

---

## 4. Hilo 3 · Quién opera el inmueble

Tesis: el titular tiene el derecho; la operación lo mantiene funcionando.

**1/4** · serie `tanda-c2-03-1` · formato `explica`

> Operar un inmueble es mantenerlo funcionando: limpieza, mantenimiento, accesos, cuentas y respuesta cuando algo falla. No es lo mismo que ser titular.

**2/4** · serie `tanda-c2-03-2` · formato `lista`

> El titular tiene el derecho. La operación lo ejecuta. Son dos papeles distintos, y el documento dice cuál le toca a quién y con qué límites.

**3/4** · serie `tanda-c2-03-3` · formato `lista`

> Cuando algo se rompe, la pregunta útil no es quién es el dueño: es quién responde, en cuánto tiempo y con qué registro. Eso también está escrito.

**4/4** · serie `tanda-c2-03-4` · formato `limite`

> Si la operación cambia de manos, el derecho no cambia: cambia quién atiende. Conviene saber ese nombre antes de firmar, no después.

---

## 5. Hilo 4 · Qué significa una salida prevista

Tesis: la salida es un procedimiento escrito, no una promesa de venta.

**1/4** · serie `tanda-c2-04-1` · formato `explica`

> Una salida prevista no es una promesa de venta. Es la parte del documento que dice cómo se transmite el derecho, con qué avisos y en qué plazos.

**2/4** · serie `tanda-c2-04-2` · formato `lista`

> Tener salida significa que existe un procedimiento: a quién avisas, qué se revisa, cuánto tarda y qué condiciones aplican. Sin procedimiento no hay salida.

**3/4** · serie `tanda-c2-04-3` · formato `limite`

> La salida no depende de tu prisa ni de la de nadie. Tiene tiempos que corren aparte, y quien te diga que se resuelve en un día habla de otra cosa.

**4/4** · serie `tanda-c2-04-4` · formato `limite`

> Antes de entrar, lee la hoja de salida. Es la que responde la pregunta que todos hacen al final, cuando ya no se puede cambiar el documento.

---

## 6. Hilo 5 · Qué NO resuelve un Título

Tesis: los límites se dicen antes de firmar, no en la letra chica.

**1/4** · serie `tanda-c2-05-1` · formato `limite`

> Un Título no es una cuenta de banco, no es un ingreso mensual y no se convierte en efectivo cuando lo necesitas. Decirlo primero evita la decepción de después.

**2/4** · serie `tanda-c2-05-2` · formato `limite`

> Tampoco sustituye a tu abogado ni a tu contador. El documento dice qué dice el documento; la revisión legal y fiscal es tuya y va aparte.

**3/4** · serie `tanda-c2-05-3` · formato `explica`

> No elimina el mantenimiento ni detiene el calendario. El inmueble sigue operando, con o sin tu uso, y eso tiene reglas y costos escritos.

**4/4** · serie `tanda-c2-05-4` · formato `lista`

> Y no resuelve la decisión por ti. Ordena la conversación: qué parte, con qué reglas y con qué salida. Lo demás se decide en tu mesa, con el documento abierto.

---

## 7. Hilo 6 · Cómo se compara sin cifras

Tesis: dos opciones se comparan con las mismas columnas y el mismo horizonte, no con adjetivos.

**1/4** · serie `tanda-c2-06-1` · formato `explica`

> Se puede comparar sin cifras si las dos opciones se miden con las mismas columnas: qué recibo, cuándo lo puedo usar y cómo salgo.

**2/4** · serie `tanda-c2-06-2` · formato `lista`

> La primera columna es el derecho: qué queda a tu nombre y qué no. La segunda es el calendario: cuándo se ejerce y con qué avisos.

**3/4** · serie `tanda-c2-06-3` · formato `lista`

> La tercera es la salida: qué procedimiento existe y cuánto tarda. Con esas tres columnas, dos opciones se vuelven comparables aunque no muestren cantidades.

**4/4** · serie `tanda-c2-06-4` · formato `limite`

> La comparación honesta no necesita adjetivos. Si una opción gana solo cuando cambias de hoja o de plazo, todavía no ganó: solo te acomodaste.

---

## 8. Orden de publicación

Los seis hilos van uno por día, en el orden de la lista, después de Tanda C y
antes de cualquier otra pieza de X. Ningún texto se publica dos veces.

## 9. Qué NO dice esta tanda

- Ninguna cifra de dinero, de valor ni de variación.
- Nada sobre administración de estancias ni sobre reservación por día.
- No se menciona la estructura legal del vehículo; eso vive en el documento.
- No hay conteos de disponibilidad ni de lugares.
- No se pide llamada, no se manda a un enlace y no se promete respuesta.

## 10. Validación de la tanda

Verificado sobre este archivo:

```text
command   python3 /tmp/opencode/validate_tanda.py docs/content/TANDA-C2-X-EDUCATIVO.md
scope     docs/content/TANDA-C2-X-EDUCATIVO.md
result    6 hilos · 24 posts · mínimo 129 · máximo 159 caracteres · 0 fuera de rango
          series 24/24 únicas (tanda-c2-01-1 … tanda-c2-06-4)
          0 emojis · 0 signos de exclamación
```

```text
command   grep -i -E "<lista de FORBIDDEN_TERMS del proyecto>"
scope     docs/content/TANDA-C2-X-EDUCATIVO.md
result    0 coincidencias (exit 1)
```
