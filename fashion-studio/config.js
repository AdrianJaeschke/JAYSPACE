// Every QR code and shared link points here, whichever deployment created it.
// Printed shirts carry this address for years: change it only before printing.
const PRODUCTION='https://jayspace-fashion-studio.vercel.app'
// Preview deployments (like the AI variant) link to themselves, so a memory made there opens with the
// same code. They sit behind Vercel's login, so their links are for testing only.
const host=globalThis.location?.hostname||''
export const ORIGIN=host.endsWith('.vercel.app')&&'https://'+host!==PRODUCTION?location.origin:PRODUCTION
