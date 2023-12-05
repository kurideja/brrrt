import { atomWithInitStorage } from '@/utils/jotai';
import { atom } from 'jotai';
import { atomFamily } from 'jotai/utils';

export interface ITodo {
  uuid: string;
  value?: string;
  complete?: boolean;
}

export const todoAtomFamily = atomFamily(
  ({ value, uuid }: ITodo) => {
    return atomWithInitStorage(`todo-${uuid}`, { uuid, value, completed: false });
  },
  (a, b) => a.uuid === b.uuid
);

export const todosAtom = atomWithInitStorage<string[]>('todos', []);

export const isTransparentTodoAtom = atom(false);
