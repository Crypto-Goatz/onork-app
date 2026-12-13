/**
 * The two "connect" walkthroughs: /guides/connect-0n3 and /guides/connect-0ntask.
 *
 * WHY NOT lib/guides/registry.ts. That registry is the "Build With 0n" series:
 * markdown articles with a build time and a revenue line, rendered by
 * app/guides/[slug]. A setup walkthrough has neither, and it needs numbered
 * steps that feed HowTo JSON-LD. So these two are their own routes
 * (app/guides/connect-0n3, app/guides/connect-0ntask), rendered by
 * components/guides/ConnectGuide.tsx from the data below.
 *
 * ONE ARRAY, TWO OUTPUTS. Each step is plain text. The page renders it and the
 * HowTo JSON-LD is built from the same strings, so the schema and the visible
 * steps cannot drift apart. Inline markers: **Button label** for a UI label a
 * person clicks, `literal` for something they type or paste. The JSON-LD drops
 * the markers.
 *
 * EVERY STEP IS DERIVED FROM CODE, read 2026-12-12. Where a label is quoted,
 * it is the label in the source today:
 *   0n3          ~/Github/0n3 — web/src/Install.jsx (guided setup), web/src/App.jsx
 *                (Auth: sign-in card), install.js (per-client setup lines),
 *                oauth-page.js (the "Sign in with 0n3" allow page), http.js
 *                (/mcp and /oauth/authorize refusals), web/src/Connect.jsx,
 *                web/src/Vault.jsx; shared auth project in web/src/api.js
 *   0nCore       lib/on3/vault-mirror.ts + app/api/connect/location/route.ts
 *                (a connected client account is written to the 0n3 vault as
 *                "CRM · <account name>")
 *   0nTask       ~/Github/0ntask-studio — src/App.tsx (sign-in screen, Settings
 *                tabs), src/components/AiPlatformPicker.tsx (Your AI panel),
 *                src/components/ApiSettings.tsx (API & webhooks),
 *                src/components/Onboarding.tsx, src/components/TaskDetail.tsx,
 *                src/components/EmailSignIn.tsx, api/v1/mcp.ts, api/v1/skill.ts,
 *                api/auth/0n3/{start,callback}.ts, api/_lib/verified-email.ts
 *   Claude's own dialogs (Add custom connector, request headers, Detected
 *   sign-in, Owner-only on Team/Enterprise, the + menu, Customize > Skills):
 *   claude.com/docs/connectors/custom/add-unlisted.md and
 *   claude.com/docs/skills/overview.md, read 2026-12-12.
 *
 * Rules these pages follow: say "your CRM" / "client account", never a CRM
 * vendor name; 0n3's units of work are "jobs"; no price except the
 * CRM_PLAN_NOTE that FxCtaRow prints from lib/offer.ts.
 */

export interface GuideStep {
  /** Short imperative title. */
  title: string
  /** One paragraph. **Label** and `literal` markers allowed. */
  text: string
  /** Something to copy: a URL or a command. Shown in a code block. */
  code?: string
  /** An external page the step opens. */
  link?: { href: string; label: string }
}

export interface GuideAside {
  title: string
  text: string
  code?: string
  /** A sentence after the code block. */
  after?: string
}

export interface GuideTrouble {
  /** What the person notices, in a few words. */
  symptom: string
  /** The exact text the product shows, when there is one. */
  message?: string
  /** Where that text appears. */
  where: string
  /** What it means and what to do. */
  fix: string
}

export interface ConnectGuideData {
  slug: 'connect-0n3' | 'connect-0ntask'
  /** <title> (the layout appends " · 0nCore") and the HowTo name. */
  title: string
  description: string
  /** Visible breadcrumb label for this page. */
  crumb: string
  kicker: string
  h1: [string, string]
  lead: string
  start: { href: string; label: string; cro9: string }
  art: { src: string; width: number; height: number }
  /** HowToTool names for the JSON-LD. Short nouns. */
  tools: string[]
  needs: string[]
  fit: string[]
  stepsHead: [string, string]
  steps: GuideStep[]
  asides: GuideAside[]
  worked: string[]
  troubles: GuideTrouble[]
  /** Short Q&A, rendered and emitted as the page's one FAQPage. */
  faq: { q: string; a: string }[]
  next: { href: string; title: string; text: string; cro9: string }
}

