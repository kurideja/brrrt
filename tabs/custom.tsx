import './globals.css';

import { Main } from '@/components/Main';

const CustomTab = () => {
  return (
    <Main
      config={{ enableUrlDetection: process.env.NODE_ENV === 'development', context: 'new-tab' }}
    />
  );
};

export default CustomTab;
