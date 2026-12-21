import { sql } from '@saasfly/db-core';
import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { getAuth, isAdmin } from '@saasfly/auth-sdk';

/**
 * Estadísticas de las sesiones históricas de WhatsApp (solo lectura).
 * El router de flujos antiguos fue retirado; esto conserva la vista de
 * administración sobre sesiones ya existentes en `whatsapp_sessions`.
 */
async function getSimpleFlowStats(): Promise<any[]> {
  try {
    return (await sql`
      SELECT
        flow_type,
        COUNT(*) as total_sessions,
        COUNT(CASE WHEN is_active = true THEN 1 END) as active_sessions
      FROM whatsapp_sessions
      GROUP BY flow_type
      ORDER BY total_sessions DESC
    `) as unknown as any[];
  } catch (error) {
    console.error('Error obteniendo estadísticas simples:', error);
    return [];
  }
}

// PATCH endpoint para actualizar status de leads
export async function PATCH(request: Request) {
  try {
    // Admin auth check
    const { session } = await getAuth(await headers());
    if (!session?.address || !await isAdmin(session.address)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { leadId, status } = await request.json();

    if (!leadId || !status) {
      return NextResponse.json({ error: 'leadId y status son requeridos' }, { status: 400 });
    }

    // Actualizar el status en la base de datos del nuevo sistema
    // El leadId es el session_id del nuevo sistema

    // Si el status es 'completed' o 'rejected', desactivar la sesión
    if (status === 'completed' || status === 'rejected') {
      await sql`
        UPDATE whatsapp_sessions 
        SET state = jsonb_set(state, '{status}', ${JSON.stringify(status)}),
            is_active = false,
            updated_at = now()
        WHERE id = ${leadId}
      `;
    } else {
      await sql`
        UPDATE whatsapp_sessions 
        SET state = jsonb_set(state, '{status}', ${JSON.stringify(status)}),
            updated_at = now()
        WHERE id = ${leadId}
      `;
    }

    return NextResponse.json({ success: true, message: 'Status actualizado correctamente' });
  } catch (error) {
    console.error('Error updating lead status:', error);
    return NextResponse.json({ error: 'Error actualizando status' }, { status: 500 });
  }
}

// IMPORTANT: ALL ADMINS SHOULD SEE ALL WA LEADS globally
export async function GET(request: Request) {
  try {
    // Admin auth check - TUDOS los admins ven TODOS los leads
    const { session } = await getAuth(await headers());
    if (!session?.address || !await isAdmin(session.address)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    // Debug logging for admin visibility - ALL ADMINS SEE ALL WA LEADS
    console.log(`🔍 [WA-LEADS] Admin ${session.address} accessing ALL WA leads globally`);

    // El resto del código...
    console.log('📊 Fetching simplified WhatsApp data...');

    // Usar el nuevo sistema simplificado para estadísticas
    const flowStats = await getSimpleFlowStats();

    // Obtener leads activos con información simplificada
    const sessionsQuery = await sql`
      SELECT
        s.id,
        s.user_id,
        s.flow_type,
        s.current_step,
        s.is_active,
        s.started_at,
        s.updated_at,
        s.state->>'status' as internal_status,

        -- User info
        u.phone as user_phone,
        u.name as user_name,
        u.priority_level,

        -- Latest message
        (
          SELECT m.body 
          FROM whatsapp_messages m 
          WHERE m.session_id = s.id 
          ORDER BY m.timestamp DESC 
          LIMIT 1
        ) as last_message,
        
        (
          SELECT m.timestamp 
          FROM whatsapp_messages m 
          WHERE m.session_id = s.id 
          ORDER BY m.timestamp DESC 
          LIMIT 1
        ) as last_message_at

      FROM whatsapp_sessions s
      JOIN whatsapp_users u ON s.user_id = u.id
      WHERE s.is_active = true OR (s.updated_at > now() - interval '30 days')
      ORDER BY s.updated_at DESC
    ` as any;

    // Transformar datos al formato esperado por el admin
    const leads = sessionsQuery.map((session: any) => ({
      id: session.id,
      user_phone: session.user_phone,
      flow_type: session.flow_type,
      priority_level: session.priority_level,
      // Map internal_status (from json) or fallback to 'pending' if active, 'completed' if inactive
      status: session.internal_status || (session.is_active ? 'pending' : 'completed'),
      current_step: session.current_step || 0,
      applicant_name: session.user_name || null,
      last_message: session.last_message || null,
      session_started_at: session.started_at,
      updated_at: session.updated_at,
      last_message_at: session.last_message_at,
    }));

    // Calcular estadísticas simplificadas basadas en el nuevo sistema
    const simplifiedStats = {
      total: leads.length,
      active: leads.filter((l: any) => l.status === 'active').length,

      // Estadísticas por flujo independiente
      eight_q: {
        total: flowStats.find((s: any) => s.flow_type === 'eight_q')?.total_sessions || 0,
        pending: leads.filter((l: any) => l.flow_type === 'eight_q' && l.status === 'pending').length,
        approved: leads.filter((l: any) => l.flow_type === 'eight_q' && l.status === 'approved').length,
        completed: leads.filter((l: any) => l.flow_type === 'eight_q' && l.status === 'completed').length,
      },

      utility: {
        total: flowStats.find((s: any) => s.flow_type === 'utility')?.total_sessions || 0,
        pending: leads.filter((l: any) => l.flow_type === 'utility' && l.status === 'pending').length,
        approved: leads.filter((l: any) => l.flow_type === 'utility' && l.status === 'approved').length,
      },

      high_ticket: {
        total: flowStats.find((s: any) => s.flow_type === 'high_ticket')?.total_sessions || 0,
        contacted: leads.filter((l: any) => l.flow_type === 'high_ticket' && ['approved', 'completed'].includes(l.status)).length,
        scheduled: leads.filter((l: any) => l.flow_type === 'high_ticket' && l.status === 'completed').length,
      },

      support: {
        total: flowStats.find((s: any) => s.flow_type === 'support')?.total_sessions || 0,
        escalated: leads.filter((l: any) => l.flow_type === 'support' && l.status === 'pending').length,
        resolved: leads.filter((l: any) => l.flow_type === 'support' && ['approved', 'completed'].includes(l.status)).length,
      },

      human: {
        total: flowStats.find((s: any) => s.flow_type === 'human')?.total_sessions || 0,
        active: leads.filter((l: any) => l.flow_type === 'human' && l.status === 'pending').length,
        resolved: leads.filter((l: any) => l.flow_type === 'human' && ['approved', 'completed'].includes(l.status)).length,
      },

      protocol_application: {
        total: flowStats.find(s => s.flow_type === 'protocol_application')?.total_sessions || 0,
        active: flowStats.find(s => s.flow_type === 'protocol_application')?.active_sessions || 0,
      }
    };

    console.log(`✅ Simplified WhatsApp data: ${leads.length} leads, ${simplifiedStats.active} active conversations`);

    return NextResponse.json({
      success: true,
      leads,
      stats: simplifiedStats,
      flow_stats: flowStats, // Agregar estadísticas detalladas por flujo
      timestamp: new Date().toISOString(),
      system_version: '4.0-simple',
      cached: false,
    });


  } catch (error) {
    // 🔥 Detailed Error Logging for Staging Debugging
    console.error('❌ [CRITICAL] Error fetching simplified WhatsApp data:', error);
    if (error instanceof Error) {
      console.error('Stack:', error.stack);
      console.error('Message:', error.message);
    }

    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch simplified WhatsApp data',
        details: error instanceof Error ? error.message : String(error),
        leads: [],
        stats: {
          total: 0,
          active: 0,
          eight_q: { total: 0, pending: 0, approved: 0, completed: 0 },
          utility: { total: 0, pending: 0, approved: 0 },
          high_ticket: { total: 0, scheduled: 0, contacted: 0 },
          support: { total: 0, escalated: 0, resolved: 0 },
          human: { total: 0, active: 0, resolved: 0 },
          protocol_application: { total: 0, active: 0, resolved: 0 },
        },
        flow_stats: [],
        timestamp: new Date().toISOString(),
        system_version: '4.0-simple',
      },
      { status: 500 }
    );
  }
}
