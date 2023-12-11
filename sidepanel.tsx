import '@/tabs/globals.css';

import { Main } from '@/components/Main';

const Sidepanel = () => {
  return <Main config={{ enableUrlDetection: true }} />;
};

export default Sidepanel;
