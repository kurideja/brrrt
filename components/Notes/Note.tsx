import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import Typography from '@tiptap/extension-typography';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useAtom } from 'jotai';

import './styles.css';

import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import Link from '@tiptap/extension-link';
import { all, createLowlight } from 'lowlight';
import { useEffect } from 'react';

import { noteAtomFamily } from './state';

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

interface Props {
  uuid: string;
}

export const Note = (props: Props) => {
  const { uuid } = props;
  const [{ html }, setNote] = useAtom(noteAtomFamily({ uuid }));

  const editor = useEditor({
    onUpdate: ({ editor }) => {
      setNote((prev) => ({ ...prev, html: editor.getHTML() }));
    },
    extensions: [
      StarterKit.configure({ codeBlock: false }),
      Typography,
      Link,
      Image,
      CodeBlockLowlight.configure({
        lowlight,
      }),
      Placeholder.configure({ placeholder: 'Use markdown, paste images...' }),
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
