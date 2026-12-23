"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef } from "react";
import styles from "./RailLanding.module.css";

const rails = [
  {
    id: "ink",
    name: "Ink",
    network: "Mainnet",
    asset: "ETH",
    color: "#236047",
    copy: "Collect tips, mint badges, launch a token, open a guestbook or fund a milestone."
  },
  {
    id: "arc",
    name: "Arc",
    network: "Testnet",
    asset: "USDC",
    color: "#3158a1",
    copy: "Receive USDC tips or lock a reward in escrow until the work is approved."
  }
];

function RailField() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      last = 0,
      bias = 0;
    function draw(now: number) {
      if (!ctx) return;
      if (!motion.matches) frame = requestAnimationFrame(draw);
      if (now && now - last < 32) return;
      last = now;
      const t = motion.matches ? 0 : now / 1800;
      const w = canvas.width,
        h = canvas.height;
      const active = canvas.parentElement?.querySelector("a:is(:hover,:focus-visible)")?.getAttribute("href");
      bias += ((active === "/ink" ? -1 : active === "/arc" ? 1 : 0) - bias) * 0.13;
      ctx.clearRect(0, 0, w, h);
      for (let side = -1; side <= 1; side += 2) {
        const strength = side * bias;
        ctx.strokeStyle = side < 0 ? "#17634c" : "#3456aa";
        ctx.lineWidth = Math.max(1, w / 2000);
        for (let i = 0; i < 76; i++) {
          const u = i / 75;
          const phase = t + side * 1.1 + u * 2;
          ctx.globalAlpha = 0.25 + 0.28 * u + strength * 0.19;
          ctx.beginPath();
          // Each strand twists through the junction and fans out toward its station.
          const x = (n: number) => w * (0.5 + side * n);
          ctx.moveTo(x(-0.56), h * (0.72 + u * 0.24));
          ctx.bezierCurveTo(
            x(-0.25),
            h * (0.1 + u * 0.75),
            x(-0.15),
            h * (0.94 - u * 0.3),
            x(0),
            h * (0.51 + 0.07 * Math.sin(phase))
          );
          ctx.bezierCurveTo(
            x(0.19),
            h * (0.08 + u * 1.07),
            x(0.26),
            h * (1.16 - u * 1.3 + 0.22 * Math.sin(phase) - strength * 0.14),
            x(0.56),
            h * (0.15 + u * 0.64)
          );
          ctx.stroke();
        }
      }
    }
    function resize() {
      cancelAnimationFrame(frame);
      const scale = Math.min(devicePixelRatio, 2);
      canvas.width = canvas.clientWidth * scale;
      canvas.height = canvas.clientHeight * scale;
      draw(0);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    motion.addEventListener("change", resize);
    resize();
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", resize);
      cancelAnimationFrame(frame);
    };
  }, []);
  return <canvas aria-hidden="true" ref={ref} className={styles.field} />;
}

export function RailLanding() {
  return (
    <main className={styles.terminal}>
      <div className={styles.intro}>
        <h1 className="brand-word">Faveri</h1>
        <p>
          Launch a contract. <em>Keep control.</em>
        </p>
      </div>
      <RailField />
      <nav aria-label="Choose a network" className={styles.routes}>
        {rails.map((rail, i) => (
          <Link key={rail.id} href={"/" + rail.id} style={{ color: rail.color }}>
            <span className={styles.meta}>
              0{i + 1} &nbsp; / &nbsp; {rail.network} &nbsp; · &nbsp; {rail.asset}
            </span>
            <span className={styles.title}>
              {rail.name}
              <ArrowUpRight aria-hidden="true" />
            </span>
            <span className={styles.copy}>{rail.copy}</span>
          </Link>
        ))}
      </nav>
    </main>
  );
}
