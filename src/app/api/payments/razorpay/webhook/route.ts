import {NextResponse} from 'next/server';
import {isAdminConfigured} from '@/lib/supabase/config';
import {createAdminClient} from '@/lib/supabase/admin';
import {isRazorpayWebhookConfigured, verifyWebhookSignature} from '@/lib/razorpay';
import {markOnlineOrderPaid} from '@/lib/online-orders-server';

export const dynamic = 'force-dynamic';

interface RazorpayWebhookBody {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        status?: string;
      };
    };
  };
}

/**
 * Razorpay webhook backup: marks the online order paid even if the customer
 * closed the browser before the checkout handler ran.
 * Configure the webhook URL in the Razorpay dashboard as:
 *   https://<your-site>/api/payments/razorpay/webhook  (event: payment.captured)
 */
export async function POST(request: Request) {
  if (!isRazorpayWebhookConfigured() || !isAdminConfigured()) {
    return NextResponse.json({error: 'Webhook is not configured.'}, {status: 503});
  }

  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature') ?? '';
  if (!verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({error: 'Invalid signature.'}, {status: 400});
  }

  let body: RazorpayWebhookBody;
  try {
    body = JSON.parse(rawBody) as RazorpayWebhookBody;
  } catch {
    return NextResponse.json({error: 'Invalid JSON.'}, {status: 400});
  }

  const event = body.event ?? '';
  const entity = body.payload?.payment?.entity;
  if (event !== 'payment.captured' && event !== 'order.paid') {
    return NextResponse.json({received: true, ignored: event});
  }
  const gatewayOrderId = entity?.order_id;
  const paymentId = entity?.id;
  if (!gatewayOrderId || !paymentId) {
    return NextResponse.json({received: true, ignored: 'missing payment entity'});
  }

  try {
    const admin = createAdminClient();
    const {data, error} = await admin
      .from('orders')
      .select('id, order_number, total, status, payment_status, channel, branch_id, gateway_order_id')
      .eq('gateway_order_id', gatewayOrderId)
      .maybeSingle();
    if (error) {
      console.error('Webhook order lookup failed', error.message);
      return NextResponse.json({error: 'Lookup failed.'}, {status: 500});
    }
    const order = data as {
      id: string;
      order_number: string;
      total: number;
      status: string;
      payment_status: string;
      channel: string;
      branch_id: string;
    } | null;
    if (!order) {
      return NextResponse.json({received: true, matched: false});
    }
    if (order.payment_status === 'paid' || order.status === 'cancelled') {
      return NextResponse.json({received: true, alreadyHandled: true});
    }
    await markOnlineOrderPaid(order, paymentId, 'order.online_payment_webhook');
    return NextResponse.json({received: true, matched: true});
  } catch (err) {
    console.error('Razorpay webhook failed', err);
    return NextResponse.json({error: 'Webhook processing failed.'}, {status: 500});
  }
}
