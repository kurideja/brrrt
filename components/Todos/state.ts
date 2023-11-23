import { atom } from 'jotai';
import { nanoid } from 'nanoid';

import { listAtomWithStorage, type Create } from '../state';

export interface ITodo {
  value: string;
  uuid: string;
  complete: boolean;
}

export const todosAtom = listAtomWithStorage<ITodo>('todos', []);

export const createTodoAtom = ({ value }: Create<ITodo, 'value'>) =>
  atom({ value, complete: false, uuid: nanoid() });

export const isTransparentTodoAtom = atom(false);
