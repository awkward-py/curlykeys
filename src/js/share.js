import { drawCard } from './share-card.js';
import { byId } from './util.js';

const COPIED_MS = 1800;

let image = null; // PNG file of the card being shown
let link = '';
let message = '';

/** A short address that opens the same topic with this result as the one to beat. */
export const challengeLink = (origin, topicId, points) => `${origin}/#${topicId}-${points}`;

/** Reads "python-62" as { topicId: 'python', points: 62 }. */
export function readChallenge(text) {
  const [, topicId, points] = text.match(/^([a-z-]+)-(\d{1,4})$/) ?? [];
  return topicId ? { topicId, points: Number(points) } : null;
}

const canShareImage = () => Boolean(image && navigator.canShare?.({ files: [image] }));

async function openShare(result) {
  const { topic, maths, wpm, score } = result;
  const points = maths ? score : wpm;
  const headline = maths ? `${score} points` : `${wpm} WPM`;
  link = challengeLink(location.origin, topic.id, points);
  message = `I got ${headline} in ${topic.name} on CurlyKeys. Can you beat it?`;
  image = null;

  const shortLink = link.replace(/^https?:\/\//, '');
  byId('share-link').textContent = shortLink;
  byId('share-whatsapp').href = `https://wa.me/?text=${encodeURIComponent(`${message} ${link}`)}`;
  byId('share-status').textContent = '';
  byId('share-send').hidden = true;
  byId('share-save').disabled = true;
  byId('share-dialog').showModal();

  const canvas = byId('share-canvas');
  await drawCard(canvas, { ...result, link: shortLink });
  canvas.setAttribute('aria-label', `Result card: ${headline} in ${topic.name}`);
  // Made ahead of time, because browsers only open the share sheet right after a tap.
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;
  image = new File([blob], `curlykeys-${topic.id}-${points}.png`, { type: 'image/png' });
  byId('share-save').disabled = false;
  byId('share-send').hidden = !canShareImage();
}

async function send() {
  try {
    await navigator.share({ files: [image], text: `${message} ${link}` });
  } catch (error) {
    if (error.name !== 'AbortError')
      byId('share-status').textContent = 'Sharing did not open. Save the image instead.';
  }
}

function saveImage() {
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(image);
  anchor.download = image.name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
  byId('share-status').textContent = 'Image saved.';
}

async function copyLink() {
  const button = byId('share-copy');
  try {
    await navigator.clipboard.writeText(link);
    button.textContent = 'Copied';
    setTimeout(() => (button.textContent = 'Copy link'), COPIED_MS);
  } catch {
    getSelection().selectAllChildren(byId('share-link'));
    byId('share-status').textContent = 'Press and hold the link to copy it.';
  }
}

/** `getResult` returns the last finished run. */
export function setupShare(getResult) {
  const dialog = byId('share-dialog');
  byId('share-button').addEventListener('click', () => openShare(getResult()));
  byId('share-send').addEventListener('click', send);
  byId('share-save').addEventListener('click', saveImage);
  byId('share-copy').addEventListener('click', copyLink);
  byId('share-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close(); // the area around the box
  });
}
