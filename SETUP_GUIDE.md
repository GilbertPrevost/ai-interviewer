# AI Job Interviewer — VS Code Setup Guide

> **POC v1.0 · TechUnity, Inc.**  
> Next.js 14 · App Router · TypeScript · Anthropic Claude API

---

## Prerequisites

Install these before starting. Open each link, download, and run the installer.

| Tool | Version | Download |
|------|---------|----------|
| **Node.js** | 18.17 or higher | https://nodejs.org (choose LTS) |
| **VS Code** | Latest | https://code.visualstudio.com |
| **Git** | Any | https://git-scm.com |

Verify Node.js installed correctly — open a terminal and run:
```bash
node -v    # should print v18.x.x or higher
npm -v     # should print 9.x.x or higher
```

---

## Step 1 — Create the Next.js Project

Open a terminal (in VS Code: `Terminal → New Terminal`) and run:

```bash
npx create-next-app@latest ai-interviewer
```

When prompted, answer exactly as shown:

```
✔ Would you like to use TypeScript?          › Yes
✔ Would you like to use ESLint?              › Yes
✔ Would you like to use Tailwind CSS?        › No
✔ Would you like to use `src/` directory?   › No
✔ Would you like to use App Router?          › Yes
✔ Would you like to customize import alias? › No
```

Then navigate into the project:
```bash
cd ai-interviewer
code .          # opens the project in VS Code
```

---

## Step 2 — Install Dependencies

In the VS Code terminal:

```bash
npm install
```

---

## Step 3 — Get Your API Key

The POC uses the **Anthropic Claude API** (production will swap to Gemini — see Step 8).

1. Go to https://console.anthropic.com
2. Sign up or log in
3. Navigate to **API Keys** → **Create Key**
4. Copy the key — it starts with `sk-ant-...`

---

## Step 4 — Create the Environment File

In the root of your project (`ai-interviewer/`), create a file named **`.env.local`**:

```
ANTHROPIC_API_KEY=sk-ant-your-key-here
```

> ⚠️ Never commit this file. It is already listed in `.gitignore` by Next.js.

---

## Step 5 — Create the API Route

The browser cannot call Anthropic's API directly (CORS restriction). 
Next.js API Routes run server-side and securely forward requests.

Create the folder and file:
```
app/
└── api/
    └── interview/
        └── route.ts        ← create this file
```

**`app/api/interview/route.ts`** — paste this entire block:

```typescript
import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  const body = await request.json();

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(body),
  });

  const data = await response.json();
  return NextResponse.json(data);
}
```

---

## Step 6 — Add the Interviewer Component

Create the components folder and add the file:
```
app/
└── components/
    └── AIInterviewer.jsx    ← paste the component here
```

Open `app/components/AIInterviewer.jsx` and do **one edit**:

Find every occurrence of:
```javascript
fetch("https://api.anthropic.com/v1/messages", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
```

Replace with:
```javascript
fetch("/api/interview", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
```

There are **two** fetch calls in the file (one in `startInterview`, one in `sendMessage`) — update both.

Also add `"use client";` as the very first line of the file (required by Next.js App Router for components that use React hooks):

```javascript
"use client";

import { useState, useRef, useEffect } from "react";
// ... rest of file unchanged
```

---

## Step 7 — Update the Home Page

Replace the contents of **`app/page.tsx`** with:

```tsx
import AIInterviewer from './components/AIInterviewer';

export default function Home() {
  return <AIInterviewer />;
}
```

Replace the contents of **`app/layout.tsx`** with:

```tsx
export const metadata = {
  title: 'AI Job Interviewer — TechUnity',
  description: 'Round 1 AI-Led Screening Platform',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0, background: '#07091a' }}>
        {children}
      </body>
    </html>
  );
}
```

Also delete the default global CSS to avoid style conflicts:

```bash
# In the terminal:
rm app/globals.css
```

If `app/page.tsx` imports `globals.css`, remove that import line.

---

## Step 8 — Final File Structure

Your project should look like this:

```
ai-interviewer/
├── app/
│   ├── api/
│   │   └── interview/
│   │       └── route.ts          ← API proxy (Step 5)
│   ├── components/
│   │   └── AIInterviewer.jsx     ← Main component (Step 6)
│   ├── layout.tsx                ← Updated (Step 7)
│   └── page.tsx                  ← Updated (Step 7)
├── .env.local                    ← Your API key (Step 4) — never commit
├── next.config.js
├── package.json
└── tsconfig.json
```

---

## Step 9 — Run the App

```bash
npm run dev
```

Open your browser and go to:
```
http://localhost:3000
```

You should see the AI Interviewer setup screen.

---

## Step 10 — Test the App

1. **Paste a sample resume** into the Resume panel (just some text about a fictional candidate)
2. **Paste a sample job description** into the Job Requirements panel
3. Click **Begin Interview Session**
4. The AI will greet the candidate and start asking questions
5. Type responses and press **Enter** to reply
6. After 6 questions the interview closes
7. View the summary and click **Download Transcript**

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `npm run dev` fails — "port in use" | Run `npm run dev -- -p 3001` to use port 3001 |
| `Cannot find module` errors | Run `npm install` again |
| API returns 401 Unauthorized | Check `.env.local` — make sure the key is correct and has no extra spaces |
| API returns 403 / CORS error | Make sure you changed the fetch URL to `/api/interview` (Step 6) |
| Blank white page | Check browser console (F12) for errors; check that `globals.css` import was removed |
| `"use client"` error | Make sure `"use client";` is the first line of `AIInterviewer.jsx` |

---

## Migrating to Google Gemini (Production)

When ready to switch from Anthropic Claude to Gemini, update `app/api/interview/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(request: NextRequest) {
  const { model, system, messages, max_tokens } = await request.json();

  const geminiModel = genAI.getGenerativeModel({
    model: 'gemini-1.5-pro',
    systemInstruction: system,
  });

  // Convert Anthropic message format → Gemini format
  const history = messages.slice(0, -1).map((m: { role: string; content: string }) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const lastMessage = messages[messages.length - 1].content;
  const chat = geminiModel.startChat({ history });
  const result = await chat.sendMessage(lastMessage);

  // Return in Anthropic-compatible shape so the component needs no changes
  return NextResponse.json({
    content: [{ type: 'text', text: result.response.text() }],
  });
}
```

Then install the Gemini SDK and update your `.env.local`:
```bash
npm install @google/generative-ai
```
```
GEMINI_API_KEY=your-gemini-key-here
```

The component code requires **no changes** — the route adapter handles the format difference.

---

## Recommended VS Code Extensions

Install these from the Extensions panel (`Ctrl+Shift+X`):

- **ES7+ React/Redux/React-Native snippets** — `dsznajder.es7-react-js-snippets`
- **ESLint** — `dbaeumer.vscode-eslint`
- **Prettier** — `esbenp.prettier-vscode`
- **Tailwind CSS IntelliSense** — `bradlc.vscode-tailwindcss`
- **GitLens** — `eamodio.gitlens`

---

*AI Assistant Job Interviewer · TechUnity, Inc. · POC v1.0*
