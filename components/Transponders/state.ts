import { atom } from 'jotai';
import { nanoid } from 'nanoid';

import { listAtomWithStorage, type Create } from '../state';

export const transpondersAtom = listAtomWithStorage<ITransponder>('transponders', [
  {
    uuid: 'd2363150-7900-42b5-967f-dffc064e0073',
    label: 'Bookmark 1',
    value: 'https://example.com/page1',
  },
  {
    uuid: '02ee1c06-65ba-4f38-b10b-cfc50d09b993',
    label: 'Bookmark 2',
    value: 'https://example.com/page2',
  },
  {
    uuid: '488ca99e-0f5d-4e89-98b7-c3325f1d73ff',
    label: 'Phone Number',
    value: '+1234567890',
  },
  {
    uuid: '07eb2555-16dd-447a-b045-7c63ce899a08',
    label: 'Document',
    value: 'Document ID 12345',
  },
  {
    uuid: '0fd4b881-2e46-47d2-8237-47803cd4e764',
    label: 'Bookmark 3',
    value: 'https://example.com/page3',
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
