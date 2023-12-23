import '@/tabs/globals.css';

import { Main } from '@/components/Main';

const Sidepanel = () => {
  return <Main config={{ enableUrlDetection: true, context: 'side-panel' }} />;
};

export default Sidepanel;
