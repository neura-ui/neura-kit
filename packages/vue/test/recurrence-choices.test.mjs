import { kit, replay } from './support/dates.mjs';
import { RECURRENCE_TAGS, checkRecurrenceState, recurrenceEvents, recurrenceFocus, recurrenceStates } from '../../shared/test/recurrences.mjs';

// The recurrence editor against the Blade view as Alpine runs it (tests/fixtures/recurrence-choices.json): the day of the month or the year, its time and its end.
replay(kit.Recurrence, recurrenceStates('choices'), { strings: RECURRENCE_TAGS, focus: recurrenceFocus, check: checkRecurrenceState, listen: recurrenceEvents });
