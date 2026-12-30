import type { Metadata } from "next";
import Link from "@/components/link";
import { ModDownload } from "@/components/mod-download";

export const metadata: Metadata = {
  title: "Timer mod",
  description: "Download the BlockSpeedRun Timer, a Fabric mod that times your Minecraft item and advancement speedruns in game.",
};

const REPO_URL = "https://github.com/eypark930/BlockSpeedRunMod";
const ISSUES_URL = `${REPO_URL}/issues`;

const discordUrl = process.env.NEXT_PUBLIC_DISCORD_INVITE_URL;

export default function ModPage() {
  return (
    <div className="stack-lg">
      <section className="page-intro">
        <h1>BlockSpeedRun Timer</h1>
        <p>
          A Fabric mod that times your runs for you. Pick an item or advancement before you start, make a new world,
          and the timer stops the moment you get it. It also shows each one&rsquo;s world record and leaderboard right in
          the game.
        </p>
      </section>

      <div className="rules-doc">
        <ModDownload repoUrl={REPO_URL} />

        <section aria-labelledby="use-h">
          <h2 id="use-h">How it works</h2>
          <ul>
            <li>On the title screen, click <em>BlockSpeedRun</em> (or press <strong>B</strong> in game) and pick the item you want to race for. To race for an advancement instead (version 1.7.0 or newer), click <em>Show: Items</em> at the top to switch the list to advancements.</li>
            <li>Create a new world. If you leave the seed box empty (Random Seed), the timer starts when the world loads. If you type a seed (Set Seed), it waits at 0.000 until you move (or something moves you), look around or press a key in the world.</li>
            <li>On a Set Seed, you can <strong>choose where you spawn</strong> (version 1.6.0 or newer). Type an X and Z next to the seed when you create the world, and you start there. The game&rsquo;s own ground decides your height. From version 1.8.0, it has to be within 10 blocks of the world&rsquo;s own spawn, in both X and Z. The ground also has to be a block the game itself could start you on. In Minecraft 1.14 to 1.16 that&rsquo;s the biome&rsquo;s usual top block, like grass or sand, and from 1.20 any full block with no water over it. Older versions of Minecraft allow any block, but in water you start at the bottom. This needs version 1.10.1 of the mod, or 1.10.2 for Minecraft 1.12 and older. If the spot isn&rsquo;t allowed, you start at the normal spawn, and chat tells you why. Before 1.20, the boxes are under <em>More World Options</em>. They stay locked until you type a seed, so they never affect Random Seed runs. See the <Link className="link" href="/rules#seeds">seed rules</Link>.</li>
            <li>The timer shows both <strong>IGT</strong> and <strong>RTA</strong>. IGT stops while the game is paused. See the <Link className="link" href="/rules#timing">timing rules</Link> for which one to submit.</li>
            <li>The timer stops the moment the item is in your inventory, and chat shows your times with a link to submit the run here. From version 1.10.0, the link fills in your time, Minecraft version and seed for you, so you only add your video.</li>
            <li>With an advancement, the timer stops the moment you complete it. Pick <strong>All Advancements</strong>, the first one in the list, to race for every advancement in the game: the timer runs until the last one in that world is done, and shows how many you have so far. You can leave the world and come back to carry on.</li>
            <li>When you finish, the <strong>F3 screen</strong> opens by itself and chat shows the <strong>world&rsquo;s seed</strong> (version 1.9.0 or newer), so your video ends with both. To copy the seed, open chat and click it. On a server, only the F3 screen opens.</li>
            <li>Chat then gives you a <strong>recap</strong> of the other items you picked up: any you got faster than the world record, any nobody has a run for yet, and any with a time in the top 5 or 10. The mod never mentions them during the run, and you can turn the records and top times off in the picker.</li>
            <li>Giving up on a run? Type <code>/endcurrentrun</code> in chat to end it and still get the recap.</li>
            <li>
              The mod never uploads anything. You still record your run and{" "}
              <Link className="link" href="/submit">submit it on the site</Link> with your video.
            </li>
          </ul>
        </section>

        <section aria-labelledby="boards-h">
          <h2 id="boards-h">Leaderboards in the game</h2>
          <ul>
            <li>Click any item or advancement in the picker to see its world record and full leaderboard, for Random Seed or Set Seed.</li>
            <li><em>Newest runs</em> shows the latest runs on that leaderboard, and <em>Recent (all)</em> shows the latest runs submitted anywhere on the site.</li>
            <li>Items and advancements with a world record are marked with a gold dot, so it&rsquo;s easy to find one to chase.</li>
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
