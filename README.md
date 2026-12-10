# TikTok Wrapped

A personal year-in-review experience built from your TikTok data export. Upload your JSON file and get a story-driven breakdown of your year on TikTok — entirely in your browser, nothing ever leaves your device.

![TikTok Wrapped](public/tiktok-wrapped-mark.svg)

## Features

20 story scenes built from your real data:

| Scene | What it shows |
|---|---|
| Total videos watched | Your full watch count for the year |
| Total time spent | Estimated hours based on watch history |
| Scrolling rank | Chronically Online → Occasional Lurker |
| Most active day | The day you watched the most videos |
| Longest session | Your longest uninterrupted scroll |
| Longest streak | Most consecutive days on TikTok |
| Late night scrolling | Videos watched between midnight and 4am |
| Comments & replies | How much you spoke up in the comments |
| Liked videos | Total likes you handed out |
| Top search | The thing you searched for most |
| Most messaged | Your top 3 DM contacts |
| Beyond the scroll | Saves, shares, reposts, lives watched |
| TikTok personality | Your type based on your interests settings |
| Favourite emoji & word | From your comment history |
| Favourite account | The creator who owned your feed |
| New connections | People you followed this year |
| Hashtag era | Hashtags you engaged with |
| Saved collections | Collections you built |
| Interests over time | Top creator per quarter |
| Bookends | Your first and last watch of the year |

Final wrapped card includes your most messaged person, a heuristic relationship label, and a **download as PNG** button.

## Privacy

- No backend, no server, no database
- Your JSON file is read locally by the browser using the FileReader API
- Nothing is uploaded, stored, or transmitted anywhere
- All data lives in React state and disappears when you close or clear

## Getting started

### 1. Get your TikTok data export

1. Open TikTok → Profile → Settings → Account → Download your data
2. Select **JSON** format (not TXT)
3. Request the data and download the file when it's ready

### 2. Run the app

```bash
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173), upload your `user_data_tiktok.json` file, and let it run.

### Build for production

```bash
npm run build
npm run preview
```

## Tech stack

- [React](https://react.dev/) — UI
- [Vite](https://vitejs.dev/) — build tool
- [Tailwind CSS](https://tailwindcss.com/) — utility styles
- [html2canvas](https://html2canvas.hertzen.com/) — card download

## License

MIT
