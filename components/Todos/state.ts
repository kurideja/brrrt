import { atom, type PrimitiveAtom } from 'jotai';
import { nanoid } from 'nanoid';

import { listAtomWithStorage, type Create } from '../state';

export interface ITodo {
  value: string;
  uuid: string;
  complete: boolean;
}

export const baseTodosAtom = listAtomWithStorage<ITodo>('todos', []);

export const todosAtom = atom(
  (get) => {
    const atoms = get(baseTodosAtom);
    const completeItems = atoms.filter((a) => get(a).complete);
    const incompleteItems = atoms.filter((a) => !get(a).complete);
    return [...incompleteItems, ...completeItems];
  },
  (_, set, update: PrimitiveAtom<ITodo>[]) => {
    set(baseTodosAtom, update);
  }
);

export const createTodoAtom = ({ value }: Create<ITodo, 'value'>) =>
  atom({ value, complete: false, uuid: nanoid() });

export const isTransparentTodoAtom = atom(false);
