import { checkBladeStates } from '../support/date-states.ts';
import { RECURRENCES, recurrenceEvents, recurrenceFocus } from '../../../packages/shared/test/recurrences.mjs';

// The recurrence editor (<neura::recurrence>, features/forms/recurrence): the rule in plain words.
checkBladeStates("the Blade recurrence editor, the rule in plain words", 'recurrence-words.json', RECURRENCES.words, recurrenceFocus, recurrenceEvents);
