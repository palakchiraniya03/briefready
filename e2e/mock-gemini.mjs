// Stands in for the Gemini API in browser tests. The message text picks the behaviour.
import { createServer } from "node:http";

const cafe = {
  isProjectRequest: true,
  points: [
    { category: "project", clarity: "clear", text: "Website for a small café", quotes: ["small café"], question: "", options: [] },
    { category: "pages", clarity: "clear", text: "One page", quotes: ["Just one page"], question: "", options: [] },
    { category: "features", clarity: "clear", text: "Online ordering", quotes: ["order online"], question: "", options: [] },
    { category: "features", clarity: "clear", text: "Loyalty points", quotes: ["loyalty programme"], question: "Do you want loyalty points?", options: [] },
    { category: "deadline", clarity: "clear", text: "Delivery by 15 March", quotes: ["by 15 March"], question: "", options: [] },
  ],
  gaps: [], deliverables: [{ title: "Order page", detail: "Customers can order online", quote: "order online", toConfirm: [{ category: "content", text: "Prices" }] }],
  conflicts: [{ category: "pages", text: "One page or several pages", quoteA: "Just one page", quoteB: "separate pages for menu and orders", question: "Do you want one page or separate pages?" }],
};
const bakery = {
  isProjectRequest: true,
  points: [
    { category: "project", clarity: "clear", text: "Website for a bakery", quotes: ["website for my bakery"], question: "", options: [] },
    { category: "features", clarity: "clear", text: "Visitors can see the menu", quotes: ["see the menu"], question: "", options: [] },
    { category: "deadline", clarity: "vague", text: "Delivery date", quotes: ["quickly"], question: "When do you need it finished?", options: [] },
  ],
  gaps: [], conflicts: [], deliverables: [],
};

createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  if (req.method !== "POST") return res.end("ok");
  const text = JSON.parse(body).contents[0].parts[0].text;
  const reply = (output) => {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: typeof output === "string" ? output : JSON.stringify(output) }] } }] }));
  };
  if (text.includes("QUOTA")) return res.writeHead(429).end("{}");
  if (text.includes("GARBAGE")) return reply("not json");
  if (text.includes("SLOW")) return setTimeout(() => reply(bakery), 5000);
  if (text.includes("asdf")) return reply({ isProjectRequest: false, points: [], gaps: [], conflicts: [], deliverables: [] });
  // The first model is over its limit here, so this only works if the next one is tried.
  if (text.includes("FALLBACK") && req.url.includes("first")) return res.writeHead(429).end("{}");
  reply(text.includes("café") ? cafe : bakery);
}).listen(4010);
