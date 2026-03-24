const Stripe = require("stripe");
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

/**
 * Cancel a user's Stripe subscription if active.
 * Returns { canceled, subscriptionId, error }
 */
const cancelStripeSubscription = async (user) => {
  const subscriptionId = user?.subscription?.subscriptionId;
  const status = user?.subscription?.status;

  if (!subscriptionId || status === "canceled") {
    return { canceled: false, subscriptionId: null, error: null };
  }

  try {
    await stripe.subscriptions.cancel(subscriptionId);
    return { canceled: true, subscriptionId, error: null };
  } catch (err) {
    console.error("Stripe subscription cancel failed:", err.message);
    return { canceled: false, subscriptionId, error: err.message };
  }
};

module.exports = cancelStripeSubscription;
