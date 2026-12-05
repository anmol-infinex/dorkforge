const view = document.getElementById('flow-view');
const controls = document.getElementById('flow-controls');
const buttons = controls.querySelectorAll('button');

for (const button of buttons) {
  button.addEventListener('click', () => {
    view.dataset.angle = button.dataset.angle;
    for (const choice of buttons) {
      choice.setAttribute('aria-pressed', String(choice === button));
    }
  });
}

controls.hidden = false;
