import { useAtom, type PrimitiveAtom } from 'jotai';
import { X } from 'lucide-react';
import { useCallback, useState, type MouseEventHandler } from 'react';

import { Button } from '../ui/button';
import { type ITodo } from './state';

interface Props {
  todoAtom: PrimitiveAtom<ITodo>;
  onDelete: (atom: PrimitiveAtom<ITodo>) => void;
}

export const Todo = (props: Props) => {
  const { todoAtom, onDelete } = props;
  const [todo, setTodo] = useAtom(todoAtom);
  const [isHidden, setIsHidden] = useState(false);

  const performDelete = useCallback(() => {
    setTimeout(() => {
      onDelete(todoAtom);
    }, 150);
  }, [onDelete, todoAtom]);

  const handleDelete: MouseEventHandler<HTMLButtonElement> = (e) => {
    e.stopPropagation();
    setIsHidden(true);
    performDelete();
  };

  const toggleComplete = () => {
    setTodo({ ...todo, complete: !todo.complete });
  };

  return (
    <div
      data-state={isHidden ? 'hidden' : 'visible'}
      className="flex items-center justify-between bg-white shadow-md rounded-lg p-4 mb-2 hover:cursor-pointer data-[state=visible]:slide-in-from-top data-[state=hidden]:slide-out-to-right data-[state=hidden]:fade-out data-[state=visible]:animate-in data-[state=hidden]:animate-out data-[state=hidden]:bg-red-50"
      onClick={toggleComplete}>
      <div className="flex items-center">
        <input
          type="checkbox"
          id={`todo-item-${todoAtom}`}
          className="form-checkbox h-5 w-5 text-blue-600 mr-2"
          onChange={toggleComplete}
          checked={todo.complete}
        />
        <label htmlFor={`todo-item-${todoAtom}`} className="text-gray-800 text-lg cursor-pointer">
          {todo.value}
        </label>
      </div>
      <Button onClick={handleDelete} variant="ghost" className="px-2">
        <X />
      </Button>
    </div>
  );
};
