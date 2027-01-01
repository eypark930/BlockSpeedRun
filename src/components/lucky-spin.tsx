"use client";

/* eslint-disable @next/next/no-img-element -- pixel-art item icons */
import { ArrowRight, Box, Dices, X } from "lucide-react";
import Link from "@/components/link";
import { useEffect, useRef, useState } from "react";
import { getSpinBlocks } from "@/app/actions";

type SpinBlock = Awaited<ReturnType<typeof getSpinBlocks>>[number];

/** How long each item stays up while the reel slows down, in ms (about 2.5 seconds in all). */
const TICKS = Array.from({ length: 22 }, (_, i) => Math.round(45 + 300 * (i / 21) ** 2.4));

/**
 * Picks a random item challenge. One item shows at a time: spinning flicks through a few
 * random items, slows down and lands on the winner, which links to that item's page.
 */
export function LuckySpin() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [shown, setShown] = useState<SpinBlock | null>(null);
  const [winner, setWinner] = useState<SpinBlock | null>(null);
  const [spinning, setSpinning] = useState(false);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);

  const spin = async () => {
    stop();
    setSpinning(true);
    setWinner(null);
    let blocks: SpinBlock[];
    try {
      blocks = await getSpinBlocks(16);
    } catch {
      setSpinning(false);
      return;
    }
    if (blocks.length === 0) return setSpinning(false);
    const pick = blocks[Math.floor(Math.random() * blocks.length)];
    // Preload the icons so the reel doesn't flash empty slots.
    for (const b of blocks) if (b.art) new Image().src = b.art;

    const land = () => {
      timer.current = null;
      setShown(pick);
      setWinner(pick);
      setSpinning(false);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return land();

    // Walk the reel, never showing the same item twice in a row, and end on the winner.
    const others = blocks.filter((b) => b.id !== pick.id);
    let i = 0;
    const tick = () => {
      if (i >= TICKS.length || others.length === 0) return land();
      setShown(others[i % others.length]);
      timer.current = setTimeout(tick, TICKS[i++]);
    };
    tick();
  };

  const close = () => {
    dialogRef.current?.close();
  };

  const card = (b: SpinBlock | null) => (
    <>
      <span className={b?.art ? "slot slot-lg" : "slot slot-lg slot-empty"}>
        {b?.art ? <img src={b.art} alt="" /> : b ? <Box aria-hidden size={40} /> : <Dices aria-hidden size={40} />}
      </span>
      <span className="spin-name">{b ? b.name : "Spin to pick an item"}</span>
    </>
  );

  return (
    <>
      <button type="button" className="btn-ghost" aria-label="Lucky Spin" onClick={() => dialogRef.current?.showModal()}>
        <Dices aria-hidden size={18} />
        <span className="hide-sm">Lucky Spin</span>
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="lucky-spin-title"
        onClick={(e) => e.target === e.currentTarget && close()}
        onClose={stop}
      >
        <div className="stack">
          <div className="row spread">
            <h2 id="lucky-spin-title">Lucky Spin</h2>
            <button type="button" className="btn-ghost icon-btn" aria-label="Close" onClick={close}>
              <X aria-hidden size={18} />
            </button>
          </div>
          <p className="muted">Spin for a random item, then try to set the fastest time on it.</p>

          {winner && !spinning ? (
            <Link className="spin-card is-winner" href={`/blocks/${winner.id}`} onClick={close}>
              {card(winner)}
              <span className="spin-go">
                Go to item <ArrowRight aria-hidden size={14} />
              </span>
            </Link>
          ) : (
            <div className={`spin-card${spinning ? " is-spinning" : ""}`} aria-hidden={spinning || undefined}>
              {card(shown)}
            </div>
          )}
          <p role="status" className="sr-only">
            {winner && !spinning ? `Your challenge: ${winner.name}. Select it to open the item page.` : ""}
          </p>

          <div className="row">
            <button type="button" className="btn-primary" onClick={spin} disabled={spinning}>
              <Dices aria-hidden size={18} />
              {spinning ? "Spinning…" : winner ? "Spin again" : "Spin"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
