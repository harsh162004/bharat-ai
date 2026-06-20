"use client";
import { useRef, useState, useEffect } from "react";

type Particle = {
  id: number;
  size: number;
  left: number;
  top: number;
  duration: number;
  delay: number;
};

export default function ParticlesBackground() {
  const [particles, setParticles] = useState<Particle[]>([]);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const list: Particle[] = Array.from({ length: 40 }, (_, i) => ({
      id: i,
      size: Math.random() * 6 + 2,
      left: Math.random() * 100,
      top: Math.random() * 100,
     duration: Math.random() * 5 + 3,
      delay: Math.random() * 5,
    }));
    setParticles(list);
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
      <style>{`
        @keyframes float {
  0% { transform: translateY(0px) translateX(0px); opacity: 0.6; }
  33% { transform: translateY(-30px) translateX(15px); opacity: 0.8; }
  66% { transform: translateY(-15px) translateX(-15px); opacity: 0.4; }
  100% { transform: translateY(0px) translateX(0px); opacity: 0.6; }
}
      `}</style>
      {particles.map((p, i) => (
        <div
          key={p.id}
          className="absolute rounded-full"
          style={{
            width: `${p.size}px`,
            height: `${p.size}px`,
            left: `${p.left}%`,
            top: `${p.top}%`,
            background: i % 3 === 0 ? "#ff9933" : i % 3 === 1 ? "#ffffff" : "#138808",
            opacity: 0.6,
            animation: `float ${p.duration}s ${p.delay}s ease-in-out infinite`,
          }}
        />
      ))}
    </div>
  );
}