import { validateAdminSession } from '@/lib/admin-auth';
import { NextResponse } from 'next/server';

export async function GET(request: Request, context: { params: Promise<{ tenantId: string }> }) {
    const admin = await validateAdminSession(request.headers);
    if (!admin.session) return admin.errorResponse ?? NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    return NextResponse.json({
        priorityMatrix: [
            { level: 'HIGH', category: 'Security' },
            { level: 'MEDIUM', category: 'Compliance' },
            { level: 'LOW', category: 'Conversation' }
        ],
        conflictResolutions: [
            { conflict: 'Security vs Conversation', winner: 'Security' }
        ],
        activeRules: [
            'Deny execution if risk_score > 0.8',
            'Enforce rate limit of 10 msgs / min'
        ]
    });
}
