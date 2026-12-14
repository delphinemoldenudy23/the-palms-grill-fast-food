import { getAPIUrl, authHeaders } from "./api";

let swRegistration = null;

export async function initPushNotifications() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    console.log("Push notifications not supported");
    return false;
  }

  try {
    // Register service worker
    swRegistration = await navigator.serviceWorker.register("/sw.js");
    console.log("Service Worker registered:", swRegistration.scope);

    // Wait for service worker to be ready
    await navigator.serviceWorker.ready;

    // Request permission
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      console.log("Notification permission denied");
      return false;
    }

    // Get VAPID public key from server
    const apiUrl = getAPIUrl();
    const keyRes = await fetch(`${apiUrl}/api/push/vapid-key`, {
      headers: authHeaders(),
    });
    const { publicKey } = await keyRes.json();

    // Subscribe to push
    const subscription = await swRegistration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });

    // Send subscription to backend
    await fetch(`${apiUrl}/api/push/subscribe`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(),
      },
      body: JSON.stringify(subscription),
    });

    console.log("Push subscription saved");
    return true;
  } catch (err) {
    console.error("Push init failed:", err);
    return false;
  }
}

export async function unsubscribePush() {
  if (!swRegistration) return;
  try {
    const subscription = await swRegistration.pushManager.getSubscription();
    if (subscription) {
      const apiUrl = getAPIUrl();
      await fetch(`${apiUrl}/api/push/unsubscribe`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
        },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
      await subscription.unsubscribe();
      console.log("Push unsubscribed");
    }
  } catch (err) {
    console.error("Unsubscribe failed:", err);
  }
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}