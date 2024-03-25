import Placeholder from '@tiptap/extension-placeholder';
import Typography from '@tiptap/extension-typography';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useAtom } from 'jotai';

import './styles.css';
import 'tiptap-extension-resizable-image/styles.css';

import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import Link from '@tiptap/extension-link';
import { all, createLowlight } from 'lowlight';
import { useEffect, useState } from 'react';
import { ResizableImage } from 'tiptap-extension-resizable-image';

import { noteAtomFamily } from './state';

const lowlight = createLowlight(all);

Link.configure({
  autolink: false,
  HTMLAttributes: {
    rel: 'noopener noreferrer',
  },
});

interface Props {
  uuid: string;
}

export const Note = (props: Props) => {
  const { uuid } = props;
  const [{ html }, setNote] = useAtom(noteAtomFamily({ uuid }));

  const [initialHtml, setInitialHtml] = useState();

  useEffect(() => {
    const fromStorage = JSON.parse(localStorage.getItem(`note-${uuid}`) || '');

    if (fromStorage) {
      setInitialHtml(fromStorage.html);
    }
  }, [uuid]);

  const editor = useEditor(
    {
      onUpdate: ({ editor }) => {
        if (document.hasFocus()) {
          setNote((prev) => ({ ...prev, html: editor.getHTML() }));
        }
      },
      extensions: [
        StarterKit.configure({ codeBlock: false }),
        Typography,
        Link,
        ResizableImage.configure({
          defaultWidth: 400,
          defaultHeight: 400,
          allowBase64: true,
          async onUpload(file: File) {
            const reader = new FileReader();
            return new Promise((resolve) => {
              reader.onloadend = () => {
                const base64Url = reader.result as string;
                resolve({
                  src: base64Url,
                  'data-keep-ratio': true,
                });
              };
              reader.readAsDataURL(file);
            });
          },
        }),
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
      content: initialHtml,
    },
    [initialHtml, setNote]
  );

  useEffect(() => {
    console.log('effect');
    if (!document.hasFocus() && editor) {
      editor.commands.setContent(html);
    }
  }, [editor, html, setNote]);

  return <EditorContent editor={editor} className="editor" />;
};
