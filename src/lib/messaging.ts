import { getMessaging, getToken, isSupported } from "firebase/messaging";
import { app } from "./firebase";
import { auth } from "./firebase";
import { saveFCMToken } from "./firestore";

export const requestNotificationPermission = async () => {
    
  try {
    const supported = await isSupported();

    if (!supported) {
      console.log("FCM not supported in this browser");
      return null;
    }

    const permission = await Notification.requestPermission();

    if (permission !== "granted") {
      console.log("Notification permission denied");
      return null;
    }

    const messaging = getMessaging(app);

    const token = await getToken(messaging, {
      vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
    }).catch(() => null);

    if (!token) return null;

    console.log("FCM TOKEN:", token);

const user = auth.currentUser;

if (user && token) {
  await saveFCMToken(user.uid, token);
  console.log("FCM token saved to Firestore");
}

return token;
  } catch (error) {
    console.error("FCM Error:", error);
    return null;
  }
};
