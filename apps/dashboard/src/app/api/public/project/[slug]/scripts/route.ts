import { NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { projects } from '@saasfly/db/schema';
import { eq } from "@saasfly/db-core";

export async function GET(
  req: Request,
  props: { params: Promise<{ slug: string }> }
) {
  try {
    const params = await props.params;
    const { slug } = params;

    const projectList = await db.select().from(projects).where(eq(projects.slug, slug)).limit(1);
    
    if (!projectList.length) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const scripts = [
      {
        id: "script_1",
        title: "Primer Contacto (Generando Interés)",
        script: "Hola [Nombre], estoy compartiendo información de un proyecto inmobiliario en Riviera Nayarit con Títulos de Propiedad. La documentación, el modelo de participación y las condiciones se revisan en una sesión con el equipo. ¿Tienes 5 minutos esta semana para enviarte la ficha y que la revises?",
        category: "contact"
      },
      {
        id: "script_2",
        title: "Manejo de la pregunta '¿Es Crypto?'",
        script: "Excelente pregunta. La tecnología funciona como infraestructura de trazabilidad y evidencia, pero la participación se apoya en un activo inmobiliario real y en el contrato correspondiente. La documentación se revisa en el Data Room institucional.",
        category: "objection"
      },
      {
        id: "script_3",
        title: "Seguimiento / 'Déjame pensarlo'",
        script: "Perfecto [Nombre]. No hay ninguna prisa. Te recomiendo revisar la documentación del proyecto con calma: estructura legal, operación, riesgos y reglas de salida. Te dejo el acceso aquí: [TU LINK DE PARTNER]. Escríbeme cuando lo leas si tienes alguna duda.",
        category: "followup"
      }
    ];

    return NextResponse.json({
      scripts,
      success: true
    });
  } catch (error) {
    console.error('Error fetching scripts:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
