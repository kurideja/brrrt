import Image from '@tiptap/extension-image';
import Typography from '@tiptap/extension-typography';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useAtom } from 'jotai';

import { notesAtom } from './state';

import './styles.css';

import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import Link from '@tiptap/extension-link';
import { all, createLowlight } from 'lowlight';
import { useEffect } from 'react';

const lowlight = createLowlight(all);

Link.configure({
  autolink: false,
  HTMLAttributes: {
    rel: 'noopener noreferrer',
  },
});

Image.configure({
  allowBase64: true,
});

export const Note = () => {
  const [{ html }, setNotes] = useAtom(notesAtom);

  const editor = useEditor({
    onUpdate: ({ editor }) => {
      setNotes({ html: editor.getHTML() });
    },
    extensions: [
      StarterKit.configure({ codeBlock: false }),
      Typography,
      Link,
      Image,
      CodeBlockLowlight.configure({
        lowlight,
      }),
    ],
    editorProps: {
      attributes: {
        class: 'outline-none p-2',
      },
    },
    content: html,
  });

  useEffect(() => {
    if (!editor?.isFocused) {
      editor?.commands.setContent(html);
    }
  }, [editor?.commands, editor?.isFocused, html]);

  return <EditorContent editor={editor} />;
};
