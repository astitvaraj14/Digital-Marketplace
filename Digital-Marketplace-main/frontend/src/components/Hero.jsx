import React, { useEffect, useState } from "react";
import { Headphones, Watch, Backpack } from "lucide-react";

const slides = [
  { title: "Sound that moves with you", text: "Headphones and audio from our sellers", q: "head", Icon: Headphones, bg: "from-indigo-800 to-indigo-500" },
  { title: "Time for an upgrade", text: "Watches for work, workouts and weekends", q: "watch", Icon: Watch, bg: "from-rose-700 to-orange-500" },
  { title: "Carry it all", text: "Backpacks for college, office and travel", q: "backpack", Icon: Backpack, bg: "from-emerald-800 to-teal-500" },
];

export default function Hero({ onShop }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((n) => (n + 1) % slides.length), 4500);
    return () => clearInterval(t);
  }, [paused]);
  const { title, text, q, Icon, bg } = slides[i];
  return (
    <section onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      className={`relative overflow-hidden rounded-lg bg-gradient-to-r ${bg} text-white px-6 py-10 sm:px-12 sm:py-16`}>
      <Icon aria-hidden="true" className="absolute right-4 sm:right-16 top-1/2 -translate-y-1/2 w-32 h-32 sm:w-56 sm:h-56 opacity-25" />
      <div className="relative max-w-lg">
        <h1>{title}</h1>
        <p className="mb-6 text-lg">{text}</p>
        <button onClick={() => onShop(q)} className="rounded-md bg-sun px-7 py-3 font-bold text-ink">Shop now</button>
      </div>
      <div className="absolute bottom-3 left-6 sm:left-12 flex gap-2">
        {slides.map((s, n) => (
          <button key={s.q} onClick={() => setI(n)} aria-label={`Show slide ${n + 1}`}
            className={`h-2 rounded-full ${n === i ? "w-8 bg-white" : "w-2 bg-white/50"}`} />
        ))}
      </div>
    </section>
  );
}
