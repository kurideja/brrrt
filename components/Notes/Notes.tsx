import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cx } from 'class-variance-authority';
import useEmblaCarousel, { type EmblaOptionsType } from 'embla-carousel-react';
import { useAtom, useAtomValue } from 'jotai';
import { Plus, Settings } from 'lucide-react';
import { nanoid } from 'nanoid';
import { useCallback, useEffect } from 'react';

import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { Note } from './Note';
import style from './Notes.styles.module.css';
import { NoteTabTrigger } from './NoteTabTrigger';
import { NoteToolbar } from './NoteToolbar';
import {
  addNoteAtom,
  filteredNotesAtom,
  noteAtomFamily,
  selectedNoteAtom,
  selectedNoteLabelsAtom,
  showNotesSettingsAtom,
} from './state';

const emblaOptions: EmblaOptionsType = { dragFree: true, containScroll: 'trimSnaps' };

export const Notes = () => {
  const [_, addNote] = useAtom(addNoteAtom);
  const filteredNotes = useAtomValue(filteredNotesAtom);
  const [selectedNote, setSelectedNote] = useAtom(selectedNoteAtom);
  const selectedNoteLabels = useAtomValue(selectedNoteLabelsAtom);
  const [showSettings, setShowSettings] = useAtom(showNotesSettingsAtom);
  const [emblaRef, emblaApi] = useEmblaCarousel(emblaOptions);

  const onAddNote = () => {
    const uuid = nanoid();
    noteAtomFamily({ uuid });
    addNote(uuid);
    setSelectedNote(uuid);
  };

  useEffect(() => {
    const onFocus = () => {
      // When user has multiple tabs, ensure that refreshing the window will preserve currently open note
      if (selectedNote) {
        setSelectedNote(selectedNote.uuid);
      }
    };

    window.addEventListener('focus', onFocus);

    return () => window.removeEventListener('focus', onFocus);
  });

  const onSelectTab = useCallback(
    (note: string, index: number) => {
      setSelectedNote(note);
      emblaApi?.scrollTo(Math.max(0, index - 1));
    },
    [emblaApi, setSelectedNote]
  );

  const toggleSettings = () => setShowSettings((prev) => !prev);

  if (!selectedNote) {
    return <div className="ml-6 text-3xl text-muted-foreground">No notes match the filter 🤔</div>;
  }

  return (
    <Tabs defaultValue={`tab-${filteredNotes[0]}`} value={`tab-${selectedNote.uuid}`}>
      <div className="flex justify-between max-w-[100vw]">
        <TabsList
          className={(cx(showSettings && 'rounded-b-none', !showSettings && 'mb-2'), style.embla)}>
          <div className={style.emblaViewport} ref={emblaRef}>
            <div className={style.emblaContainer}>
              {filteredNotes.map((note, index) => (
                <TabsTrigger
                  className={style.emblaSlide}
                  key={`note-slide-${note}`}
                  value={`tab-${note}`}
                  onClick={() => onSelectTab(note, index)}>
                  <NoteTabTrigger noteId={note} />
                </TabsTrigger>
              ))}
            </div>
          </div>

          <Button variant="ghost" size="sm" onClick={onAddNote} className="flex-shrink-0">
            <Plus />
          </Button>
        </TabsList>
        <Button
          variant="ghost"
          onClick={toggleSettings}
          className={cx(
            showSettings && 'bg-slate-100 rounded-b-none transition-all',
            'px-2 mr-2',
            'flex-shrink-0'
          )}>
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

      {filteredNotes.map((note) => {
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
