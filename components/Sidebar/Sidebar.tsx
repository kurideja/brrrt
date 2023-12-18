import { Eject } from '../Eject/Eject';
import { LabelsSidebar } from '../Labels/LabelsSidebar';

export const Sidebar = () => {
  return (
    <aside className="w-1/6">
      <Eject />
      <LabelsSidebar />
    </aside>
  );
};
