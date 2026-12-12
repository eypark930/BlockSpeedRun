"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { getSpinBlocks } from "@/app/actions";

type SpinBlock = Awaited<ReturnType<typeof getSpinBlocks>>[number];

/** Picks a random block challenge. The wheel animation comes with the redesign. */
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

  return (
    <>
      <button type="button" onClick={() => dialogRef.current?.showModal()}>
        Lucky Spin!
      </button>
      <dialog ref={dialogRef} aria-labelledby="lucky-spin-title">
        <div className="stack">
          <h2 id="lucky-spin-title">Lucky Spin!</h2>
          <p>Spin the wheel to get a random block challenge!</p>
          {options.length > 0 && (
            <ul className="row wrap" aria-label="Wheel">
              {options.map((b) => (
                <li key={b.id} aria-current={winner?.id === b.id ? "true" : undefined}>
                  {b.name}
                </li>
              ))}
            </ul>
          )}
          {winner && (
            <p role="status">
              Your challenge: <Link href={`/blocks/${winner.id}`} onClick={() => dialogRef.current?.close()}>{winner.name}</Link>
            </p>
          )}
          <div className="row">
            <button type="button" onClick={spin} disabled={pending}>
              {pending ? "Spinning…" : winner ? "Spin again" : "Spin"}
            </button>
            <button type="button" onClick={() => dialogRef.current?.close()}>Close</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
