# Agora — Sign-In Information y descripción para testers (TestFlight / App Review)

## Sign-In Information (App Review y Beta App Review)

Agora es **passwordless**: no tiene usuario/contraseña estática y no existe un backdoor de demo.
La app se puede explorar como invitado; para wallet/PBOX se inicia sesión con:

1. **Continuar con Apple** (Sign in with Apple con el Apple ID del revisor/tester).
2. **Continuar con Google** (cuenta Google del revisor/tester).
3. **Continuar con email**: cualquier correo que el revisor/tester controle recibe un **código OTP de un solo uso**.

En App Store Connect:
- **Sign-in required:** `No` (la app es navegable sin cuenta; `demoAccountRequired=false` ya cargado por API).
- **Username / Password:** dejar vacío.
- Las instrucciones ya están cargadas en `appStoreReviewDetail` y `betaAppReviewDetail` (notas en inglés) con contacto:
  - Marco Del Toro · marco.munoz9@gmail.com · +52 322 2741987
- Si Apple pregunta por credenciales de demo: responder que el acceso es federado/OTP y que el revisor puede usar su propio Apple ID, Google o correo para recibir el código.

> No agregar usuario/contraseña fijos en producción: sería un bypass de autenticación.

## Descripción para testers (español)

**Beta App Description (TestFlight → Descripción de la app beta):**

> Agora — By Pandora's es el marketplace curado de apps, activos reales y servicios del ecosistema Pandora's. Explora fichas verificadas, ofertas, espacios DAO y gobernanza on-chain; crea tu cuenta sin frases semilla con Apple, Google o correo (código OTP); personaliza tu avatar y perfil; consulta tu wallet, historial de reclamos PBOX y referidos; y pregunta a Hermes, nuestro asistente de IA de sólo lectura.
>
> Qué probar:
> 1. Navegación invitado: Inicio, Catálogo, Ofertas, DAOs, Favoritos y Perfil.
> 2. Inicio de sesión con Apple, Google o correo + OTP (no hay contraseña).
> 3. Perfil: cambiar foto/avatar, dirección de wallet, historial de transacciones, referir amigos, contactos locales, recuperación/passkey, usuario privado, moneda preferida, idioma Español/English y consentimientos.
> 4. Wallet: ver saldo PBOX, solicitar reclamo (sujeto a topes diarios y confirmación on-chain) y Face ID/biometría.
> 5. Hermes: preguntas sobre tenants, ofertas, DAOs y PBOX; recordar que es sólo lectura y puede equivocarse.
> 6. Eliminación de cuenta: Perfil → Cerrar sesión → Eliminar mi cuenta (doble confirmación).
>
> PBOX es un token de utilidad: no es inversión, no promete rendimiento ni precio y no se redime por dinero fiat. No hay compras dentro de la app. Reporta bugs o texto confuso indicando pantalla y pasos.

**What to Test (TestFlight):**

> Prueba el flujo completo como invitado y con tu propia cuenta (Apple, Google o correo OTP): navegación del marketplace, perfil y avatar, preferencias ES/EN y moneda, referidos, historial de transacciones, Wallet/PBOX con Face ID y Hermes. Verifica que no haya errores de sesión, que los permisos de fotos/notificaciones funcionen y reporta cualquier crash o texto incorrecto.

## Tester description (English)

**Beta App Description:**

> Agora — By Pandora's is the curated marketplace for apps, real-world assets and services in the Pandora's ecosystem. Browse verified listings, offers, DAO spaces and on-chain governance; create an account without seed phrases using Apple, Google or email (one-time OTP); customize your avatar and profile; check your wallet, PBOX claim history and referrals; and ask Hermes, our read-only AI assistant.
>
> What to test:
> 1. Guest browsing: Home, Catalog, Offers, DAOs, Favorites and Profile.
> 2. Sign in with Apple, Google or email + OTP (no password).
> 3. Profile: change photo/avatar, wallet address, transaction history, refer friends, local contacts, recovery/passkey, private username, preferred currency, Español/English language and consents.
> 4. Wallet: view PBOX balance, request a claim (daily caps and on-chain confirmation apply) and Face ID/biometrics.
> 5. Hermes: ask about tenants, offers, DAOs and PBOX; it is read-only and may make mistakes.
> 6. Account deletion: Profile → Sign out section → Delete my account (double confirmation).
>
> PBOX is a utility token: not an investment, no promised return or price, no fiat redemption. No in-app purchases. Report bugs or confusing copy with screen and steps.

**What to Test:**

> Test the full flow as a guest and with your own account (Apple, Google or email OTP): marketplace browsing, profile and avatar, ES/EN and currency preferences, referrals, transaction history, Wallet/PBOX with Face ID, and Hermes. Verify there are no session errors, photo/notification permissions work, and report any crash or wrong copy.
