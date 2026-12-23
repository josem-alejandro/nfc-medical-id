import { config } from "./config.js";
import {
  emptyProfile,
  demoProfile,
  cleanProfile,
  validate,
  validateConsent,
  ageDescription,
  normalizePhone,
  validPhone,
  escapeHtml as h,
} from "./model.js";
import { DemoRepository } from "./storage.js";
import { registrationFields } from "./forms.js";
import { consentMarkup, privacyPage } from "./privacy.js";
import { icon, profileContent } from "./ui.js";
const repository = new DemoRepository();
let saved = repository.read();
let draft = cleanProfile(saved?.profile) || emptyProfile();
let errors = {};
let saveFailed = false;
const app = document.querySelector("#app");
function toast(message) {
  document.querySelector("#toast").textContent = message;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(
    () => (document.querySelector("#toast").textContent = ""),
    3000,
  );
}
function render() {
  const route = location.hash.slice(1) || "/";
  app.innerHTML = `<div class="ambient" aria-hidden="true"></div><header class="header"><a class="app-title" href="#/registro" aria-label="TAPEC, inicio"><img src="./logo.png" width="132" height="31" alt="TAPEC"></a><nav class="header-nav" aria-label="Principal"><a href="#/privacidad">Privacidad</a><span class="demo-pill">Demo</span></nav></header><main id="main" tabindex="-1"></main>`;
  const main = document.querySelector("#main");
  if (route === "/privacidad") {
    main.className = "privacy-page";
    main.innerHTML = privacyPage();
  } else if (route === "/registro") {
    renderForm(main);
  } else if (route.startsWith("/perfil/")) {
    renderProfile(main, route.split("/")[2]);
  } else if (saved?.publishedProfile) {
    renderProfile(main, saved.publishedProfile.id);
  } else renderForm(main);
  bind();
}
function renderForm(main) {
  main.className = "registration";
  main.innerHTML = `${saved?.publishedProfile ? `<a class="back-link" href="#/perfil/${h(saved.publishedProfile.id)}">← Mi ficha</a>` : ""}
  <section class="form-panel">
    <div class="form-heading"><h1>Contigo.<br>Siempre.</h1><div class="hero-line" aria-hidden="true"><span></span></div></div>
    <form novalidate>
      <div class="form-intro"><h2>Tu información</h2><span id="completionLabel">0 / 5</span></div>
      <progress id="completionProgress" max="5" value="0" aria-label="Campos completados"></progress>
      ${registrationFields(draft, errors)}${consentMarkup(draft.consentChoice, errors.consent)}
      <div class="form-actions"><button class="primary" type="submit" ${validateConsent(draft) ? "" : "disabled"}>Crear mi ficha ${icon("arrow")}</button><p class="action-note">Demo · Usa datos ficticios.</p></div>
      ${saveFailed ? '<p class="error" role="status">No se pudo guardar en este navegador.</p>' : ""}
    </form>
  </section><footer class="page-footer"><span>TAPEC</span><a href="#/privacidad">Privacidad ${icon('arrow')}</a></footer>`;
}
function renderProfile(main, id) {
  main.className = "profile-page";
  const p =
    id === config.demoId
      ? demoProfile()
      : saved?.publishedProfile?.id === id
        ? saved.publishedProfile
        : null;
  if (!p) {
    main.innerHTML =
      '<section class="empty-state"><h1>Ficha no disponible</h1><a class="primary" href="#/registro">Ir al formulario</a></section>';
    return;
  }
  const owner = id !== config.demoId && !location.hash.endsWith("/consulta");
  main.innerHTML = `${owner ? `<div class="profile-toolbar"><button class="text-link" id="edit" type="button">${icon("edit")} Editar información</button></div>` : ""}${profileContent(p)}${saveFailed ? '<p class="error" role="status">La ficha no se pudo guardar en este navegador.</p>' : ""}`;
}
function showConsentState() {
  const message = document.querySelector("#consent-state");
  if (message) {
    message.hidden = draft.consentChoice !== "decline";
    message.textContent =
      draft.consentChoice === "decline"
        ? "Tu ficha no se podrá generar si no aceptas la política de privacidad."
        : "";
  }
  const submit = document.querySelector('button[type="submit"]');
  if (submit) submit.disabled = !validateConsent(draft);
}
function bind() {
  document.querySelector(".skip").addEventListener("click", (e) => {
    e.preventDefault();
    document.querySelector("#main").focus();
  });
  const form = app.querySelector("form");
  if (form) {
    const updateProgress = () => {
      const count = ['firstName', 'lastName', 'birthDate', 'banner', 'emergencyPhone'].filter(key => form.elements[key].value.trim()).length;
      document.querySelector('#completionLabel').textContent = `${count} / 5`;
      document.querySelector('#completionProgress').value = count;
    };
    form.addEventListener('input', updateProgress);
    updateProgress();
    let temporaryBlood = null;
    const notify = form.querySelector('#notifyEmergency');
    const preview = form.querySelector('#messagePreview');
    const open = form.querySelector('#openWhatsapp');
    const status = form.querySelector('#notifyStatus');
    const phoneInput = form.querySelector('#emergencyPhone');
    const country = document.createElement('select');
    country.id = 'country'; country.setAttribute('aria-label', 'Código internacional');
    country.innerHTML = '<option value="+593">Ecuador +593</option><option value="+57">Colombia +57</option><option value="+51">Perú +51</option><option value="+1">EE. UU. / Canadá +1</option><option value="+34">España +34</option><option value="+56">Chile +56</option><option value="+54">Argentina +54</option><option value="+52">México +52</option>';
    const phoneRow = document.createElement('div'); phoneRow.className = 'phone-row';
    phoneInput.before(phoneRow); phoneRow.append(country, phoneInput);
    const syncNotify = () => {
      const phone = normalizePhone(phoneInput.value, country.value);
      draft.emergencyPhone = phoneInput.value ? phone : '';
      const valid = validPhone(phone);
      notify.disabled = !(valid && temporaryBlood);
      const error = form.querySelector('#emergencyPhone-error');
      error.textContent = phoneInput.value && !valid ? 'Revisa el número y su código internacional.' : '';
      phoneInput.setAttribute('aria-invalid', String(Boolean(phoneInput.value && !valid)));
      status.textContent = phoneInput.value && !valid ? 'Revisa el número celular.' : valid && temporaryBlood ? 'Mensaje listo para revisar.' : '';
    };
    const clearPreview = () => { preview.close(); open.removeAttribute('href'); form.querySelector('#messageText').textContent = ''; form.querySelector('#recipient').textContent = ''; form.querySelector('#copyStatus').textContent = ''; };
    const clearBlood = () => { temporaryBlood = null; form.querySelectorAll('[data-blood]').forEach(b => b.setAttribute('aria-pressed', 'false')); clearPreview(); syncNotify(); };
    form.querySelectorAll('[data-blood]').forEach(button => button.addEventListener('click', () => {
      temporaryBlood = temporaryBlood === button.dataset.blood ? null : button.dataset.blood;
      form.querySelectorAll('[data-blood]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.blood === temporaryBlood)));
      syncNotify();
    }));
    country.addEventListener('change', syncNotify);
    form.addEventListener('input', syncNotify);
    notify.addEventListener('click', () => {
      syncNotify(); if(notify.disabled) return;
      const phone = normalizePhone(phoneInput.value, country.value);
      const name = [form.firstName.value.trim(), form.lastName.value.trim()].filter(Boolean).join(' ');
      const message = '¡Hola! Te he registrado como mi contacto de emergencia. En caso de que me ocurra algo, podrían comunicarse contigo a través de mi identificación personal NFC.\n\nQuiero compartirte también mi tipo de sangre: ' + temporaryBlood + '.\n\n¡Muchas gracias por tu ayuda!' + (name ? '\n\n' + name : '');
      form.querySelector('#recipient').textContent = phone;
      form.querySelector('#messageText').textContent = message;
      open.href = 'https://wa.me/' + phone.slice(1) + '?text=' + encodeURIComponent(message);
      preview.showModal();
    });
    form.querySelector('#cancelNotify').addEventListener('click', clearPreview);
    preview.addEventListener('cancel', () => clearPreview());
    open.addEventListener('click', () => { setTimeout(clearBlood, 0); });
    form.querySelector('#copyMessage').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(form.querySelector('#messageText').textContent); form.querySelector('#copyStatus').textContent = 'Mensaje copiado.'; }
      catch { form.querySelector('#copyStatus').textContent = 'Selecciona el texto del mensaje y cópialo manualmente.'; }
    });
    window.addEventListener('pagehide', clearBlood, {once:true});
    syncNotify();
    form.addEventListener("input", (event) => {
      const input = event.target;
      syncNotify();
      if (input.name === "consentChoice") {
        draft.consentChoice = input.value;
        draft.consentVersion =
          input.value === "accept" ? config.privacyVersion : null;
        draft.consentRecord = null;
        showConsentState();
      } else if (
        [
          "firstName",
          "lastName",
          "birthDate",
          "banner",
          "emergencyPhone",
        ].includes(input.name)
      ) {
        draft[input.name] = input.name === "emergencyPhone" ? normalizePhone(input.value, country.value) : input.value;
        syncNotify();
        if (input.name === "birthDate") {
          const preview = document.getElementById("birthDate-hint");
          if (preview)
            preview.textContent =
              ageDescription(input.value) ||
              "La edad se calcula automáticamente.";
        }
      }
    });
    form.addEventListener("focusout", (event) => {
      const input = event.target;
      const error = document.getElementById(input.name + "-error");
      if (error) {
        const message = validate(draft)[input.name] || "";
        error.textContent = message;
        input.setAttribute("aria-invalid", String(!!message));
      }
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      errors = validate(draft);
      if (!validateConsent(draft))
        errors.consent =
          draft.consentChoice === "decline"
            ? "Tu ficha no se podrá generar si no aceptas la política de privacidad."
            : "Selecciona Acepto o No acepto.";
      if (Object.keys(errors).length) {
        render();
        const invalid =
          app.querySelector('[aria-invalid="true"]') ||
          app.querySelector('[name="consentChoice"]');
        invalid?.focus();
        return;
      }
      clearBlood();
      draft.updatedAt = new Date().toISOString();
      draft.consentRecord = {
        version: config.privacyVersion,
        acceptedAt: draft.updatedAt,
        mode: "demo",
      };
      saveFailed = !repository.save(draft);
      saved = {
        profile: cleanProfile(draft),
        publishedProfile: cleanProfile(draft),
      };
      const route = "/perfil/" + draft.id;
      if (location.hash.slice(1) === route) render();
      else location.hash = route;
      toast(saveFailed ? "Ficha abierta sin guardar" : "Ficha guardada");
    });
  }
  document.querySelector("#edit")?.addEventListener("click", () => {
    draft = cleanProfile(saved.publishedProfile);
    errors = {};
    location.hash = "/registro";
  });
}
window.addEventListener("hashchange", () => {
  const update = () => {
    render();
    window.scrollTo({ top: 0 });
    document.querySelector("#main").focus({ preventScroll: true });
  };
  if (
    document.startViewTransition &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    document.startViewTransition(update);
  else update();
});
render();

