import {PairBar} from '../lobby/PairBar';
import {createRoot} from 'react-dom/client';
import {PokerScreen} from '../lobby/PokerScreen';
import '../layout/qhd.css';
createRoot(document.getElementById('root')!).render(<><PairBar/><PokerScreen/></>);
