# BriefReady

Paste a client's project request and get an editable draft brief. BriefReady separates what is **confirmed** from what is **unclear** or **missing**, quotes the client's own words, flags possible contradictions and writes a short list of questions to send back.

It is for freelance developers, small agencies and student teams who get requests such as “Need a modern website for my bakery, quickly please.”

Built by Team Querly (Palak, solo) for the MeetAndHack hackathon.

![A real Gemini review of the Café example on desktop, with its contradiction flagged](docs/screens/review.png)

<img src="docs/screens/phone.png" alt="A real Gemini review of the Bakery example on a phone" width="320">

## Run it

You need Node.js 22 or newer and a free [Gemini API key](https://aistudio.google.com/apikey).

```bash
npm install
cp .env.example .env.local
```

Put your key in `.env.local`, then:

```bash
npm run dev
```

Open http://localhost:3000. Without a key the app still opens, and you can use the blank brief and the saved example.

| Variable | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | For AI reviews | Read only by the server route, never sent to the browser |
| `GEMINI_MODELS` | No | Comma-separated models to try in order. Default: `gemini-3.5-flash-lite`, `gemini-3.8-flash`, `gemini-3.6-flash` |
| `GEMINI_BASE_URL` | No | Used by the browser tests to replace Gemini with a local stand-in |

**Deploy:** import the repository in Vercel, add `GEMINI_API_KEY` under Environment Variables, and deploy. No other setup is needed.

## What it does

- Labels each point Confirmed, Unclear or Missing, beside the original message
- **Verified quotes:** code checks that each quote exists in the message, and highlights it
- **Meaning Check:** offers options for vague words such as “quickly”. The point stays Unclear until you save the client's answer
- **Conflict Catcher:** shows two statements that seem to contradict, and asks which is right
- Editable brief and deliverables checklist, with “To be confirmed” for open decisions
- Prioritised questions to copy, at most six by default
- A status such as “Not ready to start: 3 key decisions open”
- Work is saved in the browser and survives a refresh. Removing something can be undone
- If the AI service fails, your text is kept, and you can retry or fill in a blank brief

## How it works

```
Browser  ->  /api/analyze  ->  Gemini  ->  Checker  ->  Browser
pasted       size limit,       points,     verifies      user edits,
request      holds the key     quotes      and labels    answers, copies
```

The model only suggests. Labels are decided in code:

| Label | Rule |
|---|---|
| Confirmed | The model calls it clear, **every** quote is found in the message, and the wording is not on the vague list |
| Unclear | Vague wording, a quote that cannot be found, or part of an open conflict |
| Missing | Not stated. Pages, features, content, deadline, responsibilities and definition of done are always checked |

| File | Job |
|---|---|
| `src/lib/quotes.ts` | Matches quotes, ignoring case, spacing and apostrophes, and maps them back to the original text |
| `src/lib/checker.ts` | Turns model output into a labelled review |
| `src/lib/brief.ts` | Works out status, brief text and questions from the review |
| `src/lib/gemini.ts` | Prompt, API call, timeout and model fallback |
| `src/lib/model-output.ts` | Zod schema for the model's JSON |
| `src/lib/store.ts` | Saves to localStorage and ignores damaged data |
| `src/app/api/analyze/route.ts` | Input limits, rate limit and error messages |
| `src/components/` | The interface |

## Tests

```bash
npm test
```

```bash
npx playwright install chromium
```

```bash
npm run test:e2e
```

- `npm test`: unit tests for quote matching, labels, conflicts, status and saved data. No key needed.
- `npm run test:e2e`: browser tests on desktop and phone sizes, covering the main journey, bad input, repeats, refresh, keyboard use and AI failures. Gemini is replaced by a local stand-in, so no key is needed.
- `npm run test:live`: sends the six test requests in `tests/samples.ts` to the real Gemini API. Reads `GEMINI_API_KEY` from `.env.local` or your shell.

## Privacy

BriefReady's server stores no requests and has no database. The pasted text goes to Google's Gemini API, and Google or the hosting provider may log or keep it; on Gemini's free tier Google may use it to improve its products. The app says to remove personal details first and offers to mask phone numbers and emails.

## Known limits

- A matching quote shows the client wrote those words, not that the point's meaning is right. You still need to read it.
- The AI can miss a conflict or a vague word, or suggest a gap that does not matter. Every point can be edited or removed.
- One sentence can cover two things, and the AI sometimes lists only one. In live tests, “I’ll supply all photos and text by 10 February” was sometimes filed as content but not as a responsibility, so that live test does not always pass.
- The free Gemini tier has daily limits. When all listed models reach theirs, AI reviews stop until the limit resets.
- The rate limit in the server route is per server instance, so it is a safeguard, not a guarantee.
- Work stays in one browser. There are no accounts or sharing.

## Roadmap

1. **Read the client's reply.** Paste the answers and have BriefReady match them to the open questions, with the same quote check. Today you add answers one by one, which is the slowest step.
2. **Share a read-only brief link.** Agencies and student teams need builders and the client to see the same brief, and copying text goes out of date.
3. **Templates by project type.** A shop, a portfolio and a mobile app need different key decisions. The fixed list of six suits websites best.
