/**
 * login.js — Portail d'authentification multi-profils
 * Ma Capsule — PWA e-santé mentale
 * Vanilla ES6 Module
 */

import {
  setState,
  clearState,
  setRoleSession,
  clearRoleSession,
  getActiveHomePage,
  findAccessByShareCode,
  seedDemoData,
  registerSW,
  showToast
} from './app.js';

// ── Initialisation ───────────────────────────────────────────────────────────

try {
  registerSW();
  // Redirection si déjà connecté (Patient, Proche, Soignant ou Admin)
  const activeHome = getActiveHomePage();
  if (activeHome !== 'index.html') {
    window.location.replace(activeHome);
  }
} catch (err) {
  console.warn('Init check warning:', err);
}

// ── Références DOM ───────────────────────────────────────────────────────────

const viewSelector   = document.getElementById('view-selector');
const viewPatient    = document.getElementById('view-patient');
const viewProche     = document.getElementById('view-proche');
const viewSoignant   = document.getElementById('view-soignant');
const modalAdmin     = document.getElementById('modal-admin');
const installBanner  = document.getElementById('installBanner');
const installBtn     = document.getElementById('installBtn');
const installHint    = document.getElementById('installHint');

const soignantPscBox     = document.getElementById('soignant-psc-box');
const soignantClassicBox = document.getElementById('soignant-classic-box');

// ── Gestion des vues (SPA logic) ─────────────────────────────────────────────

const allViews = [viewSelector, viewPatient, viewProche, viewSoignant];

/**
 * Affiche une vue, masque toutes les autres.
 * @param {HTMLElement} targetView
 */
function showView(targetView) {
  allViews.forEach(view => {
    if (view === targetView) {
      view.classList.remove('hidden');
    } else {
      view.classList.add('hidden');
    }
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Attacher uniquement si le script de secours n'est pas présent
if (!window.__capsuleShowView) {
  document.querySelectorAll('.role-card').forEach(card => {
    card.addEventListener('click', () => {
      const role = card.dataset.role;
      switch (role) {
        case 'patient':  showView(viewPatient);  break;
        case 'proche':   showView(viewProche);   break;
        case 'soignant': showView(viewSoignant); break;
      }
    });
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        card.click();
      }
    });
  });

  document.querySelectorAll('.back-btn').forEach(btn => {
    btn.addEventListener('click', () => showView(viewSelector));
  });
}

// ── Vue Patient — PIN auto-advance & connexion ────────────────────────────────

const pins = document.querySelectorAll('#view-patient .pin-digit');

pins.forEach((input, i) => {
  input.addEventListener('input', () => {
    input.value = input.value.replace(/\D/g, '');
    input.classList.toggle('filled', input.value !== '');
    if (input.value && i < pins.length - 1) pins[i + 1].focus();
  });

  input.addEventListener('keydown', e => {
    if (e.key === 'Backspace' && !input.value && i > 0) {
      pins[i - 1].focus();
      pins[i - 1].classList.remove('filled');
    }
  });

  input.addEventListener('focus', () => input.select());
});

function clearPatientForm() {
  const nameInput = document.getElementById('patient-name');
  if (nameInput) nameInput.value = '';
  pins.forEach(p => { p.value = ''; p.classList.remove('filled'); });
}

window.addEventListener('pageshow', clearPatientForm);
clearPatientForm();

document.getElementById('form-patient').addEventListener('submit', e => {
  e.preventDefault();

  const name = document.getElementById('patient-name').value.trim();
  const pin  = Array.from(pins).map(p => p.value).join('');

  if (!name) {
    showToast('Veuillez entrer votre identifiant.');
    document.getElementById('patient-name').focus();
    return;
  }
  if (pin.length !== 4) {
    showToast('Veuillez entrer votre code PIN à 4 chiffres.');
    pins[0].focus();
    return;
  }

  clearRoleSession();
  setState({ name, pin });
  window.location.replace('dashboard.html');
});

// ── Vue Proche — code de partage (réel IndexedDB + démo) ─────────────────────

