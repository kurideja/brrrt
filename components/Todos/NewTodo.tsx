import { useState, useTransition, type ChangeEventHandler, type KeyboardEventHandler } from 'react';

import { Input } from '../ui/input';

interface Props {
  addTodo: (_todo: string) => void;
}

export const NewTodo = (props: Props) => {
  const [val, setVal] = useState('');
  const [_, startTransition] = useTransition();
  const { addTodo } = props;

  const onKeyUp: KeyboardEventHandler<HTMLInputElement> = (e) => {
    if (e.key === 'Enter' && val.length > 0) {
      startTransition(() => {
        addTodo(val);
        setVal('');
      });
    }
  };

  const onChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    setVal(e.target.value);
  };

  return (
    <div className="flex items-center justify-between bg-white shadow-md rounded-lg p-4 mb-2">
      <Input
        id="new-todo-item"
        type="text"
        placeholder="e.g. uninstall solitaire"
        onKeyUp={onKeyUp}
        onChange={onChange}
        value={val}
        className="text-lg border-none outline-dashed outline-border"
      />
    </div>
  );
};
