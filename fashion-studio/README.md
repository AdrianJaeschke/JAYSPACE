# JAY SPACE — Memories to Wear

Static fashion studio. From the repository root, run `python3 -m http.server 8080 --directory fashion-studio` and open http://localhost:8080/ in a modern browser. No build or API keys required; saving needs the Vercel functions in `api/`.

Before a photo, the stage is the Ursuppe (`soup.js`): cells of every pattern ingredient drift and overlap inside the J. Choose an image and the artwork crystallises out of the soup, growing from the J's three bubbles; a new photo or a new AI Unikat grows out of the previous design the same way. Tap a milestone to choose its crop. Repeat for three optional captions. The animation uses original crops. Showing the full image at the end is opt-in. The pattern editor supports local palette and structure analysis, mood suggestions, remixes, and a shirt mockup.

Saving at checkout encrypts the photo, captions and settings in the browser and stores only the ciphertext in Vercel Blob (`api/memory.js`). A memory link is `#m=` plus one secret 128-bit code: HKDF derives the storage id and the AES-GCM key from it, so the server never sees the key. Older `#m=<id>.<key>` links still open. Anyone with the link or QR code can view the memory. `#j=` links carry pattern parameters only and recreate the abstract design.

Every link and QR code points to `ORIGIN` in `config.js`. Production links always use the production domain; preview deployments link to themselves so memories made there open with the same code. Set the production domain before printing shirts, and test the QR code on a printed sample.

**AI Unikat (style 4).** The profiler asks five quick things about the person (quiet or loud, orderly or chaotic, three words, place, sound, season). `api/ai-design.js` sends these answers, the milestones and the photo's colour reading, never names or the photo, to Claude Sonnet 5.5 through Vercel AI Gateway, authenticated with the deployment's OIDC token (or `AI_GATEWAY_API_KEY`). The model answers with a pattern spec, plain data that `ai-spec.js` limits and `ai-pattern.js` draws inside the letter; a random seed per request makes every design new. The spec travels inside the encrypted memory, so the shirt redraws exactly. AI Gateway needs a card on the Vercel team; a design costs about one cent. On preview deployments `GET /api/ai-design?probe=1` composes one sample design to check the setup. Before production, add a firewall rate limit for `POST /api/ai-design`.

`blank.webp` is the shirt mockup (front | back, 1536 × 1024), already cut out on transparency. three.js loads only when the animation plays.
