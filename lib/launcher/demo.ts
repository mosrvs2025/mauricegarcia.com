/** The 32-second recording. The file here is the phone screen cropped out of the vertical short; the full version is on YouTube. */
export const DEMO = {
  src: "/projects/ultimate-demo.mp4",
  poster: "/projects/ultimate-demo-poster.webp",
  captions: "/projects/ultimate-demo.vtt",
  short: "https://youtu.be/irXkFgQLjYM",
  seconds: 32,
  chapters: [
    { at: 0, title: "Throw Alfie around", note: "The little helper has weight, and bounces." },
    { at: 8.5, title: "Too hard. Splat.", note: "He sticks to the wall and drips." },
    { at: 13.7, title: "“I won't guess”", note: "One tap hands a question to Claude, ChatGPT, Gemini or Grok." },
    { at: 16, title: "Torch and the dial", note: "Small widgets beside the app list." },
    { at: 21, title: "Favourites dock", note: "Slide through apps. The A to Z rail sits on the edge." },
    { at: 28, title: "Inside Ultimate+", note: "The rest of the tools." },
  ],
} as const;

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const chapterAt = (t: number) => { let i = 0; DEMO.chapters.forEach((c, k) => { if (t >= c.at - 0.05) i = k; }); return i; };
