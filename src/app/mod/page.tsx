import { Download, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Timer mod",
  description: "Download the BlockSpeedRun Timer, a Fabric mod that times your Minecraft item speedruns in game.",
};

/*
 * The BlockSpeedRun Timer mod (github.com/eypark930/BlockSpeedRunMod). When a new version is
 * released, update MOD_VERSION and MINECRAFT_VERSION; the jar link follows the release's file name.
 */
const MOD_VERSION = "1.3.1";
const MINECRAFT_VERSION = "26.4";
const REPO_URL = "https://github.com/eypark930/BlockSpeedRunMod";
const JAR_URL = `${REPO_URL}/releases/download/v${MOD_VERSION}/blockspeedrun-timer-${MOD_VERSION}.jar`;
const RELEASES_URL = `${REPO_URL}/releases`;
const ISSUES_URL = `${REPO_URL}/issues`;

const discordUrl = process.env.NEXT_PUBLIC_DISCORD_INVITE_URL;

export default function ModPage() {
  return (
    <div className="stack-lg">
      <section className="page-intro">
        <h1>BlockSpeedRun Timer</h1>
        <p>
          A Fabric mod that times your runs for you. Pick a block or item before you start, make a new world, and the
          timer stops the moment the item lands in your inventory. It also shows each item&rsquo;s world record and
          leaderboard right in the game.
        </p>
        <div className="row wrap">
          <a className="btn btn-primary" href={JAR_URL}>
            <Download aria-hidden size={16} /> Download v{MOD_VERSION}
          </a>
          <a className="btn btn-ghost" href={RELEASES_URL} target="_blank" rel="noreferrer">
            All versions and source <ExternalLink aria-hidden size={14} />
          </a>
        </div>
        <p className="faint">For Minecraft Java Edition {MINECRAFT_VERSION} with Fabric. Free and open source.</p>
      </section>

      <div className="rules-doc">
        <section aria-labelledby="install-h">
          <h2 id="install-h">Install</h2>
          <ol className="rules-steps">
            <li>
              <strong>Install Fabric.</strong> Get the{" "}
              <a className="link" href="https://fabricmc.net/use/" target="_blank" rel="noreferrer">Fabric installer</a>{" "}
              and install Fabric Loader for Minecraft {MINECRAFT_VERSION}.
            </li>
            <li>
              <strong>Add Fabric API.</strong> Download{" "}
              <a className="link" href="https://modrinth.com/mod/fabric-api" target="_blank" rel="noreferrer">Fabric API</a>{" "}
              for {MINECRAFT_VERSION}.
            </li>
            <li>
              <strong>Add the mod.</strong> Put Fabric API and <code>blockspeedrun-timer-{MOD_VERSION}.jar</code> in your{" "}
              <code>mods</code> folder, then start the Fabric profile in the launcher.
            </li>
          </ol>
        </section>

        <section aria-labelledby="use-h">
          <h2 id="use-h">How it works</h2>
          <ul>
            <li>On the title screen, click <em>BlockSpeedRun</em> (or press <strong>B</strong> in game) and pick the item you want to race for.</li>
            <li>Create a new world. The timer waits at 0.000 until your first move: <strong>IGT</strong> and <strong>RTA</strong> both start the moment you move, look around or press a key in the world. IGT stops while the game is paused.</li>
            <li>The timer stops the moment the item is in your inventory, and chat shows your times with a link to submit the run here.</li>
            <li>
              The mod never uploads anything. You still record your run and{" "}
              <Link className="link" href="/submit">submit it on the site</Link> with your video.
            </li>
          </ul>
        </section>

        <section aria-labelledby="boards-h">
          <h2 id="boards-h">Leaderboards in the game</h2>
          <ul>
            <li>Click any item in the picker to see its world record and full leaderboard, for Random Seed or Set Seed.</li>
            <li><em>Newest runs</em> shows the latest runs on that item, and <em>Recent (all items)</em> shows the latest runs submitted anywhere on the site.</li>
            <li>Items with a world record are marked with a gold dot, so it&rsquo;s easy to find one to chase.</li>
          </ul>
        </section>

        <section aria-labelledby="help-h">
          <h2 id="help-h">Help and feedback</h2>
          <p>
            Found a bug, or have an idea for the mod?{" "}
            {discordUrl ? (
              <>
                Tell us{" "}
                <a className="link" href={discordUrl} target="_blank" rel="noreferrer">in the Discord</a>, or{" "}
              </>
            ) : (
              "Please "
            )}
            <a className="link" href={ISSUES_URL} target="_blank" rel="noreferrer">open an issue on GitHub</a>.
          </p>
        </section>
      </div>
    </div>
  );
}
