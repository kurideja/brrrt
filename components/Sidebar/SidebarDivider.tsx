import type { LucideIcon } from 'lucide-react';

interface Props {
  title: string;
  icon?: LucideIcon;
}

export const SidebarDivider = (props: Props) => {
  const { icon: Icon, title } = props;

  return (
    <div className="relative flex py-2 items-center w-full">
      <div className="flex-1 border-t border-gray-400"></div>
      <span className="flex-grow-0 whitespace-nowrap flex-1 mx-2 text-gray-400 flex flex-row flex-nowrap items-center gap-1">
        {Icon && <Icon size={12} />}
        {title}
      </span>
      <div className="flex-1 border-t border-gray-400"></div>
    </div>
  );
};
