import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET);
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

export async function charge(amount) {
  return stripe.charges.create({ amount, currency: 'usd' });
}
