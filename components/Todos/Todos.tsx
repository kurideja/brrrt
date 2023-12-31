import update from 'immutability-helper';
import { useAtom } from 'jotai';
import { nanoid } from 'nanoid';
import { useCallback, useRef } from 'react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { NewTodo } from './NewTodo';
import { deleteTodoAtom, todoAtomFamily, todosAtom, type ITodo } from './state';
import { TodoDraggableCard } from './TodoDraggableCard';

export const Todos = () => {
  const [todos, setTodos] = useAtom(todosAtom);
  const [, deleteTodo] = useAtom(deleteTodoAtom);
  const hoverRef = useRef<HTMLDivElement>(null);

  const handleAddTodo = (value: string) => {
    const uuid = nanoid();
    todoAtomFamily({ uuid, value } as ITodo);
    setTodos([uuid, ...todos]);
  };

  const handleRemoveTodo = useCallback(
    (uuid: string) => {
      deleteTodo(uuid);
    },
    [deleteTodo]
  );

  const moveCard = useCallback(
    (dragIndex: number, hoverIndex: number) => {
      setTodos((prevIds: ITodo['uuid'][]) =>
        update(prevIds, {
          $splice: [
            [dragIndex, 1],
            [hoverIndex, 0, prevIds[dragIndex]],
          ],
        })
      );
    },
    [setTodos]
  );

  const renderCard = useCallback(
    (uuid: string, index: number) => {
      return (
        <TodoDraggableCard
          key={`todo-card-${uuid}`}
          index={index}
          uuid={uuid}
          moveCard={moveCard}
          onDelete={handleRemoveTodo}
        />
      );
    },
    [handleRemoveTodo, moveCard]
  );

  return (
    <Card ref={hoverRef}>
      <CardHeader>
        <CardTitle>Todos</CardTitle>
        <CardDescription>Things you will complete mañana</CardDescription>
      </CardHeader>

      <CardContent>
        <NewTodo addTodo={handleAddTodo} />
        <DndProvider backend={HTML5Backend}>
          {todos.map((uuid, i) => renderCard(uuid, i))}
        </DndProvider>
      </CardContent>
    </Card>
  );
};
