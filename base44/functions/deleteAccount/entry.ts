import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const db = base44.asServiceRole;
    const email = user.email;
    const cleared = [];

    const wipe = async (label, name, filter) => {
      try {
        await db.entities[name].deleteMany(filter);
        cleared.push(label);
      } catch (e) {
        // leave the record if this entity cannot be cleared
      }
    };

    await wipe('family', 'FamilyMember', { user_email: email });
    await wipe('notifications', 'Notification', { user_email: email });
    await wipe('support tickets', 'SupportTicket', { member_email: email });
    await wipe('verification tokens', 'VerificationToken', { member_email: email });
    await wipe('care orders', 'CareOrder', { member_email: email });
    await wipe('health payment account', 'HealthPaymentAccount', { member_email: email });
    await wipe('member profile', 'Member', { user_email: email });
    await wipe('provider profile', 'Provider', { user_email: email });
    await wipe('agent profile', 'CommunityAgent', { user_email: email });

    const closed = await db.entities.User.update(user.id, {
      disabled: true,
      disabled_reason: 'Deleted by the member from the app',
    }).catch(() => null);

    await db.entities.AuditEvent.create({
      actor_email: email,
      actor_name: user.full_name || email,
      actor_role: 'member',
      action: 'account.deleted',
      entity: 'User',
      entity_id: user.id,
      details: `Self-service deletion. Cleared: ${cleared.join(', ') || 'none'}. Account disabled: ${closed ? 'yes' : 'no'}. Financial receipts are kept for audit.`,
      severity: 'critical',
    }).catch(() => null);

    return Response.json({ deleted: true, cleared, disabled: !!closed });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}