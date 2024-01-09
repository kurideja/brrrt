import { atomWithInitStorage } from '@/utils/jotai';
import { atom, type Atom } from 'jotai';
import { atomFamily, RESET } from 'jotai/utils';

import { clipLabelsAtomFamily, createFilteredAtom, labelClipsAtom } from '../Labels/relations';
import { appConfigAtom } from '../state';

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

export const showTransparencyHintAtom = atom((get) => {
  const { context } = get(appConfigAtom);

  if (context === 'side-panel') {
    return false;
  }
});

export const deleteClipAtom = atom(null, (_, set, update: IClip['uuid']) => {
  set(clipsAtom, (prev) => prev.filter((prevId) => prevId !== update));
  set(clipLabelsAtomFamily(update), []);
  set(clipAtomFamily({ uuid: update } as IClip), RESET);
  clipAtomFamily.remove({ uuid: update } as IClip);
});

export const updateClipAtom = atom(null, (_, set, update: IClip) => {
  set(clipAtomFamily(update), update);
});

export const clipDialogDefaulValuesAtomFamily = atomFamily<
  IClip['uuid'] | undefined,
  Atom<IClip & { labels: string[] }>
>((id?: IClip['uuid']) => {
  if (!id) {
    return atom(() => ({
      label: '',
      value: '',
      uuid: '',
      asLink: false,
      newTab: false,
      labels: [],
    }));
  }

  return atom((get) => {
    const labels = get(clipLabelsAtomFamily(id));
    return { ...get(clipAtomFamily({ uuid: id } as IClip)), labels };
  });
});
