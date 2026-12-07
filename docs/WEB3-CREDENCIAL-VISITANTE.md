# Credencial de visitante: qué es y cuánto cuesta

Decisión del 7 dic 2026. Base está bien como red; abajo está el análisis de coste
y la alternativa que lo hace cero.

---

## 1. Qué queremos, en una frase

> Alguien visitó el proyecto o participó en algo, y podemos probarlo sin pedirle
> que compre nada.

Sirve para tres cosas concretas:

1. abrir el canal de titulares en Discord antes de que existan titulares;
2. acreditar asistencia a una visita o a un evento;
3. segmentar el CRM: quien ya tuvo contacto presencial se trata distinto.

No promete rendimiento, no se vende y no se transfiere.

## 2. Las dos formas de hacerlo

| | **Off-chain** (firma + base) | **On-chain** (soulbound en Base) |
|---|---|---|
| Cómo se prueba | firma de wallet + registro en base | token en la wallet |
| Coste de emisión | **$0** | gas por mint |
| Coste de despliegue | **$0** | una vez, por contrato |
| Portabilidad | la da el portal | la da la blockchain |
| Visible en wallets | no | sí |
| Reversible si hay error | sí | no |
| Complejidad | baja | media (contrato, red, gas, indexado) |
| Riesgo regulatorio | mínimo | bajo si es no transferible y sin precio |

## 3. Cuánto cuesta de verdad en Base

Base es barata, pero no gratis:

```text
despliegue del contrato       ~$0.10 – $0.50 (una vez por red)
mint por persona              ~$0.002 – $0.01
100 visitantes                ~$0.20 – $1.00
gas pagado por nosotros       (el que emite paga)
```

Con 100 credenciales el coste es **menos de un dólar**. El problema no es el gas:
es la complejidad. Un contrato implica despliegue, verificación, indexado,
manejo de errores de red, y una wallet con saldo para emitir.

### Cómo se mitiga

| Estrategia | Efecto |
|---|---|
| Emitir en lote (una transacción para N) | el gas se divide entre todos |
| Emitir sólo a quien lo pide, no a todos | menos mints |
| Base (no Ethereum) | 100–1000× más barato |
| Testnet para probar | $0 en pruebas |
| **No emitir hasta que sea cliente** | coste cero en la etapa de captación |

## 4. La recomendación

**Credencial de visitante off-chain ahora. On-chain cuando sea cliente.**

Razón: el valor de la credencial de visitante es **acreditar contacto**, no
demostrar propiedad. Eso se resuelve con la firma que ya usamos en Discord y una
fila en la base. Cero gas, cero contrato, cero riesgo.

La credencial on-chain tiene sentido cuando hay algo que **otros** deben poder
verificar sin nosotros: un cliente que quiere probar su derecho frente a un
tercero. Ahí sí, y el coste es irrelevante frente al valor de la venta.

```text
visitante   → firma + base      (hoy)
titular     → soulbound en Base (cuando haya titulares)
institución → contrato firmado + credencial opcional
```

## 5. Qué se construye en cada caso

### Ahora (off-chain)

```sql
visitor_credentials (
  id uuid, canonical_org_id text, wallet text, email text,
  source text,            -- visita, evento, discord, web
  issued_at timestamptz, revoked_at timestamptz,
  unique (canonical_org_id, wallet)
)
```

- Se emite al verificar en Discord con `source = 'visita'` o `'evento'`.
- Se muestra en el portal.
- Abre el canal de titulares en Discord.
- Exportable a CSV para el CRM.

### Después (on-chain)

- Contrato ERC-1155 soulbound (no transferible) en Base.
- Emisión en lote desde una wallet operativa.
- El token no da derechos: es prueba de contacto.
- El registro de titulares sigue siendo la base de datos, no el token.

## 6. Lo que no se hace

- No se emite nada con precio.
- No se crea mercado secundario.
- No se promete acceso perpetuo: la credencial se puede revocar.
- No se usa el token como prueba de propiedad del inmueble.

## 7. Decisión pendiente

Para arrancar la versión off-chain sólo hace falta confirmar:

1. ¿La credencial de visitante abre el canal de titulares, o sólo el de
   visitantes?
2. ¿Se emite automáticamente al verificar en Discord, o sólo cuando alguien del
   equipo lo marca?
3. ¿Se guarda el correo junto a la wallet, o sólo la wallet?

Con esas tres respuestas, la implementación es de un día.

---

## 8. Decidido (7 dic)

| Pregunta | Decisión | Por qué |
|---|---|---|
| ¿Automática o manual? | **Automática al verificar** | cero fricción y escala sin equipo; el equipo puede revocar |
| ¿Abre titulares? | **No**: abre visitantes | el canal de titulares se reserva a quienes acrediten el derecho |
| ¿Correo? | **Opcional** | sin fricción para entrar; se pide después para email marketing |

Implementado:

```text
visitor_credentials (canonical_org_id, wallet, email, source, discord_user_id)
  → se emite en /api/v1/discord/link tras verificar
  → idempotente por (org, wallet)
  → el portal de Hermes muestra el total y cuántos tienen correo
```

El correo entra opcionalmente: si el lead ya lo tiene, se copia; si no, la
credencial existe igual.

---

## 9. Fase 2: decisión (7 dic)

**Opción A: la credencial de titular espera al primer titular real.**

Razón: sin un contrato firmado en la mano, cualquier tabla de titulares sería
ficción. Modelarla ahora obliga a adivinar campos que después cambian, y el
esquema queda como deuda en lugar de como contrato.

Lo que sí queda definido desde hoy:

```text
la credencial de visitante se emite sola al verificar (hecho)
la de titular NO se emite hasta que exista registro consultable
on-chain no se usa para visitantes (no aporta y cuesta gas)
```

Cuando entre el primer titular, el trabajo es: tabla `holders` con los campos
del contrato real, verificación contra ella, y sólo entonces la credencial —que
puede ser off-chain igual que la de visitante, o soulbound si hay valor en que
un tercero la verifique.

### Estado de la cadena

```
código listo          ✔
gateway desplegado    ✔ ("invitaciones en caché: 29")
primera emisión       pendiente: nadie ha entrado al servidor desde entonces
```
