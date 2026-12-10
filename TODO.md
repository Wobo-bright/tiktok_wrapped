# TikTok Wrapped implementation

## Client-only foundation
- [x] Build a static React + Vite + Tailwind frontend with no backend, API routes, server functions, database, or storage.
- [x] Keep all uploaded data and computed results in React state only; make no localStorage, sessionStorage, IndexedDB, external API, CDN, or runtime network calls.
- [x] Serve the root route from `public/manus-routes.json`.

## JSON import and analysis
- [x] Accept only `.json` files through file selection and drag-and-drop, rejecting other extensions with: "Please upload the JSON file from TikTok's data export."
- [x] Read with `FileReader` as text and call `JSON.parse()` inside `try/catch`, showing the required invalid JSON message on failure.
- [x] Try TikTok watch-history extraction paths in the specified order, including nested "Watch History" fallback, and log the successful extraction path to the console.
- [x] Extract Date, Link or Video landing page link, and optional Author/UserName; skip malformed entries, normalize dates to UTC, and display parsed/skipped counts.
- [x] Calculate total watched videos, most active UTC day, longest consecutive-day streak, creator rankings when creator data exists, hourly distribution, and first/last watch dates.

## Guided story experience
- [x] Provide a warm welcome screen, privacy reassurance, and Let's go action.
- [x] Provide an inviting upload screen with drag-and-drop, file picker, validation feedback, and playful loading state.
- [x] Reveal one full-screen insight at a time with Next navigation, progress dots, fade/slide/scale transitions, count-ups, staggered lists, pulsing highlights, and reduced-motion support.
- [x] Show creator scene only when creator data exists; otherwise show friendly fallback copy.
- [x] End with a celebratory summary card containing key stats, Start Over, and Clear Data.
- [x] Keep a persistent Clear Data action available throughout the experience.

## Visual quality
- [x] Use a mobile-first dark TikTok-inspired palette with cyan `#25F4EE`, pink `#FE2C55`, near-black backgrounds, white text, restrained cyan-to-pink gradients, and touch-friendly controls.
- [x] Make the story feel personal and energetic rather than like a dashboard, with large type, card composition, decorative glow, and performant CSS transform/opacity animation.
