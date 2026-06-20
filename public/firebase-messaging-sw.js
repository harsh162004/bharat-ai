importScripts("https://www.gstatic.com/firebasejs/12.14.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.14.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyCSLMndYNW4HRvd5c4mdIM54PndnqXA9_o",
  authDomain: "bharat-ai-f331b.firebaseapp.com",
  projectId: "bharat-ai-f331b",
  storageBucket: "bharat-ai-f331b.firebasestorage.app",
  messagingSenderId: "656038927450",
  appId: "1:656038927450:web:7c128b7806e9ffc4978c63",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log("Background Message:", payload);

  self.registration.showNotification(
    payload.notification?.title || "Bharat AI",
    {
      body: payload.notification?.body || "New notification",
      icon: "/logo.png",
    }
  );
});