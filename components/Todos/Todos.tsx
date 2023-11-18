import { useAtom, type PrimitiveAtom } from 'jotai';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { NewTodo } from './NewTodo';
import { createTodoAtom, todosAtom, type ITodo } from './state';
import { Todo } from './Todo';

export const Todos = () => {
  const [todos, setTodos] = useAtom(todosAtom);

  const handleAddTodo = (value: string) => {
    setTodos([createTodoAtom({ value }), ...todos]);
  };

  const handleRemoveTodo = (atom: PrimitiveAtom<ITodo>) => {
    setTodos(todos.filter((todo) => todo !== atom));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Todos</CardTitle>
        <CardDescription>Things you will complete mañana</CardDescription>
      </CardHeader>

      <CardContent>
        <NewTodo addTodo={handleAddTodo} />
        {todos.map((todoAtom) => (
          <Todo key={`${todoAtom}`} todoAtom={todoAtom} onDelete={handleRemoveTodo} />
        ))}
      </CardContent>
    </Card>
  );
};
