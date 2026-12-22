for (const figure of document.querySelectorAll<HTMLElement>('.code')) {
  const copy = figure.querySelector<HTMLButtonElement>('.copy');
  if (copy) {
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      const code = figure.querySelector('code')!.textContent!.replace(/\n$/, '');
      try {
        await navigator.clipboard.writeText(code);
        copy.textContent = '복사했습니다';
      } catch {
        copy.textContent = '복사하지 못했습니다';
      }
      setTimeout(() => { copy.textContent = '복사'; }, 1600);
    });
  }

  const unfold = figure.querySelector<HTMLButtonElement>('.un');
  if (unfold) {
    unfold.hidden = false;
    figure.classList.add('fold');
    unfold.addEventListener('click', () => {
      figure.classList.remove('fold');
      unfold.remove();
      figure.querySelector('pre')!.focus({ preventScroll: true });
    });
  }
}
