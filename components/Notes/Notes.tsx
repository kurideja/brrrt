import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cx } from 'class-variance-authority';
import useEmblaCarousel, { type EmblaOptionsType } from 'embla-carousel-react';
import { useAtom, useAtomValue } from 'jotai';
import { Plus, Settings } from 'lucide-react';
import { nanoid } from 'nanoid';
import { useCallback, useEffect } from 'react';

import { NextButton, PrevButton, usePrevNextButtons } from '../Embla/EmblaArrowButtons';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { Note } from './Note';
import style from './Notes.styles.module.css';
import { NotesCombobox } from './NotesCombobox';
import { NoteSettings } from './NoteSettings';
import { NoteTitle } from './NoteTitle';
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

  const { prevBtnDisabled, nextBtnDisabled, onPrevButtonClick, onNextButtonClick } =
    usePrevNextButtons(emblaApi);

  const scrollToTab = useCallback(
    (noteId: string) => {
      if (!emblaApi) {
        return;
      }

      requestAnimationFrame(() => {
        const index = filteredNotes.indexOf(noteId);
        const { slideRegistry } = emblaApi.internalEngine();
        const snapIndexThatSlideBelongsTo = slideRegistry.findIndex((group) =>
          group.includes(index)
        );

        if (typeof snapIndexThatSlideBelongsTo !== 'undefined') {
          emblaApi.scrollTo(snapIndexThatSlideBelongsTo);
        }
      });
    },
    [emblaApi, filteredNotes]
  );

  useEffect(() => {
    if (!selectedNote) {
      return;
    }

    const { uuid } = selectedNote;

    scrollToTab(uuid);
  }, [filteredNotes, scrollToTab, selectedNote]);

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

  const toggleSettings = () => setShowSettings((prev) => !prev);

  if (!selectedNote) {
    return (
      <div className="flex flex-col justify-center space-y-2">
        <div className="ml-6 text-xl text-muted-foreground">No notes match the filter 🤔</div>

        <Button variant="outline" size="sm" onClick={onAddNote} className="flex-shrink-0 m-auto">
          Create a new note
        </Button>
      </div>
    );
  }

  return (
    <Tabs defaultValue={`tab-${filteredNotes[0]}`} value={`tab-${selectedNote.uuid}`}>
      <div className="flex gap-2 items-center">
        <TabsList className={cx(showSettings && 'rounded-b-none', style.embla, 'hidden lg:flex')}>
          <PrevButton onClick={onPrevButtonClick} disabled={prevBtnDisabled} />

          <div className={style.emblaViewport} ref={emblaRef}>
            <div className={style.emblaContainer}>
              {filteredNotes.map((note) => (
                <TabsTrigger
                  className={style.emblaSlide}
                  key={`note-slide-${note}`}
                  value={`tab-${note}`}
                  onClick={() => setSelectedNote(note)}>
                  <NoteTitle noteId={note} />
                </TabsTrigger>
              ))}
            </div>
          </div>

          <NextButton onClick={onNextButtonClick} disabled={nextBtnDisabled} />

          <Button variant="ghost" size="sm" onClick={onAddNote} className="flex-shrink-0">
            <Plus />
          </Button>
        </TabsList>

        <NotesCombobox />

        <Button variant="ghost" size="sm" onClick={onAddNote} className="lg:hidden flex-shrink-0">
          <Plus />
        </Button>

        <Button
          variant="ghost"
          onClick={toggleSettings}
          className={cx(
            showSettings && 'bg-slate-100 rounded-b-none transition-all',
            'px-2',
            'flex-shrink-0',
            'flex-grow-0'
          )}>
          <Settings className={cx(showSettings && '-rotate-90', 'transition-transform')} />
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

      {showSettings && <NoteSettings noteId={selectedNote.uuid} />}

      {filteredNotes.map((note) => {
        return (
          <TabsContent key={`tab-content-${note}`} value={`tab-${note}`}>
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
