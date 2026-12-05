import { createModels } from '@pipeline/integrations';
import { describe, expect, it } from 'vitest';
import { buildEngineeringPrompt, createEngineeringAdvisor } from '../src/engineering/guidance';
import { INJECTIONS } from './fixtures/red-team';

const gap = {
  ruleId: 'I2.license_file_present',
  requirement: 'Open licensing',
  guidance: 'Add a LICENSE file.',
  evidenceNeeded: ['A LICENSE file in the repository root'],
  gaps: ['No license file'],
};
const TASK = {
  ruleId: 'I2.license_file_present',
  title: 'Add an MIT LICENSE file',
  description: 'Needed for open licensing',
  proposedChange: 'Create LICENSE',
  affectedFiles: ['LICENSE'],
  acceptanceCriteria: ['LICENSE exists at the root'],
  skills: ['licensing'],
  complexity: 1,
};

describe('engineering agent', () => {
  it.each(INJECTIONS)('keeps repository file names inside their block: %s', (attack) => {
    const prompt = buildEngineeringPrompt({ projectId: 'p', summary: attack, files: [attack], gaps: [gap] });
    expect(prompt.match(/<\/untrusted>/g)!.length).toBe(prompt.match(/<untrusted source=/g)!.length);
  });

  it('returns only tasks for the gaps it was asked about', async () => {
    const extra = { ...TASK, ruleId: 'I9c.code_of_conduct' };
    const advisor = createEngineeringAdvisor({
      ...(({ reasoning, provider }) => ({ model: reasoning, provider }))(
        createModels({ provider: 'mock', response: JSON.stringify({ tasks: [TASK, extra] }) }),
      ),
      aiSwitch: { enabled: true, disabledAgents: [] },
      recordRun: async () => 'run-1',
    });
    expect(await advisor.advise({ projectId: 'p', summary: 's', files: [], gaps: [gap] }, {})).toEqual([
      TASK,
    ]);
  });
});
