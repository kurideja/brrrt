import { atomWithInitStorage } from '@/utils/jotai';
import { atom } from 'jotai';
import { atomFamily, RESET } from 'jotai/utils';

import { clipLabelsAtomFamily, createFilteredAtom, labelClipsAtom } from '../Labels/relations';

const fromStorage = typeof localStorage !== 'undefined' ? localStorage.getItem('clips') : null;
const initialClips = fromStorage ? JSON.parse(fromStorage) : [];

export const clipsAtom = atomWithInitStorage<IClip['uuid'][]>('clips', initialClips);

export const filteredClipsAtom = createFilteredAtom(clipsAtom, labelClipsAtom);

export interface IClip {
  label: string;
  value: string;
  uuid: string;
  asLink: boolean;
  newTab: boolean;
}

export const clipAtomFamily = atomFamily(
  (clip: IClip) => {
    return atomWithInitStorage(`clip-${clip.uuid}`, clip);
  },
  (a, b) => a.uuid === b.uuid
);

export const isTransparentClipAtom = atom(false);

export const showClipSettingsAtom = atom(false);

export const deleteClipAtom = atom(null, (_, set, update: IClip['uuid']) => {
  set(clipsAtom, (prev) => prev.filter((prevId) => prevId !== update));
  set(clipLabelsAtomFamily(update), []);
  set(clipAtomFamily({ uuid: update } as IClip), RESET);
  clipAtomFamily.remove({ uuid: update } as IClip);
});
