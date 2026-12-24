import { kit, replay } from './support/dates.mjs';
import { RECURRENCE_TAGS, checkRecurrenceState, recurrenceEvents, recurrenceFocus, recurrenceStates } from '../../shared/test/recurrences.mjs';

// The recurrence editor against the Blade view as Alpine runs it (tests/fixtures/recurrence-rules.json): at rest, how often and on which weekdays.
replay(kit.Recurrence, recurrenceStates('rules'), { strings: RECURRENCE_TAGS, focus: recurrenceFocus, check: checkRecurrenceState, listen: recurrenceEvents });
