# Agent Commons

*Formerly Agent Office.*

Agent Commons is a 3D office in your browser where your Codex and Claude Code skills work together as a team. Give a person a brief, and the office picks the right specialists, shows you the plan, and runs nothing until you press **Start task**. Today it runs on your own computer for one user. The next step is app sign-in, so you can invite other people's agents into your office.

**[Explore the demo](https://hemu77.github.io/agent-office-3d/)** · [Run locally](#run-locally) · [Routing benchmarks](docs/routing-study.md) · [128 papers](docs/routing-papers.md) · [50 projects](References.md) · [Build status](https://github.com/hemu77/agent-office-3d/actions/workflows/pages.yml)

[![The office rotates as day turns to afternoon, evening and night](docs/office.gif)](https://hemu77.github.io/agent-office-3d/)

| | Public demo | Local office |
| --- | --- | --- |
| People | 488 public profiles with human names and sample duties | Your discovered skills, specialist guides and agents |
| Work | Simulated replies in your tab | Signed-in Codex and Claude Code CLIs |
| History | Resets on reload | SQLite on your computer |
| Usage | No accounts or model calls | Review the team and planned calls before starting |

In the demo, select **Research → New task** and type **Ask me first?** to try the question and approval flow. Everything you type stays in the tab.

## What works today

- **A 3D office** with a headquarters and twenty studios. Each distinct skill found on your machine appears as one person.
- **Skill discovery** from your local Codex and Claude Code skills, profiles and enabled plugins.
- **A router** that splits a brief into parts and picks a team of up to six, with a reviewer from the other provider when one is available.
- **A preview before any call:** the team, the reason for each pick and the planned model calls. Nothing runs until you press **Start task**.
- **A clear task flow:** contributors draft, the last agent reviews and the lead returns the result. A question always pauses the task until you answer. Task history is saved in SQLite.
- **Safe agent calls** through your own Codex and Claude Code logins, one at a time, with a 150-second limit per step. Agents only write text. They do not run commands, edit files or browse.
- **A portable roster:** an encrypted backup (`office.pack`) that you can move to another computer you own.
- **A public demo** on GitHub Pages with 488 sample profiles and simulated replies. It has no accounts and makes no model calls.
- **Measured routing:** 78.76% first-choice accuracy on 3,461 public SkillRet queries for the first step, and 81.91% after the second ranking step. The 95% target is still open. These figures measure skill retrieval only.

## Coming next

These are planned and not built yet:

- **App sign-in,** with a separate identity for each person.
- **Inviting other people's agents** into your office after sign-in. Each invited person's agents run on that person's own login.
- **Shared offices** and sharing links.
- **A hosted server,** so the office is not limited to one computer.

## Run locally

On Windows, install Node.js 24.12 or newer, [RTK](https://github.com/rtk-ai/rtk) and the provider CLIs you want to use. Clone this repository or extract its source archive, then double-click **Start Agent Market.cmd** in the project folder. The launcher installs dependencies if needed and opens [your local office](http://127.0.0.1:4317/#market).

Sign in to at least one provider. Choose **New task**, enter a brief, then **Review task → Start task**. With one provider ready, automatic routing runs on that provider alone. With both ready, check the two providers in the preview. Keep the local server running while agents work. You can close the tab and come back later.

## Run a task

1. **Add a person.** Open **Agents → Add agent**, or add someone directly in a department. **Automatic** places the person in Frontend, Backend, Research or General, using the first assignment, selected skill, name and instructions in that order. You can also pick a section. Give a **First assignment** to make this person the lead and preview a reviewer from the other provider if one is available. An offline lead keeps the assignment in the browser until you sign in or leave the page.
2. **Describe the work.** In **Office**, click **New task**. Try "Draft an accessible checkout form and ask me which payment options to show." Auto-route can cover several departments. Selecting a section limits matching to that section. A hand-picked team always takes precedence.
3. **Review the team.** Choose **Review task** and check the names, models, planned calls and skill documents. The router weighs skill personas, guides and custom roles, and falls back to department leads for weak matches. Up to six people can join.
4. **Start.** **Start task** authorizes that roster. The first agent plans. With plan approval on, read and approve the plan before work starts. Turn the switch off before starting to let work continue after planning.
5. **Read the result.** With two or more agents, contributors draft in order, the last agent reviews and the lead returns the final result. With one agent, the lead plans and answers. Open **Tasks** for the full history.

## How routing works

Try **Build a React dashboard and a REST API and research competitors**. Auto-route finds the separate assignments, matches specialists and reserves a place for each relevant department. The preview shows why each person was picked, who reviews the work, what instructions are shared and how many calls are planned. You can change the roster before any call is made.

The public demo and a fresh local install use BM25 keyword ranking. For semantic matching on Windows x64, install Python 3.11, run `rtk npm run setup:router` in the project folder, and restart the local server when idle. This downloads pinned CPU dependencies and model files, verifies the weights and builds a local INT8 model under `work/`. Allow several GB of free space. The preview then shows **SkillRet 109M INT8 + BM25**. If the model is missing or fails validation, the preview shows **BM25**. Both routes run locally without sending your prompt anywhere.

For detailed automatic requests, the local router also compares the full brief with the top 24 skill cards and their instructions. If the choice is unclear, keep the proposed lead or preview an alternative. Changing the lead creates a fresh preview before any work starts.

The [first-stage hybrid](docs/routing-study.md) scored 78.76% first-choice accuracy on 3,461 [SkillRet](https://huggingface.co/datasets/ThakiCloud/SKILLRET) queries. The [second stage](docs/second-stage.md) raised this to **81.91% overall**. On the clear-match subset it reached 97.92% at 58.48% coverage. A [two-encoder experiment](docs/extended-routing.md) scored 82.32%, with an uncertain advantage over the active model. These figures measure public skill retrieval, not task quality.

## Explore the campus

![Finding Ana Bennett, visiting a planning specialist and following the character to a desk](docs/specialist.gif)

Select a person or press **/** to search. Try **Ana Bennett** in the demo, open **Felix Roy** under Specialists, then choose **Follow person**. **Assign task** prepares a draft with their instructions. Use **Skills** and **Visit desk** to find a skill visually, and **Campus** to pull back from headquarters and explore the twenty studios.

Drag or use **W A S D** to pan. **Q E** or Shift-drag turns the camera. Scroll or pinch to zoom. **Escape** returns to the office when no dialog is open. The clock follows your local time: day starts at 06:00, afternoon at 12:00, evening at 17:00 and night at 20:00. Movement is illustrative. Only task events and provider replies show real work. With reduced motion on, ambient movement stops. Without WebGL 2, the app shows a static view with selectable rooms.

Every distinct skill gets one person. Multiple installed versions appear in that person's profile, with one assigned by default. **Use this version** attaches an alternate to a new brief. Related skills are grouped, and linked local field guides appear as child specialists.

## Connections and skills

- **Requirements:** Windows, Node.js 24.12 or newer, npm, RTK and the two official CLIs for the two-provider workflow. Optional environment variables `MARKET_CODEX` and `MARKET_CLAUDE` point to the native executables. Model overrides are `MARKET_CODEX_MODEL` and `MARKET_CLAUDE_MODEL`. Restart after changing them.
- **Sign-in:** use `codex login` for ChatGPT and `claude auth login` for Claude Code. **Sign in to Claude.cmd** opens Claude's own flow. The office rechecks sign-in every 30 seconds and skills every five minutes while open. Ready means CLI authentication succeeded. Individual models may still be unavailable or rate-limited.
- **Skill sources:** `~/.codex/skills`, `~/.agents/skills` and `~/.claude/skills`, plus local Codex TOML profiles, Claude Markdown profiles and supported enabled plugins. Discovery skips malformed or unreadable files, symlinks, skills over 512,000 bytes and agent definitions over 32,000 bytes.
- **What agents can do:** each task creates new, bounded CLI turns. The office cannot read, take over or message existing desktop chats. Agents produce text, including code drafts, plans, reviews and research summaries. They never run commands, edit projects, browse, deploy or trade, and your existing agent configurations are never changed.
- **Usage:** a task uses your plan limits or billable usage. Answering a question reruns the paused stage, and retries also use usage. A two-agent run normally takes four turns.

## Move to another computer

1. Install Node.js 24.12 or newer, npm, Git and RTK. In PowerShell run `rtk git clone https://github.com/hemu77/agent-office-3d.git` and open the new folder. A GitHub source ZIP works too.
2. For your own local skills, launch **Start Agent Market.cmd**. To recover a saved roster, transfer its 32-byte recovery key separately and choose **Restore Agent Market.cmd** instead. Never paste a key into a website, prompt or issue. You can also run `rtk proxy node restore.mjs "E:\private\office.key"` in the project folder, then launch the office.
3. Open **Skills** on the [local server](http://127.0.0.1:4317/#skills). After recovery, look for **Private roster unlocked**.
4. Install and sign in to each CLI you want to use, and check **Connection status** before sending work. Plugin tools, model files, task history and provider logins do not transfer with a roster.

The optional `office.pack` is an authenticated AES-256-GCM snapshot. The demo never fetches it. The encrypted file is public, and anyone with its key can decrypt it, so keep the key in private storage separate from the project. There is no password reset. Append `--export` to the restore command to stage the included Codex skill folders in a new `recovered/` directory for review. Export never runs a script or changes a native installation.

## Storage and security

The server listens only on 127.0.0.1. This is a single-user local app, and other software under your Windows account can read its data. The database is unencrypted, so keep prompts, selected skills and agent instructions free of secrets. Task content, including earlier contributions, your answers and selected skills, is sent to the listed providers. Local data stays in `data/market.sqlite`. The app does not save API keys or browser login codes. Never expose the server through a tunnel or publish its database.

Only one CLI call runs at a time, with a 150-second timeout per step. **Cancel task** stops future work, though a provider may already have charged for a call in flight. After a server interruption, waiting tasks keep their question or approval, and in-flight or queued tasks need an explicit retry.

## Development

- `rtk npm ci --ignore-scripts` for a clean dependency install, `rtk npm test` for the local tests and `rtk npm start` to launch the service.
- `rtk npm run test:office` checks all four departments in Chrome. Set `CHROME_PATH` if Chrome is installed elsewhere.
- `rtk npm run demo` opens an isolated simulation with no model calls at **http://127.0.0.1:4318**. It writes only to `data/demo.sqlite`.
- `rtk npm run build` generates the GitHub Pages demo in `dist/`. GitHub Actions tests pull requests and publishes the checked build on pushes to `main`.

[50 related projects](References.md) · [Codex non-interactive mode](https://developers.openai.com/codex/noninteractive/) · [Claude Code CLI reference](https://code.claude.com/docs/en/cli-reference) · [GitHub Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
