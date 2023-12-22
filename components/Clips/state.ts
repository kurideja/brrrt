import { atomWithInitStorage } from '@/utils/jotai';
import { atom, type PrimitiveAtom } from 'jotai';
import { atomFamily } from 'jotai/utils';

import type { ILabel } from '../Labels/state';

const fromStorage = typeof localStorage !== 'undefined' ? localStorage.getItem('clips') : null;
const initialClips = fromStorage ? JSON.parse(fromStorage) : [];

export const clipsAtom = atomWithInitStorage<ILabel['uuid'][]>('clips', initialClips);

export interface IClip {
  label: string;
  value: string;
  uuid: string;
  labels: ILabel['uuid'][];
}

export const clipAtomFamily = atomFamily<
  { uuid: IClip['uuid'] } & Partial<IClip>,
  PrimitiveAtom<IClip>
>(
  ({ label, value, uuid, labels }: IClip) => {
    return atomWithInitStorage(`clip-${uuid}`, { label, value, uuid, labels });
  },
  (a, b) => a.uuid === b.uuid
);

export const isTransparentClipAtom = atom(false);

export const showClipSettingsAtom = atom(false);