const DEMO_PROCHE_CODES = new Set(['FRANK-2026', 'EVA-2026', 'EMILIE-2026']);

document.getElementById('form-proche').addEventListener('submit', async e => {
  e.preventDefault();
  const code = document.getElementById('proche-code').value.trim().toUpperCase();

  if (!code) {
    showToast('Veuillez entrer un code de partage.');
    document.getElementById('proche-code').focus();
    return;
  }

  // 1. Chercher un code existant dans IndexedDB (créé par un patient dans Accès)
  let contact = await findAccessByShareCode(code);

  // 2. Si c'est un code de démo, s'assurer que les données démo sont initialisées
  if (!contact && DEMO_PROCHE_CODES.has(code)) {
    await seedDemoData();
    const lookupCode = code === 'EMILIE-2026' ? 'EVA-2026' : code;
    contact = await findAccessByShareCode(lookupCode);
  }

  if (contact) {
    const isDemo = contact.userId === 'Émilie';
    clearState();
    setRoleSession({
      role: 'proche',
      demo: isDemo,
      accessId: contact.id,
      contactName: contact.name,
      contactRole: contact.role,
      shareCode: code,
      patientId: contact.userId,
      wrappedPin: contact.wrappedPin || null,
      loggedAt: new Date().toISOString()
    });
    showToast(`✅ Bienvenue ${contact.name} — Accès accordé…`, 1400);
    setTimeout(() => { window.location.replace('dashboard-proche.html'); }, 900);
    return;
  }

  showToast('❌ Code de partage introuvable. Vérifiez avec votre proche.');
});

// ── Vue Soignant — Pro Santé Connect & Identifiants classiques ───────────────

async function startSoignantSession({ name, authMethod, patientCode }) {
  let contact = null;
  const normalizedCode = (patientCode || '').trim().toUpperCase();

  if (normalizedCode) {
    contact = await findAccessByShareCode(normalizedCode);
    if (!contact && normalizedCode === 'SAM-2026') {
      await seedDemoData();
      contact = await findAccessByShareCode('SAM-2026');
    }
    if (!contact) {
      showToast('❌ Code patient introuvable. Vérifiez le code ou laissez le champ vide.');
      return;
    }
  }

  clearState();
  setRoleSession({
    role: 'soignant',
    demo: contact ? contact.userId === 'Émilie' : false,
    name: name || (contact ? contact.name : 'Professionnel de santé'),
    authMethod,
    patientId: contact ? contact.userId : null,
    shareCode: contact ? contact.shareCode : null,
    wrappedPin: contact ? (contact.wrappedPin || null) : null,
    loggedAt: new Date().toISOString()
  });

  showToast('⚕️ Connexion à l’espace soignant…', 1300);
  setTimeout(() => { window.location.replace('dashboard-soignant.html'); }, 900);
}

document.getElementById('btn-psc').addEventListener('click', async () => {
  const code = document.getElementById('soignant-psc-code').value;
  await startSoignantSession({
    name: 'Dr. Sam Souci (Pro Santé Connect)',
    authMethod: 'psc',
    patientCode: code
  });
});

function toggleSoignantMode(showClassic) {
  soignantPscBox.style.display = showClassic ? 'none' : 'block';
  soignantClassicBox.style.display = showClassic ? 'block' : 'none';
  if (showClassic) {
    document.getElementById('soignant-id').focus();
  }
}

const linkClassic = document.getElementById('link-soignant-classic');
const linkPsc = document.getElementById('link-soignant-psc');

linkClassic.addEventListener('click', () => toggleSoignantMode(true));
linkClassic.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSoignantMode(true); }
});

linkPsc.addEventListener('click', () => toggleSoignantMode(false));
linkPsc.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSoignantMode(false); }
});

