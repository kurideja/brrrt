import { useAtom, type PrimitiveAtom } from 'jotai';
import { X } from 'lucide-react';

import { Button } from '../ui/button';
import type { ITodo } from './state';

interface Props {
  todoAtom: PrimitiveAtom<ITodo>;
  onDelete: (atom: PrimitiveAtom<ITodo>) => void;
}
export const Todo = (props: Props) => {
  const { todoAtom, onDelete } = props;
  const [todo, setTodo] = useAtom(todoAtom);

  const toggleComplete = () => {
    setTodo({ ...todo, complete: !todo.complete });
  };

  return (
    <div
      className="flex items-center justify-between bg-white shadow-md rounded-lg p-4 mb-2 hover:cursor-pointer"
      onClick={toggleComplete}>
      <div className="flex items-center">
        <input
          type="checkbox"
          id="todo-item"
          className="form-checkbox h-5 w-5 text-blue-600 mr-2"
          onChange={toggleComplete}
          checked={todo.complete}
        />
        <label className="text-gray-800 text-lg cursor-pointer">{todo.value}</label>
      </div>
      <Button onClick={() => onDelete(todoAtom)} variant="ghost" className="px-2">
        <X />
      </Button>
    </div>
  );
};
