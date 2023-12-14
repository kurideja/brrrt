import { useNoteTitle } from './useNoteTitle';

interface Props {
  noteId: string;
}

export const NoteTabTrigger = (props: Props) => {
  const { noteId } = props;
  const title = useNoteTitle(noteId);

  return <span>{title}</span>;
};