/** The date these steps were last checked against the code. Absolute on purpose: the pages are static. */
export const CONNECT_GUIDES_CHECKED = '12 December 2026'

const ON3_MCP = 'https://0n3.app/mcp'
const ONTASK_MCP = 'https://app.0ntask.com/api/v1/mcp'

export const CONNECT_0N3: ConnectGuideData = {
  slug: 'connect-0n3',
  title: 'Connect 0nCore to 0n3 and Claude, step by step',
  description:
    // 150 characters or fewer: search results cut longer descriptions.
    'Sign in to 0n3 with your 0nCore email and password, add 0n3 to Claude as a connector at https://0n3.app/mcp, and check that it works. Eight steps.',
  crumb: 'Connect 0n3',
  kicker: 'Guide · 0nCore and 0n3',
  h1: ['Connect 0nCore to 0n3.', 'Then plug in Claude.'],
  lead:
    '0n3 is the runtime at 0n3.app: one identity, one vault for your connections, and an MCP server at https://0n3.app/mcp that Claude and other assistants can use. You sign in to it with the same email and password you use for 0nCore.',
  start: { href: 'https://0n3.app/install?mode=wizard', label: 'Open 0n3.app/install', cro9: 'guide_connect_0n3_open_install' },
  art: { src: '/fx/fx-connect-0n3.webp', width: 1600, height: 900 },
  tools: ['A 0nCore account', 'Claude (claude.ai or the Claude desktop app)'],
  needs: [
    'The email and password you sign in to 0nCore with.',
    'Claude, on claude.ai or in the Claude desktop app. Using Claude Code instead? It has its own card after the steps.',
    'On a Claude Team or Enterprise plan, an Owner adds custom connectors for the whole organization. Members then press Connect.',
  ],
  fit: [
    '0nCore and 0n3 use the same sign-in. The 0n3 sign-in card says so: "Same account as 0nmcp.com and 0nCore."',
    'Your account is matched on your email address, so sign in with the email you use for 0nCore.',
    'Client accounts you connect in 0nCore are also written to your 0n3 vault, as a connection named "CRM · " followed by the account name.',
    'Each AI gets its own access, so you can switch one off on 0n3.app/tokens without touching the others.',
  ],
  stepsHead: ['Eight steps.', 'One sign-in.'],
  steps: [
    {
      title: 'Open the 0n3 install page',
      text: 'Go to 0n3.app/install. If it asks how you want to set up, choose **Guided setup**. It walks you through six short steps and ticks each one off as you go.',
      link: { href: 'https://0n3.app/install?mode=wizard', label: 'Open 0n3.app/install' },
    },
    {
      title: 'Sign in with your 0nCore email and password',
      text: 'In step 1 of the guided setup, press **Sign in**. Type the email and password you use for 0nCore, tick the captcha if one shows, and press **Sign in**. You come straight back to the install page, which now says **You\'re signed in as** and your email.',
    },
    {
      title: 'Pick Claude',
      text: 'In step 2, click **Claude (desktop & claude.ai)**. Claude signs in to 0n3 by itself, so step 3 has no key to make: press **Got it — next step →**.',
    },
    {
      title: 'Add 0n3 as a custom connector in Claude',
      text: 'In Claude, open your connectors and choose **Add custom connector**. For the name, type `0n3`. For the URL, type the address below. Press **Continue**, keep the sign-in settings Claude fills in for you (marked **Detected**), and press **Add**.',
      code: ON3_MCP,
    },
    {
      title: 'Press Connect, then allow it on 0n3',
      text: 'Press **Connect** in Claude. A 0n3 page opens and asks whether Claude may use your 0n3 account. If you are already signed in to 0n3 in that browser, it shows **Continue as** and your email: press **Allow**. If not, open **Use email and password**, sign in with your 0nCore email and password, and press **Sign in and allow**. You go back to Claude.',
    },
    {
      title: 'Ask Claude "whoami"',
      text: 'Start a new chat in Claude, turn on **0n3** from the **+** menu, and type `whoami`. Claude answers with your email and the apps your 0n3 account holds.',
    },
    {
      title: 'Press Check now on the install page',
      text: 'Back on 0n3.app/install, go to step 5 and press **Check now**. 0n3 looks for a call from Claude in the last 15 minutes. When it finds one, it says Claude reached 0n3 and **It works!**',
    },
    {
      title: 'Add your first app',
      text: 'In step 6, press **Connect an app**. The **Application connector** page lists every service 0n3 can reach. Search for one, then press **Sign in** on its tile where it offers one, or **Connect** to paste a key. Each app you add is one more job Claude can do for you.',
    },
  ],
  asides: [
    {
      title: 'Using Claude Code instead',
      text: 'In step 2 pick **Claude Code**, then press **Make the key for Claude Code** in step 3. The key is named after Claude Code and today\'s date, and you see it only once. Step 4 shows this line with your key already filled in. Paste it in Terminal and press Enter:',
      code: `claude mcp add --transport http --scope user 0n3 ${ON3_MCP} --header "Authorization: Bearer <your key>"`,
      after: 'Then run `claude mcp list`: 0n3 should show as connected. Start Claude and type `whoami`.',
    },
    {
      title: 'Another assistant',
      text: '0n3.app/install also has setup steps for ChatGPT, Cursor, VS Code, Gemini CLI, Codex CLI, Windsurf, Cline, Continue and Grok Bot. They all point at the same address:',
      code: ON3_MCP,
    },
  ],
  worked: [
    'In Claude, `whoami` answers with the email you use for 0nCore and lists your connected apps.',
    'On 0n3.app/install, the check in step 5 ends with **It works!** and the step is ticked.',
    'On 0n3.app/vault, under **What is connected**, you see your connections, including each client account you connected in 0nCore as "CRM · " plus its name.',
    'When you add an app, 0n3 says **Saved to your vault.**, or that the app **is connected and in your vault**.',
  ],
  troubles: [
    {
      symptom: '0n3 asks you to tick the captcha',
      message: 'Tick the captcha first.',
      where: '0n3 sign-in card',
      fix: 'Tick the captcha box on the card, then press Sign in again. Each try uses up the tick, so tick it again after any error.',
    },
    {
      symptom: '0n3 asks for a code',
      message: 'We emailed <your email> a code to confirm it is you.',
      where: '0n3 sign-in card',
      fix: 'Your email address is not confirmed yet. Type the code from that email, or press the button in it.',
    },
    {
      symptom: '0n3 will not take your 0nCore password',
      where: '0n3 sign-in card',
      fix: 'If you sign in to 0nCore with Google, LinkedIn or Slack, your account may have no password yet. Press Forgot your password?, then Email me a code, and choose one. On the page Claude opens in step 5 you can also use Continue with Google.',
    },
    {
      symptom: 'The allow page sends you back to sign in',
      message: 'Your sign-in expired. Sign in again.',
      where: '0n3 allow page, opened from Claude',
      fix: 'Sign in on that page again, or press Connect in Claude again to start over.',
    },
    {
      symptom: 'Claude Code cannot reach 0n3',
      message: 'Missing bearer token. Send Authorization: Bearer <your 0n_ token> — find it at 0n3.app/tokens — or connect through OAuth (see /.well-known/oauth-authorization-server).',
      where: 'Any assistant that calls https://0n3.app/mcp without a key',
      fix: 'The call reached 0n3 without your key. Run the whole line from step 4 of the install page again, including the --header part.',
    },
    {
      symptom: 'The key stopped working',
      message: 'Invalid, expired or revoked 0n token.',
      where: 'Any assistant that calls https://0n3.app/mcp',
      fix: 'The key was switched off, mistyped, or swapped for a newer one. Make a new key in step 3 of the install page and add 0n3 again.',
    },
    {
      symptom: 'Check now finds nothing',
      message: 'Your AI has not reached 0n3 yet. Finish step 4, type "whoami" in your AI, then press Check now again.',
      where: '0n3.app/install, step 5',
      fix: 'Check now looks back 15 minutes. Make sure 0n3 is turned on in that chat, ask whoami, then press Check now again within 15 minutes.',
    },
    {
      symptom: 'The key is for the wrong AI',
      message: 'This key is for a different AI. Make a new one for Claude Code.',
      where: '0n3.app/install, step 3',
      fix: 'You changed the AI in step 2 after making a key. Make the key again for the AI you picked.',
    },
    {
      symptom: 'Claude has no "Add custom connector"',
      where: 'Claude, on a Team or Enterprise plan',
      fix: 'Only an Owner can add a custom connector for the organization. Ask an Owner to add https://0n3.app/mcp. You then find it in your connectors and press Connect.',
    },
  ],
  faq: [
    {
      q: 'Do I need a separate account for 0n3?',
      a: 'No. 0nCore and 0n3 use the same sign-in, so the email and password you use for 0nCore open 0n3.app. The account is matched on your email address.',
    },
    {
      q: 'What is the 0n3 MCP server address?',
      a: 'https://0n3.app/mcp. Claude, ChatGPT, Cursor and the other assistants on 0n3.app/install all connect to that one address.',
    },
    {
      q: 'Do I paste a key into claude.ai?',
      a: 'No. Claude signs in to 0n3 by itself: you press Connect, then Allow on the 0n3 page. Claude Code is different: it uses a key you make on 0n3.app/install.',
    },
    {
      q: 'Will my client accounts from 0nCore show up in 0n3?',
      a: 'Client accounts you connect in 0nCore are also written to your 0n3 vault, as a connection named "CRM · " followed by the account name. You see them on 0n3.app/vault.',
    },
    {
      q: 'How do I switch Claude off later?',
      a: 'Revoke its access on 0n3.app/tokens, or remove the connector in Claude. Each AI has its own access, so the others keep working.',
    },
  ],
  next: {
    href: '/guides/connect-0ntask',
    title: 'Next: connect 0nTask',
    text: 'Sign in to the AI task board with the same account, and let Claude work the tasks you hand it.',
    cro9: 'guide_connect_0n3_next_0ntask',
  },
}

