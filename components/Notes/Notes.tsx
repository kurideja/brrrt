import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cx } from 'class-variance-authority';
import { useAtom, useAtomValue } from 'jotai';
import { Plus, Settings } from 'lucide-react';
import { nanoid } from 'nanoid';
import { useCallback, useEffect } from 'react';

import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { Note } from './Note';
import { NoteTabTrigger } from './NoteTabTrigger';
import { NoteToolbar } from './NoteToolbar';
import {
  noteAtomFamily,
  notesAtom,
  selectedNoteAtom,
  selectedNoteLabelsAtom,
  showNotesSettingsAtom,
} from './state';

export const Notes = () => {
  const [notes, setNotes] = useAtom(notesAtom);
  const [selectedNote, setSelectedNote] = useAtom(selectedNoteAtom);
  const selectedNoteLabels = useAtomValue(selectedNoteLabelsAtom);
  const [showSettings, setShowSettings] = useAtom(showNotesSettingsAtom);

  const addNote = () => {
    const uuid = nanoid();
    noteAtomFamily({ uuid });
    setNotes((prev) => {
      return [...prev, uuid];
    });
    setSelectedNote(uuid);
  };

  useEffect(() => {
    const onFocus = () => {
      // When user has multiple tabs, ensure that refreshing the window will preserve currently open note
      setSelectedNote(selectedNote.uuid);
    };

    window.addEventListener('focus', onFocus);

    return () => window.removeEventListener('focus', onFocus);
  });

  const onSelectTab = useCallback(
    (note: string) => {
      setSelectedNote(note);
    },
    [setSelectedNote]
  );

  const toggleSettings = () => setShowSettings((prev) => !prev);

  return (
    <Tabs defaultValue={`tab-${notes[0]}`} value={`tab-${selectedNote.uuid}`}>
      <div className="flex justify-between">
        <TabsList className={cx(showSettings && 'rounded-b-none', !showSettings && 'mb-2')}>
          {notes.map((note) => (
            <TabsTrigger
              key={`trigger-note-${note}`}
              value={`tab-${note}`}
              onClick={() => onSelectTab(note)}>
              <NoteTabTrigger noteId={note} />
            </TabsTrigger>
          ))}

          <Button variant="ghost" size="sm" onClick={addNote}>
            <Plus />
          </Button>
        </TabsList>
        <Button
          variant="ghost"
          onClick={toggleSettings}
          className={cx(showSettings && 'bg-slate-100 rounded-b-none transition-all', 'px-2 mr-2')}>
          <Settings />
        </Button>
      </div>
      {!showSettings && selectedNoteLabels.length > 0 && (
        <div className="m-2 flex gap-1 flex-wrap">
          {selectedNoteLabels.map((label) => (
            <Badge key={label.uuid} variant="secondary">
              {label.title}
            </Badge>
          ))}
        </div>
      )}

      {showSettings && <NoteToolbar noteId={selectedNote.uuid} />}

      {notes.map((note) => {
        return (
          <TabsContent key={`tab-content-${note}`} value={`tab-${note}`} className="mt-0 ">
            <Card>
              <CardContent className="p-0">
                <Note uuid={note} />
              </CardContent>
            </Card>
          </TabsContent>
        );
      })}
    </Tabs>
  );
};
