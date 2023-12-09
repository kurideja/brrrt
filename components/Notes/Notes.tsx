import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { animated, useSpring } from '@react-spring/web';
import { cx } from 'class-variance-authority';
import { useAtom } from 'jotai';
import { Plus, Settings } from 'lucide-react';
import { nanoid } from 'nanoid';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { Note } from './Note';
import { NoteTabTrigger } from './NoteTabTrigger';
import { NoteToolbar } from './NoteToolbar';
import { noteAtomFamily, notesAtom, showNotesSettingsAtom } from './state';

export const Notes = () => {
  const [notes, setNotes] = useAtom(notesAtom);
  const [selectedNote, setSelectedNote] = useState(notes[0]);
  const [showSettings, setShowSettings] = useAtom(showNotesSettingsAtom);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const toolbarParentRef = useRef<HTMLDivElement>(null);

  const [style] = useSpring(() => {
    return {
      from: { height: showSettings ? 0 : toolbarRef.current?.scrollHeight },
      to: { height: showSettings ? toolbarRef.current?.scrollHeight : 0 },
      config: {
        duration: 100,
      },
    };
  }, [showSettings]);

  const addNote = () => {
    const uuid = nanoid();
    noteAtomFamily({ uuid });
    setNotes((prev) => [...prev, uuid]);
    setSelectedNote(uuid);
  };

  useEffect(() => {
    const show = showSettings;

    console.log('HIDE', !show);

    if (!show && toolbarParentRef.current) {
      toolbarParentRef.current.style.overflow = 'hidden';
      return;
    }

    const timeout = setTimeout(() => {
      if (toolbarParentRef.current && show) {
        // Hack in order to avoid overflow when labels are added
        toolbarParentRef.current.style.height = 'auto';
        toolbarParentRef.current.style.overflow = 'visible';
      }
    }, 300);

    return () => clearTimeout(timeout);
  }, [showSettings]);

  const onSelectTab = useCallback((note: string) => {
    setSelectedNote(note);
  }, []);

  useEffect(() => {
    if (!notes.includes(selectedNote)) {
      setSelectedNote(notes[0]);
    }
  }, [notes, selectedNote]);

  return (
    <Tabs defaultValue={`tab-${notes[0]}`} value={`tab-${selectedNote}`}>
      <div className="flex justify-between">
        <TabsList className={cx(showSettings && 'rounded-b-none transition-all')}>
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
          onClick={() => setShowSettings((prev) => !prev)}
          className={cx(showSettings && 'bg-slate-100 rounded-b-none transition-all')}>
          <Settings />
        </Button>
      </div>

      <animated.div style={style} className="mb-2 overflow-hidden" ref={toolbarParentRef}>
        <div ref={toolbarRef}>
          <NoteToolbar noteId={selectedNote} />
        </div>
      </animated.div>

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
