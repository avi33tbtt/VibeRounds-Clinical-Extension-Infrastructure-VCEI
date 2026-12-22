// Renders the Questionnaire the Studio sends, with the same renderer the Form Engine should use.
let queue = Promise.resolve();
addEventListener('message', ({ origin, source, data }) => {
  if (origin !== location.origin || source !== parent || !data?.resourceType) return;
  queue = queue.then(async () => {
    const box = document.getElementById('form');
    box.replaceChildren();
    await LForms.Util.addFormToPage(LForms.Util.convertFHIRQuestionnaireToLForms(data, 'R4'), box);
  }).catch(e => { document.getElementById('form').textContent = `Preview failed: ${e.message ?? e}`; });
});
