import { render } from 'preact';
import './style.css';
import { App } from './App';
import { demarrerApparence } from './ui/apparence.ts';
import { demarrerModuleHorsLigne } from './ui/maj.ts';

demarrerApparence();
demarrerModuleHorsLigne();
render(<App />, document.getElementById('app')!);
