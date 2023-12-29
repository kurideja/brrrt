import { useNoteTitle } from './useNoteTitle';

interface Props {
  noteId: string;
}

export const NoteTitle = (props: Props) => {
  const { noteId } = props;
  const title = useNoteTitle(noteId);

  return title;
};
