(() => {
  const button = document.getElementById('install');
  const dialog = document.getElementById('install-dialog');
  const help = document.getElementById('install-help');
  const standalone = matchMedia('(display-mode: standalone)');
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  let promptEvent;
  let installed = false;

  function updateButton() {
    button.hidden = installed || standalone.matches || navigator.standalone ||
      (!promptEvent && !mobile);
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
    updateButton();
  });

  window.addEventListener('appinstalled', () => {
    promptEvent = undefined;
    installed = true;
    updateButton();
  });

  standalone.addEventListener('change', updateButton);
  updateButton();

  button.addEventListener('click', async () => {
    if (promptEvent) {
      const currentPrompt = promptEvent;
      promptEvent = undefined;
      try {
        await currentPrompt.prompt();
        return;
      } catch {
        // The browser may have invalidated the deferred prompt.
      } finally {
        updateButton();
      }
    }

    if (!window.isSecureContext || location.protocol === 'file:') {
      help.textContent = 'Ouvrez l’adresse HTTPS de l’application dans votre navigateur pour l’installer.';
    } else if (/Android/i.test(navigator.userAgent)) {
      help.textContent = 'Dans Chrome, ouvrez le menu ⋮, puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».';
    } else {
      help.textContent = 'Dans Safari, touchez Partager, puis « Sur l’écran d’accueil ».';
    }
    dialog.showModal();
  });

  if ('serviceWorker' in navigator && window.isSecureContext && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(error => {
      console.warn('Le service worker de l’Inspecteur IGN n’a pas pu être enregistré.', error);
    });
  }
})();
