import { useAtom } from 'jotai';
import { X } from 'lucide-react';
import { useCallback, useState, type MouseEventHandler } from 'react';

import { Button } from '../ui/button';
import { reorderCompleteTodosAtom, todoAtomFamily, type ITodo } from './state';

interface Props {
  uuid: string;
  onDelete: (uuid: string) => void;
}

export const Todo = (props: Props) => {
  const { uuid, onDelete } = props;
  const [todo, setTodo] = useAtom(todoAtomFamily({ uuid } as ITodo));
  const [, reorderCompleteTodos] = useAtom(reorderCompleteTodosAtom);
  const [isHidden, setIsHidden] = useState(false);

  const performDelete = useCallback(() => {
    setTimeout(() => {
      onDelete(uuid);
    }, 150);
  }, [onDelete, uuid]);

  const handleDelete: MouseEventHandler<HTMLButtonElement> = (e) => {
    e.stopPropagation();
    setIsHidden(true);
    performDelete();
  };

  const toggleComplete = () => {
    const newTodo = { ...todo, complete: !todo.complete };
    setTodo(newTodo);
    // This should be decoupled, but fine for now
    reorderCompleteTodos(newTodo);
  };

  const handleClick: MouseEventHandler<HTMLElement> = (e) => {
    const target = e.target as HTMLElement;

    if (['INPUT', 'LABEL'].includes(target.nodeName)) {
      // Prevent propagated clicks
      return;
    }

    toggleComplete();
  };

  return (
    <div
      data-state={isHidden ? 'hidden' : 'visible'}
      className="flex items-center justify-between bg-white shadow-md rounded-lg p-4 mb-2 hover:cursor-pointer data-[state=visible]:slide-in-from-top data-[state=hidden]:slide-out-to-right data-[state=hidden]:fade-out data-[state=visible]:animate-in data-[state=hidden]:animate-out data-[state=hidden]:bg-red-50"
      onClick={handleClick}>
      <div className="flex items-center">
        <input
          type="checkbox"
          id={`todo-${uuid}`}
          className="form-checkbox h-5 w-5 text-blue-600 mr-2"
          onChange={toggleComplete}
          checked={todo.complete}
        />
        <label htmlFor={`todo-${uuid}`} className="text-gray-800 text-lg cursor-pointer">
          {todo.value}
        </label>
      </div>
      <Button onClick={handleDelete} variant="ghost" className="px-2">
        <X />
      </Button>
    </div>
  );
};
