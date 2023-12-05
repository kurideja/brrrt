import { useAtom } from 'jotai';
import { nanoid } from 'nanoid';
import { useRef } from 'react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { NewTodo } from './NewTodo';
import { todoAtomFamily, todosAtom } from './state';
import { Todo } from './Todo';

export const Todos = () => {
  const [todos, setTodos] = useAtom(todosAtom);
  const hoverRef = useRef<HTMLDivElement>(null);

  const handleAddTodo = (value: string) => {
    const uuid = nanoid();
    todoAtomFamily({ uuid, value });
    setTodos([uuid, ...todos]);
  };

  const handleRemoveTodo = (uuid: string) => {
    setTodos((prev) => prev.filter((prevId) => prevId !== uuid));
    todoAtomFamily.remove({ uuid });
  };

  return (
    <Card ref={hoverRef}>
      <CardHeader>
        <CardTitle>Todos</CardTitle>
        <CardDescription>Things you will complete mañana</CardDescription>
      </CardHeader>

      <CardContent>
        <NewTodo addTodo={handleAddTodo} />
        {todos.map((uuid) => (
          <Todo key={`todo-${uuid}`} uuid={uuid} onDelete={handleRemoveTodo} />
        ))}
      </CardContent>
    </Card>
  );
};
