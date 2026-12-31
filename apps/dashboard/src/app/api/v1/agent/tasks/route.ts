import { NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { eq, and, desc, gte } from "@saasfly/db-core";
import { nexusTasks, nexusCollaborators } from '@saasfly/db/schema';
import {
  authenticateAgent,
  toNexusStatus,
  formatSofiaTask,
  type SofiaTaskPayload,
  type FormattedSofiaTask,
  type NexusTaskRow,
} from '@/lib/nexus/agent-tasks';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 1. GET /api/v1/agent/tasks
 * Query params: ?status=&project=&updated_since=
 * Returns: { tasks: [...], cursor: null }
 */
export async function GET(req: Request) {
  try {
    const auth = await authenticateAgent(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get('status');
    const updatedSinceParam = searchParams.get('updated_since');

    const conditions = [eq(nexusTasks.canonicalOrgId, auth.canonicalOrgId)];

    if (statusParam) {
      conditions.push(eq(nexusTasks.status, toNexusStatus(statusParam)));
    }

    if (updatedSinceParam) {
      const sinceDate = new Date(updatedSinceParam);
      if (!isNaN(sinceDate.getTime())) {
        conditions.push(gte(nexusTasks.updatedAt, sinceDate));
      }
    }

    const tasksQuery = await db
      .select({
        task: nexusTasks,
        assignee: nexusCollaborators,
      })
      .from(nexusTasks)
      .leftJoin(nexusCollaborators, eq(nexusTasks.assigneeCollaboratorId, nexusCollaborators.id))
      .where(and(...conditions))
      .orderBy(desc(nexusTasks.updatedAt));

    const tasks = tasksQuery.map((row) => formatSofiaTask(row.task as unknown as NexusTaskRow, row.assignee?.name));

    return NextResponse.json({
      tasks,
      cursor: null,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    console.error('[AgentTasks GET] Error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * 2. POST /api/v1/agent/tasks
 * Body: { title, priority, status, assignee, nextAction, dueDate, sourceRef }
 * Returns: 201 Created with { id, ... }
 */
export async function POST(req: Request) {
  try {
    const auth = await authenticateAgent(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = (await req.json()) as SofiaTaskPayload;
    const { title, priority, status, nextAction, dueDate, sourceRef } = body;

    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }

    const now = new Date();
    const internalStatus = toNexusStatus(status);
    const parsedPriority = (priority ?? 'NORMAL').toUpperCase();

    // Check if task with sourceRef already exists to enforce idempotency
    if (sourceRef) {
      const [existing] = await db
        .select()
        .from(nexusTasks)
        .where(and(eq(nexusTasks.canonicalOrgId, auth.canonicalOrgId), eq(nexusTasks.sourceRef, sourceRef)))
        .limit(1);

      if (existing) {
        return NextResponse.json(formatSofiaTask(existing as unknown as NexusTaskRow), { status: 200 });
      }
    }

    const priorityValue = ['P1', 'HIGH', 'URGENT'].includes(parsedPriority)
      ? 'HIGH'
      : (['P2', 'MEDIUM'].includes(parsedPriority) ? 'MEDIUM' : 'NORMAL');

    const [created] = await db
      .insert(nexusTasks)
      .values({
        canonicalOrgId: auth.canonicalOrgId,
        title: title.trim(),
        description: nextAction ?? null,
        priority: priorityValue,
        visibility: 'TEAM_VISIBLE',
        status: internalStatus,
        createdBy: auth.collaboratorId,
        assigneeCollaboratorId: auth.collaboratorId,
        dueDate: dueDate ? new Date(dueDate) : null,
        sourceRef: sourceRef ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (!created) {
      return NextResponse.json({ error: 'Failed to create task' }, { status: 500 });
    }

    return NextResponse.json(formatSofiaTask(created as unknown as NexusTaskRow), { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    console.error('[AgentTasks POST] Error:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
