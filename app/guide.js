// The New path on the Form screen: the state of each step. No page code here, so it can be tested.
// state: done | todo | blocked | skipped. The next step is the first one that is todo or blocked.
export function guideSteps({ rules = 0, decided = {}, connected = {}, links = {}, notes = [], codes = 0, bad = [], pr, current = false, problem = '' }) {
  const step = (id, title, state, note, skippable = false) => ({ id, title, state, note, skippable });
  const analytics = (id, title, files) => {
    if (connected[id] === false) return step(id, title, 'skipped', 'Not published with this form.', true);
    if (decided[id] !== 'include') return step(id, title, 'todo', 'Include it or skip it.', true);
    return links[id] ? step(id, title, 'done', 'Goes with the form.', true)
      : step(id, title, 'blocked', notes.find(n => n.startsWith(files)) ?? (problem || 'No files could be made.'), true);
  };
  // Say where each one is, so it can be fixed.
  const unchecked = bad.map(c => `${c.where} (${c.code || 'no code: add one or clear the code system'})`).join('; ');
  const published = Boolean(pr) && current;
  const steps = [
    step('draft', 'Draft form', 'done', 'Drafted. Edit the questions below.'),
    rules ? step('rules', 'Add rules', 'done', `Rules on this form: ${rules}. Drafts until reviewed.`)
      : decided.rules === 'skip' ? step('rules', 'Add rules', 'skipped', 'No rules.', true) : step('rules', 'Add rules', 'todo', 'No rules yet.', true),
    analytics('case', 'Case analytics', 'No case files'),
    analytics('cohort', 'Cohort analytics', 'No cohort files'),
    !codes ? step('codes', 'Verify codes', 'blocked', 'There are no codes to verify. Add codes to the questions or the context.')
      : bad.length ? step('codes', 'Verify codes', bad.some(c => c.status === 'false') ? 'blocked' : 'todo', `Not verified: ${unchecked}.`)
        : step('codes', 'Verify codes', 'done', `All ${codes} codes verified.`)
  ];
  // Rules and analytics may be left undecided; only codes and a package that can be built hold publishing back.
  const stop = problem || (steps[4].state !== 'done' ? 'The codes must be verified first.' : '');
  steps.push(published ? step('publish', 'Publish draft', 'done', `Pull request #${pr.number} opened.`)
    : stop ? step('publish', 'Publish draft', 'blocked', stop)
      : step('publish', 'Publish draft', 'todo', pr ? `The draft changed after pull request #${pr.number}. Publish again.` : 'Opens a pull request.'));
  steps.push(published ? step('merge', 'Owner merges', 'todo', `Waiting for pull request #${pr.number}. Not visible in the Marketplace until it is merged.`)
    : step('merge', 'Owner merges', 'blocked', 'Publish first. Nothing is visible in the Marketplace until its pull request is merged.'));
  return { steps, next: steps.find(s => s.state === 'todo' || s.state === 'blocked')?.id };
}
