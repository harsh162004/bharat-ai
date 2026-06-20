'use client';
import VivaPractice from "../../components/chat/VivaPractice";

export default function VivaPage() {
  return <VivaPractice onBack={() => window.history.back()} />;
}