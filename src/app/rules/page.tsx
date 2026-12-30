import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/link";
import { Suspense } from "react";
import { SiteCopy } from "@/components/site-copy";

export const metadata: Metadata = {
  title: "Rules",
  description: "How to time and record a Minecraft item or advancement speedrun so it counts on BlockSpeedRun.",
};

const discordUrl = process.env.NEXT_PUBLIC_DISCORD_INVITE_URL;

/*
 * The rules, loosely following the Minecraft: Java Edition rules on speedrun.com, adapted to
 * single-item and advancement runs. Admins can add notes below them from Manage → Rules.
 */

const SECTIONS = [
  { id: "basics", title: "The basics" },
  { id: "seeds", title: "Random Seed and Set Seed" },
  { id: "timing", title: "Timing" },
  { id: "advancements", title: "Advancements" },
  { id: "video", title: "Video" },
  { id: "game", title: "Game, settings and mods" },
  { id: "banned", title: "Not allowed" },
  { id: "submit", title: "How to submit a run" },
  { id: "reports", title: "Reports and reviews" },
];

export default function RulesPage() {
  return (
    <div className="stack-lg rules-page">
      <section className="page-intro">
        <h1>Rules</h1>
        <p>
          Get one item into your inventory, or complete one advancement, as fast as you can, starting from a brand-new
          world. These rules keep every run
          fair and easy to check. They&rsquo;re based on the Minecraft speedrunning rules used on speedrun.com.
        </p>
      </section>

      <nav aria-label="On this page" className="rules-toc panel">
        <h2 className="faint">On this page</h2>
        <ol>
          {SECTIONS.map((s) => (
            <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>
          ))}
        </ol>
      </nav>

      <div className="rules-doc">
        <section id="basics" aria-labelledby="basics-h">
          <h2 id="basics-h">1. The basics</h2>
          <ul>
            <li>Every item and every advancement has two leaderboards: <strong>Random Seed</strong> and <strong>Set Seed</strong>.</li>
            <li>A run starts in a new world and ends the moment the item is in your inventory, or the moment you complete the advancement.</li>
            <li>Advancement runs follow the same rules as item runs. Where a rule here says &ldquo;the item&rdquo;, it means the advancement too. The few differences are in <a className="link" href="#advancements">section 4</a>.</li>
            <li>Every run needs a video. No video, no run.</li>
            <li>The fastest run on each board is the world record. You can submit as many runs as you like.</li>
            <li>Runs with the same time share a rank. If they tie for first, the world record stays with whoever submitted first, and the others are marked <em>Tied WR</em>.</li>
            <li>When something isn&rsquo;t covered here, play it fair and ask {discordUrl ? <a className="link" href={discordUrl} target="_blank" rel="noreferrer">in the Discord</a> : "in the Discord"} before you submit.</li>
          </ul>
        </section>

        <section id="seeds" aria-labelledby="seeds-h">
          <h2 id="seeds-h">2. Random Seed and Set Seed</h2>
          <h3>Random Seed</h3>
          <ul>
            <li>Leave the seed box empty when you create the world, so the game picks a random seed.</li>
            <li>You start wherever the game puts you. Choosing your spawn is for Set Seed only.</li>
            <li>Your video must show you creating the world from the <em>Create New World</em> screen.</li>
            <li>You can&rsquo;t know anything about the world beforehand. Seed maps, seed finders and tools that read the world are banned.</li>
            <li>Show the world&rsquo;s seed when the run is done, for example with the <code>/seed</code> command. The <Link className="link" href="/mod">timer mod</Link> shows it for you (version 1.9.0 or newer).</li>
          </ul>
          <h3>Set Seed</h3>
          <ul>
            <li>Pick any seed you like and type it in the <em>Seed</em> box when you submit.</li>
            <li>You can study the seed and plan your route before the run.</li>
            <li>
              <strong>Choose where you spawn.</strong> We encourage it: starting right where your route begins makes the
              run about how you play, not the walk there. With <Link className="link" href="/mod">BlockSpeedRun Timer</Link> 1.6.0 or newer, type your X and Z next to the seed on the{" "}
              <em>Create New World</em> screen, before you enter the world.
              <ul>
                <li>You choose X and Z only. The game&rsquo;s own ground decides your height (Y).</li>
                <li>It&rsquo;s optional. Runs from the seed&rsquo;s normal spawn count too, on the same leaderboard.</li>
                <li>Show the X and Z you typed in your video, and write them in your notes.</li>
                <li>This is the only allowed way to change your spawn. Commands, edited worlds and other mods aren&rsquo;t.</li>
              </ul>
            </li>
            <li>Each attempt starts from a fresh world made with <em>Create New World</em>. Reusing a world, or using the <em>Re-Create</em> button (1.16 and later), is not allowed.</li>
            <li>No maps or tools showing the world may be open while you play.</li>
          </ul>
        </section>

        <section id="timing" aria-labelledby="timing-h">
          <h2 id="timing-h">3. Timing</h2>
          <ul>
            <li><strong>Start, Random Seed:</strong> when the world loads, meaning the first frame you see the world after the loading screen. Time you spend standing still counts.</li>
            <li><strong>Start, Set Seed:</strong> your first input or movement in the new world. Input means moving, turning the camera, opening your inventory, switching hotbar slots, sneaking, jumping or clicking the mouse. Time before that doesn&rsquo;t count. Movement you didn&rsquo;t cause starts the clock too, such as falling because you spawned in the air, or being pushed by a mob or water. That includes a spawn you chose yourself, so pick solid ground. Typing in chat, F3 and the pause menu don&rsquo;t start it.</li>
            <li><strong>Set Seed, item before the clock starts:</strong> if you get the item or advancement before your first input or movement, your time is 0.001, for both IGT and RTA.</li>
            <li><strong>End, items:</strong> the first frame the item is in your inventory or hotbar. An item on your cursor doesn&rsquo;t count yet: a crafted item counts once it lands in a slot, not when you take it out of the result slot, and the same goes for items from any container, such as a chest, barrel, furnace or brewing stand.</li>
            <li><strong>End, advancements:</strong> the moment you complete the advancement. See <a className="link" href="#advancements">section 4</a>.</li>
            <li>
              If an item run is retimed from the video, moderators decide which of these marks the end:
              <ul>
                <li>the first frame the item shows in your inventory or hotbar</li>
                <li>the frame before the recipe notification the item unlocks</li>
                <li>the first frame the item disappears as you pick it up</li>
                <li>the first frame the subtitles say an item was picked up</li>
                <li>the first frame of the item pickup sound</li>
              </ul>
            </li>
            <li>Use in-game time (IGT) from the SpeedRunIGT mod or the <Link className="link" href="/mod">BlockSpeedRun Timer</Link> if you have one. Otherwise use real time (RTA) read from your video. Say which one you used in the notes.</li>
            <li>Use BlockSpeedRun Timer 1.4.1 or newer. On a Set Seed, use 1.4.2 or newer if you got the item before your first input, or 1.4.4 or newer if something moved you before it. 1.4.0 stops the timer as soon as a crafted item is on your cursor, and older versions start Random Seed runs at your first input, so their times are too short.</li>
            <li>For advancements, use BlockSpeedRun Timer 1.7.0 or newer. Older versions can&rsquo;t time them.</li>
            <li>On Minecraft 1.16.1 and 1.16.5, submit the BlockSpeedRun Timer&rsquo;s RTA for Random Seed runs, not its IGT. Its IGT starts about a second after the world appears on those versions.</li>
            <li>With RTA the clock keeps running while the game is paused. With IGT, pauses aren&rsquo;t counted, but don&rsquo;t pause to plan or look around. Runs that abuse pausing get retimed with RTA.</li>
            <li>If your timer mod and a frame count of the video give different times, the timer mod&rsquo;s time is the one that counts.</li>
            <li>Enter the time down to the millisecond if you can. Moderators may retime a run from the video if it has no timer, abuses pausing, or the timer looks wrong.</li>
          </ul>
        </section>

        <section id="advancements" aria-labelledby="advancements-h">
          <h2 id="advancements-h">4. Advancements</h2>
          <h3>One advancement</h3>
          <ul>
            <li>The clock stops the moment you complete the advancement you&rsquo;re racing for. Completing other advancements on the way is fine.</li>
            <li>If the run is retimed from the video, the end is the first frame that shows the advancement is done: its message in chat or its pop-up in the corner, whichever comes first.</li>
            <li>An advancement with several parts, such as <em>Adventuring Time</em>, ends when the whole advancement completes.</li>
            <li>Minecraft had achievements instead of advancements before 1.12. They have their own leaderboards, marked <em>(Achievement)</em>.</li>
          </ul>
          <h3>All Advancements</h3>
          <ul>
            <li>Complete every advancement in the game in one world. The clock stops when you complete the last one.</li>
            <li>Every advancement on the advancements screen counts, hidden ones included. Recipe unlocks don&rsquo;t.</li>
            <li>Newer versions of Minecraft have more advancements, so each group of versions with the same list has its own leaderboard. Submit your run to the one your version is in.</li>
            <li>Minecraft 1.1 to 1.6 keeps one list of achievements for all your worlds. Before a run there, move the <code>stats</code> folder out of your game folder, so you start with none, and show the empty achievements screen at the start of your video. 1.0 has no leaderboard, because its <em>Sniper Duel</em> achievement can&rsquo;t be completed.</li>
            <li>You can leave the world and come back to it. RTA keeps running while you&rsquo;re away, and IGT doesn&rsquo;t.</li>
            <li>Show the advancements screen, with every tab finished, at the end of your video.</li>
          </ul>
        </section>

        <section id="video" aria-labelledby="video-h">
          <h2 id="video-h">5. Video</h2>
          <ul>
            <li>Record the whole run in one piece, with no cuts, from creating the world until a few seconds after you get the item or advancement. With SeedQueue or the Wall, start from the moment you pick the world you play.</li>
            <li>Show the game version, either on the title screen or in the F3 debug screen.</li>
            <li>Your inventory and the F3 screen need to be readable. Gameplay audio is strongly encouraged.</li>
            <li>Upload somewhere that stays up. YouTube, including unlisted videos, works well. Twitch broadcasts get deleted after a while, so make a highlight or export to YouTube.</li>
            <li>Don&rsquo;t delete or make the video private after you submit. Runs whose videos go missing can be removed.</li>
          </ul>
        </section>

        <section id="game" aria-labelledby="game-h">
          <h2 id="game-h">6. Game, settings and mods</h2>
          <ul>
            <li>
              Minecraft: Java Edition 1.0 or later, on an official release. Enter the exact version when you submit.
              These aren&rsquo;t allowed, because they aren&rsquo;t stable:
              <ul>
                <li>Beta and Alpha releases</li>
                <li>Snapshots, pre-releases and release candidates</li>
                <li>April Fools&rsquo; updates</li>
                <li>Combat tests</li>
                <li>1.2, 1.3, 1.4, 1.4.1, 1.4.3, 1.5, 1.6, 1.6.3, 1.7, 1.7.1 and 1.7.3, which count as pre-releases</li>
              </ul>
            </li>
            <li>Survival mode on Easy, Normal or Hard. You can change difficulty during the run, but never to Peaceful.</li>
            <li>Default world type, singleplayer, cheats off, no bonus chest.</li>
            <li>Any video settings (FOV, render distance, GUI scale and so on). Brightness (gamma) up to 5.0 at most; setting it in <code>options.txt</code> is fine.</li>
            <li>Resource packs are fine if they don&rsquo;t show anything the default textures don&rsquo;t. No x-ray, see-through blocks or ore highlighting.</li>
            <li>
              Mods: play unmodded, or only with mods that don&rsquo;t change gameplay. Performance mods like Sodium and
              Lithium, SpeedRunIGT or our own <Link className="link" href="/mod">BlockSpeedRun Timer</Link> for timing
              (and for choosing your spawn on a Set Seed),
              and Atum for resetting are fine. So are SeedQueue, which loads new worlds in the background, and Wall
              resetting, where you watch several worlds load at once and pick one to play, either on SeedQueue&rsquo;s
              Wall screen or with several game windows and a tool like Julti or Jingle. Ask before using anything else,
              and list your mods in the notes.
            </li>
          </ul>
        </section>

        <section id="banned" aria-labelledby="banned-h">
          <h2 id="banned-h">7. Not allowed</h2>
          <ul>
            <li>Cheats, commands (other than <code>/seed</code> after the run), or <em>Open to LAN</em> to turn cheats on.</li>
            <li>Choosing or moving your spawn on a Random Seed, or in any way other than the BlockSpeedRun Timer&rsquo;s spawn boxes on a Set Seed.</li>
            <li>Hacked clients or edited game files.</li>
            <li>
              Fabric API in your mods folder. The mods named above don&rsquo;t need it, and neither does
              BlockSpeedRun Timer 1.4.5 or newer, or any version of it for Minecraft 1.16.5 and older. Parts of Fabric
              API packed inside an allowed mod are fine, and so are runs recorded before 1.4.5 came out.
            </li>
            <li>Macros or scripts that play for you. One key press must do one thing in game. Reset macros are fine.</li>
            <li>Item duplication, or any glitch that gives you items.</li>
            <li>Tools that reveal the world during the run, such as seed maps, seed crackers, x-ray and ore finders.</li>
            <li>Edited or spliced videos, wrong times, or submitting someone else&rsquo;s run as your own.</li>
          </ul>
        </section>

        <section id="submit" aria-labelledby="submit-h">
          <h2 id="submit-h">8. How to submit a run</h2>
          <ol className="rules-steps">
            <li><strong>Log in.</strong> <Link className="link" href="/login">Log in or create an account</Link>. Your username is what shows on the leaderboards.</li>
            <li><strong>Upload your video.</strong> Put the full run on YouTube (unlisted is fine) or another site that keeps it up, and copy the link.</li>
            <li><strong>Pick what you raced for.</strong> Choose <em>Submit run</em> at the top of any page, search for the item you got or the advancement you completed, and select it. You can also submit from the form on its own page.</li>
            <li><strong>Enter the time.</strong> Fill in hours, minutes, seconds and milliseconds from your timer.</li>
            <li><strong>Add the details.</strong> Paste the video link and enter your Minecraft version. Choose Random Seed or Set Seed, and type the seed for Set Seed runs.</li>
            <li><strong>Write notes.</strong> Say whether you used IGT or RTA and list any mods. If you chose your spawn on a Set Seed, write its X and Z. Add anything a reviewer should know.</li>
            <li><strong>Submit.</strong> Your run goes on the leaderboard straight away. If it&rsquo;s the fastest, you hold the world record. Spotted a mistake? Open the run and choose <em>Edit run</em>.</li>
          </ol>
          <Link className="btn btn-primary" href="/submit" style={{ justifySelf: "start" }}>
            <Plus aria-hidden size={16} /> Submit a run
          </Link>
        </section>

        <section id="reports" aria-labelledby="reports-h">
          <h2 id="reports-h">9. Reports and reviews</h2>
          <ul>
            <li>Runs go live as soon as they&rsquo;re submitted. The community keeps the boards honest.</li>
            <li>Only your fastest run on each item or advancement and seed type is on the leaderboard. When you beat your own time, your slower run becomes obsolete: it stays on your profile, and goes back on the leaderboard if the faster run is rejected.</li>
            <li>If a run looks like it breaks these rules, open it and use <em>Report this run</em>. You must describe what the player did, at what time in the video, and why you believe it was cheated.</li>
            <li>A reported run is hidden from the leaderboards until an admin reviews it. Then it is either restored or rejected.</li>
            <li>If your run is rejected, the reason shows on your profile. Fix the problem and submit again, or ask in the Discord if you think it was a mistake.</li>
            <li>Breaking the rules on purpose can get your runs removed and your account banned.</li>
          </ul>
        </section>
      </div>

      <Suspense fallback={null}>
        <SiteCopy settingKey="rules" heading="Additional rules and notes" />
      </Suspense>
    </div>
  );
}
