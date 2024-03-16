import { Eject } from '../Eject/Eject';
import { TagsSidebar } from '../Tags/Sidebar/TagsSidebar';

export const Sidebar = () => {
  return (
    <aside>
      <Eject />
      <TagsSidebar />
    </aside>
  );
};
