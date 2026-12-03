// The observation-card sheet: shows the card and handles share / save / post.
const $ = (id: string) => document.getElementById(id) as HTMLElement;

let cardBlob: Blob | null = null;
let cardUrl = '';
let shareText = '';
let cardName = '';
let cardBlobP: Promise<Blob | null> | null = null;
export function setCardActions(on: boolean) {
  for (const id of ['shareBtn', 'saveBtn']) ($(id) as HTMLButtonElement).disabled = !on;
}

function cardFile() {
  return cardBlob ? new File([cardBlob], cardName, { type: 'image/jpeg' }) : null;
}
function canShareFile() {
  const f = cardFile();
  return !!(f && navigator.canShare && navigator.canShare({ files: [f] }));
}
$('shareBtn').addEventListener('click', async () => {
  if (!cardBlob && cardBlobP) await cardBlobP;
  const f = cardFile();
  if (!f) return;
  try {
    await navigator.share({ files: [f], text: `${shareText}\n${location.href}`, title: 'DEEP SHADOW' });
  } catch {
    /* user cancelled */
  }
});
$('saveBtn').addEventListener('click', async () => {
  if (!cardUrl && cardBlobP) await cardBlobP;
  if (!cardUrl) return;
  const a = document.createElement('a');
  a.href = cardUrl;
  a.download = cardName;
  document.body.appendChild(a);
  a.click();
  a.remove();
});
$('xBtn').addEventListener('click', () => {
  const u = `https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(location.href)}`;
  window.open(u, '_blank', 'noopener');
});

/** show a blank "developing…" card while the real one is drawn */
export function beginDeveloping() {
  const ph = document.createElement('div');
  ph.id = 'cardImg';
  ph.className = 'developing';
  $('cardImg').replaceWith(ph);
  $('cardMsg').textContent = '現像中…';
  setCardActions(false);
}

/** show the finished card canvas; JPEG encoding for share / save happens afterwards */
export function presentCard(card: HTMLCanvasElement, name: string, text: string) {
  card.id = 'cardImg';
  card.setAttribute('role', 'img');
  card.setAttribute('aria-label', '観測記録カード');
  $('cardImg').replaceWith(card);
  shareText = text;
  cardBlob = null;
  if (cardUrl) URL.revokeObjectURL(cardUrl);
  cardUrl = '';
  cardName = name;
  cardBlobP = new Promise<Blob | null>((r) => card.toBlob(r, 'image/jpeg', 0.92)).then((b) => {
    cardBlob = b;
    cardUrl = b ? URL.createObjectURL(b) : card.toDataURL('image/jpeg', 0.92);
    $('shareBtn').hidden = !canShareFile();
    setCardActions(true);
    return b;
  });
}
