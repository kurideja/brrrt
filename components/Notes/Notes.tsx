import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAtom } from 'jotai';
import { useCallback, useRef } from 'react';
import ContentEditable, { type ContentEditableEvent } from 'react-contenteditable';

import { notesAtom } from './state';

export const Notes = () => {
  const contentEditableRef = useRef<HTMLDivElement>(null);

  const [notes, setNotes] = useAtom(notesAtom);

  const onChange = useCallback(
    (event: ContentEditableEvent) => {
      const newContent = event.target.value;
      setNotes(newContent);
    },
    [setNotes]
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Notes</CardTitle>
        <CardDescription>Stuff no one cares about</CardDescription>
      </CardHeader>
      <CardContent>
        <ContentEditable
          className="outline-border outline-dashed -m-2 p-2 text-lg"
          innerRef={contentEditableRef}
          html={notes}
          onChange={onChange}
          tagName="article"
          autoFocus
        />
      </CardContent>
    </Card>
  );
};
