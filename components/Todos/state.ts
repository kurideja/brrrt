import { atomWithInitStorage } from '@/utils/jotai';
import { atom } from 'jotai';
import { atomFamily, RESET } from 'jotai/utils';

import { todoLabelsAtomFamily } from '../Labels/relations';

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

export const deleteTodoAtom = atom(null, (_, set, update: ITodo['uuid']) => {
  set(todosAtom, (prev) => prev.filter((prevId) => prevId !== update));
  set(todoAtomFamily({ uuid: update }), RESET);
  set(todoLabelsAtomFamily(update), []);
  todoAtomFamily.remove({ uuid: update });
});
