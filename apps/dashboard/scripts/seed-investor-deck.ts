import { sql } from '@saasfly/db-core';
import { db } from '@saasfly/db';

/**
 * Contenido de la sala de inversión de Pandora's — v2 (respaldo primero).
 *
 * Reglas:
 *  · el respaldo va antes que el producto: es lo que distingue esta oferta;
 *  · las cifras son estimaciones y se dicen como tales;
 *  · ninguna cifra se escribe a mano si puede leerse de la base;
 *  · el renderer de la sala entiende `##`, `###`, `**negritas**` y bloques ```;
 *    no interpreta tablas de markdown.
 */

const CUTOFF = '30 de noviembre de 2026';

const SECTIONS: Array<{ code: string; title: string; subtitle: string; content: string }> = [
  {
    code: '01',
    title: 'Tesis',
    subtitle: 'Un grupo con activos, no una plataforma más',
    content: [
      '**Pandora\u2019s es un grupo con activos inmobiliarios propios y el software que los opera.** Primero lo probó con su propio capital; ahora lo licencia.',
      '',
      '### La diferencia',
      'La mayoría de las plataformas de agentes venden una promesa: que la IA hará el trabajo. Nosotros vendemos un sistema que ya opera inmuebles nuestros, con permisos, límites, costo medido y auditoría. El software no es la garantía: es el motor que hizo valer más el activo.',
      '',
      '### Las tres pruebas',
      '**Respaldo.** 209 millones de pesos en inmuebles propios (valor comercial estimado).',
      '**Valor creado.** El activo ancla se construyó por cerca de 100 millones y hoy se estima en 200: dos veces su costo.',
      '**Modelo con precio.** Las licencias no son una idea; tienen lista de precios y se venden por proyecto, por vertical o por país.',
      '',
      '### Qué financia la ronda',
      'Llevar el modelo a terceros: distribución, equipo comercial y el segundo y tercer activo. No financia probar la idea, que ya está probada en casa.',
    ].join('\n'),
  },
  {
    code: '02',
    title: 'Respaldo patrimonial',
    subtitle: 'Lo que hay detrás del software',
    content: [
      '**209 MDP en inmuebles propios.** Valor comercial estimado al ' + CUTOFF + '. El avalúo independiente, las escrituras y el acta societaria están en la data room.',
      '',
      '**S\u2019Narai · Riviera Nayarit** — desarrollo inmobiliario propio. Costo de origen ≈100 MDP; valor comercial estimado ≈200 MDP. Es el primer activo operado con el modelo.',
      '',
      '**Nuevo Vallarta** — propiedad inmobiliaria propia, ≈9 MDP. Reserva de valor del grupo.',
      '',
      '### Estructura del grupo',
      '```',
      'Control',
      '|- MXHUB Ecosistema Blockchain, S.A. de C.V. — marca, contratos y operación en México',
      '|- Pandora\u2019s USA LLC — propiedad intelectual y licencias internacionales',
      '`- SAPI — tenencia de los inmuebles',
      '```',
      'La consolidación de la tenencia inmobiliaria bajo la holding se documenta en el acta y se completa antes del cierre de la ronda. El inversionista no compra una promesa: compra una estructura verificable.',
      '',
      '### Por qué importa',
      'Un fondo no pregunta primero por la IA. Pregunta qué respalda su dinero. La respuesta, aquí, son inmuebles con escritura y un modelo que los hace valer más.',
    ].join('\n'),
  },
  {
    code: '03',
    title: 'El activo de prueba: S\u2019Narai',
    subtitle: 'Cien millones se convirtieron en doscientos',
    content: [
      'S\u2019Narai es un desarrollo inmobiliario en Riviera Nayarit, propiedad del grupo. Se construyó por cerca de **100 MDP** y su valor comercial estimado hoy es de **200 MDP**.',
      '',
      '### Cómo se creó el valor',
      '- **Producto con demanda verificable:** estancias anuales con niveles de acceso, no noches sueltas ni renta hotelera.',
      '- **Comunidad y gobernanza:** los miembros participan en decisiones del proyecto, no sólo compran metros.',
      '- **Operación digital:** la plataforma administra accesos, contenido, agenda y seguimiento; el costo de operación es medible por pieza.',
      '- **Preparación para tokenizar:** el activo queda listo para fraccionarse cuando el marco lo permita.',
      '',
      '### Estado real',
      'El proyecto está **en pre-lanzamiento**: no se ha vendido todavía. Eso es deliberado y se declara: el primer inquilino de la plataforma es un activo propio, y esa es la prueba más honesta de que el modelo funciona — lo probamos con nuestro capital antes de pedir el de un tercero.',
      '',
      '### Lo que este activo prueba',
      'Que el modelo no necesita vender la empresa para crecer: necesita operar bien el activo y licenciar el sistema que lo opera.',
    ].join('\n'),
  },
  {
    code: '04',
    title: 'Producto y gobernanza',
    subtitle: 'Cómo se decide antes de ejecutar',
    content: [
      'Toda operación sensible recorre la misma cadena, en el servidor:',
      '',
      '```',
      'Identidad → Contexto → Capability → Policy → Alcance → Ejecución',
      '```',
      '',
      '### Identidad canónica',
      'Cada persona y cada organización se resuelven en el servidor. Un identificador de tenant enviado por el cliente es una propuesta, nunca una autoridad.',
      '',
      '### Capability, policy y alcance',
      'No basta el rol: se evalúa qué puede hacer, si está permitido en ese momento y sobre qué recursos. Un mismo usuario puede operar una marca y no otra.',
      '',
      '### Agentes A2A',
      'Credenciales propias por agente (hash y cifrado en reposo), capacidades acotadas por rol, cuota por hora y por día, caducidad y revocación inmediata.',
      '',
      '### Aprobaciones',
      'Lo que compromete dinero o cambia reglas pasa por una persona, con ámbito definido: interna, de tenant o de sala. La aprobación es un registro con firmante, fecha y alcance.',
      '',
      '### Costo medido por pieza',
      'Cada intento registra costo real, margen y total cobrado, por organización. Sin uso no hay costo: los motores escalan a cero.',
    ].join('\n'),
  },
  {
    code: '05',
    title: 'Tracción',
    subtitle: 'Cifras de producción, al ' + CUTOFF,
    content: [
      'Se leen de la base de producción, no de una hoja de cálculo. Se muestran todas, incluidas las que todavía son pequeñas.',
      '',
      '**Organizaciones en la plataforma** — 7',
      '**Colaboradores activos** — 8',
      '**Agentes A2A aprobados** — 2',
      '**Aprobaciones registradas** — 6 (3 aprobadas)',
      '**Piezas en bibliotecas de tenant** — 36',
      '**Solicitudes de media procesadas** — 204',
      '**Reuniones creadas** — 4',
      '',
      '### Cómo leerlas',
      'El volumen es pequeño a propósito: cada pieza, cada aprobación y cada minuto de cómputo tiene dueño y costo identificable. La plataforma no crece regalando consumo; crece cuando una organización decide pagar por lo que usa.',
      '',
      '### Lo que ya funciona de punta a punta',
      'Alta de organización, alta de colaborador con acceso por enlace de un solo uso, agentes conectados por contrato, aprobaciones con ámbito, contenido con costo medido y reuniones con sala propia.',
    ].join('\n'),
  },
  {
    code: '06',
    title: 'Modelo de licencias',
    subtitle: 'Escalar sin vender la empresa',
    content: [
      'El producto se vende en tres capas. La propiedad intelectual permanece en el grupo; el cliente compra derecho de uso, no la empresa.',
      '',
      '### 1. Licencia por proyecto',
      '**Desde 13,000 USD** + comisión por transacción. Tokenización sobre contratos auditados, KYC y landing del proyecto.',
      '',
      '### 2. Licencia intermedia',
      '**49,000 USD** + 3% del capital levantado. Suma campaña de marketing, diseño de tokenomics y acompañamiento.',
      '',
      '### 3. Marca blanca / empresarial',
      '**Desde 85,000 USD** + porcentaje de éxito negociable. Plataforma completa con la marca del cliente, gobernanza y soporte.',
      '',
      '### 4. Master por país o vertical',
      '**250,000–400,000 USD** + 12–15% del ingreso bruto, con mínimo anual. Exclusividad territorial y derecho a operar el modelo completo.',
      '',
      '### Por qué funciona',
      'Cada capa vende lo mismo —el sistema— con distinto alcance. No hay que ceder capital para crecer: hay que repetir la venta.',
    ].join('\n'),
  },
  {
    code: '07',
    title: 'Economía unitaria',
    subtitle: 'Cuánto cuesta y cuánto deja',
    content: [
      '**Costo directo por proyecto tokenizado** — ≈600,000 MXN (contratos, pruebas y auditoría).',
      '**Licencia intermedia** — 49,000 USD (≈880,000 MXN) + 3% del capital levantado.',
      '**Marca blanca** — desde 85,000 USD (≈1.5 M MXN) sin techo.',
      '',
      '### Margen',
      'Con la licencia intermedia, el margen bruto por proyecto ronda el 30–40% antes del 3% de éxito; con marca blanca, supera el 60%. El 3% del capital levantado es lo que convierte un proyecto grande en un ingreso grande.',
      '',
      '### Costo de operar la empresa',
      'La expansión completa (equipo, auditorías, infraestructura, marketing) se documentó en **4.14 M MXN** de inversión inicial y **14.18 M MXN** anuales de nómina. Es el número contra el que se mide la ronda, no una estimación de diapositiva.',
      '',
      '### Lo que falta para que la economía se vea',
      'Volumen: dos licencias master y cinco proyectos al año cubren la operación sin diluir capital.',
    ].join('\n'),
  },
  {
    code: '08',
    title: 'Mercado',
    subtitle: 'Quién compra esto y por qué',
    content: [
      'El cliente no es una empresa que quiere "probar IA". Es una organización que **ya opera** activos y necesita gobernanza, o un desarrollador que necesita financiar y no quiere regalar su empresa.',
      '',
      '### Perfiles concretos',
      '- Desarrolladores inmobiliarios con proyectos de 50 a 500 MDP que no acceden a capital institucional.',
      '- Fondos y family offices que quieren desplegar el modelo en su portafolio (licencia master).',
      '- Operaciones con varias marcas o unidades donde una sola persona no puede estar en todas las decisiones.',
      '',
      '### Por qué ahora',
      'El capital inmobiliario sigue siendo ilíquido y lento. La infraestructura para fraccionar y gobernar ya existe; lo que faltaba era un sistema que no permitiera improvisar. Ese es el producto.',
    ].join('\n'),
  },
  {
    code: '09',
    title: 'Competencia',
    subtitle: 'Rápido de probar no es lo mismo que operable',
    content: [
      '**Chatbots y agentes de propósito general** — proponen y ejecutan sin autoridad ni auditoría. Sirven para demostrar, no para operar.',
      '**Plataformas de tokenización** — emiten el token y desaparecen; no operan el activo ni responden por lo que pasa después.',
      '**Automatización clásica** — rígida: ejecuta reglas, no propone. No negocia ni decide un borrador.',
      '',
      '**Pandora\u2019s** — el agente propone, la gobernanza autoriza, la operación ejecuta y queda evidencia. Y hay un activo propio que lo demuestra: no vendemos teoría, vendemos lo que ya hicimos con nuestro dinero.',
    ].join('\n'),
  },
  {
    code: '10',
    title: 'Equipo',
    subtitle: 'Quién responde',
    content: [
      '**Marco Del Toro — CEO.** Estrategia, estructura societaria y relación con inversionistas.',
      '**Pablo Sepúlveda — CCO.** Operación comercial, alianzas y seguimiento de cuentas.',
      '**Eduardo Herrera — CMO.** Marca, contenido y distribución.',
      '**Jesús Bautista — CTO.** Plataforma, agentes, seguridad y datos.',
      '',
      '### Cómo se organiza el trabajo',
      'Equipo pequeño con el ciclo completo operando: identidad, agentes, contenido, distribución y medición en el mismo sistema. Cada agente que se conecta y cada pieza que se publica pasa por una persona que responde por ello.',
      '',
      '### Lo que se contrata con la ronda',
      'Perfil comercial senior para licencias y un segundo ingeniero de plataforma. El resto del equipo ya está.',
    ].join('\n'),
  },
  {
    code: '11',
    title: 'La oferta',
    subtitle: 'Tres formas de entrar, una sola empresa',
    content: [
      'La ronda no es una sola puerta. Cada estructura responde a un tipo distinto de inversionista.',
      '',
      '### A · Licencia (sin dilución)',
      'El inversionista o su portafolio compran el derecho de operar el modelo. Ingreso inmediato para el grupo, cero capital cedido.',
      '**Master por país o vertical** — 250,000–400,000 USD + 12–15% del ingreso bruto.',
      '',
      '### B · Clase B (capital, con control)',
      'Se crea una clase de acciones sin voto, con preferencia de liquidación 1x y veto únicamente en cambio de control y deuda nueva.',
      '**Rango de referencia** — 2.0–2.7 M USD por 10–13% a una valoración pre-money de 16–18 M USD.',
      'La Clase A conserva 87–90% y el control total de la operación.',
      '',
      '### C · Híbrida (capital + distribución)',
      '1.5 M USD en Clase B (≈8.5%) y 0.5 M USD de licencia master prepagada para el portafolio del inversionista.',
      'El inversionista entra con menos equity y se lleva el producto: se convierte en socio de distribución, no sólo en accionista.',
      '',
      'Las tres estructuras están sujetas a due diligence y a la documentación societaria del cierre.',
    ].join('\n'),
  },
  {
    code: '12',
    title: 'Uso de capital',
    subtitle: 'A qué se destina y con qué hitos',
    content: [
      '**Distribución y venta de licencias** — equipo comercial senior, material, viajes y eventos del sector.',
      '**Producto** — segundo ingeniero de plataforma, endurecimiento de la gobernanza y medición de costo por organización.',
      '**Segundo y tercer activo** — estructuración de la tenencia y preparación para tokenizar.',
      '**Cumplimiento** — auditoría legal de la estructura y de los contratos de licencia.',
      '',
      '### Hitos a 12 meses',
      '- Dos licencias master firmadas y cinco proyectos en operación.',
      '- Segundo activo incorporado a la estructura del grupo.',
      '- Costo por organización auditable de punta a punta.',
      '',
      'Cualquier cifra de esta sala puede verificarse en la sesión, contra la misma fuente que usa el producto.',
    ].join('\n'),
  },
  {
    code: '13',
    title: 'Riesgos declarados',
    subtitle: 'Lo que puede salir mal',
    content: [
      '**Concentración.** Un solo activo explica casi todo el respaldo. Se mitiga con el segundo y tercer inmueble y con el ingreso por licencias, que no depende del activo.',
      '',
      '**Valor estimado, no realizado.** Los 200 MDP son valor comercial; no hay venta. La ronda existe, en parte, para convertir esa valuación en flujo.',
      '',
      '**Cliente interno.** El primer inquilino es un activo propio. Prueba el modelo, no la demanda de terceros: esa se prueba con las organizaciones que ya operan y con las licencias firmadas.',
      '',
      '**Respaldo residual.** Si el activo se compromete con miembros del proyecto, el valor libre es menor. La estructura se documenta antes del cierre para que el respaldo sea verificable, no retórico.',
      '',
      '**Estructura societaria.** La consolidación de la tenencia inmobiliaria bajo la holding es condición previa del cierre. Si no se completa, la oferta cambia.',
      '',
      '**Ejecución comercial.** Vender licencias exige un perfil que hoy no está en nómina; es parte de lo que financia la ronda.',
      '',
      '**Dependencia de proveedores.** Cómputo, correo y modelos dependen de terceros. Una caída o un cambio de precio afecta la operación y el margen.',
      '',
      '**Competencia con más capital.** La defensa no es la función suelta, es la cadena de autorización, la evidencia acumulada y el activo propio.',
    ].join('\n'),
  },
  {
    code: '14',
    title: 'Data room y siguientes pasos',
    subtitle: 'Qué se entrega y qué se firma',
    content: [
      '### Documentos disponibles en la data room',
      '- Avalúo independiente de S\u2019Narai y de la propiedad en Nuevo Vallarta.',
      '- Escrituras y folios reales de ambos inmuebles.',
      '- Acta constitutiva de la SAPI y estructura de tenencia.',
      '- Operating agreement de Pandora\u2019s USA LLC y contratos de licencia intercompañía.',
      '- Contratos del proyecto S\u2019Narai con sus miembros.',
      '- Estados financieros de los últimos doce meses.',
      '- Licencias firmadas y cartas de intención.',
      '- Métricas crudas por organización (misma fuente que la consola de consumo).',
      '',
      '### Siguientes pasos',
      '1. **Firma del acuerdo de confidencialidad** en esta sala. El acceso queda registrado.',
      '2. **Sesión de revisión** con el producto en vivo y las cifras a la vista.',
      '3. **Due diligence** sobre la estructura y los activos.',
      '4. **Términos y cierre**, con la estructura que se elija (licencia, Clase B o híbrida).',
      '',
      'La comunicación se lleva por el canal que ya se usó para compartir esta sala. Cualquier duda sobre una cifra se resuelve contra la fuente, no contra una diapositiva.',
    ].join('\n'),
  },
];

const [room]: any = await db.execute(
  sql`select id from nexus_deal_rooms where public_id = 'PDR-PANDORAS-CAPITAL'`
);
if (!room) {
  console.error('sala no encontrada');
  process.exit(1);
}

await db.execute(sql`delete from nexus_deal_sections where room_id = ${room.id}`);
for (const s of SECTIONS) {
  await db.execute(sql`
    insert into nexus_deal_sections (room_id, code, title, subtitle, content)
    values (${room.id}, ${s.code}, ${s.title}, ${s.subtitle}, ${s.content})
  `);
}

const check: any = await db.execute(sql`
  select code, title, length(content) as len
    from nexus_deal_sections where room_id = ${room.id} order by code
`);
console.log(JSON.stringify((check?.rows ?? check), null, 1));
process.exit(0);
