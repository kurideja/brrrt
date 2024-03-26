import { useCurrentEditor } from '@tiptap/react';
import { useAtom } from 'jotai';
import { useCallback, useEffect, useRef } from 'react';

import { noteAtomFamily, type INote } from './state';

interface Props {
  uuid: INote['uuid'];
}

export const NoteSync = (props: Props) => {
  const { uuid } = props;
  const { editor } = useCurrentEditor();
  const channel = useRef(new BroadcastChannel('note-sync'));

  const [{ html }, setNote] = useAtom(noteAtomFamily({ uuid }));
  const isInitialSet = useRef(false);

  const onUpdate = useCallback(
    ({ editor }) => {
      const newHtml = editor.getHTML();
      setNote((prev) => ({ ...prev, html: newHtml }));
      channel.current.postMessage({ uuid, html: newHtml });
    },
    [setNote, uuid]
  );

  useEffect(() => {
    if (!editor || isInitialSet.current || !html) {
      return;
    }

    isInitialSet.current = true;
    setTimeout(() => {
      editor.commands.setContent(html);
    });
  }, [editor, html]);

  useEffect(() => {
    if (!editor) {
      return;
    }

    editor.on('update', onUpdate);
    return () => {
      editor.off('update', onUpdate);
    };
  }, [editor, html, onUpdate]);

  useEffect(() => {
    if (channel.current) {
      channel.current.close();
    }

    channel.current = new BroadcastChannel('note-sync');

    const updateContent = (event: MessageEvent<{ html: string; uuid: string }>) => {
      const { data } = event;

      if (data.uuid === uuid) {
        editor?.commands.setContent(data.html);
      }
    };

    channel.current.onmessage = updateContent;

    return () => channel.current.close();
  }, [editor?.commands, html, uuid]);

  console.log('NoteSync', uuid);

  return null;
};
