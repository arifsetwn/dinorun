import '@fontsource/lilita-one';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import './styles/base.css';
import './styles/host.css';
import './styles/controller.css';
import { io } from 'socket.io-client';
import { mountController } from './controller/controller';
import { mountHost } from './game/host';

const root = document.getElementById('app')!;
const socket = io({ autoConnect: false });

if (location.pathname.startsWith('/controller')) {
  mountController(root, socket);
} else {
  mountHost(root, socket);
}
