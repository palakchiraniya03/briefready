import type { ModelOutput } from "./model-output";

export const EXAMPLES = [
  {
    name: "Bakery, very short",
    text: "Hi! Need a modern website for my bakery, quickly please. People should be able to see the menu.",
  },
  {
    name: "Café, contradicts itself",
    text: "Hello, I run a small café and want a website by 15 March. Just one page is enough, keep it simple. I also need separate pages for menu and orders. Customers should be able to order online and pay by UPI. I will send the photos.",
  },
  {
    name: "Tuition classes, Hinglish",
    text: "Hi, mujhe apni tuition classes ke liye ek website chahiye. Students ko timetable dikhna chahiye aur fees online pay ho jaye. Design thoda modern ho. Jaldi chahiye, exams se pehle. Photos main bhej dunga.",
  },
  {
    name: "Photographer, detailed",
    text: "I'm a wedding photographer and need a 4-page portfolio site: Home, Gallery, About and Contact. The gallery should let visitors filter photos by event. The contact form should email me. I'll supply all photos and text by 10 February, and you handle the design, hosting and domain setup. Please deliver by 28 February. I'll consider it done when all four pages work on mobile and the contact form reaches my inbox.",
  },
];

/** Hand-written result for the bakery example. Shown, clearly labelled, when the AI service is unavailable. */
export const SAMPLE_OUTPUT: ModelOutput = {
  isProjectRequest: true,
  points: [
    { category: "project", clarity: "clear", text: "Website for a bakery", quotes: ["website for my bakery"], question: "", options: [] },
    { category: "features", clarity: "clear", text: "Visitors can see the menu", quotes: ["see the menu"], question: "", options: [] },
    { category: "design", clarity: "vague", text: "Design style", quotes: ["modern"], question: "What does “modern” look like to you?", options: ["Clean and simple", "Bold and colourful", "Like a site I will send you"] },
    { category: "deadline", clarity: "vague", text: "Delivery date", quotes: ["quickly"], question: "You said “quickly”. When do you need it finished?", options: [] },
  ],
  gaps: [
    { category: "features", text: "Online ordering", question: "Should customers be able to order online, or only see the menu?" },
    { category: "content", text: "Menu photos and prices", question: "Do you have photos and prices for the menu?" },
  ],
  conflicts: [],
  deliverables: [
    { title: "Menu page", detail: "Visitors can view the menu", quote: "see the menu", toConfirm: [{ category: "content", text: "Photos and prices" }] },
  ],
};
