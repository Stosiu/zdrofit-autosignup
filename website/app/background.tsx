'use client';

import { useEffect, useRef } from 'react';

const PARTICLE_COUNT = 60;
const ORB_COUNT = 3;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  opacity: number;
  pulse: number;
  pulseSpeed: number;
}

interface Orb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  opacity: number;
}

export function AnimatedBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    let width = 0;
    let height = 0;

    const particles: Particle[] = [];
    const orbs: Orb[] = [];

    function resize() {
      width = window.innerWidth;
      height = document.documentElement.scrollHeight;
      canvas!.width = width;
      canvas!.height = height;
    }

    function initParticles() {
      particles.length = 0;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.3,
          vy: -Math.random() * 0.4 - 0.1,
          size: Math.random() * 2 + 0.5,
          opacity: Math.random() * 0.4 + 0.05,
          pulse: Math.random() * Math.PI * 2,
          pulseSpeed: Math.random() * 0.02 + 0.005,
        });
      }
    }

    function initOrbs() {
      orbs.length = 0;
      for (let i = 0; i < ORB_COUNT; i++) {
        orbs.push({
          x: Math.random() * width,
          y: Math.random() * height * 0.5,
          vx: (Math.random() - 0.5) * 0.15,
          vy: (Math.random() - 0.5) * 0.1,
          radius: Math.random() * 150 + 100,
          opacity: Math.random() * 0.03 + 0.01,
        });
      }
    }

    function drawParticle(p: Particle) {
      const alpha = p.opacity * (0.6 + 0.4 * Math.sin(p.pulse));
      ctx!.beginPath();
      ctx!.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx!.fillStyle = `rgba(34, 215, 91, ${alpha})`;
      ctx!.fill();
    }

    function drawOrb(o: Orb) {
      const gradient = ctx!.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.radius);
      gradient.addColorStop(0, `rgba(34, 215, 91, ${o.opacity})`);
      gradient.addColorStop(1, 'rgba(34, 215, 91, 0)');
      ctx!.beginPath();
      ctx!.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
      ctx!.fillStyle = gradient;
      ctx!.fill();
    }

    function drawConnections() {
      const maxDist = 120;
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * 0.06;
            ctx!.beginPath();
            ctx!.moveTo(particles[i].x, particles[i].y);
            ctx!.lineTo(particles[j].x, particles[j].y);
            ctx!.strokeStyle = `rgba(34, 215, 91, ${alpha})`;
            ctx!.lineWidth = 0.5;
            ctx!.stroke();
          }
        }
      }
    }

    function update() {
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.pulse += p.pulseSpeed;

        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;
      }

      for (const o of orbs) {
        o.x += o.vx;
        o.y += o.vy;

        if (o.x < -o.radius) o.x = width + o.radius;
        if (o.x > width + o.radius) o.x = -o.radius;
        if (o.y < -o.radius) o.y = height * 0.5 + o.radius;
        if (o.y > height * 0.5 + o.radius) o.y = -o.radius;
      }
    }

    function frame() {
      ctx!.clearRect(0, 0, width, height);
      for (const o of orbs) drawOrb(o);
      drawConnections();
      for (const p of particles) drawParticle(p);
      update();
      animationId = requestAnimationFrame(frame);
    }

    resize();
    initParticles();
    initOrbs();
    frame();

    const onResize = () => {
      resize();
      initParticles();
      initOrbs();
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-0"
      aria-hidden="true"
    />
  );
}
