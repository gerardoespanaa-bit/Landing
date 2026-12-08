'use strict';
// Keep the existing advertising URL pointing to the current advisory questionnaire.
(() => {
  const registration = new URL(location.href).searchParams.getAll('registro');
  if (registration.length === 1 && registration[0] === '1') {
    window.location.replace('/solicitar-asesoria/');
  }
})();
