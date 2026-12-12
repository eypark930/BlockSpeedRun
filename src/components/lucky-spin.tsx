"use client";

/* eslint-disable @next/next/no-img-element -- pixel-art item icons */
import { Box, Dices, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { getSpinBlocks } from "@/app/actions";

type SpinBlock = Awaited<ReturnType<typeof getSpinBlocks>>[number];

/** Picks a random block challenge. The proper wheel animation comes with the redesign. */
export function LuckySpin() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [options, setOptions] = useState<SpinBlock[]>([]);
  const [winner, setWinner] = useState<SpinBlock | null>(null);
  const [pending, startTransition] = useTransition();

  const spin = () =>
    startTransition(async () => {
      setWinner(null);
      const blocks = await getSpinBlocks();
      setOptions(blocks);
      setWinner(blocks[Math.floor(Math.random() * blocks.length)] ?? null);
    });

  const close = () => dialogRef.current?.close();

  return (
    <>
      <button type="button" className="btn-ghost" aria-label="Lucky Spin" onClick={() => dialogRef.current?.showModal()}>
        <Dices aria-hidden size={18} />
        <span className="hide-sm">Lucky Spin</span>
      </button>
      <dialog ref={dialogRef} aria-labelledby="lucky-spin-title" onClick={(e) => e.target === e.currentTarget && close()}>
        <div className="stack">
          <div className="row spread">
            <h2 id="lucky-spin-title">Lucky Spin</h2>
            <button type="button" className="btn-ghost icon-btn" aria-label="Close" onClick={close}>
              <X aria-hidden size={18} />
            </button>
          </div>
          <p className="muted">Spin for a random item, then try to set the fastest time on it.</p>
          {options.length > 0 && (
            <ul className="spin-slots" aria-label="Items on the wheel">
              {options.map((b) => (
                <li key={b.id} aria-current={winner?.id === b.id ? "true" : undefined}>
                  <span className={b.art ? "slot slot-md" : "slot slot-md slot-empty"}>
                    {b.art ? <img src={b.art} alt="" /> : <Box aria-hidden size={18} />}
                  </span>
                  {b.name}
                </li>
              ))}
            </ul>
          )}
          {winner && (
            <p role="status">
              Your challenge:{" "}
              <Link className="link" href={`/blocks/${winner.id}`} onClick={close}>
                {winner.name}
              </Link>
            </p>
          )}
          <div className="row">
            <button type="button" className="btn-primary" onClick={spin} disabled={pending}>
              <Dices aria-hidden size={18} />
              {pending ? "Spinning…" : winner ? "Spin again" : "Spin"}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
