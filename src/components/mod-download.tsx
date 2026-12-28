"use client";

import { Download, ExternalLink } from "lucide-react";
import { useState } from "react";

/*
 * The BlockSpeedRun Timer mod (github.com/eypark930/BlockSpeedRunMod), one build per Minecraft
 * version, newest first. When one is released, add or update it here; the jar link follows the
 * release's file name.
 */
const BUILDS: { minecraft: string; mod: string; legacyFabric?: boolean }[] = [
  { minecraft: "26.4", mod: "1.10.1" },
  { minecraft: "26.3", mod: "1.10.1+26.3" },
  { minecraft: "1.21.11", mod: "1.10.1+1.21.11" },
  { minecraft: "1.21.3", mod: "1.10.1+1.21.3" },
  { minecraft: "1.21.1", mod: "1.10.1+1.21.1" },
  { minecraft: "1.20.1", mod: "1.10.1+1.20.1" },
  { minecraft: "1.16.5", mod: "1.10.1+1.16.5" },
  { minecraft: "1.16.1", mod: "1.10.1+1.16.1" },
  { minecraft: "1.15.2", mod: "1.10.1+1.15.2" },
  { minecraft: "1.14.4", mod: "1.10.1+1.14.4" },
  // Fabric itself starts at 1.14; Legacy Fabric covers these.
  { minecraft: "1.12.2", mod: "1.10.0+1.12.2", legacyFabric: true },
  { minecraft: "1.8.9", mod: "1.10.0+1.8.9", legacyFabric: true },
  { minecraft: "1.7.10", mod: "1.10.1+1.7.10", legacyFabric: true },
  { minecraft: "1.6.4", mod: "1.10.1+1.6.4", legacyFabric: true },
];

const jarName = (mod: string) => `blockspeedrun-timer-${mod}.jar`;

/** Pick a Minecraft version, then download the mod for it and see how to install it. */
export function ModDownload({ repoUrl }: { repoUrl: string }) {
  const [minecraft, setMinecraft] = useState(BUILDS[0].minecraft);
  const { mod, legacyFabric } = BUILDS.find((build) => build.minecraft === minecraft) ?? BUILDS[0];
  const fabric = legacyFabric ? "Legacy Fabric" : "Fabric";
  const jar = jarName(mod);
  const jarUrl = `${repoUrl}/releases/download/${encodeURIComponent(`v${mod}`)}/${encodeURIComponent(jar)}`;

  return (
    <section aria-labelledby="download-h">
      <h2 id="download-h">Download</h2>
      <div className="mod-download">
        <label>
          Minecraft version
          {/* autoComplete off: otherwise Firefox restores the old choice on reload without telling React. */}
          <select value={minecraft} onChange={(e) => setMinecraft(e.target.value)} autoComplete="off">
            {BUILDS.map((build) => (
              <option key={build.minecraft} value={build.minecraft}>{build.minecraft}</option>
            ))}
          </select>
        </label>
        <a className="btn btn-primary" href={jarUrl}>
          <Download aria-hidden size={16} /> Download for {minecraft}
        </a>
        <a className="btn btn-ghost" href={`${repoUrl}/releases`} target="_blank" rel="noreferrer">
          All releases and source <ExternalLink aria-hidden size={14} />
        </a>
      </div>
      <p className="faint">For Minecraft Java Edition with Fabric. Free and open source.</p>

      <h3>Install for Minecraft {minecraft}</h3>
      <ol className="rules-steps">
        <li>
          <strong>Install {fabric}.</strong> Get the{" "}
          <a className="link" href={legacyFabric ? "https://legacyfabric.net" : "https://fabricmc.net/use/"} target="_blank" rel="noreferrer">{fabric} installer</a>{" "}
          and install Fabric Loader for Minecraft {minecraft}.
        </li>
        <li>
          <strong>Add the mod.</strong> Put <code>{jar}</code> in your <code>mods</code> folder, then start the Fabric profile in the launcher.
          {` You don’t need ${fabric} API.`}
        </li>
      </ol>
    </section>
  );
}
