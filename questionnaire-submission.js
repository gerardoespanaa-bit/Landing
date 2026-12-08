'use strict';
((root) => {
  const amounts = ['Menos de $2,000', '$2,000 a $2,999', '$3,000 a $4,999', '$5,000 a $9,999', '$10,000 o más'];
  const timings = ['En los próximos 30 días', 'En 1 a 3 meses', 'En más de 3 meses', 'Todavía estoy explorando opciones'];
  function buildPayload({config, answers, consentCopy, pageUri, now = Date.now()}) {
    const contact = root.ProjectionLead.validateContact(answers.first, answers.phone, true);
    const last = String(answers.last || '').trim().replace(/\s+/g, ' ');
    if (!last || last.length > 100 || /[<>\u0000-\u001f]/.test(last)) throw Error('Escribe tu apellido.');
    const age = Number(answers.age);
    if (!Number.isInteger(age) || age < 1 || age > 120) throw Error('Revisa tu edad actual.');
    if (!amounts.includes(answers.amount) || !timings.includes(answers.when)) throw Error('Completa las dos preguntas de tu plan de retiro.');
    if (!consentCopy || !consentCopy.includes('Al enviar, autorizas')) throw Error('No pudimos mostrar la autorización del formulario. Recarga la página.');
    const message = [
      'Solicitud de asesoría PPR Allianz',
      'Nombre y apellido: ' + contact.name + ' ' + last,
      'Edad actual: ' + age,
      '¿Cuánto podrías aportar mensualmente a tu PPR?: ' + answers.amount,
      'Si el PPR de Allianz fuera lo que estás buscando, ¿cuándo harías tu primera aportación?: ' + answers.when,
      'Fecha de envío: ' + new Date(now).toISOString(),
      'Autorización al enviar: ' + consentCopy
    ].join('\n');
    const values = {
      [config.fields.name]: contact.name,
      lastname: last,
      [config.fields.phone]: '+52' + contact.phone,
      [config.fields.age]: String(age),
      [config.fields.source]: 'PPR | Asesoría | cuestionario_ppr',
      message
    };
    const url = new URL(pageUri); url.search = ''; url.hash = '';
    return {
      submittedAt: String(now),
      fields: Object.entries(values).map(([name, value]) => ({objectTypeId:'0-1', name, value})),
      context: {pageUri:url.href, pageName:'Solicitar asesoría | Gerardo España'},
      legalConsentOptions: {consent:{consentToProcess:true, text:consentCopy, communications:[]}}
    };
  }
  const api = Object.freeze({buildPayload});
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PPRQuestionnaire = api;
})(typeof window === 'undefined' ? globalThis : window);
