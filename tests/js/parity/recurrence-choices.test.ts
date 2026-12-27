import { checkBladeStates } from '../support/date-states.ts';
import { RECURRENCES, recurrenceEvents, recurrenceFocus } from '../../../packages/shared/test/recurrences.mjs';

// The recurrence editor (<neura::recurrence>, features/forms/recurrence): the day of the month or the year, its time and its end.
checkBladeStates("the Blade recurrence editor, the day of the month or the year, its time and its end", 'recurrence-choices.json', RECURRENCES.choices, recurrenceFocus, recurrenceEvents);
