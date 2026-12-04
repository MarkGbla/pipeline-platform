import { expect, it } from 'vitest';
import { ANONYMOUS } from '../shared/actor';
import { createSdgService } from './sdg.service';

it('lists SDGs through the repository, for anonymous actors too', async () => {
  const items = [{ id: 1, code: 'SDG1', title: 'No Poverty' }];
  const uow = { read: { sdgs: { list: async () => items } } } as never;
  expect(await createSdgService({ uow }).list(ANONYMOUS)).toEqual(items);
});
