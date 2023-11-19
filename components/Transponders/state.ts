import { atom } from 'jotai';
import { nanoid } from 'nanoid';

import { listAtomWithStorage, type Create } from '../state';

export const transpondersAtom = listAtomWithStorage<ITransponder>('transponders', [
  {
    uuid: nanoid(),
    label: 'Psst...',
    value: 'Something important is here',
  },
]);

export interface ITransponder {
  label: string;
  value: string;
  uuid: string;
}

export const createTransponderAtom = ({ label, value }: Create<ITransponder, 'label' | 'value'>) =>
  atom({ label, value, uuid: nanoid() });

export const isTransparencyModeAtom = atom(false);
