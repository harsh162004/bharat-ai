'use client';
import ChallengeArena from "../../components/chat/ChallengeArena";

export default function ChallengePage() {
  return <ChallengeArena onBack={() => window.history.back()} />;
}