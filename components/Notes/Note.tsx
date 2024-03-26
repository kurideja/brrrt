import Placeholder from '@tiptap/extension-placeholder';
import Typography from '@tiptap/extension-typography';
import { EditorProvider } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';

import './styles.css';
import 'tiptap-extension-resizable-image/styles.css';

import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import Link from '@tiptap/extension-link';
import { all, createLowlight } from 'lowlight';
import { ResizableImage } from 'tiptap-extension-resizable-image';

import { NoteSync } from './NoteSync';

const lowlight = createLowlight(all);

Link.configure({
  autolink: false,
  HTMLAttributes: {
    rel: 'noopener noreferrer',
  },
});

const editorProps = { attributes: { class: 'outline-none p-2 editor min-h-[300px]' } };

interface Props {
  uuid: string;
}

const editorExtensions = [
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
];

export const Note = (props: Props) => {
  const { uuid } = props;

  return (
    <EditorProvider extensions={editorExtensions} content={null} editorProps={editorProps}>
      <NoteSync uuid={uuid} />
    </EditorProvider>
  );
};
