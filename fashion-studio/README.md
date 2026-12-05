# JAY SPACE — Memories to Wear

Static fashion studio. From the repository root, run `python3 -m http.server 8080 --directory fashion-studio` and open http://localhost:8080/ in a modern browser. No build or API keys required; saving needs the Vercel functions in `api/`.

Choose an image, then select a milestone and tap the photo to set its focal point. Repeat for three optional captions. The animation uses original crops. Showing the full image at the end is opt-in. The pattern editor supports local palette and structure analysis, mood suggestions, remixes, and a shirt mockup.

Saving at checkout encrypts the photo, captions and settings in the browser and stores only the ciphertext in Vercel Blob (`api/memory.js`). A memory link is `#m=` plus one secret 128-bit code: HKDF derives the storage id and the AES-GCM key from it, so the server never sees the key. Older `#m=<id>.<key>` links still open. Anyone with the link or QR code can view the memory. `#j=` links carry pattern parameters only and recreate the abstract design.

Every link and QR code points to `ORIGIN` in `config.js`, whichever deployment created it. Set it to the final domain before printing shirts, and test the QR code on a printed sample.

`blank.webp` is the shirt mockup (front | back, 1536 × 1024), already cut out on transparency. three.js loads only when the animation plays.
