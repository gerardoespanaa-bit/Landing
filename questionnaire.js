'use strict';
(() => {
  const form = document.querySelector('#request');
  const stages = [...form.querySelectorAll('section')];
  const questions = [...form.querySelectorAll('.question')];
  const fields = form.elements;
  const progress = form.querySelector('[role="progressbar"]');
  const button = document.getElementById('request-submit');
  const status = document.getElementById('request-status');
  const submit = window.ProjectionLead.createSubmitter({config:window.PPR_HUBSPOT_FORM, fetcher:window.fetch.bind(window)});
  let sending = false;
  let accepted = false;
  let stage = 0;
  const animations = new Map();
  function reveal(fieldset, visible) {
    const running = animations.get(fieldset);
    const startHeight = fieldset.getBoundingClientRect().height;
    running?.cancel();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      fieldset.hidden = !visible;
      return;
    }
    if (fieldset.hidden && !visible) return;
    fieldset.hidden = false;
    const endHeight = visible ? fieldset.scrollHeight : 0;
    const animation = fieldset.animate([
      {height: startHeight + 'px', opacity: visible ? .3 : 1, overflow: 'hidden'},
      {height: endHeight + 'px', opacity: visible ? 1 : 0, overflow: 'hidden'}
    ], {duration: 180, easing: 'ease-out'});
    animations.set(fieldset, animation);
    animation.onfinish = () => {
      fieldset.hidden = !visible;
      animations.delete(fieldset);
    };
  }
  function expand(index, focus = false) {
    questions.forEach((question, i) => {
      const toggle = question.querySelector('button');
      reveal(question.querySelector('fieldset'), i === index);
      toggle.setAttribute('aria-expanded', String(i === index));
      if (i === index && focus) toggle.focus();
    });
  }
  function refresh() {
    const namesValid = [fields.first, fields.last].every(field => field.value.trim() && field.validity.valid);
    const ageValid = fields.age.validity.valid;
    let phoneValid = false;
    try {
      window.ProjectionLead.validateContact('Validación', fields.phone.value, true);
      phoneValid = true;
    } catch {}
    const completed = [fields.amount.value, fields.when.value, namesValid, ageValid, phoneValid].filter(Boolean).length;
    // This bar describes answered questions, not the server acknowledgment.
    progress.setAttribute('aria-valuenow', String(completed));
    progress.setAttribute('aria-valuetext', completed + ' de 5 preguntas respondidas');
    progress.firstElementChild.style.width = (100 * completed / 5) + '%';
    questions.forEach(question => {
      const selection = question.querySelector('input:checked');
      question.querySelector('small').textContent = selection?.value || '';
    });
    fields.phone.setCustomValidity(fields.phone.value && !phoneValid ? 'Escribe un número válido de México, con 10 dígitos o con +52.' : '');
  }
  function show(index) {
    stage = index;
    stages.forEach((panel, i) => { panel.hidden = i !== index; });
    form.querySelector('.step').textContent = 'Etapa ' + (index + 1) + ' de 3';
    stages[index].querySelector('h2').focus({preventScroll:true});
    if (stages[index].getBoundingClientRect().top < 0) form.scrollIntoView({block:'start'});
  }
  questions.forEach((question, i) => {
    question.querySelector('button').addEventListener('click', () => expand(i));
    question.addEventListener('change', () => {
      expand(i === 0 ? 1 : -1, true);
      if (i === 1) stages[0].querySelector('.next').focus();
    });
  });
  form.addEventListener('input', () => {
    for (const field of [fields.first, fields.last]) {
      field.setCustomValidity(field.value && !field.value.trim() ? 'Escribe tu nombre o apellido.' : '');
    }
    refresh();
  });
  form.addEventListener('change', refresh);
  function message(text) { status.textContent = text; status.hidden = false; }
  function openConfirmation() {
    let saved = false;
    try { saved = window.PPRRequestReceipt.save(window.sessionStorage); } catch {}
    if (!saved) {
      message('Recibí tu solicitud correctamente. Permite el almacenamiento de sesión y pulsa de nuevo para ver la confirmación.');
      return;
    }
    window.location.assign('/solicitud-enviada/');
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending) return;
    if (accepted) { openConfirmation(); return; }
    refresh();
    const invalid = [...form.querySelectorAll('input')].find(field => !field.validity.valid);
    if (invalid) {
      const panel = invalid.closest('section'); show(stages.indexOf(panel));
      const question = invalid.closest('.question');
      if (question) expand(questions.indexOf(question));
      invalid.reportValidity(); return;
    }
    let payload;
    try {
      payload = window.PPRQuestionnaire.buildPayload({
        config:window.PPR_HUBSPOT_FORM,
        answers:Object.fromEntries(['first','last','age','phone','amount','when'].map(key => [key,fields[key].value])),
        consentCopy:document.getElementById('request-authorization').textContent.trim(),
        pageUri:window.location.href
      });
    } catch(error) { message(error.message); return; }
    sending = true; status.hidden = true; form.setAttribute('aria-busy','true');
    const controls = [...form.querySelectorAll('input,button')];
    controls.forEach(control => { control.disabled = true; });
    button.textContent = 'Enviando…';
    try {
      const result = await submit(payload);
      if (!result.ok) throw Error('Espera a que termine el envío.');
      accepted = true;
      openConfirmation();
    } catch(error) { message(error.message || 'No pudimos confirmar el envío. Inténtalo de nuevo.'); }
    finally {
      sending = false; form.setAttribute('aria-busy','false');
      controls.forEach(control => { control.disabled = accepted && control !== button; });
      button.textContent = accepted ? 'Ver mi confirmación' : 'Solicitar mi asesoría gratuita';
    }
  });
  form.querySelectorAll('.next').forEach(button => button.addEventListener('click', () => {
    const invalid = [...stages[stage].querySelectorAll('input')].find(field => !field.validity.valid);
    if (invalid) {
      if (stage === 0) expand(questions.indexOf(invalid.closest('.question')));
      invalid.reportValidity();
      return;
    }
    show(stage + 1);
  }));
  form.querySelectorAll('.back').forEach(button => button.addEventListener('click', () => show(stage - 1)));
  form.querySelector('.step').textContent = 'Etapa 1 de 3';
  refresh();
  button.disabled = false;
  try {
    if (window.PPRRequestReceipt.load(window.sessionStorage)) {
      accepted = true; show(2);
      for (const control of form.querySelectorAll('input,button')) control.disabled = control !== button;
      button.textContent = 'Ver mi confirmación';
      message('Tu solicitud ya se recibió. Puedes consultar la confirmación.');
    }
  } catch {}
})();
