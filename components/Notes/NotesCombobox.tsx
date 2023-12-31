import { Button } from '@/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cx } from 'class-variance-authority';
import { useAtom, useAtomValue } from 'jotai';
import { Check, ChevronsUpDown } from 'lucide-react';
import { useState } from 'react';
import { compareTwoStrings } from 'string-similarity';

import { NoteTitle } from './NoteTitle';
import { comboboxNotesAtom, noteFilterMaxDistanceAtom, selectedNoteAtom } from './state';

export function NotesCombobox() {
  const [open, setOpen] = useState(false);
  const comboboxNotes = useAtomValue(comboboxNotesAtom);
  const [selectedNote, setSelectedNote] = useAtom(selectedNoteAtom);
  const noteFilterMaxDistance = useAtomValue(noteFilterMaxDistanceAtom);

  return (
    <Popover open={open} onOpenChange={setOpen} modal={true}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          size="sm"
          aria-expanded={open}
          className="w-[200px] justify-between">
          {selectedNote ? <NoteTitle noteId={selectedNote.uuid} /> : 'Select note...'}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[200px] p-0">
        <Command
          loop
          filter={(value, search) => {
            const lSearch = search.toLocaleLowerCase();

            if (value.includes(lSearch)) {
              return noteFilterMaxDistance;
            }
            const score = compareTwoStrings(value, lSearch);

            return score > 0.5 ? Math.round(score * 10) : 0;
          }}>
          <CommandInput placeholder="Search notes..." />
          <ScrollArea className="max-h-[300px] overflow-auto">
            <CommandEmpty>No notes found.</CommandEmpty>
            <CommandGroup>
              {comboboxNotes.map((note) => (
                <CommandItem
                  key={note.uuid}
                  value={note.title.toLocaleLowerCase()}
                  onSelect={() => {
                    setSelectedNote(note.uuid === selectedNote?.uuid ? null : note.uuid);
                    setOpen(false);
                  }}>
                  <Check
                    className={cx(
                      'mr-2 h-4 w-4',
                      note.uuid === selectedNote?.uuid ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                  <NoteTitle noteId={note.uuid} />
                </CommandItem>
              ))}
            </CommandGroup>
          </ScrollArea>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
