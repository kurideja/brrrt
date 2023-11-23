import { atom } from 'jotai';
import { nanoid } from 'nanoid';

import { listAtomWithStorage, type Create } from '../state';

export const clipsAtom = listAtomWithStorage<IClip>('clips', [
  {
    uuid: nanoid(),
    label: 'Psst...',
    value: 'Something important is here',
  },
]);

export interface IClip {
  label: string;
  value: string;
  uuid: string;
}

export const createClipAtom = ({ label, value }: Create<IClip, 'label' | 'value'>) =>
  atom({ label: label || value, value, uuid: nanoid() });

export const isTransparentClipAtom = atom(false);
