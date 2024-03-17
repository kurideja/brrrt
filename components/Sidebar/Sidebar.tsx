import { Eject } from '../Eject/Eject';
import { TagsSidebar } from '../Tags/Sidebar/TagsSidebar';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { SidebarDivider } from './SidebarDivider';

export const Sidebar = () => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Brrrt</CardTitle>
      </CardHeader>
      <CardContent className="px-2">
        <SidebarDivider title={'DEV'} />
        <Eject />

        <TagsSidebar />
      </CardContent>
    </Card>
  );
};
