# Comunidad web3: qué construimos y en qué orden

Preparado el 7 dic 2026. **Nada ejecutado.** Va pegado a Discord: la misma
persona, dos superficies.

---

## 1. La idea en una frase

> El wallet no es la puerta: es la **prueba**. La puerta es el derecho que ya
> tienes o que vienes a conocer.

En S'Narai el producto es un Título de Propiedad, no un token. Por eso la
comunidad web3 no puede girar alrededor de "compra el NFT": gira alrededor de
**verificar quién es titular, quién es residente y quién sólo está mirando**.

## 2. Lo que ya existe

| Pieza | Estado |
|---|---|
| Verificación de wallet por firma | **funciona** (Discord, con anti-replay) |
| Roles por membresía | **funciona** (EXPLORER · RESIDENT · RIVIERA · INSTITUTIONAL) |
| Alta de lead al verificar | **funciona** (Growth) |
| Portal con acceso por sesión | **funciona** |
| Deals on-chain y firma | existe en el stack de deal pods |

Lo que falta no es identidad: es **verificación de titularidad** y **permisos por
tenencia**.

## 3. Las tres capas de la comunidad

```text
capa 1 · observador     wallet o correo verificado, sin tenencia
capa 2 · titular        derecho verificado contra el contrato/registro
capa 3 · institución    family office, fondo o broker con acuerdo firmado
```

Cada capa tiene su canal, su contenido y su trato. Nadie asciende de capa por
tiempo: se asciende por prueba.

## 4. Verificación de titularidad (lo nuevo)

El patrón:

```text
usuario firma con su wallet
  → el backend compara contra el registro de titulares
  → si hay coincidencia, asigna rol de titular
  → si no, queda como observador verificado
```

Fuentes de verdad, en orden:

1. **Registro interno de titulares** (el contrato firmado, en base de datos).
2. **NFT de acceso** si algún día se emite: sólo como prueba complementaria.
3. **Nunca** el saldo de un token como prueba de propiedad del inmueble.

La diferencia importa: un token se puede comprar en un mercado; un Título se
firma con nombre y apellido. La comunidad debe reflejar eso.

## 5. Qué se puede tokenizar con sentido

| Opción | Para qué sirve | Riesgo |
|---|---|---|
| Pase de visitante (soulbound) | acredita haber visitado el proyecto | bajo |
| Credencial de titular (soulbound) | prueba de membresía, no transferible | bajo |
| Acceso a contenido | desbloquea planos y documentos | bajo |
| Participación económica tokenizada | — | **alto: no ahora** |

Recomendación: empezar por credenciales **no transferibles** de visitante y de
titular. Cero promesas económicas, cero mercado secundario.

## 6. Plataformas, evaluadas

| Plataforma | Rol en la estrategia | Veredicto |
|---|---|---|
| **Discord** | casa de la comunidad, verificación y conversación | sí, primero |
| **Telegram / TMA** | acceso rápido, avisos, ya hay app | sí, como segunda puerta |
| **X** | descubrimiento y conversación pública | ya activo |
| **Farcaster / Lens** | audiencia cripto nativa | evaluar después de cerrar Discord |
| **Portal** | el producto: calendario, documentos, métricas | sí, es el destino |
| **Token-gated web** | contenido premium por credencial | sí, pero después |

No se abre una plataforma nueva hasta que la anterior tenga retención medida.

## 7. El embudo completo

```text
reel / post en X
  → Discord (verifica, lee, pregunta)
  → portal (ve su calendario o el del proyecto)
  → conversación privada
  → contrato
  → credencial de titular (soulbound)
  → canal de propietarios
```

Cada paso deja un registro. El mismo `canonical_org_id` atraviesa todo.

## 8. Riesgos que hay que resolver antes de abrir

1. **Privacidad**: vincular wallet y nombre real es dato personal. Se guarda
   cifrado, con consentimiento explícito y opción de desvincular.
2. **Sybil**: un titular podría crear diez wallets. La credencial va por persona
   verificada, no por wallet.
3. **Expectativa económica**: cualquier token puede leerse como promesa de
   rendimiento. La comunicación debe decir, literalmente, que no lo es.
4. **Custodia**: si hay credencial, alguien tiene que poder recuperarla si se
   pierde la wallet. Sin custodia, se pierde el acceso.
5. **Regulatorio**: credenciales no transferibles y sin precio evitan la mayoría
   de los problemas. Todo lo demás requiere abogado.

## 9. Orden de construcción

| Fase | Qué | Depende de |
|---|---|---|
| 1 | Discord con verificación (ya casi) | nada |
| 2 | Credencial de visitante (soulbound) | contrato de credencial |
| 3 | Acceso a documentos por credencial | fase 2 |
| 4 | Credencial de titular | registro de titulares en base |
| 5 | Canal de propietarios | fase 4 |
| 6 | Segunda plataforma (Telegram/Farcaster) | Discord con retención medida |

## 10. Qué se hereda a otros tenants

- El flujo de verificación (wallet → rol → lead).
- El patrón de credenciales soulbound.
- Las capas de comunidad y sus permisos.
- El panel de medición.

Lo que no se hereda: el registro de titulares de cada proyecto, que es de cada
tenant.

## 11. Decisión que hay que tomar antes de empezar

**¿La comunidad web3 es de Pandora's o de cada proyecto?**

- Si es de Pandora's: un servidor, canales por proyecto, marca paraguas.
- Si es de cada proyecto: un servidor por tenant, más aislamiento y más coste.

Recomendación: **paraguas de Pandora's** con categoría por proyecto, igual que
X. Si un tenant crece, se separa.
