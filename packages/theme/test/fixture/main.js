import './style.css';
import { buttonClasses, buttonDefaults } from '@neura-kit/tokens';

const button = document.createElement('button');
button.className = buttonClasses({ variant: 'primary' }, buttonDefaults()).class;
document.body.append(button);
