import { atomWithInitStorage } from '@/utils/jotai';
import { atom } from 'jotai';
import { atomFamily, RESET } from 'jotai/utils';

import { todoLabelsAtomFamily } from '../Labels/relations';

export interface ITodo {
  uuid: string;
  value: string;
  complete: boolean;
}

export const todoAtomFamily = atomFamily(
  ({ value, uuid }: ITodo) => {
    return atomWithInitStorage(`todo-${uuid}`, { uuid, value, complete: false });
  },
  (a, b) => a.uuid === b.uuid
);

export const todosAtom = atomWithInitStorage<string[]>('todos', []);

export const reorderCompleteTodosAtom = atom(null, (get, set, update: ITodo) => {
  const todos = get(todosAtom)
    .map((uuid) => get(todoAtomFamily({ uuid } as ITodo)))
    .filter(({ uuid }) => uuid !== update.uuid);

  const completeTodos = todos.filter(({ complete }) => complete);
  const incompleteTodos = todos.filter(({ complete }) => !complete);

  const insertInto = update.complete ? completeTodos : incompleteTodos;
  insertInto.unshift(update);

  const newTodos = [...incompleteTodos, ...completeTodos].map(({ uuid }) => uuid);
  set(todosAtom, newTodos);
});

export const isTransparentTodoAtom = atom(false);

export const deleteTodoAtom = atom(null, (_, set, update: ITodo['uuid']) => {
  set(todosAtom, (prev) => prev.filter((prevId) => prevId !== update));
  set(todoAtomFamily({ uuid: update } as ITodo), RESET);
  set(todoLabelsAtomFamily(update), []);
  todoAtomFamily.remove({ uuid: update } as ITodo);
});
