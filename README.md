# Agent Office

An interactive Three.js campus for Codex and Claude Code. Find the person who represents a skill, give them a brief, and watch the team plan, ask questions, pass drafts to a reviewer and return a result.

**[Explore the demo](https://hemu77.github.io/agent-office-3d/)** · [Run locally](#run-locally) · [Routing benchmarks](docs/routing-study.md) · [128 papers](docs/routing-papers.md) · [50 projects](References.md) · [Build status](https://github.com/hemu77/agent-office-3d/actions/workflows/pages.yml)

[![The office rotates as day turns to afternoon, evening and night](docs/office.gif)](https://hemu77.github.io/agent-office-3d/)

| | Public demo | Local office |
| --- | --- | --- |
| People | 488 public profiles with human names and sample duties | Your discovered skills, specialist guides and agents |
| Work | Simulated replies in your tab | Signed-in Codex and Claude Code CLIs |
| History | Resets on reload | SQLite on your computer |
| Usage | No accounts or model calls | Review the team and planned calls before starting |

In the demo, select **Research → New task** and type **Ask me first?** to try the question and approval flow. Everything you type stays in the tab.

## Run locally

On Windows, install Node.js 24.12+, [RTK](https://github.com/rtk-ai/rtk) and the provider CLIs you want to use. Clone this repository or extract its source archive. Double-click **Start Agent Market.cmd** in the project folder. The launcher installs dependencies if needed and opens [your local office](http://127.0.0.1:4317/#market).

Sign in to at least one provider. Choose **New task**, enter a brief, then **Review task → Start task**. With one provider ready, automatic routing can run on that provider alone. With both ready, check the two providers in the preview. Keep the local server running while agents work. You can close the tab and return later.

## Move to another computer

1. Install Node.js 24.12 or newer, npm, Git and RTK. In PowerShell run `rtk git clone https://github.com/hemu77/agent-office-3d.git` and open the new folder. A GitHub source ZIP works too.
2. For your own local skills, launch **Start Agent Market.cmd**. To recover a saved roster, transfer the corresponding 32-byte recovery key separately and choose **Restore Agent Market.cmd** instead. Select the key file on your computer. Never paste a key into a website, prompt or issue. Alternatively run `rtk proxy node restore.mjs "E:\private\office.key"` in the project folder, then launch the office.
3. Open **Skills** on the [local server](http://127.0.0.1:4317/#skills). After recovery, look for **Private roster unlocked**. Search by the real skill name or the person's alias. **Visit desk** shows the assigned method, alternate versions and linked specialists. Newly installed skills take priority over matching snapshots.
4. Install and sign in to each CLI you want to use. Check **Connection status** before sending work. Plugin tools, external dependencies, model files, task history and provider logins do not transfer with a roster. Reinstall native plugins in the host app as needed.

The optional `office.pack` is an authenticated AES-256-GCM snapshot. The demo uses a separate role library and never fetches it. The encrypted file is public. Anyone with its key can decrypt it. Keep the key in private storage separate from the project. Restoring checks the file before copying the key into ignored `data/office.key`. Close the server and remove that local copy to lock the roster again. This does not erase earlier task records. Keep a known-good revision and a backup of the key. There is no password reset.

The office can use recovered skill text immediately. To stage the included user-installed Codex skill folders for native use, append `--export` to the restore command. This creates a new `recovered/` directory and refuses to overwrite one. Review the files, paths and dependencies before copying selected subfolders into the matching skill roots in your home directory. Export never executes a script or changes a native installation. This is a point-in-time backup. Later local edits stay on that computer.

## How routing works

Try **Build a React dashboard and a REST API and research competitors**. Auto-route looks for separate assignments, matches specialists and reserves a place for each relevant department. The preview shows why each person was picked, who reviews the work, what instructions are shared and how many calls are planned. You can change the roster before any calls.

The public demo and a fresh local install use BM25 keyword ranking. For semantic matching on Windows x64, install Python 3.11 and run `rtk npm run setup:router` in the project folder, then restart the local server when idle. This downloads pinned CPU dependencies and model files, verifies the weights and builds a local INT8 model under `work/`. Allow several GB of free space. The local preview should say **SkillRet 109M INT8 + BM25**. Initial indexing takes a few seconds. If the model is missing, fails validation or the queue is full, the preview says **BM25**. Both routes work locally without sending your prompt anywhere.

On detailed automatic requests the local router also compares the full brief with the top 24 skill cards and their instructions. If the choice is unclear, keep the proposed department lead or preview an alternative. Changing the lead creates a fresh preview before any work starts.

The [first-stage hybrid](docs/routing-study.md) scored 78.76% first-choice accuracy on 3,461 [SkillRet](https://huggingface.co/datasets/ThakiCloud/SKILLRET) confirmation queries. The [second stage](docs/second-stage.md) raised this to **81.91% overall**. The clear-match subset reached 97.92% at 58.48% coverage. A [two-encoder experiment](docs/extended-routing.md) scored 82.32%, with an uncertain advantage over the active model. The all-request target of 95% remains open. These figures measure public skill retrieval. Local task completion and provider quality remain separate questions.

## Explore the campus

![Finding Ana Bennett, visiting a planning specialist and following the character to a desk](docs/specialist.gif)

Select a person or press **/** to search. Try **Ana Bennett** in the demo, open **Felix Roy** under Specialists, then choose **Follow person**. The camera follows the character through the studio. **Assign task** prepares a draft with their instructions. Use **Skills** and **Visit desk** to find a skill visually. Use **Campus** to pull back from headquarters and explore twenty studios.

Drag or use **W A S D** to pan. **Q E** or Shift-drag turns the camera. Scroll or pinch to zoom. **Escape** returns to the office when no dialog is open. The clock uses the browser’s local time. Day starts at 06:00, afternoon at 12:00, evening at 17:00 and night at 20:00. Choose a lighting preview from the clock menu. Movement is illustrative. Only task events and provider replies indicate real work. With reduced motion enabled, ambient movement stops. If WebGL 2 is unavailable, the app shows a static rendering with selectable rooms.

Every distinct discovered skill name gets one person. Multiple installed versions appear in that person’s profile. One version is assigned by default. **Use this version** attaches an alternate to a new brief. The app groups related skill names and maps linked local field guides as child specialists. A specialist includes the parent workflow and the chosen field guide. Profiles use the project’s concise communication, minimal implementation and verification principles. They do not change your global configuration.

## Run a task

1. Open **Agents → Add agent** or add someone directly in a department. **Automatic** uses the first assignment, selected skill, name and instructions in that order to place the person in Frontend, Backend, Research or General. You can also select a section. Give a **First assignment** to make this person the lead and preview a reviewer from the other provider if available. Choose **Start task** to confirm. An offline lead keeps the assignment in the browser composer until you sign in or leave the page. A profile alone becomes eligible for matching work without making any account calls.
2. In **Office**, click **New task** and describe the work. Try “Draft an accessible checkout form and ask me which payment options to show.” Auto-route can cover several departments. Selecting a section limits automatic matching to that section. A hand-picked team takes precedence.
3. Choose **Review task**. Check the names, models, planned calls and skill documents. The router considers available skill personas, guides and custom roles and uses department leads for weak matches. It prefers a reviewer from the other provider when available. Up to six people can join. Imported CLI roles require manual assignment. Select the exact profiles when both providers are essential.
4. **Start task** authorizes that roster. The first agent plans. With plan approval on, read the proposed plan and approve it before work starts. Turn the switch off before starting to let work continue after planning. A question always pauses the task until you answer. Other queued tasks can run during the pause.
5. For two or more agents, contributors draft in order, the last agent reviews and the lead returns the final result. Every turn receives the preceding messages. For a single agent the lead both plans and answers. Open **Tasks** for full history and copy individual messages. The follow button in the camera controls tracks active assignments.

## Connections and skills

- Windows, Node.js 24.12 or later, npm, RTK and the two official CLIs are required for the two-provider workflow. The included launch script prefers the installed Codex desktop runtime over an older npm copy. Optional environment variables `MARKET_CODEX` and `MARKET_CLAUDE` can point to the corresponding native executables. Model overrides are `MARKET_CODEX_MODEL` and `MARKET_CLAUDE_MODEL`. Restart after changing them.
- Use `codex login` for ChatGPT and `claude auth login` for Claude Code. **Sign in to Claude.cmd** opens Claude’s own flow. If prompted, paste a fresh authorization code only in the terminal that started that login. The market rechecks sign-in every 30 seconds and skills every five minutes while open. Restart when idle for an immediate refresh. Ready means CLI authentication succeeded. Individual models may still be unavailable or rate-limited.
- Direct skill roots include `~/.codex/skills`, `~/.agents/skills` and `~/.claude/skills`. The app reads local Codex TOML profiles and Claude Markdown profiles, plus supported enabled plugins. It requests enabled skills from the local Codex app server and falls back to local folders and registered plugins when unavailable. Desktop-only entries can also come from a restored snapshot. Discovery skips malformed or unreadable files, symlink entries, skills over 512,000 bytes and agent definitions over 32,000 bytes.
- Matching skill names and normalized contents share one entry. Differing versions stay separate in the skill catalog. The app snapshots the team’s assigned skills, selected **SKILL.md** and specialist guides. The full team receives those instructions. Other linked files, scripts, plugin tools, memory and old conversation histories are outside this workflow. If a custom profile’s skill changes, recreate the profile with the new version.
- The market creates new, bounded CLI turns. It cannot read, take over or message existing desktop chats. Agent profiles contribute role instructions. The agents produce text, including code drafts, plans, reviews and research synthesis. They do not run commands, edit projects, browse for live research, deploy or trade. Changes are never written into your existing agent configurations.
- A task can use your plan limits or billable usage. Each answer to a question reruns the paused stage. Retrying can also consume usage. A two-agent run normally takes four turns. A signed-out provider cannot be selected.

## Storage and recovery

The server listens only on 127.0.0.1. Use the numeric URL. This is a single-user local app. Other software running under your Windows account can access its data. The database is unencrypted. Keep prompts, selected skills and agent instructions free of secrets. The app sends task content to the listed providers, including prior contributions, user answers and selected skills. Local data stays in `data/market.sqlite` with SQLite journal files. The app does not save API keys or browser login codes.

Only one CLI call runs at a time. Each step has a 150-second timeout. Use **Cancel task** to halt future work. A provider may already have charged for an in-flight call. After server interruption, waiting tasks retain their question or approval. In-flight and queued tasks require explicit retry. Check the prior messages first. A server-side error may occur after a provider accepted work.

## Development

After installing development dependencies, run `rtk npm run test:office` to check all four departments in Chrome. Set `CHROME_PATH` if Chrome is installed in a different location. The test adds a lead in each room, checks the active worker label, and verifies the handoff and result with an in-memory database and simulated replies.

From PowerShell in the project folder, use `rtk npm ci --ignore-scripts` for a clean dependency install, `rtk npm test` for the local tests and `rtk npm start` to launch the service. **Start Agent Market.cmd** also handles dependency installation from the lockfile.

Run `rtk npm run demo` and open **http://127.0.0.1:4318** for an isolated simulation with no model calls. Type “Ask me first?” to exercise the question, reply, approval and completion steps. The demo writes only to `data/demo.sqlite`.

Run `rtk npm run build` to generate the GitHub Pages demo in `dist/`. Only the browser assets, sample profiles, shared workflow and third-party notices are included. GitHub Actions tests pull requests and publishes the checked build on pushes to `main`. Keep the CLI server on loopback. Never expose it through a tunnel or publish its database.

[50 related projects](References.md) · [Codex non-interactive mode](https://developers.openai.com/codex/noninteractive/) · [Claude Code CLI reference](https://code.claude.com/docs/en/cli-reference) · [GitHub Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
