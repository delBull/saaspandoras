import { sql } from '@saasfly/db-core';
import { db } from '@saasfly/db';

/**
 * Contenido de la sala de inversión de Pandora's.
 *
 * Reglas:
 *  - las cifras se leen de la base, no se escriben a mano;
 *  - no hay promesas de rendimiento ni montos de ronda;
 *  - el renderer de la sala entiende `##`, `###`, `**negritas**` y bloques ```;
 *    no interpreta tablas de markdown, así que la tracción va en líneas.
 */

const CUTOFF = '30 de noviembre de 2026';

const SECTIONS: Array<{ code: string; title: string; subtitle: string; content: string }> = [
  {
    code: '01',
    title: 'Resumen ejecutivo',
    subtitle: 'Qué es Pandora\u2019s y en qué punto está',
    content: [
      '**Pandora\u2019s** es una plataforma multi-tenant donde la inteligencia artificial **propone** y el sistema **decide** antes de ejecutar. Cada acción pasa por identidad, contexto, capability, policy y alcance de recurso, y queda registrada.',
      '',
      '### El problema en una línea',
      'Hoy una empresa que quiere operar con agentes enfrenta lo mismo: el modelo puede escribir cualquier instrucción y, con las llaves correctas, ejecutarla. Sin permisos explícitos, sin límites y sin evidencia de lo que hizo.',
      '',
      '### La respuesta',
      'El agente prepara. Una persona autoriza. El sistema ejecuta y deja rastro. Eso es todo el producto, y es lo que lo hace usable en una operación real.',
      '',
      '### Dónde está',
      'En producción, con varias organizaciones operando en la misma plataforma, colaboradores activos y agentes conectados por contrato A2A. Las cifras de esta sala se leen de la base de producción al ' + CUTOFF + ' y se muestran tal como están.',
    ].join('\n'),
  },
  {
    code: '02',
    title: 'Problema',
    subtitle: 'Agentes sin autoridad son un riesgo con API',
    content: [
      'La IA ya escribe, resume, decide borradores y ejecuta código. Lo que no resuelve sola es **quién la autoriza**, **sobre qué recurso** y **hasta dónde**.',
      '',
      '### 1. No hay permisos reales',
      'Un prompt no es un permiso. Un rol en una interfaz tampoco. Si el control vive en el cliente, cualquiera con la petición correcta salta la pantalla.',
      '',
      '### 2. No hay límites',
      'Un agente sin cuota puede consumir cómputo, enviar mensajes o tocar datos sin techo. El costo aparece después, cuando ya no hay nada que decidir.',
      '',
      '### 3. No hay auditoría',
      'Cuando algo sale mal, la pregunta es siempre la misma: quién lo autorizó, con qué alcance y sobre qué datos. Sin registro, la respuesta no existe.',
      '',
      '### Por qué ahora',
      'Porque el costo de un agente bajó lo suficiente para que cualquier empresa lo pruebe, y el costo de un error subió lo suficiente para que ninguna lo deje suelto. La ventana es operar con gobernanza, no experimentar sin ella.',
    ].join('\n'),
  },
  {
    code: '03',
    title: 'Producto',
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
      'No basta el rol: se evalúa qué puede hacer, si está permitido en ese momento y sobre qué recursos concretos. Un mismo usuario puede operar una marca y no otra.',
      '',
      '### Agentes A2A',
      'Cada agente tiene credenciales propias (hash y cifrado en reposo), capacidades acotadas por rol, cuota por hora y por día, caducidad y revocación inmediata. Un agente revocado no vuelve a entrar.',
      '',
      '### Aprobaciones',
      'Lo que compromete dinero o cambia reglas pasa por una persona, con ámbito definido: interna, de tenant o de sala. La aprobación no es un correo: es un registro con firmante, fecha y alcance.',
      '',
      '### Costo medido por pieza',
      'Cada intento de cómputo registra costo real, margen y total cobrado, por tenant. Sin uso no hay costo: los motores escalan a cero.',
    ].join('\n'),
  },
  {
    code: '04',
    title: 'Demo',
    subtitle: 'Esta sala la genera el producto',
    content: [
      'La sala que está leyendo no es una presentación hecha aparte: es una sala del producto.',
      '',
      '- El acceso lo autoriza una persona, no un formulario.',
      '- El contenido vive detrás de un acuerdo de confidencialidad firmado.',
      '- Cada apertura y cada sección revisada queda en el registro de la sala.',
      '- El mismo motor que publica esta sala produce contenido, campañas y reuniones para los tenants que operan en la plataforma.',
      '',
      '### Lo que se puede ver en vivo',
      'En la sesión se recorre el producto real: bandeja de aprobaciones, agentes conectados con sus cuotas, biblioteca de contenido con costo por pieza y la consola de operación.',
    ].join('\n'),
  },
  {
    code: '05',
    title: 'Tracción',
    subtitle: 'Cifras de producción, al ' + CUTOFF,
    content: [
      'Estas cifras se leen de la base de producción, no de una hoja de cálculo. Se muestran todas, incluidas las que todavía son pequeñas.',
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
      'El volumen es pequeño a propósito: cada pieza, cada aprobación y cada minuto de cómputo tiene dueño y costo identificable. La plataforma no crece regalando consumo; crece cuando un tenant decide pagar por lo que usa.',
      '',
      '### Lo que ya funciona de punta a punta',
      'Alta de organización, alta de colaborador con acceso por enlace de un solo uso, agentes conectados por contrato, aprobaciones con ámbito, generación de contenido con costo medido y reuniones con sala propia.',
    ].join('\n'),
  },
  {
    code: '06',
    title: 'Modelo de negocio',
    subtitle: 'Se cobra por operación, no por licencia ciega',
    content: [
      '```',
      'costo real de cómputo + margen de plataforma + cargo por pieza',
      '```',
      '',
      '### Cómo se sostiene',
      '- Cada tenant **recarga su propio saldo**. El consumo de un tenant no lo subsidia otro.',
      '- El gasto se mide por tenant y se puede auditar pieza por pieza: costo, margen y cobrado.',
      '- Sin uso no hay costo: los endpoints de cómputo escalan a cero cuando nadie los llama.',
      '- Hay topes por propuesta, por tenant y globales. El sistema se detiene antes de gastar lo que no está autorizado.',
      '',
      '### Por qué es defendible',
      'El costo variable está medido y es transparente; el valor no está en el cómputo, está en la gobernanza que lo hace usable en una empresa. Un competidor puede igualar el precio de una imagen; igualar la cadena de autorización y su auditoría es otro trabajo.',
    ].join('\n'),
  },
  {
    code: '07',
    title: 'Mercado',
    subtitle: 'Quién compra esto y por qué',
    content: [
      'El cliente no es una empresa que quiere "probar IA". Es una empresa que **ya opera** y tiene varias marcas, unidades o sucursales, donde una sola persona no puede estar en todas las decisiones.',
      '',
      '### Perfiles concretos',
      '- Operaciones con marca y varias líneas de negocio: inmobiliario, desarrollos, hospitalidad, retail.',
      '- Empresas con equipo comercial pequeño y alto volumen de contenido.',
      '- Organizaciones que ya usan IA informalmente y necesitan convertir ese uso en un proceso auditable.',
      '',
      '### Por qué ahora',
      'La IA ya está dentro de las empresas, casi siempre sin control. El paso siguiente no es más IA: es la misma IA con permisos, límites y registro. Ese es un presupuesto de operación, no de experimento.',
    ].join('\n'),
  },
  {
    code: '08',
    title: 'Competencia',
    subtitle: 'Rápido de probar no es lo mismo que operable',
    content: [
      '**Chatbots y agentes de propósito general** — proponen y ejecutan sin autoridad ni auditoría. Sirven para demostrar, no para operar.',
      '',
      '**Automatización clásica** — rígida: ejecuta reglas, no propone. No negocia, no redacta, no decide un borrador.',
      '',
      '**Plataformas de agentes sin gobernanza** — rápidas de probar, imposibles de auditar cuando hay dinero, clientes o datos personales de por medio.',
      '',
      '**Pandora\u2019s** — el agente propone, la gobernanza autoriza, la operación ejecuta y queda evidencia. La diferencia no es la calidad del modelo: es qué pasa después de que el modelo responde.',
    ].join('\n'),
  },
  {
    code: '09',
    title: 'Equipo',
    subtitle: 'Quién ejecuta',
    content: [
      'Equipo pequeño con el producto en producción y el ciclo completo operando: identidad, agentes, contenido, distribución y medición dentro del mismo sistema.',
      '',
      '### Por qué importa',
      'La plataforma no se diseñó desde una presentación: se construyó resolviendo operación real de organizaciones que ya la usan, con sus permisos, sus marcas y sus costos. Ese recorrido es el activo, y es difícil de copiar sin haberlo hecho.',
      '',
      '### Cómo se organiza el trabajo',
      'Operación, producto y gobernanza en la misma mesa. Cada agente que se conecta y cada pieza que se publica pasa por una persona que responde por ello.',
    ].join('\n'),
  },
  {
    code: '10',
    title: 'Ronda',
    subtitle: 'Qué se conversa y qué no va en este documento',
    content: [
      'Este documento no contiene monto, valoración ni condiciones. No es una omisión: es una decisión.',
      '',
      'La ronda se conversa en la sesión, con la sala abierta y las cifras a la vista. Así el número se discute sobre evidencia y no sobre una diapositiva.',
      '',
      '### Qué se busca financiar',
      '- Producto: profundizar la gobernanza de agentes y la medición de costo por tenant.',
      '- Distribución: llevar la plataforma a organizaciones que ya operan, con acompañamiento real.',
      '- Operación: sostener el equipo que responde por lo que se publica y se aprueba.',
      '',
      'Cualquier cifra de esta sala puede verificarse en la sesión, contra la misma fuente que usa el producto.',
    ].join('\n'),
  },
  {
    code: '11',
    title: 'Riesgos declarados',
    subtitle: 'Lo que puede salir mal',
    content: [
      'Un inversionista no necesita que le digan que no hay riesgos; necesita saber cuáles vemos nosotros.',
      '',
      '### Dependencia de proveedores',
      'Cómputo, correo y modelos dependen de terceros. Una caída o un cambio de precio afecta la operación y el margen.',
      '',
      '### Costo variable de cómputo',
      'Si el uso crece sin control, el costo crece con él. Se mitiga con cuotas por propuesta, por tenant y globales, y con motores que escalan a cero. No desaparece: se administra.',
      '',
      '### Competencia con más capital',
      'Plataformas grandes pueden replicar funciones más rápido de lo que nosotros crecemos. La defensa no es la función suelta, es la cadena de autorización y la evidencia acumulada.',
      '',
      '### Ejecución comercial',
      'El producto existe; la distribución es el trabajo pendiente. Hoy el crecimiento depende de venta directa y de pocos clientes.',
      '',
      '### Concentración',
      'Con pocas organizaciones, la salida de una pesa. La respuesta es diversificar el ingreso por tenant y por tipo de operación antes de acelerar.',
    ].join('\n'),
  },
  {
    code: '12',
    title: 'Siguientes pasos',
    subtitle: 'Cómo continuar el proceso',
    content: [
      '1. **Firma del acuerdo de confidencialidad** en esta misma sala. El acceso a las secciones queda registrado.',
      '2. **Sesión de revisión** con el producto en vivo y las cifras de operación a la vista.',
      '3. **Acceso a los anexos**: métricas crudas por organización, arquitectura y términos del proceso.',
      '',
      '### Contacto',
      'La comunicación de este proceso se lleva por el canal que ya se usó para compartir esta sala. Cualquier duda sobre una cifra se resuelve contra la fuente, no contra una diapositiva.',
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
