# Agent Office reference guide

Reviewed on December 11, 2026. [Agent Office](https://github.com/AgentSystemLabs/agent-office) makes workers visible in a 3D room and lets them message peers. [Totem](https://totemlayer.com/) groups assignments, shared context and handoffs around work that needs doing.

[Ouro Labs town](https://market.ourolabs.ai/town) informed the full-screen world, camera movement and selection of individual people. The isometric campus, characters and buildings use original Three.js geometry.

## What shaped this build

- **Frontend** — Department labels reveal the team. Each person has an inspectable profile. [Officepals](https://github.com/guluguludog0-commits/officepals) highlighted the importance of seeing who needs attention. [Agent Atrium](https://github.com/Venutian/agent-atrium) informed the link between a spatial view and a thread.
- **Backend** — [Agent Chat](https://github.com/TobiasCoding/agent-chat-mcp) uses durable local messages. [Agent Council](https://github.com/team-attention/agent-council) uses a lead to synthesize contributions. The market keeps one local transcript, gives each contributor the preceding messages and returns the final answer to the lead.
- **Research and approvals** — [Agent Collab Skills](https://github.com/WenyuChiou/agent-collab-skills) separates roles from the runtime and emphasizes human checkpoints. The market previews the roster and uses a separate decision for the plan. Questions pause only the affected task.
- **Trade-off** — [Open Agent Bridge](https://github.com/kevinArgueta96/open-agent-bridge) describes bidirectional MCP communication between client tools. This version coordinates new CLI calls within a market task. It cannot intercept or inject messages into independent desktop chats.

## How to read the list

I searched GitHub for 3D agent offices, Claude and Codex visualization, coordination, pixel dashboards, agent communication and skill marketplaces. I screened the introductory sections of 55 READMEs and kept 50 additional projects with distinct README revisions. I excluded the original reference, an office-interior design tool, a generic download page, an unclear introduction and a specialized website audit. Some projects may share code or design ancestry. This is a discovery list. I did not install or security-audit these repositories. Each note is an idea to evaluate.


### 3D offices

1. [vitormenoli/agent-office-3d](https://github.com/vitormenoli/agent-office-3d#readme) — Visualize hook events as characters so a working pose has a real cause.
2. [leonvanzyl/cubefarm](https://github.com/leonvanzyl/cubefarm#readme) — Connect the team’s assignments to issue-level progress.
3. [develop212/agent-floor](https://github.com/develop212/agent-floor#readme) — Give a project or discipline a recognizable part of the scene.
4. [Extalia-VO/extalia-virtual-agent](https://github.com/Extalia-VO/extalia-virtual-agent#readme) — Compare a multi-provider office with the two local CLI stalls.
5. [QingJ01/magpie-agent-office](https://github.com/QingJ01/magpie-agent-office#readme) — Separate time spent working from time waiting on approval.
6. [arxdsilva/agent-office](https://github.com/arxdsilva/agent-office#readme) — Keep shared project memory independent of any single worker session.
7. [IVibeStuff/agent-office](https://github.com/IVibeStuff/agent-office#readme) — Make idle and active states visually distinct.
8. [jwuthri-cloud/Codly](https://github.com/jwuthri-cloud/Codly#readme) — Use a lead to plan, then pause for the user before execution.
9. [guluguludog0-commits/officepals](https://github.com/guluguludog0-commits/officepals#readme) — Make the worker waiting on a person easy to spot.
10. [standahorvath/cat-agents](https://github.com/standahorvath/cat-agents#readme) — Distinguish a parent session from its smaller delegated workers.
11. [CodeByPinar/agent-hq-3d](https://github.com/CodeByPinar/agent-hq-3d#readme) — Combine task records with a spatial status panel.

### Visual workspaces

12. [KbWen/agent-virtual-office](https://github.com/KbWen/agent-virtual-office#readme) — Make sample states unmistakable when demonstrating the UI.
13. [percheniy/office-for-claude-agents](https://github.com/percheniy/office-for-claude-agents#readme) — Offer a browser view that spans both Claude and Codex.
14. [caglarutkuguler/cubicle](https://github.com/caglarutkuguler/cubicle#readme) — Keep a simple adapter contract for status producers.
15. [bignutchanon/pixel-office](https://github.com/bignutchanon/pixel-office#readme) — Tie an agent’s desk to a real session.
16. [oiuv/Star-Office-UI](https://github.com/oiuv/Star-Office-UI#readme) — Use provider events to drive changes in a lightweight scene.
17. [ChaconLucas/coworking-agents](https://github.com/ChaconLucas/coworking-agents#readme) — Present sessions from different providers consistently.
18. [Venutian/agent-atrium](https://github.com/Venutian/agent-atrium#readme) — Make individual threads inspectable from the workspace.
19. [ray24724919/pixel-agents-multi](https://github.com/ray24724919/pixel-agents-multi#readme) — Keep the control room local to the machine running the agents.
20. [lafuan/Codex-Office](https://github.com/lafuan/Codex-Office#readme) — Make session launch and delegation visible from one place.

### Coordination and review

21. [team-attention/agent-council](https://github.com/team-attention/agent-council#readme) — Collect several opinions and give one lead responsibility for synthesis.
22. [WenyuChiou/agent-collab-skills](https://github.com/WenyuChiou/agent-collab-skills#readme) — Cap context and keep resumable checkpoints for authorized work.
23. [krokozyab/Agent-Fusion](https://github.com/krokozyab/Agent-Fusion#readme) — Distinguish shared context from indiscriminate access to local files.
24. [SQMY-dor/openmirasim](https://github.com/SQMY-dor/openmirasim#readme) — Use a central owner for coordination across clients.
25. [anthod0/pontia](https://github.com/anthod0/pontia#readme) — Let work progress while the browser is closed.
26. [rongarede/claude-skills-orchestration](https://github.com/rongarede/claude-skills-orchestration#readme) — Package repeatable collaboration methods as skills.
27. [skyhua0224/ai-collab](https://github.com/skyhua0224/ai-collab#readme) — Separate planning, implementation, review and delivery stages.
28. [MillerKing0702/RelayPane](https://github.com/MillerKing0702/RelayPane#readme) — Support a named lead with explicit assignment to assistants.
29. [peterfangtw/squadron](https://github.com/peterfangtw/squadron#readme) — Use a different model to review a peer’s draft.
30. [zezhuyu/AgentSlack](https://github.com/zezhuyu/AgentSlack#readme) — Separate project conversations and retain handoff history.

### Status and attention

31. [rdwnilyas-coder/pixel-hero-agents](https://github.com/rdwnilyas-coder/pixel-hero-agents#readme) — Make different sessions visually identifiable.
32. [ranucho/beekeeper](https://github.com/ranucho/beekeeper#readme) — Distinguish waiting for the user from ordinary inactivity.
33. [nguyensongtai/agent-factory](https://github.com/nguyensongtai/agent-factory#readme) — Consider an operating view for several local terminal sessions.
34. [andretmarques/pixel-agent-pals](https://github.com/andretmarques/pixel-agent-pals#readme) — Keep the layout readable on smaller second screens.
35. [linziyou0601/claude-code-dashboard](https://github.com/linziyou0601/claude-code-dashboard#readme) — Expose the cost of running agents alongside their activity.
36. [seong-uk-b/sub-agent-view](https://github.com/seong-uk-b/sub-agent-view#readme) — Allow inspection of a subagent’s own work.
37. [Stefan-Paun/agent-board](https://github.com/Stefan-Paun/agent-board#readme) — Show how a main worker relates to delegated workers.

### Agent communication

38. [howardpen9/tmux-bridge-mcp](https://github.com/howardpen9/tmux-bridge-mcp#readme) — Compare terminal-mediated delivery with a typed relay.
39. [Dekelelz/let-them-talk](https://github.com/Dekelelz/let-them-talk#readme) — Make agent discussion and operator controls visible together.
40. [sidkandan/universal-remote-control](https://github.com/sidkandan/universal-remote-control#readme) — Consider how a human responds to another provider from one place.
41. [kevinArgueta96/open-agent-bridge](https://github.com/kevinArgueta96/open-agent-bridge#readme) — Compare local bidirectional MCP delivery with a fixed sequence.
42. [Alireza29675/teamctl](https://github.com/Alireza29675/teamctl#readme) — Model teams as named roles with specific communication responsibilities.
43. [luisestebanveragomez/agents-mesh](https://github.com/luisestebanveragomez/agents-mesh#readme) — Keep the communication layer separate from the visual shell.
44. [tulong66/agent-bus-mcp](https://github.com/tulong66/agent-bus-mcp#readme) — Signal a waiting recipient when new work arrives.
45. [TobiasCoding/agent-chat-mcp](https://github.com/TobiasCoding/agent-chat-mcp#readme) — Use durable local messages and incremental reads to support recovery.
46. [moinulmoin/agent-network](https://github.com/moinulmoin/agent-network#readme) — Keep discovery, identity and message delivery distinct.

### Workspaces and skills

47. [NanmiCoder/cc-haha](https://github.com/NanmiCoder/cc-haha#readme) — Make permissions and session context visible in a desktop workspace.
48. [Array-Ventures/coworker](https://github.com/Array-Ventures/coworker#readme) — Organize assignments around a conversational team member.
49. [aiudalabs/aiudalabs-marketplace](https://github.com/aiudalabs/aiudalabs-marketplace#readme) — Keep skills and agent profiles separately addressable across tools.
50. [josefes23/agent-ai-skills](https://github.com/josefes23/agent-ai-skills#readme) — Assess a workflow with observable checks before treating it as verified.
