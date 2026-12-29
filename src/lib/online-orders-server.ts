import {createAdminClient} from '@/lib/supabase/admin';

/**
 * Marks an online order as paid (server-only, uses the service role).
 * Shared by the checkout verification action and the Razorpay webhook.
 * Idempotent on the gateway payment id.
 */
export async function markOnlineOrderPaid(
  order: {id: string; order_number: string; total: number; branch_id: string},
  gatewayPaymentId: string,
  auditAction: string,
): Promise<void> {
  const admin = createAdminClient();
  const {data: existing} = await admin
    .from('payments')
    .select('id')
    .eq('order_id', order.id)
    .eq('transaction_ref', gatewayPaymentId)
    .maybeSingle();
  if (!existing) {
    const {error: payErr} = await admin.from('payments').insert({
      order_id: order.id,
      branch_id: order.branch_id,
      amount: Number(order.total),
      method: 'online',
      status: 'paid',
      transaction_ref: gatewayPaymentId,
      created_by: null,
    });
    if (payErr) throw new Error(payErr.message);
  }
  const {error: updErr} = await admin
    .from('orders')
    .update({payment_status: 'paid', gateway: 'razorpay', gateway_payment_id: gatewayPaymentId})
    .eq('id', order.id)
    .eq('payment_status', 'unpaid');
  if (updErr) throw new Error(updErr.message);

  await admin.from('audit_logs').insert({
    branch_id: order.branch_id,
    actor_id: null,
    action: auditAction,
    entity_type: 'order',
    entity_id: order.id,
    details: {payment_id: gatewayPaymentId, order_number: order.order_number, amount: Number(order.total)},
  });
}