export const CONNECT_0NTASK: ConnectGuideData = {
  slug: 'connect-0ntask',
  // About 60 characters with the ' · 0nCore' suffix the layout adds.
  title: 'Connect 0nTask to 0nCore and Claude, step by step',
  description:
    'Sign in to 0nTask with your 0nCore account through Sign in with 0n3, make a 0nTask key, and add 0nTask to Claude as a connector.',
  crumb: 'Connect 0nTask',
  kicker: 'Guide · 0nCore and 0nTask',
  h1: ['Connect 0nTask.', 'Let Claude work your list.'],
  lead:
    '0nTask is the AI task board at app.0ntask.com. Sign in with the account you already use for 0nCore, then connect Claude so it can pick up the tasks you hand it, do them and report back.',
  start: { href: 'https://app.0ntask.com/', label: 'Open app.0ntask.com', cro9: 'guide_connect_0ntask_open_app' },
  art: { src: '/fx/fx-connect-0ntask.webp', width: 1600, height: 900 },
  tools: ['A 0nCore account', 'Claude (claude.ai, the Claude desktop app or Claude Code)'],
  needs: [
    'The email and password you sign in to 0nCore with.',
    'Claude, on claude.ai or in the Claude desktop app. Using Claude Code instead? It has its own card after the steps.',
    'On a Claude Team or Enterprise plan, an Owner adds custom connectors for the whole organization. Members then press Connect.',
  ],
  fit: [
    '0nTask keeps its own sign-in. Its Sign in with 0n3 button connects it to the account that 0nCore and 0n3 share.',
    '0nTask matches you on your email address. The first time, it creates your 0nTask account; after that, it opens the same one.',
    'Signing in through 0n3 also proves your email address, which 0nTask asks for before it makes a key.',
    'The 0nTask key starts with 0nt_live_ and belongs to your 0nTask account. Revoking it stops only what uses it.',
  ],
  stepsHead: ['Eight steps.', 'Then hand it work.'],
  steps: [
    {
      title: 'Open 0nTask and press Sign in with 0n3',
      text: 'Go to app.0ntask.com and press **Sign in with 0n3**, the white button under **Continue with 0n**.',
      link: { href: 'https://app.0ntask.com/', label: 'Open app.0ntask.com' },
    },
    {
      title: 'Allow 0nTask on the 0n3 page',
      text: 'A 0n3 page asks whether 0nTask may use your 0n3 account. If you are signed in to 0n3 in this browser, press **Allow**. If not, open **Use email and password**, sign in with your 0nCore email and password, and press **Sign in and allow**. You land back in 0nTask, signed in.',
    },
    {
      title: 'Go through the welcome screens',
      text: 'The first time, 0nTask shows six short welcome screens, starting with **Welcome**. Answer them with **Continue**, or press **Skip for now** on each. They end on your task list.',
    },
    {
      title: 'Open Settings, then Your AI',
      text: 'Press **Settings** (the gear at the top right). The first tab, **Your AI**, is the one you need.',
    },
    {
      title: 'Make a key for Claude',
      text: 'Open **Run it from the Claude, ChatGPT or Cursor app itself** (marked **Advanced**), pick **Claude app**, and press **Create my key**. Copy the key that appears; it starts with `0nt_live_`. 0nTask stores keys scrambled and cannot show this one again once you leave the page.',
    },
    {
      title: 'Add 0nTask as a custom connector in Claude',
      text: 'In Claude, open your connectors and choose **Add custom connector**. Name it `0nTask` and use the URL below. Send your key in the Authorization header: if the dialog offers **API key**, choose it, paste the key and send it as **Authorization: Bearer**; if it shows **Request headers**, pick `authorization` and enter `Bearer ` followed by your key. Press **Add**.',
      code: ONTASK_MCP,
    },
    {
      title: 'Add the 0nTask skill to Claude',
      text: 'Back in 0nTask, press **Download Skill (.zip)**. The skill tells Claude how to work your list: claim one task, report progress, finish honestly. In Claude, upload it as your own skill under Customize, then Skills. 0nTask already sends Claude a short version of these instructions when it connects, so this step is optional.',
    },
    {
      title: 'Hand Claude a task and say "work my 0nTask queue"',
      text: 'Open a task in 0nTask and, under **Assigned to**, pick your AI instead of **Me** (it is called **0n** unless you renamed it). Then start a chat in Claude with 0nTask turned on from the **+** menu and say `work my 0nTask queue`. Claude reads your briefing, claims the task, does it and reports back.',
    },
  ],
  asides: [
    {
      title: 'Using Claude Code instead',
      text: 'After **Create my key**, the same panel shows this line with your key already filled in. Paste it in Terminal and press Enter:',
      code: `claude mcp add --transport http 0ntask ${ONTASK_MCP} --header "Authorization: Bearer <your 0nTask key>"`,
      after: 'Then press **View SKILL.md** and save it as `~/.claude/skills/0ntask/SKILL.md`.',
    },
    {
      title: 'A key for something else',
      text: 'Settings → **API & webhooks** → **New key** makes a general key for anything that can send an HTTP request. Keys from either place work the same way, and both are listed there.',
    },
  ],
  worked: [
    'In Claude, the 0nTask connector offers these tools: `list_tasks`, `create_task`, `get_briefing`, `claim_next_task`, `report_progress`, `complete_task`, `update_task` and `delete_task`.',
    'Ask Claude to list your 0nTask tasks: it answers with the tasks on your board.',
    'In 0nTask, Settings → **API & webhooks** lists the key as "Claude app connection" and shows **last used** with a date instead of **never used**.',
    'A task Claude finishes as done is marked complete. One it delivered for you to check, such as a draft to send, stays open for your review.',
  ],
  troubles: [
    {
      symptom: 'Claude connects, but every 0nTask action fails',
      message: 'No valid 0nTask API key. Open 0nTask → Settings → Sync with Claude to get one, then add it as an Authorization: Bearer header.',
      where: 'Claude, on the first 0nTask action',
      fix: 'Claude reached 0nTask without your key. The message names an older menu: the key is now under Settings → Your AI. Claude does not let you change a connector\'s sign-in settings after it is added, so remove the connector and add it again with the header from step 6.',
    },
    {
      symptom: '0nTask will not make a key',
      message: 'Verify your email address first — check your inbox for the link from 0nTask.',
      where: '0nTask, Settings → API & webhooks',
      fix: 'This 0nTask account was made with an email and password, and the address is not proven yet. Press the link in that email, or sign out and come back through Sign in with 0n3, which proves the address.',
    },
    {
      symptom: '"Create my key" shows no key',
      where: '0nTask, Settings → Your AI',
      fix: 'Make the key under Settings → API & webhooks → New key instead. That screen shows the reason in red when it cannot make one.',
    },
    {
      symptom: 'Your 0nCore password does not work on 0nTask',
      message: 'Email or password is wrong. If you signed up with Google before, use “Continue with 0n” above.',
      where: '0nTask sign-in screen, email and password boxes',
      fix: 'Those boxes are 0nTask\'s own sign-in, and your 0nCore password is not kept there. Use Sign in with 0n3 instead.',
    },
    {
      symptom: 'You are back on the sign-in screen',
      message: 'Sign-in cancelled',
      where: '0nTask sign-in screen',
      fix: 'Cancel was pressed on the 0n3 page. Press Sign in with 0n3 again and choose Allow.',
    },
    {
      symptom: 'The sign-in timed out',
      message: 'Sign-in expired. Try again.',
      where: '0nTask sign-in screen',
      fix: 'More than ten minutes passed, or the sign-in finished in a different browser from the one that started it. Start again from app.0ntask.com in one browser.',
    },
    {
      symptom: 'You lost the key before copying it',
      message: 'Copy this now — it will not be shown again',
      where: '0nTask, Settings → API & webhooks',
      fix: 'A key cannot be shown twice. Revoke it under API & webhooks and make a new one.',
    },
    {
      symptom: 'Claude has no "Add custom connector"',
      where: 'Claude, on a Team or Enterprise plan',
      fix: 'Only an Owner can add a custom connector for the organization. Ask an Owner to add the 0nTask URL with the Authorization header; you then press Connect.',
    },
  ],
  faq: [
    {
      q: 'Do I need a separate 0nTask password?',
      a: 'No. Press Sign in with 0n3 and use your 0nCore account. The first time, 0nTask creates your 0nTask account and matches it to your email; after that it opens the same one.',
    },
    {
      q: 'What is the 0nTask MCP server address?',
      a: 'https://app.0ntask.com/api/v1/mcp. It takes your 0nTask key in an Authorization: Bearer header.',
    },
    {
      q: 'Which tasks will Claude work on?',
      a: 'Only open tasks assigned to your AI. Claude claims one at a time, reports progress at least every 20 minutes, and finishes each one as done, delivered or blocked.',
    },
    {
      q: 'Does Claude need an API key from Anthropic for this?',
      a: 'No. The connector runs in the Claude you already use. The only credential is your 0nTask key, which tells 0nTask which account is yours.',
    },
    {
      q: 'How do I disconnect Claude from 0nTask?',
      a: 'Revoke its key under Settings, API & webhooks (the red button on the key\'s row). 0nTask asks you to confirm, and anything using that key stops working immediately.',
    },
  ],
  next: {
    href: '/guides/connect-0n3',
    title: 'Also: connect 0n3',
    text: 'Put 0n3 inside Claude too, so it can use every app in your vault with the same sign-in.',
    cro9: 'guide_connect_0ntask_next_0n3',
  },
}