document.getElementById('form-soignant-classic').addEventListener('submit', async e => {
  e.preventDefault();
  const id = document.getElementById('soignant-id').value.trim();
  const pass = document.getElementById('soignant-pass').value;
  const code = document.getElementById('soignant-classic-code').value;

  if (!id) {
    showToast('Veuillez entrer votre identifiant professionnel ou RPPS.');
    document.getElementById('soignant-id').focus();
    return;
  }
  if (!pass || pass.length < 4) {
    showToast('Veuillez entrer votre mot de passe (4 caractères minimum).');
    document.getElementById('soignant-pass').focus();
    return;
  }

  await startSoignantSession({
    name: id,
    authMethod: 'classic',
    patientCode: code
  });
});

// ── Easter Egg Admin (5 clics rapides sur le copyright) ──────────────────────

const copyrightEl = document.getElementById('copyright');
let clickCount = 0;
let clickTimer = null;
const REQUIRED_CLICKS = 5;
const CLICK_WINDOW_MS = 2500;

copyrightEl.addEventListener('click', () => {
  clickCount++;

  if (clickCount >= 3) {
    copyrightEl.classList.add('hinting');
    setTimeout(() => copyrightEl.classList.remove('hinting'), 400);
  }

  clearTimeout(clickTimer);
  clickTimer = setTimeout(() => { clickCount = 0; }, CLICK_WINDOW_MS);

  if (clickCount >= REQUIRED_CLICKS) {
    clickCount = 0;
    clearTimeout(clickTimer);
    openAdminModal();
  }
});

// ── Modale Administration ─────────────────────────────────────────────────────

function openAdminModal() {
  modalAdmin.classList.add('open');
  document.getElementById('admin-name').focus();
}

function closeAdminModal() {
  modalAdmin.classList.remove('open');
  document.getElementById('admin-name').value = '';
  document.getElementById('admin-password').value = '';
}

document.getElementById('modal-close-btn').addEventListener('click', closeAdminModal);

modalAdmin.addEventListener('click', e => {
  if (e.target === modalAdmin) closeAdminModal();
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modalAdmin.classList.contains('open')) closeAdminModal();
});

document.getElementById('form-admin').addEventListener('submit', e => {
  e.preventDefault();
  const adminName = document.getElementById('admin-name').value.trim();
  const adminPass = document.getElementById('admin-password').value;

  if (adminName === 'admin' && (adminPass === 'capsule2026' || adminPass === 'capsule2024')) {
    clearState();
    setRoleSession({
      role: 'admin',
      name: 'Administrateur',
      loggedAt: new Date().toISOString()
    });
    showToast('✅ Accès administrateur accordé…', 1500);
    closeAdminModal();
    setTimeout(() => { window.location.replace('dashboard-admin.html'); }, 800);
  } else {
    showToast('❌ Identifiants administrateur incorrects.', 3000);
    document.getElementById('admin-password').value = '';
    document.getElementById('admin-password').focus();
  }
});

// ── PWA Install Banner ────────────────────────────────────────────────────────

let deferredPrompt = null;

const isStandalone = window.matchMedia('(display-mode: standalone)').matches
  || window.navigator.standalone === true;

if (!isStandalone) {
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
    installBanner.classList.add('visible');
  });

  const isIOS    = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isSafari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);

  if (isIOS) {
    if (isSafari) {
      installHint.innerHTML = `
        <strong>📱 Installation sur iPhone/iPad :</strong><br>
        1. Appuyez sur <span style="font-size:1.1rem">⬆</span> (partage) en bas de Safari.<br>
        2. Choisissez <strong>« Sur l'écran d'accueil »</strong>.
      `;
      installBtn.style.display = 'none';
    } else {
      installHint.innerHTML = `
        <strong>⚠️ Utilisez Safari</strong> pour installer cette application sur iPhone/iPad.
        Chrome et autres navigateurs ne le permettent pas.
      `;
      installBtn.style.display = 'none';
    }
    installBanner.classList.add('visible');
  }

  installBtn.addEventListener('click', async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        installBanner.classList.remove('visible');
        showToast('✅ Application installée avec succès !');
      }
      deferredPrompt = null;
    }
  });

  window.addEventListener('appinstalled', () => {
    installBanner.classList.remove('visible');
  });
}
