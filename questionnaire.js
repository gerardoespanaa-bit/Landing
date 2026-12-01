'use strict';
(() => {
  const form = document.querySelector('#request');
  const stages = [...form.querySelectorAll('section')];
  const questions = [...form.querySelectorAll('.question')];
  const fields = form.elements;
  const progress = form.querySelector('[role="progressbar"]');
  window.FormPrivacy.bind(fields['request-consent']);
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
    // This bar describes answered questions. Submission remains unavailable.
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
  form.addEventListener('submit', event => event.preventDefault());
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
})();
