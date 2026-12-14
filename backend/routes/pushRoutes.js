const express = require("express");
const webpush = require("web-push");
const router = express.Router();

// Configure web-push with VAPID keys
webpush.setVapidDetails(
  process.env.VAPID_SUBJECT,
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);

// In-memory store for push subscriptions (replace with DB in production)
const pushSubscriptions = new Set();

// GET VAPID public key
router.get("/vapid-key", (_req, res) => {
  res.json({ publicKey: process.env.VAPID_PUBLIC_KEY });
});

// Subscribe to push notifications
router.post("/subscribe", async (req, res) => {
  const subscription = req.body;
  if (!subscription || !subscription.endpoint) {
    return res.status(400).json({ message: "Invalid subscription" });
  }

  // Store subscription (use endpoint as unique key)
  pushSubscriptions.add(JSON.stringify(subscription));
  console.log(`📱 Push subscription added. Total: ${pushSubscriptions.size}`);
  res.json({ success: true });
});

// Unsubscribe from push notifications
router.post("/unsubscribe", async (req, res) => {
  const { endpoint } = req.body;
  if (!endpoint) {
    return res.status(400).json({ message: "Endpoint required" });
  }

  // Find and remove subscription
  for (const subStr of pushSubscriptions) {
    const sub = JSON.parse(subStr);
    if (sub.endpoint === endpoint) {
      pushSubscriptions.delete(subStr);
      console.log(`📱 Push subscription removed. Total: ${pushSubscriptions.size}`);
      break;
    }
  }
  res.json({ success: true });
});

// Send push notification to all admin subscriptions
async function sendPushToAdmins(payload) {
  if (pushSubscriptions.size === 0) return;

  const notifications = Array.from(pushSubscriptions).map((subStr) => {
    const subscription = JSON.parse(subStr);
    return webpush.sendNotification(subscription, JSON.stringify(payload)).catch((err) => {
      if (err.statusCode === 410 || err.statusCode === 404) {
        // Subscription expired, remove it
        pushSubscriptions.delete(subStr);
        console.log(`📱 Expired subscription removed. Total: ${pushSubscriptions.size}`);
      } else {
        console.error("Push send error:", err);
      }
    });
  });

  await Promise.allSettled(notifications);
}

// Export for use in orderRoutes
module.exports = { router, sendPushToAdmins };