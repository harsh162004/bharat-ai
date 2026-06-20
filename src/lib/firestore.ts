import {
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  updateDoc,
  query,
  orderBy,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { db } from "./firebase";

export async function saveMessage(
  uid: string,
  sessionId: string,
  role: "user" | "assistant",
  content: string
) {
  await addDoc(
    collection(db, "users", uid, "chats", sessionId, "messages"),
    { role, content, createdAt: serverTimestamp() }
  );
}

export async function setChatTitle(uid: string, sessionId: string, title: string) {
  await setDoc(
    doc(db, "users", uid, "chats", sessionId),
    { title, updatedAt: serverTimestamp() },
    { merge: true }
  );
}

export async function loadChats(uid: string): Promise<{ id: string; title: string }[]> {
  const q = query(
    collection(db, "users", uid, "chats"),
    orderBy("updatedAt", "desc")
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, title: d.data().title || "Untitled" }));
}

export async function loadMessages(uid: string, sessionId: string) {
  const q = query(
    collection(db, "users", uid, "chats", sessionId, "messages"),
    orderBy("createdAt", "asc")
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({
    role: d.data().role as "user" | "assistant",
    content: d.data().content as string,
  }));
}

export async function renameChat(uid: string, sessionId: string, title: string) {
  await updateDoc(doc(db, "users", uid, "chats", sessionId), { title });
}

export async function deleteChat(uid: string, sessionId: string) {
  const messagesSnap = await getDocs(
    collection(db, "users", uid, "chats", sessionId, "messages")
  );
  await Promise.all(messagesSnap.docs.map((d) => deleteDoc(d.ref)));
  await deleteDoc(doc(db, "users", uid, "chats", sessionId));
}
export async function saveFCMToken(
  uid: string,
  token: string
) {
  await setDoc(
    doc(db, "fcm_tokens", uid),
    {
      token,
      platform: navigator.userAgent,
      createdAt: serverTimestamp(),
    },
    { merge: true }
  );
}