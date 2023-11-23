import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

import { Card, CardContent } from '../ui/card';
import { Note } from './Note';

export const Notes = () => {
  return (
    <Tabs defaultValue="tab-1">
      <TabsList>
        <TabsTrigger value="tab-1">Notes #1</TabsTrigger>
      </TabsList>
      <TabsContent value="tab-1">
        <Card>
          <CardContent className="p-0">
            <Note />
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
};
