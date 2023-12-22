import { Eject } from '../Eject/Eject';
import { LabelsSidebar } from '../Labels/LabelsSidebar';

export const Sidebar = () => {
  return (
    <aside className="flex-grow-0 max-w-min">
      <Eject />
      <LabelsSidebar />
    </aside>
  );
};
