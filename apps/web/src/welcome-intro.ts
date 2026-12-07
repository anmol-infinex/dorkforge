export {};

const dialog = document.querySelector<HTMLDialogElement>('#welcome-film')!;
const replay = document.querySelector<HTMLButtonElement>('#replay-intro')!;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let timer: number;
const close = () => {
  if (dialog.open) dialog.close();
};
function play() {
  if (dialog.open) return;
  dialog.showModal();
  timer = window.setTimeout(close, reduced.matches ? 1750 : 3980);
}
dialog.addEventListener('close', () => clearTimeout(timer));
dialog.querySelector('button')!.addEventListener('click', close);
window.addEventListener('pagehide', close);
replay.hidden = false;
replay.addEventListener('click', play);
if (!location.hash) {
  let seen = false;
  try {
    seen = sessionStorage.getItem('df-welcome') === '1';
    sessionStorage.setItem('df-welcome', '1');
  } catch {}
  if (!seen) play();
}
