# Template 2 · el elemento manda

Nace del template 1 (`src/alt-b/`), que ya está aprobado. **No lo reemplaza: lo
complementa.** Son dos registros distintos y se elige uno por pieza, nunca se mezclan.

---

## 1 · La diferencia, en una línea

```
template 1   el texto es el argumento; los elementos lo acompañan
template 2   el elemento es el argumento; el texto lo rotula
```

En el template 1 el espectador **lee**. En el template 2 el espectador **mira** y
escucha. La voz ya cuenta lo que hay que entender; la pantalla no necesita repetirlo.

---

## 2 · Presupuesto de texto

| | Template 1 | Template 2 |
|---|---|---|
| palabras por cuadro | 12–30 | **3 a 6** |
| bloques de texto por cuadro | 1 principal + rótulos | **1 rótulo, nada más** |
| altura máxima del texto | 45 % del cuadro | **25 %** |
| frases completas en pantalla | sí | **no**: el rótulo no es la transcripción |

El rótulo nombra el objeto, no la idea. Si el rótulo se puede leer sin la voz y
sigue teniendo sentido, es demasiado largo.

```
mal     «las dos salen del mismo ingreso, y el estudio aprobó una»
bien    «un ingreso · dos cuotas»
```

---

## 3 · Presupuesto de elemento

Cada beat tiene **un protagonista** y ocupa entre el 50 % y el 70 % del cuadro.

```
Counter     un número que cuenta, grande, con marcas que se encienden
Doc         una hoja que se abre, se dobla, se sella
Cards       tarjetas que ascienden y se etiquetan
Timeline    meses o años que se van marcando
Map         un radio que se dibuja desde un punto
Sheet       una hoja que se llena sola, línea por línea
```

Nada de fotografía. Nada de elementos decorativos. Si un beat no tiene un objeto
que mostrar, ese beat **no es de template 2**: es de template 1.

---

## 4 · Movimiento y transición

```
entrada     el elemento entra desde fuera del cuadro o se dibuja
evolución   el elemento cambia de estado dentro del beat (se llena, crece, cuenta)
salida      el elemento se transforma en el del beat siguiente
transición  elemento a elemento. Nunca fundido a negro, nunca corte
```

Esa última línea es la que hace la diferencia visual: el espectador no ve «páginas»,
ve un objeto que se convierte en otro.

---

## 5 · Qué se queda del template 1

Todo lo que ya funciona:

```
fondo #0A151F con grano y líneas tenues
oro #C9A227 una sola vez por cuadro
serif editorial para el rótulo, Instrument Sans para el dato
filete de 2 px (a 1 px el H.264 se lleva el croma)
−14 LUFS · sin huecos largos
movimiento continuo, 0 cortes duros
mínimo tipográfico 34 px
```

---

## 6 · Cuándo se usa cada uno

| Pieza | Template | Por qué |
|---|---|---|
| S1.1 el filtro | **1** | el argumento es abstracto: dos puertas, dos fechas |
| S1.2 las dos cuotas | **2** | hay objeto: el expediente y el recibo del edificio |
| S1.3 la fecha | **1** | es tiempo, no hay objeto que mostrar |
| S1.4 décadas contra ciclos | **2** | hay objeto: la hoja con dos cifras |
| S2.x el derecho | **2** | el documento es el protagonista |
| S3.x la decisión | **1** | es conversación y criterio |

Regla: **si hay un objeto físico en la tesis, template 2. Si la tesis es tiempo,
dinero o criterio, template 1.**

---

## 7 · Lo que hay que construir

```
1  Stage          cuadro completo para el elemento, sin retícula de texto
2  Label          rótulo de 3 a 6 palabras, un solo tamaño, una sola posición
3  Kicker         sección en versalitas, mínimo
4  Morph          transición elemento a elemento entre beats
5  Seis elementos: Counter · Doc · Cards · Timeline · Map · Sheet
```

Los seis elementos **ya existen** en `src/alt-b/`. Lo nuevo es `Stage`, `Label` y
`Morph`, más una versión de cada elemento a tamaño de cuadro completo.

---

## 8 · La prueba

Se construye primero **S1.2 «Las dos cuotas»**, porque es la pieza con el objeto más
claro: el expediente y el recibo. Si esa no funciona en template 2, el template no
sirve y se descarta antes de tocar las demás.

Criterio de aceptación, además de las medidas de siempre:

```
· ningún cuadro con más de 6 palabras
· ningún beat sin un elemento que ocupe más de la mitad del cuadro
· ninguna transición con fundido a negro
· el espectador puede decir qué objeto vio en cada beat, sin leer
```
