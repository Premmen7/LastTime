"use client";
import { useRef } from "react";
import { Icon } from "./ui";

export function Help() {
  const ref = useRef<HTMLDialogElement>(null);
  return <>
    <button className="help" onClick={() => ref.current?.showModal()}><Icon name="help" size={17}/>How it works</button>
    <dialog ref={ref} aria-labelledby="how" onClick={e => { if(e.target === ref.current) ref.current.close(); }}>
      <div className="modal">
        <button className="close" aria-label="Close" onClick={() => ref.current?.close()}><Icon name="close"/></button>
        <h2 id="how">How it works</h2>
        <ol className="steps">
          <li><b>Choose your show</b><p>Find a series and pick the last episode you finished.</p></li>
          <li><b>Set your stopping point</b><p>Your recap includes that episode. Later episodes and titles stay hidden.</p></li>
          <li><b>Read at your own pace</b><p>Switch between a 30-second refresher, a standard recap and a detailed catch-up.</p></li>
        </ol>
        <p>AI checks each point against episode summaries, but mistakes are possible. You can flag one below any recap.</p>
      </div>
    </dialog>
  </>;
}
