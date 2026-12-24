import { checkBladeStates } from '../support/date-states.ts';
import { RECURRENCES, recurrenceEvents, recurrenceFocus } from '../../../packages/shared/test/recurrences.mjs';

// The recurrence editor (<neura::recurrence>, features/forms/recurrence): at rest, how often and on which weekdays.
checkBladeStates("the Blade recurrence editor, at rest, how often and on which weekdays", 'recurrence-rules.json', RECURRENCES.rules, recurrenceFocus, recurrenceEvents);
