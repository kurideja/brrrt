import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAtom } from 'jotai';
import { Plus } from 'lucide-react';
import { nanoid } from 'nanoid';
import { useCallback, useEffect, useState } from 'react';

import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { Note } from './Note';
import { noteAtomFamily, notesAtom } from './state';

export const Notes = () => {
  const [notes, setNotes] = useAtom(notesAtom);
  const [selectedTab, setSelectedNote] = useState(notes[0]);

  const addNote = () => {
    const uuid = nanoid();
    noteAtomFamily({ uuid });
    setNotes((prev) => [...prev, uuid]);
    setSelectedNote(uuid);
  };

  const onSelectTab = useCallback((note: string) => {
    setSelectedNote(note);
  }, []);

  useEffect(() => {
    if (!notes.includes(selectedTab)) {
      setSelectedNote(notes[0]);
    }
  }, [notes, selectedTab]);

  return (
    <Tabs defaultValue={`tab-${notes[0]}`} value={`tab-${selectedTab}`}>
      <TabsList>
        {notes.map((note, i) => (
          <TabsTrigger
            key={`trigger-note-${note}`}
            value={`tab-${note}`}
            onClick={() => onSelectTab(note)}>
            Notes #{i + 1}
          </TabsTrigger>
        ))}

        <Button variant="ghost" size="sm" onClick={addNote}>
          <Plus />
        </Button>
      </TabsList>
      {notes.map((note) => {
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
